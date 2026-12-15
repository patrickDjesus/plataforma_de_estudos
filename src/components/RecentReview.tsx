import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, Check, Code2, Database, History, Loader2, NotebookPen, RotateCcw, X } from 'lucide-react'
import { db } from '../db/db'
import { useSettings } from '../db/hooks'
import { getKV, setKV, useKV } from '../db/kv'
import { rateReview } from '../db/repo'
import { AIError, getAI } from '../lib/ai'
import { ratingFromScore } from '../lib/challenge'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import {
  RECENT_KEY,
  RECENT_KIND,
  RECENT_SESSION,
  collectRecent,
  itemScore,
  nextMark,
  parseRecentQs,
  recentPrompt,
  recentQueue,
  type RecentItem,
  type RecentKind,
  type RecentMarks,
  type RecentQ,
} from '../lib/recent'
import { Capybara } from './Capybara'
import { Btn, Card } from './ui'

const KIND_LOOK: Record<RecentKind, { Icon: typeof Code2; from: string; to: string }> = {
  nota: { Icon: NotebookPen, from: '#7d97ff', to: '#3e63f2' },
  codigo: { Icon: Code2, from: '#34d399', to: '#0f8a63' },
  'empresa-codigo': { Icon: Code2, from: '#34d399', to: '#0f8a63' },
  sql: { Icon: Database, from: '#fbbf24', to: '#d97706' },
  'empresa-sql': { Icon: Database, from: '#fbbf24', to: '#d97706' },
}

const DAY = 86_400_000
function whenLabel(at: number, now: number) {
  const d0 = new Date(now)
  d0.setHours(0, 0, 0, 0)
  const days = Math.ceil((d0.getTime() - at) / DAY)
  return days <= 1 ? 'ontem' : `há ${days} dias`
}

/** O que você fez nos últimos dias e está na hora de revisar. */
export function useRecentQueue() {
  const settings = useSettings()
  const marks = useKV<RecentMarks>(RECENT_KEY, {})
  const data = useLiveQuery(async () => {
    const [notes, code, sql, sqlProjects, projects] = await Promise.all([db.notes.toArray(), db.code.toArray(), db.sql.toArray(), db.sqlProjects.toArray(), db.projects.toArray()])
    return { notes, code, sql, sqlProjects, projects }
  }, [])
  return useMemo(() => {
    if (!data || !marks) return { queue: [] as RecentItem[], ready: false }
    const now = Date.now()
    const d = { ...data, codeSubjectId: settings.codeSubjectId, sqlSubjectId: settings.sqlSubjectId }
    return { queue: recentQueue(collectRecent(d, now), marks, now, collectRecent(d, now, 60)), ready: true }
  }, [data, marks, settings.codeSubjectId, settings.sqlSubjectId])
}

/** Cartão da Recuperação: "O que você fez" (ontem e na semana) para revisar antes de esquecer. */
export function RecentCard({ onStart }: { onStart: (items: RecentItem[]) => void }) {
  const { queue, ready } = useRecentQueue()
  const now = Date.now()
  if (!ready || !queue.length) return null
  const first = queue.slice(0, RECENT_SESSION)
  return (
    <Card className="rk-pop-in overflow-hidden p-0">
      <div className="flex items-center gap-3 px-6 pt-5">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] text-white shadow-[0_8px_18px_-8px_rgba(62,99,242,0.8)]" style={{ background: 'linear-gradient(145deg,#a78bfa,#6a3fd6)' }}>
          <History size={22} strokeWidth={2.4} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg leading-tight font-bold">O que você fez</h2>
          <p className="text-xs text-muted">Ontem e na semana. Lembra?</p>
        </div>
        <span className="rounded-full bg-[#f1ecff] px-2.5 py-1 text-xs font-bold text-[#6a3fd6]">{queue.length}</span>
      </div>
      <div className="mt-3 grid gap-x-6 px-6 sm:grid-cols-2">
        {first.map((i) => {
          const L = KIND_LOOK[i.kind]
          return (
            <div key={i.id} className="flex items-center gap-3 border-b border-line py-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-white" style={{ background: `linear-gradient(145deg,${L.from},${L.to})` }}>
                <L.Icon size={16} strokeWidth={2.4} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{i.title}</div>
                <div className="text-xs text-muted">
                  {RECENT_KIND[i.kind]} · {whenLabel(i.at, now)}
                </div>
              </div>
            </div>
          )
        })}
        {queue.length > first.length && <div className="py-2 text-xs font-semibold text-muted">+{queue.length - first.length} na próxima rodada</div>}
      </div>
      <div className="p-4 pt-3">
        <button
          onClick={() => onStart(first)}
          className="flex w-full sm:mx-auto sm:max-w-sm items-center justify-center gap-2 rounded-2xl py-3.5 font-display text-[17px] font-bold text-white shadow-[0_14px_30px_-14px_rgba(106,63,214,0.9)] transition hover:-translate-y-0.5"
          style={{ background: 'linear-gradient(135deg,#8b5cf6,#6a3fd6)' }}
        >
          <RotateCcw size={18} /> Revisar {first.length === 1 ? '1 coisa' : `${first.length} coisas`}
        </button>
      </div>
    </Card>
  )
}

/** Rodada: a Mendi pergunta sobre o que VOCÊ escreveu (lacuna no seu código, o que retorna, ideia da nota). */
export function RecentSession({ items, onExit }: { items: RecentItem[]; onExit: () => void }) {
  const [qs, setQs] = useState<RecentQ[] | null>(null)
  const [error, setError] = useState('')
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [saved, setSaved] = useState<Record<string, number> | null>(null)

  const load = async () => {
    setError('')
    setQs(null)
    try {
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'A revisão precisa da Mendi: abra o Mendonça pelo claude.ai.')
      const list = parseRecentQs(await ai.json(recentPrompt(items), { fresh: true }), items)
      if (!list.length) throw new Error('vazio')
      setQs(list)
    } catch (e) {
      setError(e instanceof AIError ? e.message : 'A Mendi não conseguiu montar as perguntas agora. Tente de novo.')
    }
  }
  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const finish = async () => {
    if (!qs) return
    const now = Date.now()
    const marks = await getKV<RecentMarks>(RECENT_KEY, {})
    const out: Record<string, number> = {}
    for (const it of items) {
      const sc = itemScore(qs, answers, it.id)
      if (sc === null) continue
      out[it.id] = sc
      marks[it.id] = nextMark(marks[it.id], sc, now)
      if (it.topicId) await rateReview(it.topicId, ratingFromScore(sc / 10))
    }
    // tira marcas velhas (firmes e com mais de 60 dias) para o kv não crescer
    for (const [k, m] of Object.entries(marks)) if (m.fim && now - m.at > 60 * DAY) delete marks[k]
    await setKV(RECENT_KEY, marks)
    setSaved(out)
    const vals = Object.values(out)
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0
    if (avg >= 8) {
      playSfx('ok')
      const [x, y] = centerOf(document.getElementById('recent-done'))
      confetti(x, y, 60, ['#8b5cf6', '#ffd34d', '#ffffff', '#2fcf9b'])
    } else if (avg < 5) playSfx('bad')
  }

  const top = (
    <div className="mb-4 flex items-center justify-between">
      <button onClick={onExit} className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-white">
        ← Sair
      </button>
      {qs && !saved && (
        <span className="text-sm font-semibold text-muted tabular-nums">
          {i + 1} / {qs.length}
        </span>
      )}
    </div>
  )

  if (error)
    return (
      <div className="mx-auto max-w-2xl">
        {top}
        <Card className="flex flex-col items-center p-8 text-center">
          <Capybara pose="pensando" size={110} />
          <p className="mt-2 text-sm text-muted">{error}</p>
          <Btn variant="primary" className="mt-4" onClick={() => void load()}>
            <RotateCcw size={16} /> Tentar de novo
          </Btn>
        </Card>
      </div>
    )

  if (!qs)
    return (
      <div className="mx-auto max-w-2xl">
        {top}
        <Card className="flex flex-col items-center p-10 text-center">
          <Capybara pose="estudando" size={110} />
          <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-muted">
            <Loader2 size={16} className="animate-spin" /> A Mendi está relendo o que você fez…
          </p>
        </Card>
      </div>
    )

  if (saved) {
    const ok = qs.filter((x, k) => answers[k] === x.certa).length
    return (
      <div className="mx-auto max-w-2xl">
        {top}
        <Card className="rk-pop-in p-6 sm:p-8">
          <div id="recent-done" className="flex flex-col items-center text-center">
            <Capybara pose={ok >= qs.length * 0.75 ? 'comemorando' : 'acenando'} size={110} />
            <div className="mt-1 font-display text-4xl font-extrabold text-[#6a3fd6] tabular-nums">
              {ok}/{qs.length}
            </div>
            <div className="text-sm font-bold text-muted">perguntas certas</div>
          </div>
          <div className="mt-5 divide-y divide-line">
            {items.map((it) => {
              const sc = saved[it.id]
              if (sc === undefined) return null
              return (
                <div key={it.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold">{it.title}</div>
                    <div className="text-xs text-muted">{sc >= 8 ? 'Volta em 7 dias' : sc >= 5 ? 'Volta em 3 dias' : 'Volta amanhã'}</div>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${sc >= 8 ? 'bg-emerald-50 text-emerald-700' : sc >= 5 ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}`}>{sc}</span>
                </div>
              )
            })}
          </div>
          <Btn variant="primary" className="mt-5 w-full justify-center" onClick={onExit}>
            Voltar
          </Btn>
        </Card>
      </div>
    )
  }

  const q = qs[i]
  const it = items.find((x) => x.id === q.item)!
  const L = KIND_LOOK[it.kind]
  const picked = answers[i]
  const shown = picked !== undefined
  return (
    <div className="mx-auto max-w-2xl">
      {top}
      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-[#e6e8ee]">
        <div className="h-full rounded-full bg-[#8b5cf6] transition-all" style={{ width: `${((i + (shown ? 1 : 0)) / qs.length) * 100}%` }} />
      </div>
      <Card key={i} className="en-rise overflow-hidden p-0">
        <div className="flex items-center gap-2 px-5 py-3 text-xs font-bold" style={{ background: `${L.to}14`, color: L.to }}>
          <L.Icon size={15} strokeWidth={2.5} />
          <span className="truncate">
            {RECENT_KIND[it.kind]} · {it.title}
          </span>
        </div>
        <div className="p-5 sm:p-6">
          <p className="font-display text-[19px] leading-snug font-bold">{q.q}</p>
          {q.code && <pre className="mt-3 overflow-x-auto rounded-2xl bg-[#14161f] p-4 font-mono text-[13px] leading-relaxed whitespace-pre text-[#e6e8ee]">{q.code}</pre>}
          <div className="mt-4 grid gap-2">
            {q.opcoes.map((o, k) => {
              const right = k === q.certa
              const mine = k === picked
              const cls = !shown
                ? 'border-line bg-white hover:-translate-y-0.5 hover:border-[#c4b5fd] hover:bg-[#faf8ff]'
                : right
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : mine
                    ? 'border-rose-300 bg-rose-50 text-rose-900'
                    : 'border-line bg-white opacity-60'
              return (
                <button
                  key={k}
                  disabled={shown}
                  onClick={() => {
                    setAnswers({ ...answers, [i]: k })
                    playSfx(k === q.certa ? 'ok' : 'bad')
                  }}
                  className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-left text-[14.5px] transition ${cls}`}
                >
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#f1f2f5] text-xs font-bold text-slate-600">
                    {shown && right ? <Check size={14} strokeWidth={3} className="text-emerald-600" /> : shown && mine ? <X size={14} strokeWidth={3} className="text-rose-600" /> : String.fromCharCode(65 + k)}
                  </span>
                  <span className={/[{}();=<>]|SELECT|WHERE|def |return/.test(o) ? 'font-mono text-[13.5px]' : ''}>{o}</span>
                </button>
              )
            })}
          </div>
          {shown && q.porque && <p className={`mt-3 rounded-2xl px-4 py-3 text-sm ${picked === q.certa ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>{q.porque}</p>}
          {shown && (
            <div className="mt-4">
              <Btn variant="primary" onClick={() => (i + 1 < qs.length ? setI(i + 1) : void finish())}>
                {i + 1 < qs.length ? 'Próxima' : 'Ver resultado'} <ArrowRight size={16} />
              </Btn>
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
