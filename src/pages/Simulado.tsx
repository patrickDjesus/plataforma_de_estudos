import { useEffect, useMemo, useRef, useState } from 'react'
import { useNoPeek } from '../components/NotePeek'
import { useNavigate } from 'react-router-dom'
import { Check, ChevronLeft, ChevronRight, Clock3, Flag, Timer, X } from 'lucide-react'
import { AREAS, useSettings, useSubjects, useTopics } from '../db/hooks'
import { currentWeekId } from '../db/repo'
import { logSimulado, logSimuladoError } from '../db/practice'
import { AIError, getAI } from '../lib/ai'
import { addBatch, defaultRushState, genPrompt, parseLoose, planBatch, rawList, type RushQ, type RushState } from '../lib/rush'
import { tint } from '../lib/colors'
import { Capybara } from '../components/Capybara'
import { MathText } from '../components/MathText'
import { SubjectIcon } from '../components/SubjectIcon'
import { Spinner } from '../components/Voice'
import { Card } from '../components/ui'
import { showMascot } from '../lib/mascotBus'
import { useCountUp } from './rush/RushFx'
import { Fx } from '../components/Fx'
import { ChoiceTile, RuleCard, SetupLayout, StepCard, SummaryCard } from '../components/SetupKit'
import { guessIndexes, triScore } from '../lib/tri'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'

const SIZES = [10, 20, 45]
const PER_Q = [2, 3, 4]

type Phase = 'config' | 'gerando' | 'prova' | 'resultado'
interface Answer {
  choice: number | null
  ms: number
}

/** Simulado cronometrado: só múltipla escolha, sem ajudas, nota no fim. */
export function Simulado() {
  const navigate = useNavigate()
  const subjects = useSubjects()
  const topics = useTopics()
  const settings = useSettings()
  // null = sem semana; undefined = ainda carregando (antes marcava as 3 primeiras matérias por pressa)
  const week = useLiveQuery(async () => (await db.weeks.get(currentWeekId())) ?? null, [])
  const [phase, setPhase] = useState<Phase>('config')
  useNoPeek(phase === 'prova')
  const [size, setSize] = useState(20)
  const [perQ, setPerQ] = useState(3)
  const [chosen, setChosen] = useState<string[]>([])
  const [qs, setQs] = useState<RushQ[]>([])
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [error, setError] = useState('')
  const [progress, setProgress] = useState('')
  const [short, setShort] = useState(0)
  const [deadline, setDeadline] = useState(0)
  const [now, setNow] = useState(Date.now())
  const qStart = useRef(0)
  const ctl = useRef<AbortController | null>(null)

  // matérias da semana temática por padrão
  useEffect(() => {
    if (chosen.length || !subjects.length || week === undefined) return
    const th = week?.themes ? Object.values(week.themes).filter((id): id is string => !!id && subjects.some((s) => s.id === id)) : []
    setChosen(th.length ? th : subjects.slice(0, 3).map((s) => s.id))
  }, [week, subjects, chosen.length])

  // relógio
  useEffect(() => {
    if (phase !== 'prova') return
    const t = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(t)
  }, [phase])
  const left = Math.max(0, deadline - now)
  useEffect(() => {
    if (phase === 'prova' && left === 0 && deadline) finish()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, phase])

  const topicName = (id: string) => topics.find((t) => t.id === id)?.name
  const subjName = (id: string) => subjects.find((s) => s.id === id)?.name ?? 'Matéria'

  const generate = async () => {
    setError('')
    setPhase('gerando')
    const ai = await getAI()
    if (!ai) {
      setError('A IA só funciona com o Mendonça aberto pelo claude.ai.')
      setPhase('config')
      return
    }
    ctl.current?.abort()
    const c = (ctl.current = new AbortController())
    // estado temporário do Rush só para planejar e normalizar as questões
    const S: RushState = defaultRushState()
    S.started = true
    S.cfg.subjects = chosen.map((id) => ({ id, focus: '', topicIds: [] }))
    S.cfg.format = 'multipla'
    S.cfg.level = settings.targetExam ? `estilo ${settings.targetExam}, nível de prova` : 'nível ENEM/vestibular, como numa prova de verdade'
    S.cfg.mix = 50
    S.level = 5 // dificuldade média de prova
    S.stats.done = 999 // evita a leva "de aquecimento"
    S.nextBoss = 1e9 // sem chefão
    const out: RushQ[] = []
    try {
      const batches = Math.ceil(size / 5)
      for (let b = 0; b < batches && !c.signal.aborted; b++) {
        setProgress(`Gerando questões… ${Math.min(size, b * 5)}/${size}`)
        const n = Math.min(5, size - b * 5)
        const plan = planBatch(S, n, topicName)
        const text = await ai.text(genPrompt(S, plan, subjName), { tier: 'default', fresh: true, signal: c.signal })
        const raw = rawList(parseLoose(text))
        const before = S.queue.length
        addBatch(S, plan, raw)
        out.push(...S.queue.slice(before).filter((q) => q.formato === 'multipla'))
      }
    } catch (e) {
      if ((e as AIError).code === 'cancelled') return
      if (!out.length) {
        setError(e instanceof AIError ? e.message : 'Não consegui gerar o simulado. Tente de novo.')
        setPhase('config')
        return
      }
    }
    if (out.length < 5) {
      setError('A IA não mandou questões suficientes. Tente de novo.')
      setPhase('config')
      return
    }
    const list = out.slice(0, size)
    setShort(list.length < size ? size - list.length : 0)
    setQs(list)
    setAnswers(list.map(() => ({ choice: null, ms: 0 })))
    setI(0)
    setDeadline(Date.now() + list.length * perQ * 60000)
    setNow(Date.now())
    qStart.current = Date.now()
    setPhase('prova')
  }

  /** Soma o tempo da questão aberta (dá para ir e voltar: o tempo de cada uma acumula). */
  const withTime = (list = answers) => list.map((a, k) => (k === i ? { ...a, ms: a.ms + (Date.now() - qStart.current) } : a))
  const pick = (choice: number | null) => setAnswers((all) => all.map((a, k) => (k === i ? { ...a, choice } : a)))
  const goTo = (k: number) => {
    if (k === i || k < 0 || k >= qs.length) return
    setAnswers(withTime())
    qStart.current = Date.now()
    setI(k)
  }
  const sel = answers[i]?.choice ?? null

  const finish = async (final?: Answer[]) => {
    const base = final ?? withTime()
    const all = qs.map((_, k) => base[k] ?? { choice: null, ms: 0 })
    setAnswers(all)
    setPhase('resultado')
    // registra por matéria/tópico, erros e aviso
    const rows = new Map<string, { subjectId: string; topicId?: string; done: number; correct: number }>()
    qs.forEach((q, k) => {
      const key = `${q.materia}|${q.topicId ?? ''}`
      const r = rows.get(key) ?? { subjectId: q.materia, topicId: q.topicId, done: 0, correct: 0 }
      r.done++
      if (all[k].choice === q.correta) r.correct++
      rows.set(key, r)
    })
    await logSimulado([...rows.values()]).catch(() => undefined)
    await Promise.all(qs.map((q, k) => (all[k].choice === q.correta ? null : logSimuladoError(q, all[k].choice)))).catch(() => undefined)
    const correct = qs.filter((q, k) => all[k].choice === q.correta).length
    const pct = Math.round((100 * correct) / qs.length)
    showMascot({ pose: pct >= 70 ? 'comemorando' : 'pensando', title: `Simulado: ${pct}%`, text: pct >= 70 ? 'Nível de aprovação! Os erros já estão no caderno para você revisar.' : 'Os erros foram para o caderno. Revise e tenta de novo em uns dias.', autoHideMs: 8000 })
  }

  const fmt = (ms: number) => {
    const s = Math.max(0, Math.round(ms / 1000))
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  }

  if (phase === 'config') {
    const B = '#3e63f2'
    const SOFT = '#eef2ff'
    const SIZE_LABEL: Record<number, string> = { 10: 'rápido', 20: 'médio', 45: 'meio ENEM' }
    const TIME_LABEL: Record<number, string> = { 2: 'apertado', 3: 'vestibular', 4: 'com folga' }
    const names = subjects.filter((s) => chosen.includes(s.id)).map((s) => s.name)
    return (
      <SetupLayout
        aside={
          <SummaryCard
            kicker="Sua prova"
            accent="#8aa4ff"
            title={
              <span className="flex items-baseline gap-2">
                <span className="text-5xl leading-none">{size * perQ}</span>
                <span className="text-[15px] font-bold text-[#c9cede]">minutos</span>
              </span>
            }
            sub={`${size} questões · ${perQ} min cada`}
            rows={[{ label: 'Matérias', value: names.length ? names.join(', ') : '—' }]}
            extra={error ? <p className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">{error}</p> : undefined}
            cta={
              <>
                <Timer size={18} /> Começar simulado
              </>
            }
            from="#5b7cff"
            to="#2a3fb8"
            onStart={() => chosen.length && generate()}
            note={chosen.length ? 'O relógio só começa quando a prova abrir.' : 'Escolha pelo menos uma matéria.'}
          />
        }
      >
        <StepCard n={1} title="Matérias da prova" color={B} right={week?.themes ? 'Já marquei as da semana' : undefined}>
          {AREAS.map((a) => {
            const list = subjects.filter((s) => s.areaId === a.id)
            if (!list.length) return null
            return (
              <div key={a.id} className="mb-4 last:mb-0">
                <div className="mb-2 text-[11px] font-bold tracking-wider text-muted uppercase">{a.name}</div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {list.map((s) => {
                    const on = chosen.includes(s.id)
                    return (
                      <ChoiceTile key={s.id} on={on} color={B} soft={SOFT} onClick={() => setChosen(on ? chosen.filter((x) => x !== s.id) : [...chosen, s.id])} className="flex min-h-[54px] items-center gap-2.5 p-2.5">
                        <SubjectIcon subject={s} size={38} />
                        <span className={`min-w-0 truncate text-sm ${on ? 'font-extrabold' : 'font-semibold'}`}>{s.name}</span>
                      </ChoiceTile>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </StepCard>
        <div className="flex flex-wrap gap-5">
          <div className="min-w-0 flex-[1_1_280px]">
            <StepCard n={2} title="Quantas questões" color={B}>
              <div className="grid grid-cols-3 gap-2.5">
                {SIZES.map((n) => (
                  <ChoiceTile key={n} on={size === n} color={B} soft={SOFT} onClick={() => setSize(n)} className="px-1.5 py-3.5 text-center">
                    <span className="block font-display text-[22px] font-extrabold" style={size === n ? { color: '#2a3fb8' } : undefined}>
                      {n}
                    </span>
                    <span className={`text-xs ${size === n ? 'font-semibold text-[#2a3fb8]' : 'text-muted'}`}>{SIZE_LABEL[n] ?? ''}</span>
                  </ChoiceTile>
                ))}
              </div>
            </StepCard>
          </div>
          <div className="min-w-0 flex-[1_1_280px]">
            <StepCard n={3} title="Tempo por questão" color={B}>
              <div className="grid grid-cols-3 gap-2.5">
                {PER_Q.map((n) => (
                  <ChoiceTile key={n} on={perQ === n} color={B} soft={SOFT} onClick={() => setPerQ(n)} className="px-1.5 py-3.5 text-center">
                    <span className="block font-display text-[22px] font-extrabold" style={perQ === n ? { color: '#2a3fb8' } : undefined}>
                      {n}
                      <span className="text-[13px]"> min</span>
                    </span>
                    <span className={`text-xs ${perQ === n ? 'font-semibold text-[#2a3fb8]' : 'text-muted'}`}>{TIME_LABEL[n] ?? ''}</span>
                  </ChoiceTile>
                ))}
              </div>
            </StepCard>
          </div>
        </div>
        <section className="rounded-[22px] border border-line bg-white p-5">
          <h2 className="mb-3 font-display text-base font-bold">Regras da prova</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <RuleCard badge="nohint" title="Sem dica" text="Nada de Mendi nem ajuda: igual prova de verdade." bg="#fff7ec" />
            <RuleCard badge="clock" title="Tempo marcado" text="Dá pra pular e voltar antes do tempo acabar." bg="#eef2ff" />
            <RuleCard badge="notebook" title="Erros guardados" text="O que você errar vai pro Caderno de erros." bg="#fff1f3" />
          </div>
        </section>
      </SetupLayout>
    )
  }

  if (phase === 'gerando')
    return (
      <Card className="mx-auto flex max-w-xl flex-col items-center gap-3 p-10 text-center">
        <Capybara pose="pensando" size={120} />
        <h3 className="font-display text-2xl font-bold">Montando sua prova…</h3>
        <Spinner size={26} />
        <p className="text-sm text-muted">{progress || 'Preparando…'}</p>
        <p className="text-xs text-muted">Uns 15 a 30 segundos a cada 5 questões. O relógio só começa quando a prova abrir.</p>
        <button
          onClick={() => {
            ctl.current?.abort()
            setPhase('config')
          }}
          className="text-sm font-semibold text-muted hover:text-ink"
        >
          Cancelar
        </button>
      </Card>
    )

  if (phase === 'prova') {
    const q = qs[i]
    const s = subjects.find((x) => x.id === q.materia)
    const urgent = left < 60000 * Math.max(1, Math.round(qs.length * 0.1))
    return (
      <div className="mx-auto max-w-3xl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold text-muted">
            Questão {i + 1} de {qs.length}
            {short > 0 && <span className="ml-2 text-xs font-semibold text-amber-700">(a IA mandou {qs.length} de {qs.length + short}; o tempo foi ajustado)</span>}
          </span>
          <span className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-display text-base font-extrabold tabular-nums ${urgent ? 'bg-rose-100 text-rose-700' : 'bg-[#16181d] text-white'}`}>
            <Clock3 size={15} /> {fmt(left)}
          </span>
        </div>
        {/* números das questões: pular e voltar (a regra promete) */}
        <div className="mb-3 flex flex-wrap gap-1.5" aria-label="Questões">
          {qs.map((_, k) => {
            const done = answers[k]?.choice != null
            return (
              <button
                key={k}
                onClick={() => goTo(k)}
                aria-current={k === i}
                title={done ? `Questão ${k + 1}: respondida` : `Questão ${k + 1}: em branco`}
                className={`grid h-8 min-w-8 place-items-center rounded-lg px-1 font-display text-xs font-bold tabular-nums transition ${k === i ? 'bg-ink text-white ring-2 ring-ink/25 ring-offset-1' : done ? 'bg-[#dfe6ff] text-[#2a3fb8]' : 'border border-line bg-white text-muted hover:border-slate-400'}`}
              >
                {k + 1}
              </button>
            )
          })}
        </div>
        <Card key={q.id} className="page-in p-6 sm:p-8">
          <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="rounded-full px-2.5 py-1" style={{ background: tint(s?.color ?? '#3e63f2', 0.14), color: s?.color }}>
              {s?.name}
            </span>
            {q.topico && <span className="rounded-full bg-[#f1f2f5] px-2.5 py-1 text-muted">{q.topico}</span>}
          </div>
          <MathText text={q.enunciado} className="mb-5 text-[17px] leading-relaxed font-semibold whitespace-pre-wrap" />
          <div className="grid gap-2" role="radiogroup">
            {q.alternativas.map((a, k) => (
              <button key={k} onClick={() => pick(sel === k ? null : k)} aria-pressed={sel === k} className={`grid grid-cols-[34px_1fr] items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left font-semibold transition ${sel === k ? 'border-ink bg-[#f1f2f5]' : 'border-line bg-white hover:border-slate-300'}`}>
                <span className={`grid h-[34px] w-[34px] place-items-center rounded-full font-display font-bold ${sel === k ? 'bg-ink text-white' : 'bg-[#f1f2f5]'}`}>{'ABCDE'[k]}</span>
                <MathText as="span" text={a} />
              </button>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {i > 0 && (
              <button onClick={() => goTo(i - 1)} className="act-btn inline-flex items-center gap-1.5 rounded-2xl px-4 py-3 font-display text-sm font-bold text-white" style={{ background: 'linear-gradient(145deg, #64748b, #334155)', boxShadow: '0 10px 18px -10px #334155' }}>
                <ChevronLeft size={16} className="act-ic" /> Voltar
              </button>
            )}
            <button
              onClick={() => (i + 1 >= qs.length ? finish() : goTo(i + 1))}
              className="act-btn inline-flex items-center gap-2 rounded-2xl px-5 py-3 font-display font-bold text-white"
              style={{ background: 'linear-gradient(145deg, #5b7cff, #2a3fb8)', boxShadow: '0 12px 20px -10px #2a3fb8' }}
            >
              {i + 1 >= qs.length ? (answers.some((a) => a.choice == null) ? `Entregar (${answers.filter((a) => a.choice == null).length} em branco)` : 'Entregar') : sel == null ? 'Pular' : 'Próxima'} {i + 1 >= qs.length ? <Check size={16} /> : <ChevronRight size={16} className="act-ic act-go" />}
            </button>
            <button onClick={() => finish()} className="ml-auto flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50">
              <Flag size={14} /> Entregar agora
            </button>
          </div>
        </Card>
      </div>
    )
  }

  return <Result qs={qs} answers={answers} subjects={subjects} onAgain={() => setPhase('config')} onHome={() => navigate('/')} />
}

/** Onde os pontos foram embora: por assunto, por tipo e pelo tempo de cada questão. */
function LostPoints({ qs, answers, avg }: { qs: RushQ[]; answers: Answer[]; avg: number }) {
  const wrong = qs.map((q, k) => ({ q, a: answers[k], k })).filter((x) => x.a?.choice !== x.q.correta)
  if (!wrong.length) return null
  const byTopic = new Map<string, number>()
  for (const w of wrong) {
    const t = w.q.topico || w.q.conceito || 'Outros'
    byTopic.set(t, (byTopic.get(t) ?? 0) + 1)
  }
  const topics = [...byTopic].sort((a, b) => b[1] - a[1]).slice(0, 4)
  const rushed = wrong.filter((w) => w.a && w.a.choice != null && w.a.ms < avg * 0.5).length
  const slow = wrong.filter((w) => w.a && w.a.ms > avg * 1.5).length
  const tipo = (t: 'conta' | 'teoria') => {
    const list = qs.map((q, k) => ({ q, a: answers[k] })).filter((x) => x.q.tipo === t)
    return list.length ? { n: list.length, ok: list.filter((x) => x.a?.choice === x.q.correta).length } : null
  }
  const conta = tipo('conta')
  const teoria = tipo('teoria')
  const maxMs = Math.max(1, ...answers.map((a) => a.ms))
  return (
    <Card className="p-5">
      <h3 className="mb-3 text-sm font-semibold">Onde você perdeu pontos</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-[#fff5f5] p-3.5">
          <div className="mb-1.5 text-[11px] font-bold tracking-wider text-rose-600 uppercase">Assuntos</div>
          {topics.map(([t, n]) => (
            <div key={t} className="flex justify-between gap-2 text-sm">
              <span className="truncate">{t}</span>
              <b className="shrink-0">−{n}</b>
            </div>
          ))}
        </div>
        <div className="space-y-1.5 rounded-2xl bg-[#f6f7f9] p-3.5 text-sm">
          <div className="mb-0.5 text-[11px] font-bold tracking-wider text-muted uppercase">Como errou</div>
          {rushed > 0 && <p><b>{rushed}</b> {rushed === 1 ? 'errada' : 'erradas'} com pressa (menos da metade do seu tempo médio)</p>}
          {slow > 0 && <p><b>{slow}</b> {slow === 1 ? 'errada' : 'erradas'} depois de pensar muito: assunto para estudar</p>}
          {conta && teoria && (
            <p>
              Contas {conta.ok}/{conta.n} · Teoria {teoria.ok}/{teoria.n}
            </p>
          )}
        </div>
      </div>
      <div className="mt-4">
        <div className="mb-1 text-[11px] font-bold tracking-wider text-muted uppercase">Tempo por questão</div>
        <div className="flex h-16 items-end gap-[3px]">
          {qs.map((q, k) => {
            const a = answers[k]
            const ok = a?.choice === q.correta
            return (
              <span
                key={q.id}
                title={`${k + 1}: ${a ? Math.round(a.ms / 1000) : 0}s · ${ok ? 'certa' : 'errada'}`}
                className="min-w-[4px] flex-1 rounded-t"
                style={{ height: `${Math.max(6, ((a?.ms ?? 0) / maxMs) * 100)}%`, background: ok ? '#34d399' : a?.choice == null ? '#94a3b8' : '#f87171' }}
              />
            )
          })}
        </div>
      </div>
    </Card>
  )
}

function Result({ qs, answers, subjects, onAgain, onHome }: { qs: RushQ[]; answers: Answer[]; subjects: ReturnType<typeof useSubjects>; onAgain: () => void; onHome: () => void }) {
  const correct = qs.filter((q, k) => answers[k]?.choice === q.correta).length
  const blank = answers.filter((a) => a.choice == null).length
  const pct = Math.round((100 * correct) / qs.length)
  const shown = useCountUp(pct, 1200)
  const avg = answers.reduce((a, x) => a + x.ms, 0) / Math.max(1, answers.length)
  const bySub = useMemo(() => {
    const m = new Map<string, { done: number; correct: number }>()
    qs.forEach((q, k) => {
      const r = m.get(q.materia) ?? { done: 0, correct: 0 }
      r.done++
      if (answers[k]?.choice === q.correta) r.correct++
      m.set(q.materia, r)
    })
    return [...m.entries()]
  }, [qs, answers])
  const [open, setOpen] = useState<number | null>(null)
  const color = pct >= 70 ? '#10b981' : pct >= 50 ? '#f59e0b' : '#ef4444'
  const tri = useMemo(() => {
    const items = qs.map((q, k) => ({ dificuldade: q.dificuldade ?? 5, correct: answers[k]?.choice === q.correta }))
    const idx = guessIndexes(items)
    return { score: triScore(items), guesses: idx.length, idx: new Set(idx) }
  }, [qs, answers])
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Card className="p-6 text-center sm:p-8">
        <Capybara pose={pct >= 70 ? 'comemorando' : pct >= 50 ? 'pensando' : 'chorando'} size={120} />
        <div className="mt-2 font-display text-6xl font-extrabold tabular-nums" style={{ color }}>
          {shown}%
        </div>
        <p className="text-muted">
          {correct} de {qs.length} certas{blank ? ` · ${blank} em branco` : ''} · média de {Math.round(avg / 1000)}s por questão
        </p>
        {qs.length >= 5 && (
          <div className="mx-auto mt-3 inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-2xl bg-[#f6f7f9] px-4 py-2 text-sm">
            <span className="text-muted">Nota estimada (TRI)</span>
            <b className="font-display text-xl tabular-nums">{tri.score}</b>
            {tri.guesses > 0 && <span className="text-xs font-semibold text-amber-700">{tri.guesses} {tri.guesses === 1 ? 'acerto parece chute' : 'acertos parecem chute'} (marcados no gabarito)</span>}
          </div>
        )}
        <div className="mx-auto mt-5 grid max-w-md gap-2">
          {bySub.map(([id, r]) => {
            const s = subjects.find((x) => x.id === id)
            const p = Math.round((100 * r.correct) / r.done)
            return (
              <div key={id}>
                <div className="mb-0.5 flex justify-between text-xs font-bold">
                  <span>{s?.name}</span>
                  <span className="text-muted">
                    {p}% · {r.correct}/{r.done}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#eef0f4]">
                  <div className="h-full rounded-full" style={{ width: `${p}%`, background: s?.color ?? '#3e63f2' }} />
                </div>
              </div>
            )
          })}
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button onClick={onAgain} className="act-btn inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 font-display font-bold text-white" style={{ background: 'linear-gradient(145deg, #5b7cff, #2a3fb8)', boxShadow: '0 12px 20px -10px #2a3fb8' }}>
            Novo simulado
          </button>
          <button onClick={onHome} className="act-btn inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 font-display font-bold text-white" style={{ background: 'linear-gradient(145deg, #64748b, #334155)', boxShadow: '0 10px 18px -10px #334155' }}>
            Voltar ao início
          </button>
        </div>
      </Card>
      <LostPoints qs={qs} answers={answers} avg={avg} />
      <Card className="p-5">
        <h3 className="mb-3 text-sm font-semibold">Gabarito e resoluções</h3>
        <div className="divide-y divide-line">
          {qs.map((q, k) => {
            const a = answers[k]
            const ok = a?.choice === q.correta
            const s = subjects.find((x) => x.id === q.materia)
            return (
              <div key={q.id} className="py-2">
                <button onClick={() => setOpen(open === k ? null : k)} className="flex w-full items-center gap-3 text-left">
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-extrabold text-white ${ok ? 'bg-emerald-500' : a?.choice == null ? 'bg-slate-400' : 'bg-rose-500'}`}>{k + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{q.enunciado}</span>
                  {tri.idx.has(k) && <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-extrabold text-amber-800" title="Acertou esta e errou outras bem mais fáceis: pode ter sido sorte">chute?</span>}
                  <span className="shrink-0 text-xs text-muted">
                    {a ? `${Math.round(a.ms / 1000)}s · ` : ''}{s?.name} · {ok ? 'certa' : a?.choice == null ? 'em branco' : `marcou ${'ABCDE'[a.choice]}, era ${'ABCDE'[q.correta ?? 0]}`}
                  </span>
                </button>
                {open === k && (
                  <div className="mt-2 space-y-2 rounded-2xl bg-[#f6f7f9] p-3 text-sm">
                    <MathText text={q.enunciado} className="font-semibold whitespace-pre-wrap" />
                    {q.alternativas.map((alt, j) => (
                      <div key={j} className={`rounded-xl px-3 py-1.5 ${j === q.correta ? 'bg-emerald-100 font-bold' : j === a?.choice ? 'bg-rose-100' : ''}`}>
                        {'ABCDE'[j]}) <MathText as="span" text={alt} />
                      </div>
                    ))}
                    {q.resolucao && <MathText text={q.resolucao} className="whitespace-pre-wrap text-slate-700" />}
                    {q.ideia && (
                      <p>
                        <b><Fx name="bulb" /> Ideia-chave:</b> <MathText as="span" text={q.ideia} />
                      </p>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </Card>
      <p className="text-center text-xs text-muted">
        <X size={12} className="inline" /> Erros já estão no Caderno de erros. Tudo contou nas estatísticas, no rank e no domínio.
      </p>
    </div>
  )
}
