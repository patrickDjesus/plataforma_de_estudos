import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { CheckCircle2, Code2, Eraser, Eye, FilePlus2, Lightbulb, Loader2, MessageCircle, Play, Send, Sparkles, Trash2, XCircle, ClipboardPaste, GraduationCap, Bug, ScanSearch, Dumbbell } from 'lucide-react'
import { AIError, getAI } from '../lib/ai'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { PG_STARTERS, exHeader, keepPassing, pgPrompt, showVal, splitExercise, type MiniEx, type PgMsg } from '../lib/playground'
import { askConfirm } from './confirm'
import { Capybara } from './Capybara'
import { CodeEditor, IdeWindow } from './CodeEditor'
import { ide } from './ideButton'
import { useCareer } from './CareerCard'
import { MicButton } from './Voice'
import { runCode, type Lang, type RunResult } from './CodeLab'

const CODE_KEY = (l: Lang) => `mendonca-livre-code-${l}`
const CHAT_KEY = 'mendonca-livre-chat'
const SIZE_KEY = 'mendonca-livre-tamanho'
const START: Record<Lang, string> = {
  python: '# Terminal livre: escreva e rode com Shift+Enter.\nprint("Olá, Mendonça!")\n',
  javascript: '// Terminal livre: escreva e rode com Shift+Enter.\nconsole.log("Olá, Mendonça!")\n',
}

function load<T>(k: string, d: T): T {
  try {
    const v = localStorage.getItem(k)
    return v ? (JSON.parse(v) as T) : d
  } catch {
    return d
  }
}
function save(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* sem espaço: segue sem salvar */
  }
}

type Line = { kind: 'cmd' | 'out' | 'err' | 'ok' | 'bad' | 'info'; text: string }
type Check = { exId: string; passed: number; total: number; fails: RunResult['results']; error?: string }

function useWide() {
  const q = '(min-width: 1024px)'
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return wide
}

const STARTER_ICON = { ex: Dumbbell, ensina: GraduationCap, erro: Bug, revisa: ScanSearch } as const
const STARTER_GRAD: Record<string, [string, string]> = { ex: ['#3fdca9', '#0c9c6c'], ensina: ['#a78bfa', '#6d4ae0'], erro: ['#ff9a7a', '#e0532c'], revisa: ['#7d95ff', '#3e63f2'] }

export function CodePlayground({ lang }: { lang: Lang }) {
  const wide = useWide()
  const career = useCareer('codigo')
  const role = career?.role ?? 'Estagiário'
  const [code, setCodeState] = useState(() => load<string | null>(CODE_KEY(lang), null) ?? START[lang])
  const codeRef = useRef(code)
  codeRef.current = code
  const setCode = (v: string) => {
    setCodeState(v)
    save(CODE_KEY(lang), v)
  }
  const [lines, setLines] = useState<Line[]>([])
  const [running, setRunning] = useState(false)
  const [msgs, setMsgs] = useState<PgMsg[]>(() => load<PgMsg[]>(CHAT_KEY, []))
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [live, setLive] = useState('')
  const [pane, setPane] = useState<'code' | 'chat'>('code')
  const [size, setSize] = useState(() => load(SIZE_KEY, { chat: 410, term: 190 }))
  const [check, setCheck] = useState<Check | null>(null)
  const [checking, setChecking] = useState('')
  const row = useRef<HTMLDivElement>(null)
  const left = useRef<HTMLDivElement>(null)
  const chatEnd = useRef<HTMLDivElement>(null)
  const termEnd = useRef<HTMLDivElement>(null)

  useEffect(() => {
    save(CHAT_KEY, msgs.slice(-60))
  }, [msgs])
  useEffect(() => {
    save(SIZE_KEY, size)
  }, [size])
  // rola só a caixa (scrollIntoView rolaria a página junto)
  const toEnd = (el: HTMLElement | null) => {
    const box = el?.parentElement
    if (box) box.scrollTop = box.scrollHeight
  }
  useEffect(() => toEnd(chatEnd.current), [msgs, live, busy, pane])
  useEffect(() => toEnd(termEnd.current), [lines, pane])

  /** Último exercício ainda não resolvido: Ctrl+Shift+Enter confere ele. */
  const activeEx = [...msgs].reverse().find((m) => m.ex && !m.ex.done)?.ex

  const outputText = () =>
    lines
      .slice(-30)
      .map((l) => (l.kind === 'cmd' ? `$ ${l.text}` : l.text))
      .join('\n')

  const run = async () => {
    if (running) return
    setRunning(true)
    if (!wide) setPane('code')
    const file = lang === 'python' ? 'main.py' : 'main.js'
    const t0 = performance.now()
    const r = await runCode(lang, codeRef.current)
    const ms = Math.round(performance.now() - t0)
    setLines((old) => [
      ...old.slice(-200),
      { kind: 'cmd', text: `${lang === 'python' ? 'python' : 'node'} ${file}` },
      ...r.logs.map((t) => ({ kind: 'out' as const, text: t })),
      ...(r.error ? [{ kind: 'err' as const, text: r.error }] : []),
      ...(!r.error && r.logs.length === 0 ? [{ kind: 'info' as const, text: `(sem saída · ${ms} ms)` }] : [{ kind: 'info' as const, text: `${ms} ms` }]),
    ])
    setRunning(false)
  }

  const verify = async (ex: MiniEx): Promise<MiniEx> => {
    if (!ex.solution) return { ...ex, checked: false }
    const r = await runCode(lang, ex.solution, ex.fn, ex.tests)
    return keepPassing(ex, r.error ? null : r.results)
  }

  const ask = async (text: string, extra?: string) => {
    const t = text.trim()
    if (!t || busy) return
    const history = msgs
    setMsgs([...history, { role: 'user', text: t }])
    setQ('')
    setBusy(true)
    setLive('')
    try {
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'O Claude não está disponível aqui. Abra o Mendonça pelo claude.ai.')
      const out = await ai.text(pgPrompt({ lang, role, code: codeRef.current, output: outputText(), history, ask: t, extra }), { fresh: true, onText: setLive })
      const { text: said, ex } = splitExercise(out)
      const exOk = ex ? await verify(ex) : undefined
      setMsgs((m) => [...m, { role: 'capi', text: said || (exOk ? 'Bora? Esse é do seu nível.' : 'Hmm, me perdi. Pergunta de novo?'), ex: exOk }])
    } catch (e) {
      setMsgs((m) => [...m, { role: 'capi', text: e instanceof AIError ? e.message : 'Ops, não consegui responder agora. Tenta de novo?' }])
    } finally {
      setBusy(false)
      setLive('')
    }
  }

  const updateEx = (id: string, patch: Partial<MiniEx>) => setMsgs((m) => m.map((x) => (x.ex?.id === id ? { ...x, ex: { ...x.ex, ...patch } } : x)))

  const startEx = async (ex: MiniEx) => {
    const cur = codeRef.current.trim()
    if (cur && cur !== START[lang].trim() && !(await askConfirm('Trocar o que está no editor pelo exercício? (o código atual some)'))) return
    setCode(exHeader(ex, lang))
    setCheck(null)
    if (!wide) setPane('code')
  }

  const checkEx = async (ex: MiniEx, anchor?: Element | null) => {
    if (checking) return
    setChecking(ex.id)
    const r = await runCode(lang, codeRef.current, ex.fn, ex.tests)
    setChecking('')
    const passed = r.results.filter((x) => x.ok).length
    const total = ex.tests.length
    setCheck({ exId: ex.id, passed, total, fails: r.results.filter((x) => !x.ok), error: r.error })
    setLines((old) => [
      ...old.slice(-200),
      { kind: 'cmd', text: `conferir ${ex.fn}` },
      ...r.results.map((x) => ({ kind: x.ok ? ('ok' as const) : ('bad' as const), text: `${x.ok ? '✓' : '✗'} ${x.label}${x.ok ? '' : `  →  deu ${x.got}, esperado ${x.expected}`}` })),
      ...(r.error ? [{ kind: 'err' as const, text: r.error }] : []),
      ...(r.hint ? [{ kind: 'info' as const, text: r.hint }] : []),
    ])
    if (!r.error && passed === total) {
      updateEx(ex.id, { done: true })
      playSfx('big')
      const [x, y] = centerOf(anchor ?? null)
      confetti(x, y, 60)
      setMsgs((m) => [...m, { role: 'capi', note: true, text: `Passou nos ${total} testes de **${ex.title}**!` }])
    } else playSfx('bad')
  }

  /* Divisórias de arrastar (largura da conversa e altura do terminal) */
  const dragChat = (e: RPointerEvent) => {
    const box = row.current?.getBoundingClientRect()
    if (!box) return
    ;(e.target as Element).setPointerCapture(e.pointerId)
    const move = (ev: PointerEvent) => setSize((s) => ({ ...s, chat: Math.round(Math.max(300, Math.min(box.width - 380, box.right - ev.clientX))) }))
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  const dragTerm = (e: RPointerEvent) => {
    const box = left.current?.getBoundingClientRect()
    if (!box) return
    ;(e.target as Element).setPointerCapture(e.pointerId)
    const move = (ev: PointerEvent) => setSize((s) => ({ ...s, term: Math.round(Math.max(70, Math.min(box.height - 140, box.bottom - ev.clientY))) }))
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const pasteToEditor = (snippet: string) => {
    const cur = codeRef.current.replace(/\s+$/, '')
    setCode(cur ? `${cur}\n\n${snippet.trim()}\n` : `${snippet.trim()}\n`)
    if (!wide) setPane('code')
  }

  const showCode = wide || pane === 'code'
  const showChat = wide || pane === 'chat'
  const liveText = live.split(/<exercicio>/i)[0]
  const buildingEx = /<exercicio>/i.test(live)

  return (
    <IdeWindow
      file={lang === 'python' ? 'main.py' : 'main.js'}
      fill
      className="h-[calc(100dvh-170px)] min-h-[560px] lg:min-h-[640px]"
      peekHint={activeEx ? `${activeEx.title} ${activeEx.text}` : undefined}
      actions={
        <>
          {!wide && (
            <span className="flex rounded-xl bg-white/[.06] p-0.5">
              {(
                [
                  ['code', 'Código', Code2],
                  ['chat', 'Mendi', MessageCircle],
                ] as const
              ).map(([id, label, Icon]) => (
                <button key={id} onClick={() => setPane(id)} className={`inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 font-display text-[13px] font-bold transition ${pane === id ? 'bg-white text-[#16181d]' : 'text-[#c9cede]'}`}>
                  <Icon size={13} /> {label}
                  {id === 'chat' && busy && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#7ef0b5]" />}
                </button>
              ))}
            </span>
          )}
          <button
            {...ide('ghost')}
            title="Começar do zero"
            onClick={async () => {
              if (codeRef.current.trim() && !(await askConfirm('Apagar o código do editor?'))) return
              setCode('')
              setCheck(null)
            }}
          >
            <FilePlus2 size={13} /> <span className="hidden sm:inline">Novo</span>
          </button>
          {activeEx && (
            <button {...ide('ok')} disabled={!!checking} onClick={() => void checkEx(activeEx)} title="Ctrl+Shift+Enter">
              {checking ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />} Conferir
            </button>
          )}
          <button {...ide('run')} disabled={running} onClick={() => void run()} title="Shift+Enter">
            {running ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} fill="currentColor" />} Rodar
          </button>
        </>
      }
    >
      <div ref={row} className="flex min-h-0 flex-1">
        {showCode && (
          <div ref={left} className="flex min-w-0 flex-1 flex-col">
            <CodeEditor value={code} onChange={setCode} lang={lang} bare fill onRun={() => void run()} onSubmit={activeEx ? () => void checkEx(activeEx) : undefined} />
            <div onPointerDown={dragTerm} className="group flex h-2 shrink-0 cursor-row-resize items-center justify-center border-t border-white/5 bg-[#1d2027] touch-none" title="Arraste para mudar o tamanho">
              <span className="h-[3px] w-10 rounded-full bg-white/15 transition group-hover:bg-[#7d95ff]" />
            </div>
            <div className="flex shrink-0 flex-col bg-[#121419]" style={{ height: size.term }}>
              <div className="flex items-center gap-2 px-4 pt-2 pb-1 text-[10.5px] font-bold tracking-wider text-[#596071] uppercase">
                <span className="font-mono">&gt;_</span> Terminal
                {lines.length > 0 && (
                  <button onClick={() => setLines([])} className="ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 normal-case tracking-normal text-[#8a93a8] hover:bg-white/10 hover:text-white">
                    <Eraser size={11} /> Limpar
                  </button>
                )}
              </div>
              <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-3 font-mono text-[12.5px] leading-[1.6]">
                {lines.length === 0 && <p className="text-[#596071]">A saída do seu código aparece aqui.</p>}
                {lines.map((l, i) => (
                  <div
                    key={i}
                    className={`whitespace-pre-wrap break-words ${l.kind === 'cmd' ? 'mt-1 text-[#7d95ff]' : l.kind === 'err' ? 'text-[#ff8a8a]' : l.kind === 'ok' ? 'text-[#7ef0b5]' : l.kind === 'bad' ? 'text-[#ffb08f]' : l.kind === 'info' ? 'text-[11px] text-[#596071]' : 'text-[#e6e9f2]'}`}
                  >
                    {l.kind === 'cmd' ? `$ ${l.text}` : l.text}
                  </div>
                ))}
                <div ref={termEnd} />
              </div>
            </div>
          </div>
        )}
        {wide && (
          <div onPointerDown={dragChat} className="group flex w-2 shrink-0 cursor-col-resize items-center justify-center border-l border-white/5 bg-[#1d2027] touch-none" title="Arraste para mudar o tamanho">
            <span className="h-10 w-[3px] rounded-full bg-white/15 transition group-hover:bg-[#7d95ff]" />
          </div>
        )}
        {showChat && (
          <aside className="flex min-h-0 min-w-0 flex-col bg-[#1b1e25]" style={wide ? { width: size.chat } : { width: '100%' }}>
            <div className="flex items-center gap-2.5 border-b border-white/5 px-4 py-2.5">
              <Capybara pose={busy ? 'pensando' : 'estudando'} size={34} alive={false} />
              <div className="min-w-0 flex-1">
                <p className="font-display text-[14px] leading-tight font-extrabold text-white">Mendi</p>
                <p className="truncate text-[11.5px] text-[#8a93a8]">{busy ? 'pensando…' : 'vê o seu código e o terminal'}</p>
              </div>
              {msgs.length > 0 && (
                <button
                  onClick={async () => (await askConfirm('Limpar a conversa?')) && setMsgs([])}
                  className="grid h-8 w-8 place-items-center rounded-lg text-[#8a93a8] hover:bg-white/10 hover:text-white"
                  title="Limpar conversa"
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>

            <div className="thin-scroll min-h-0 flex-1 space-y-3.5 overflow-y-auto px-3.5 py-4">
              {msgs.length === 0 && !busy && (
                <div className="flex flex-col items-center px-2 pt-4 text-center">
                  <Capybara pose="acenando" size={92} />
                  <p className="mt-2 font-display text-[17px] font-extrabold text-white">Programa aí, eu tô do lado.</p>
                  <p className="mt-1 text-[13px] text-[#8a93a8]">Peça um exercício, um conteúdo novo ou ajuda com o seu código.</p>
                  <div className="mt-5 grid w-full gap-2">
                    {PG_STARTERS.map((s) => {
                      const Icon = STARTER_ICON[s.id as keyof typeof STARTER_ICON]
                      const [a, b] = STARTER_GRAD[s.id]
                      return (
                        <button key={s.id} onClick={() => void ask(s.ask)} className="act-btn flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[.04] p-2.5 text-left text-[13.5px] font-bold text-[#e6e9f2] hover:bg-white/[.08]">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white" style={{ background: `linear-gradient(145deg, ${a}, ${b})`, boxShadow: `0 8px 14px -8px ${b}` }}>
                            <Icon size={17} />
                          </span>
                          {s.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
              {msgs.map((m, i) =>
                m.role === 'user' ? (
                  <div key={i} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-md px-3.5 py-2.5 text-[13.5px] whitespace-pre-wrap text-white" style={{ background: 'linear-gradient(145deg, #6f8cff, #3e63f2)' }}>
                      {m.text}
                    </div>
                  </div>
                ) : m.note ? (
                  <div key={i} className="flex justify-center">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7ef0b5]/12 px-3 py-1.5 text-[12.5px] font-bold text-[#7ef0b5]">
                      <CheckCircle2 size={14} /> <DarkText text={m.text} inline />
                    </span>
                  </div>
                ) : (
                  <div key={i} className="space-y-2">
                    <div className="flex items-start gap-2">
                      <Capybara pose="estudando" size={30} alive={false} />
                      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-[#242833] px-3.5 py-3 text-[#e6e9f2]">
                        <DarkText text={m.text} onPaste={pasteToEditor} lang={lang} />
                      </div>
                    </div>
                    {m.ex && (
                      <ExCard
                        ex={m.ex}
                        lang={lang}
                        check={check?.exId === m.ex.id ? check : null}
                        checking={checking === m.ex.id}
                        onStart={() => void startEx(m.ex!)}
                        onCheck={(el) => void checkEx(m.ex!, el)}
                        onSolution={async () => {
                          if (!(await askConfirm('Ver a solução da Mendi? Tenta mais um pouco antes, vale a pena.'))) return
                          updateEx(m.ex!.id, { done: true })
                          setMsgs((ms) => [...ms, { role: 'capi', text: `Minha versão:\n\`\`\`${lang}\n${m.ex!.solution}\n\`\`\`\nCompara com a sua: o que muda?` }])
                        }}
                        onMore={(how) => void ask(how === 'dificil' ? `Me passa outro exercício parecido com "${m.ex!.title}", um pouco mais difícil.` : `Me passa outro exercício da mesma ideia de "${m.ex!.title}".`)}
                      />
                    )}
                  </div>
                ),
              )}
              {busy && (
                <div className="flex items-start gap-2">
                  <Capybara pose="pensando" size={30} alive={false} />
                  <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-[#242833] px-3.5 py-3 text-[#e6e9f2]">
                    {liveText.trim() ? <DarkText text={liveText} lang={lang} /> : <Loader2 size={16} className="animate-spin text-[#8a93a8]" />}
                    {buildingEx && (
                      <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-bold text-[#7ef0b5]">
                        <Loader2 size={12} className="animate-spin" /> montando o exercício e testando…
                      </p>
                    )}
                  </div>
                </div>
              )}
              <div ref={chatEnd} />
            </div>

            <div className="border-t border-white/5 p-2.5">
              {msgs.length > 0 && (
                <div className="thin-scroll mb-2 flex gap-1.5 overflow-x-auto pb-0.5">
                  {PG_STARTERS.map((s) => (
                    <button key={s.id} disabled={busy} onClick={() => void ask(s.ask)} className="shrink-0 rounded-full border border-white/10 bg-white/[.04] px-2.5 py-1 text-[12px] font-bold text-[#c9cede] transition hover:border-[#7d95ff]/60 hover:text-white disabled:opacity-40">
                      {s.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex items-end gap-1.5 rounded-2xl border border-white/10 bg-[#121419] p-1.5 focus-within:border-[#7d95ff]/70">
                <textarea
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      void ask(q)
                    }
                  }}
                  rows={Math.min(6, Math.max(1, q.split('\n').length))}
                  placeholder="Pergunte, peça um exercício…"
                  className="thin-scroll max-h-40 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-[13.5px] text-white outline-none placeholder:text-[#596071]"
                />
                <MicButton onFinal={(t) => setQ((v) => (v ? `${v} ${t}` : t))} color="#7d95ff" />
                <button onClick={() => void ask(q)} disabled={busy || !q.trim()} className="act-btn grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white disabled:opacity-40" style={{ background: 'linear-gradient(145deg, #7d95ff, #3e63f2)', boxShadow: '0 10px 18px -10px #3e63f2' }} aria-label="Enviar">
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                </button>
              </div>
            </div>
          </aside>
        )}
      </div>
    </IdeWindow>
  )
}

/** Cartão do mini-exercício dentro da conversa. */
function ExCard({ ex, lang, check, checking, onStart, onCheck, onSolution, onMore }: { ex: MiniEx; lang: Lang; check: Check | null; checking: boolean; onStart: () => void; onCheck: (el: Element | null) => void; onSolution: () => void; onMore: (how: 'igual' | 'dificil') => void }) {
  const [hint, setHint] = useState(false)
  const me = useRef<HTMLDivElement>(null)
  return (
    <div ref={me} className="ml-[38px] overflow-hidden rounded-2xl border bg-[#20242d]" style={{ borderColor: ex.done ? '#2fcf9b66' : '#7d95ff55' }}>
      <div className="flex items-center gap-2 px-3.5 pt-3">
        <span className="grid h-7 w-7 place-items-center rounded-lg text-white" style={{ background: ex.done ? 'linear-gradient(145deg,#3fdca9,#0c9c6c)' : 'linear-gradient(145deg,#a78bfa,#6d4ae0)' }}>
          {ex.done ? <CheckCircle2 size={15} /> : <Sparkles size={15} />}
        </span>
        <div className="min-w-0">
          <p className="text-[10.5px] font-extrabold tracking-[.12em] text-[#a78bfa] uppercase">Mini-exercício</p>
          <p className="truncate font-display text-[14.5px] leading-tight font-extrabold text-white">{ex.title}</p>
        </div>
      </div>
      <div className="space-y-2.5 px-3.5 py-3 text-[13px] leading-relaxed text-[#c9cede]">
        <DarkText text={ex.text} />
        <div className="space-y-1 rounded-xl bg-[#121419] px-3 py-2 font-mono text-[12px]">
          {ex.tests.slice(0, 2).map((t, i) => (
            <div key={i} className="break-all">
              <span className="text-[#7dd3fc]">{ex.fn}</span>
              <span className="text-[#e6e9f2]">({t.args.map((a) => showVal(a, lang)).join(', ')})</span>
              <span className="text-[#596071]"> → </span>
              <span className="text-[#ffd34d]">{showVal(t.expected, lang)}</span>
            </div>
          ))}
          <div className="text-[10.5px] text-[#596071]">
            {ex.tests.length} testes{ex.checked === false ? ' · não deu para conferir o gabarito da Mendi' : ''}
          </div>
        </div>
        {hint && ex.hint && (
          <p className="flex gap-2 rounded-xl bg-[#ffd34d]/10 px-3 py-2 text-[12.5px] text-[#ffe28a]">
            <Lightbulb size={14} className="mt-0.5 shrink-0" /> {ex.hint}
          </p>
        )}
        {check && !ex.done && (
          <div className="rounded-xl bg-[#ff8a5c]/10 px-3 py-2 text-[12.5px]">
            <p className="flex items-center gap-1.5 font-bold text-[#ffb08f]">
              <XCircle size={14} /> {check.error ? 'Deu erro ao rodar' : `${check.passed} de ${check.total} testes`}
            </p>
            {check.error ? (
              <p className="mt-1 font-mono text-[11.5px] break-words text-[#ff8a8a]">{check.error}</p>
            ) : (
              check.fails.slice(0, 2).map((f, i) => (
                <p key={i} className="mt-1 font-mono text-[11.5px] break-all text-[#c9cede]">
                  {f.label} → deu <span className="text-[#ff8a8a]">{f.got}</span>, esperado <span className="text-[#7ef0b5]">{f.expected}</span>
                </p>
              ))
            )}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 border-t border-white/5 px-3.5 py-2.5">
        {ex.done ? (
          <>
            <button {...ide('ok')} onClick={() => onMore('dificil')}>
              <Sparkles size={13} /> Mais difícil
            </button>
            <button {...ide('ghost')} onClick={() => onMore('igual')}>
              Outro igual
            </button>
          </>
        ) : (
          <>
            <button {...ide('ghost')} onClick={onStart}>
              <ClipboardPaste size={13} /> Começar no editor
            </button>
            <button {...ide('ok')} disabled={checking} onClick={() => onCheck(me.current)}>
              {checking ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />} Conferir
            </button>
            {ex.hint && !hint && (
              <button onClick={() => setHint(true)} className="ml-auto inline-flex items-center gap-1 text-[12px] font-bold text-[#ffd34d] hover:underline">
                <Lightbulb size={12} /> Dica
              </button>
            )}
            {ex.solution && (
              <button onClick={onSolution} className={`${ex.hint && !hint ? '' : 'ml-auto'} inline-flex items-center gap-1 text-[12px] font-bold text-[#8a93a8] hover:text-white`}>
                <Eye size={12} /> Solução
              </button>
            )}
          </>
        )}
      </div>
    </div>
  )
}

/** Texto da Mendi no tema escuro: blocos de código com "Pôr no editor", `código` e **negrito**. */
export function DarkText({ text, onPaste, inline = false }: { text: string; onPaste?: (code: string) => void; lang?: Lang; inline?: boolean }) {
  const fmt = (s: string, key: number | string) =>
    s.split(/(`[^`\n]+`|\*\*[^*]+\*\*)/g).map((p, k) =>
      p.startsWith('`') && p.endsWith('`') && p.length > 1 ? (
        <code key={`${key}-${k}`} className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[12px] text-[#ffb3c1]">
          {p.slice(1, -1)}
        </code>
      ) : p.startsWith('**') && p.endsWith('**') ? (
        <strong key={`${key}-${k}`} className="text-white">
          {p.slice(2, -2)}
        </strong>
      ) : (
        p
      ),
    )
  if (inline) return <span>{fmt(text, 'i')}</span>
  const parts = text.split(/```[\w+-]*\n?([\s\S]*?)(?:```|$)/g)
  return (
    <div className="space-y-2 text-[13.5px] leading-relaxed">
      {parts.map((p, i) =>
        i % 2 ? (
          <div key={i} className="overflow-hidden rounded-xl border border-white/5 bg-[#121419]">
            <pre className="thin-scroll overflow-x-auto px-3 py-2.5 font-mono text-[12px] leading-[1.55] text-[#e6e9f2]">{p.replace(/\n$/, '')}</pre>
            {onPaste && (
              <div className="flex justify-end border-t border-white/5 px-2 py-1">
                <button onClick={() => onPaste(p)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-bold text-[#8a93a8] hover:bg-white/10 hover:text-white" title="Colar no fim do editor">
                  <ClipboardPaste size={12} /> Pôr no editor
                </button>
              </div>
            )}
          </div>
        ) : (
          p.trim() && (
            <p key={i} className="whitespace-pre-wrap">
              {fmt(p.trim(), i)}
            </p>
          )
        ),
      )}
    </div>
  )
}
