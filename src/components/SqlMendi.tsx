import { useEffect, useRef, useState } from 'react'
import { Bug, CheckCircle2, Dumbbell, Eye, FilePlus2, GraduationCap, Lightbulb, Loader2, ScanSearch, Send, Trash2, XCircle } from 'lucide-react'
import { AIError, getAI } from '../lib/ai'
import { checkSql, type Verdict } from '../lib/sqlEngine'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { SQL_STARTERS, splitSqlExercise, sqlExHeader, sqlPgPrompt, type SqlEx, type SqlMsg } from '../lib/sqlPlayground'
import { askConfirm } from './confirm'
import { Capybara } from './Capybara'
import { useCareer } from './CareerCard'
import { DarkText } from './CodePlayground'
import { MicButton } from './Voice'

const CHAT_KEY = 'mendonca-livre-sql-chat'
const ICON = { ex: Dumbbell, ensina: GraduationCap, erro: Bug, revisa: ScanSearch } as const
const GRAD: Record<string, [string, string]> = { ex: ['#3fdca9', '#0c9c6c'], ensina: ['#a78bfa', '#6d4ae0'], erro: ['#ff9a7a', '#e0532c'], revisa: ['#7cc4ff', '#0b5cad'] }

const load = (): SqlMsg[] => {
  try {
    return JSON.parse(localStorage.getItem(CHAT_KEY) ?? '[]') as SqlMsg[]
  } catch {
    return []
  }
}

/** A Mendi do lado do Terminal livre do Banco: dúvidas, comando novo e mini-exercícios conferidos no SQLite. */
export function SqlMendi({ code, output, schema, onPaste }: { code: string; output: string; schema: string; onPaste: (sql: string) => void }) {
  const role = useCareer('banco')?.role ?? 'Estagiário'
  const [msgs, setMsgs] = useState<SqlMsg[]>(load)
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [live, setLive] = useState('')
  const [error, setError] = useState('')
  const [checks, setChecks] = useState<Record<number, Verdict & { busy?: boolean }>>({})
  const [hintOpen, setHintOpen] = useState<Record<number, boolean>>({})
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    try {
      localStorage.setItem(CHAT_KEY, JSON.stringify(msgs.slice(-60)))
    } catch {
      /* sem espaço: a conversa só não fica salva */
    }
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [msgs])

  const ask = async (text: string) => {
    const t = text.trim()
    if (!t || busy) return
    setQ('')
    setError('')
    const history = msgs
    setMsgs((m) => [...m, { role: 'user', text: t }])
    setBusy(true)
    setLive('')
    try {
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'A Mendi só responde com o Mendonça aberto pelo claude.ai.')
      const raw = await ai.text(sqlPgPrompt({ role, code, output, schema, history, ask: t }), { fresh: true, onText: (s) => setLive(s.replace(/<exercicio>[\s\S]*$/, '')) })
      const { text: said, ex } = splitSqlExercise(raw)
      // O exercício só entra se a solução da Mendi roda e devolve linhas
      let okEx: SqlEx | undefined
      if (ex) {
        const v = await checkSql({ kind: 'consulta', setup: ex.setup, solution: ex.solution }, ex.solution).catch(() => ({ ok: false }) as Verdict)
        if (v.ok && v.expected?.rows.length) okEx = ex
      }
      setMsgs((m) => [...m, { role: 'capi', text: said || (okEx ? 'Bora nesse:' : 'Hmm, não consegui montar agora. Pede de novo?'), ex: okEx }])
    } catch (e) {
      setError(e instanceof AIError ? e.message : 'A Mendi não respondeu agora. Tente de novo.')
    } finally {
      setBusy(false)
      setLive('')
    }
  }

  const check = async (i: number, ex: SqlEx, el: Element | null) => {
    setChecks((c) => ({ ...c, [i]: { ok: false, busy: true } }))
    const v = await checkSql({ kind: 'consulta', setup: ex.setup, solution: ex.solution }, code).catch(() => ({ ok: false, reason: 'Não consegui rodar.' }) as Verdict)
    setChecks((c) => ({ ...c, [i]: v }))
    if (v.ok) {
      playSfx('big')
      const [x, y] = centerOf(el)
      confetti(x, y, 60, ['#38bdf8', '#ffd34d', '#ffffff'])
      setMsgs((m) => m.map((x, k) => (k === i && x.ex ? { ...x, ex: { ...x.ex, done: true } } : x)))
    } else playSfx('bad')
  }

  return (
    <aside className="flex min-h-[420px] flex-col overflow-hidden rounded-[22px] bg-[#1b1e26] text-[#e6e9f2] xl:max-h-[calc(100vh-180px)]">
      <div className="flex items-center gap-2 border-b border-white/5 px-4 py-3">
        <Capybara pose="estudando" size={34} alive={false} />
        <div className="min-w-0 flex-1">
          <div className="font-display text-[15px] font-bold text-white">Mendi</div>
          <div className="text-[11.5px] text-[#8a93a8]">Vê seu SQL, a saída e as tabelas</div>
        </div>
        {msgs.length > 0 && (
          <button
            onClick={async () => (await askConfirm('Apagar a conversa com a Mendi?')) && setMsgs([])}
            className="grid h-8 w-8 place-items-center rounded-lg text-[#8a93a8] hover:bg-white/10 hover:text-white"
            aria-label="Apagar conversa"
          >
            <Trash2 size={15} />
          </button>
        )}
      </div>
      <div className="thin-scroll flex-1 space-y-3 overflow-y-auto p-3">
        {msgs.length === 0 && (
          <div className="grid gap-2 pt-1">
            {SQL_STARTERS.map((s) => {
              const Icon = ICON[s.id as keyof typeof ICON]
              const [a, b] = GRAD[s.id]
              return (
                <button key={s.id} onClick={() => void ask(s.ask)} className="act-btn flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[.04] p-2.5 text-left text-[13.5px] font-bold hover:bg-white/[.08]">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white" style={{ background: `linear-gradient(145deg, ${a}, ${b})`, boxShadow: `0 8px 14px -8px ${b}` }}>
                    <Icon size={17} />
                  </span>
                  {s.label}
                </button>
              )
            })}
          </div>
        )}
        {msgs.map((m, i) =>
          m.role === 'user' ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-md px-3.5 py-2.5 text-[13.5px] whitespace-pre-wrap text-white" style={{ background: 'linear-gradient(145deg, #7cc4ff, #0b5cad)' }}>
                {m.text}
              </div>
            </div>
          ) : (
            <div key={i} className="space-y-2">
              <div className="flex items-start gap-2">
                <Capybara pose="estudando" size={28} alive={false} />
                <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-[#242833] px-3.5 py-3">
                  <DarkText text={m.text} onPaste={onPaste} />
                </div>
              </div>
              {m.ex && (
                <div className={`rounded-2xl border p-3 ${m.ex.done ? 'border-[#7ef0b5]/40 bg-[#7ef0b5]/[.06]' : 'border-white/10 bg-white/[.04]'}`}>
                  <div className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-[#7cc4ff] uppercase">
                    <Dumbbell size={13} /> Mini-exercício {m.ex.done && <CheckCircle2 size={13} className="text-[#7ef0b5]" />}
                  </div>
                  <div className="mt-1 font-display text-[15px] font-bold text-white">{m.ex.title}</div>
                  <p className="mt-1 text-[13px] text-[#c9cede]">{m.ex.text}</p>
                  {hintOpen[i] && m.ex.hint && <p className="mt-2 rounded-lg bg-[#ffd34d]/10 px-2.5 py-1.5 text-[12.5px] text-[#ffe08a]">{m.ex.hint}</p>}
                  {checks[i] && !checks[i].busy && (
                    <p className={`mt-2 flex items-start gap-1.5 text-[12.5px] font-semibold ${checks[i].ok ? 'text-[#7ef0b5]' : 'text-rose-300'}`}>
                      {checks[i].ok ? <CheckCircle2 size={14} className="mt-0.5 shrink-0" /> : <XCircle size={14} className="mt-0.5 shrink-0" />}
                      {checks[i].ok ? 'Certinho! O último SELECT bateu.' : checks[i].reason}
                    </p>
                  )}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <button onClick={() => onPaste(sqlExHeader(m.ex!))} className="act-btn inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[.08] px-3 py-1.5 font-display text-[12.5px] font-bold">
                      <FilePlus2 size={13} /> Começar no editor
                    </button>
                    <button
                      onClick={(e) => void check(i, m.ex!, e.currentTarget)}
                      disabled={checks[i]?.busy}
                      className="act-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-display text-[12.5px] font-bold text-white disabled:opacity-50"
                      style={{ background: 'linear-gradient(145deg,#4ade80,#059669)', boxShadow: '0 10px 18px -10px #059669' }}
                    >
                      {checks[i]?.busy ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />} Conferir
                    </button>
                    {m.ex.hint && !hintOpen[i] && (
                      <button onClick={() => setHintOpen((h) => ({ ...h, [i]: true }))} className="act-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-display text-[12.5px] font-bold text-[#3b2a00]" style={{ background: 'linear-gradient(145deg,#ffe066,#f5a524)', boxShadow: '0 10px 18px -10px #c27c0e' }}>
                        <Lightbulb size={13} /> Dica
                      </button>
                    )}
                    <button
                      onClick={async () => {
                        if (!(await askConfirm('Ver a solução da Mendi? Tenta mais um pouco antes, vale a pena.'))) return
                        setMsgs((ms) => [...ms, { role: 'capi', text: `Minha versão:\n\`\`\`sql\n${m.ex!.solution}\n\`\`\`\nCompara com a sua: o que muda?` }])
                      }}
                      className="act-btn inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[.08] px-3 py-1.5 font-display text-[12.5px] font-bold"
                    >
                      <Eye size={13} /> Solução
                    </button>
                    <button onClick={() => void ask(`Me passa outro exercício da mesma ideia de "${m.ex!.title}", um pouco mais difícil.`)} disabled={busy} className="act-btn inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[.08] px-3 py-1.5 font-display text-[12.5px] font-bold disabled:opacity-40">
                      Mais difícil
                    </button>
                  </div>
                </div>
              )}
            </div>
          ),
        )}
        {busy && (
          <div className="flex items-start gap-2">
            <Capybara pose="pensando" size={28} alive={false} />
            <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-[#242833] px-3.5 py-3">{live.trim() ? <DarkText text={live} /> : <Loader2 size={16} className="animate-spin text-[#8a93a8]" />}</div>
          </div>
        )}
        {error && <p className="text-sm font-semibold text-rose-300">{error}</p>}
        <div ref={end} />
      </div>
      <div className="border-t border-white/5 p-2.5">
        <div className="flex items-end gap-1.5 rounded-2xl border border-white/10 bg-[#121419] p-1.5 focus-within:border-[#7cc4ff]/70">
          <textarea
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                void ask(q)
              }
            }}
            rows={Math.min(5, Math.max(1, q.split('\n').length))}
            placeholder="Pergunte, peça um exercício…"
            className="thin-scroll max-h-36 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-[13.5px] text-white outline-none placeholder:text-[#596071]"
          />
          <MicButton onFinal={(t) => setQ((v) => (v ? `${v} ${t}` : t))} color="#7cc4ff" />
          <button onClick={() => void ask(q)} disabled={busy || !q.trim()} className="act-btn grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white disabled:opacity-40" style={{ background: 'linear-gradient(145deg, #7cc4ff, #0b5cad)', boxShadow: '0 10px 18px -10px #0b5cad' }} aria-label="Enviar">
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          </button>
        </div>
      </div>
    </aside>
  )
}
