import { useMemo, useRef, useState } from 'react'
import { useNoPeek } from './NotePeek'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, ChevronDown, GraduationCap } from 'lucide-react'
import { AREAS, useSettings, useSubjects, useTopics } from '../db/hooks'
import { savePlacement, useMaestria, usePlacements } from '../db/maestria'
import { logSimulado, logSimuladoError } from '../db/practice'
import { AIError, getAI } from '../lib/ai'
import { GAIN_LABEL, MAESTRIA, PLACEMENT_LEVELS, PLACEMENT_TOTAL, placementCap, placementTier, placementWait, type GainKind, type MaestriaState } from '../lib/maestria'
import { genMultipla } from '../lib/quizGen'
import type { RushQ } from '../lib/rush'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { MaestriaBadge } from './MaestriaArt'
import { MathText } from './MathText'
import { Spinner } from './Voice'

const fmt = (n: number) => n.toLocaleString('pt-BR')

/** Selo pequeno (emblema + nome do nível) para cartões de matéria. */
export function MaestriaChip({ state }: { state?: MaestriaState }) {
  if (!state) return null
  const m = MAESTRIA[state.tier]
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white/90 py-0.5 pr-2.5 pl-0.5 text-[11px] font-bold shadow-sm" style={{ color: m.color }} title={`Maestria: ${m.name}`}>
      <MaestriaBadge tier={state.tier} size={22} />
      {m.name}
    </span>
  )
}

/** Escada dos 6 níveis. */
function Ladder() {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
      {MAESTRIA.map((m, i) => (
        <div key={m.id} className="flex flex-col items-center rounded-2xl px-1 py-2" style={{ background: m.light }}>
          <MaestriaBadge tier={i} size={40} />
          <div className="mt-1 text-xs font-extrabold" style={{ color: m.color }}>
            {m.name}
          </div>
          <div className="text-[10px] font-semibold text-slate-500">{i === 0 ? 'início' : `${fmt(m.min)} pts${m.gate ? ` · força ${m.gate}` : ''}`}</div>
        </div>
      ))}
    </div>
  )
}

/** Aba Maestria do Início: o nível de cada matéria, o que falta e a prova de nivelamento. */
export function MaestriaSection() {
  const subjects = useSubjects()
  const states = useMaestria()
  const placements = usePlacements()
  const navigate = useNavigate()
  const [open, setOpen] = useState<string | null>(null)
  if (!states) return <div className="grid h-40 place-items-center"><Spinner /></div>
  return (
    <div>
      <div className="mb-4">
        <h2 className="font-display text-lg font-extrabold">Maestria por matéria</h2>
        <p className="text-sm text-muted">Marcar o bloco dá pouco. Acertar, revisar e lembrar dá mais. Do Ouro para cima, também precisa de força nos tópicos.</p>
      </div>
      <Ladder />
      {subjects.length === 0 && <p className="mt-5 rounded-2xl bg-[#f6f7f9] px-4 py-6 text-center text-sm text-muted">Cadastre matérias para ver a maestria.</p>}
      {AREAS.map((area) => {
        const list = subjects
          .filter((s) => s.areaId === area.id)
          .map((s) => ({ s, st: states.get(s.id)! }))
          .filter((x) => x.st)
          .sort((a, b) => b.st.tier - a.st.tier || b.st.points - a.st.points)
        if (!list.length) return null
        return (
          <div key={area.id} className="mt-5">
            <div className="mb-2 text-xs font-bold tracking-wider text-muted uppercase">{area.name}</div>
            <div className="grid gap-2.5 lg:grid-cols-2">
              {list.map(({ s, st }) => {
                const m = MAESTRIA[st.tier]
                const nx = st.next ? MAESTRIA[st.next.tier] : null
                const wait = placementWait(placements[s.id])
                const isOpen = open === s.id
                const missing = st.next ? [st.next.needPts > 0 && `${fmt(st.next.needPts)} pts`, st.next.needStrength > 0 && `força média ${MAESTRIA[st.next.tier].gate} (tem ${st.strength})`].filter(Boolean) : []
                return (
                  <div key={s.id} className="rounded-2xl border border-line bg-white p-3.5">
                    <div className="flex items-center gap-3">
                      <MaestriaBadge tier={st.tier} size={52} className="shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-display text-[15px] font-bold">{s.name}</div>
                        <div className="text-xs font-extrabold" style={{ color: m.color }}>
                          {m.name}
                          <span className="ml-1.5 font-semibold text-slate-400">{fmt(st.points)} pts</span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#eef0f4]">
                          <div className="h-full rounded-full transition-all" style={{ width: `${Math.round(st.progress * 100)}%`, background: nx ? `linear-gradient(90deg, ${m.color}, ${nx.color})` : m.color }} />
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      {nx ? (
                        <span className="text-slate-600">
                          <b style={{ color: nx.color }}>{nx.name}</b>: falta {missing.join(' e ') || 'pouco'}
                        </span>
                      ) : (
                        <span className="font-bold" style={{ color: m.color }}>
                          Nível máximo.
                        </span>
                      )}
                      {st.heldByStrength && <span className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-700">Revise para subir</span>}
                      <span className="ml-auto flex gap-1.5">
                        <button onClick={() => setOpen(isOpen ? null : s.id)} className="inline-flex items-center gap-1 rounded-lg bg-[#f1f2f5] px-2.5 py-1 font-semibold text-slate-600">
                          Detalhes <ChevronDown size={13} className={isOpen ? 'rotate-180' : ''} />
                        </button>
                        {st.tier < 4 &&
                          (wait ? (
                            <span className="rounded-lg bg-[#f6f7f9] px-2.5 py-1 font-semibold text-slate-400">Prova em {wait}d</span>
                          ) : (
                            <button onClick={() => navigate(`/nivelamento/${s.id}`)} className="inline-flex items-center gap-1 rounded-lg bg-brand-soft px-2.5 py-1 font-bold text-brand">
                              <GraduationCap size={13} /> Nivelamento
                            </button>
                          ))}
                      </span>
                    </div>
                    {isOpen && (
                      <div className="page-in mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1 rounded-xl bg-[#f6f7f9] p-3 text-xs">
                        {(Object.keys(GAIN_LABEL) as GainKind[])
                          .filter((k) => st.byKind[k])
                          .map((k) => (
                            <div key={k} className="flex justify-between gap-2">
                              <span className="text-slate-500">{GAIN_LABEL[k]}</span>
                              <b className="tabular-nums">{fmt(st.byKind[k]!)}</b>
                            </div>
                          ))}
                        {st.proved > 0 && (
                          <div className="col-span-2 flex justify-between gap-2 border-t border-line/70 pt-1.5">
                            <span className="text-slate-500">Prova de nivelamento</span>
                            <b>
                              {MAESTRIA[st.proved].name}
                              {st.placed < st.proved && <span className="font-semibold text-amber-700"> · vale {MAESTRIA[st.placed].name} até a força chegar a {MAESTRIA[st.proved].gate}</span>}
                            </b>
                          </div>
                        )}
                        {/* força é outra régua (0–100), não ponto: fica separada, com barra */}
                        <div className={`col-span-2 flex items-center gap-2 ${st.proved > 0 ? '' : 'border-t border-line/70 pt-1.5'}`}>
                          <span className="shrink-0 text-slate-500">Força média dos tópicos</span>
                          {st.strength === null ? (
                            <b className="ml-auto">sem tópicos</b>
                          ) : (
                            <>
                              <span className="h-1.5 min-w-10 flex-1 overflow-hidden rounded-full bg-[#e3e6ec]">
                                <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${st.strength}%` }} />
                              </span>
                              <b className="tabular-nums">{st.strength}%</b>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}

type Phase = 'intro' | 'gerando' | 'prova' | 'fim'

/** Prova de nivelamento: 4 degraus de 3 questões; acertou 2 de 3, sobe; errou o degrau, a prova acaba. */
export function PlacementPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const subjects = useSubjects()
  const topics = useTopics()
  const settings = useSettings()
  const states = useMaestria()
  const placements = usePlacements()
  const subject = subjects.find((s) => s.id === id)
  const st = states?.get(id)
  const [phase, setPhase] = useState<Phase>('intro')
  const [levels, setLevels] = useState<RushQ[][]>([])
  const [lv, setLv] = useState(0)
  const [k, setK] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [score, setScore] = useState<number[]>([])
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ tier: number; before: number; proved: number } | null>(null)
  useNoPeek(phase === 'prova')
  const answers = useRef<{ q: RushQ; choice: number }[]>([])
  const box = useRef<HTMLDivElement>(null)
  const wait = placementWait(placements[id])
  const subjName = (sid: string) => subjects.find((s) => s.id === sid)?.name ?? 'Matéria'
  const topicName = (tid: string) => topics.find((t) => t.id === tid)?.name
  const subjectTopics = useMemo(() => topics.filter((t) => t.subjectId === id), [topics, id])

  if (!subject) return <div className="grid h-60 place-items-center text-sm text-muted">Matéria não encontrada.</div>

  const start = async () => {
    setError('')
    setPhase('gerando')
    try {
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'A IA só funciona com o Mendonça aberto pelo claude.ai.')
      const pick = [...subjectTopics].sort(() => Math.random() - 0.5).slice(0, 8).map((t) => t.id)
      const base = settings.targetExam ? `estilo ${settings.targetExam}` : 'nível de prova'
      const gen = (difficulty: number) => genMultipla(ai, { subjects: [{ id, topicIds: pick }], level: difficulty, n: 4, levelText: `${base}, prova de nivelamento`, subjName, topicName })
      const out = await Promise.all(
        PLACEMENT_LEVELS.map(async (l) => {
          let qs = await gen(l.difficulty)
          if (qs.length < l.n) qs = [...qs, ...(await gen(l.difficulty))]
          return qs.slice(0, l.n)
        }),
      )
      if (out.some((qs, i) => qs.length < PLACEMENT_LEVELS[i].n)) throw new AIError('empty_completion', 'A prova não veio completa. Tente de novo.')
      answers.current = []
      setLevels(out)
      setLv(0)
      setK(0)
      setScore([])
      setPicked(null)
      setPhase('prova')
    } catch (e) {
      setError(e instanceof AIError ? e.message : 'Não consegui montar a prova agora. Tente de novo.')
      setPhase('intro')
    }
  }

  const finish = async (final: number[]) => {
    const proved = placementTier(final)
    const tier = Math.min(proved, placementCap(st?.strength ?? null))
    const before = st?.tier ?? 0
    setResult({ tier, before, proved })
    setPhase('fim')
    await savePlacement(id, proved, final, before)
    const rows = new Map<string, { subjectId: string; topicId?: string; done: number; correct: number }>()
    for (const a of answers.current) {
      const key = a.q.topicId ?? ''
      const r = rows.get(key) ?? { subjectId: id, topicId: a.q.topicId, done: 0, correct: 0 }
      r.done++
      if (a.choice === a.q.correta) r.correct++
      rows.set(key, r)
    }
    await logSimulado([...rows.values()]).catch(() => undefined)
    await Promise.all(answers.current.filter((a) => a.choice !== a.q.correta).map((a) => logSimuladoError(a.q, a.choice))).catch(() => undefined)
    if (tier > before) {
      playSfx('badge')
      const [x, y] = centerOf(box.current)
      confetti(x, y, 120, [MAESTRIA[tier].color, MAESTRIA[tier].light, '#ffffff'])
    }
  }

  const choose = (c: number) => {
    if (picked !== null) return
    const q = levels[lv][k]
    setPicked(c)
    answers.current.push({ q, choice: c })
    const right = c === q.correta
    playSfx(right ? 'ok' : 'bad')
    setScore((s) => {
      const n = [...s]
      n[lv] = (n[lv] ?? 0) + (right ? 1 : 0)
      return n
    })
  }

  const next = () => {
    const got = score[lv] ?? 0
    const answered = k + 1
    const { n, pass } = PLACEMENT_LEVELS[lv]
    const left = n - answered
    // Degrau decidido: passou (2 de 3 ou 3 de 4) ou não dá mais para passar
    const passed = got >= pass
    const failed = got + left < pass
    if (failed || passed || left === 0) {
      if (failed || lv + 1 >= PLACEMENT_LEVELS.length) return void finish(score)
      setLv(lv + 1)
      setK(0)
      setPicked(null)
      return
    }
    setK(k + 1)
    setPicked(null)
  }

  const cur = st ? MAESTRIA[st.tier] : MAESTRIA[0]
  if (phase === 'intro' || phase === 'gerando')
    return (
      <div className="mx-auto max-w-2xl">
        <div className="rounded-[24px] border border-line bg-white p-6 text-center sm:p-8">
          <MaestriaBadge tier={st?.tier ?? 0} size={120} className="mx-auto" />
          <div className="mt-2 text-xs font-bold tracking-wider text-muted uppercase">Prova de nivelamento</div>
          <h1 className="font-display text-2xl font-extrabold">{subject.name}</h1>
          <p className="mt-1 text-sm font-bold" style={{ color: cur.color }}>
            Agora: {cur.name}
          </p>
          <p className="mx-auto mt-3 max-w-md text-sm text-slate-600">
            Até {PLACEMENT_TOTAL} questões em {PLACEMENT_LEVELS.length} degraus: 2 de 3 nos primeiros, 3 de 4 nos altos. Errou o degrau, acaba. Vale até 1 nível acima da sua força média.
          </p>
          <div className="mx-auto mt-4 flex max-w-sm justify-center gap-2">
            {PLACEMENT_LEVELS.map((l) => (
              <div key={l.tier} className="flex flex-col items-center">
                <MaestriaBadge tier={l.tier} size={38} />
                <span className="text-[10px] font-bold" style={{ color: MAESTRIA[l.tier].color }}>
                  {MAESTRIA[l.tier].name}
                </span>
              </div>
            ))}
          </div>
          {error && <p className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">{error}</p>}
          <div className="mt-5">
            {phase === 'gerando' ? (
              <span className="inline-flex items-center gap-3 rounded-2xl bg-[#f1f2f5] px-5 py-3 font-bold">
                <Spinner /> A Mendi está montando a prova…
              </span>
            ) : wait ? (
              <p className="text-sm font-bold text-slate-500">Você fez a prova há pouco. Pode refazer em {wait} {wait === 1 ? 'dia' : 'dias'}.</p>
            ) : (st?.tier ?? 0) >= 4 ? (
              <p className="text-sm font-bold text-slate-500">Essa matéria já passou do que a prova mede. Mestre é só com estudo.</p>
            ) : (
              <button onClick={start} className="act-btn inline-flex items-center gap-2 rounded-2xl bg-brand px-6 py-3 font-display text-base font-extrabold text-white">
                <GraduationCap size={18} /> Começar a prova
              </button>
            )}
          </div>
          <button onClick={() => navigate(-1)} className="mt-4 text-sm font-semibold text-muted hover:text-ink">
            Voltar
          </button>
        </div>
      </div>
    )

  if (phase === 'fim' && result) {
    const r = MAESTRIA[result.tier]
    const up = result.tier > result.before
    return (
      <div ref={box} className="mx-auto max-w-xl">
        <div className="rounded-[24px] p-6 text-center sm:p-8" style={{ background: `radial-gradient(120% 120% at 50% 0%, ${r.light}, #ffffff 70%)`, border: `2px solid ${r.light}` }}>
          <MaestriaBadge tier={Math.max(result.tier, result.before)} size={140} className={`mx-auto ${up ? 'rk-pop-in' : ''}`} />
          <h1 className="mt-2 font-display text-2xl font-extrabold">{up ? `${subject.name} em ${r.name}!` : `A prova deu ${r.name}`}</h1>
          <p className="mt-1 text-sm text-slate-600">{up ? 'A matéria subiu direto para esse nível.' : `Você continua em ${MAESTRIA[result.before].name}. Pode refazer em 7 dias.`}</p>
          {result.proved > result.tier && result.proved > result.before && (
            <p className="mx-auto mt-2 max-w-sm rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
              A prova deu {MAESTRIA[result.proved].name}. Fica guardado: libera quando a força média chegar a {MAESTRIA[result.proved].gate}.
            </p>
          )}
          <div className="mx-auto mt-4 grid max-w-sm grid-cols-4 gap-2">
            {PLACEMENT_LEVELS.map((l, i) => {
              const got = score[i]
              const ok = (got ?? 0) >= l.pass
              return (
                <div key={l.tier} className="rounded-xl bg-white/80 px-1 py-2">
                  <MaestriaBadge tier={l.tier} size={30} dim={!ok} className="mx-auto" />
                  <div className="text-[11px] font-bold text-slate-600">{got === undefined ? '–' : `${got}/${l.n}`}</div>
                </div>
              )
            })}
          </div>
          <p className="mt-3 text-xs text-slate-500">Os erros foram para o caderno de erros.</p>
          <button onClick={() => navigate('/?secao=maestria')} className="act-btn mt-5 inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 font-display font-bold text-white" style={{ background: 'linear-gradient(145deg, #5b7cff, #2a3fb8)', boxShadow: '0 12px 20px -10px #2a3fb8' }}>
            Ver maestria
          </button>
        </div>
      </div>
    )
  }

  const q = levels[lv]?.[k]
  if (!q) return null
  const ok = picked !== null && picked === q.correta
  const L = PLACEMENT_LEVELS[lv]
  return (
    <div ref={box} className="mx-auto max-w-3xl">
      <div className="mb-3 flex items-center gap-3 rounded-[22px] border border-line bg-white px-4 py-3">
        <MaestriaBadge tier={L.tier} size={46} />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold text-muted">
            Degrau {lv + 1} de {PLACEMENT_LEVELS.length} · {subject.name}
          </div>
          <div className="font-display font-extrabold" style={{ color: MAESTRIA[L.tier].color }}>
            {MAESTRIA[L.tier].name}
          </div>
        </div>
        <div className="flex gap-1.5">
          {Array.from({ length: L.n }, (_, j) => {
            const a = answers.current.filter((x) => levels[lv].includes(x.q))[j]
            return <span key={j} className={`h-3 w-3 rounded-full ${!a ? 'bg-[#e6e8ee]' : a.choice === a.q.correta ? 'bg-emerald-500' : 'bg-rose-400'}`} />
          })}
        </div>
      </div>
      <div key={q.id} className="page-in rounded-[22px] border border-line bg-white p-5 sm:p-7">
        {q.topico && <div className="mb-3 text-xs font-bold text-muted">{q.topico}</div>}
        <MathText text={q.enunciado} className="mb-5 text-[17px] leading-relaxed font-semibold whitespace-pre-wrap" />
        <div className="grid gap-2">
          {q.alternativas.map((a, j) => {
            const state = picked === null ? '' : j === q.correta ? 'border-emerald-500 bg-emerald-50' : j === picked ? 'border-rose-400 bg-rose-50' : 'opacity-60'
            return (
              <button key={j} disabled={picked !== null} onClick={() => choose(j)} className={`grid grid-cols-[34px_1fr] items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left font-semibold transition ${state || 'border-line bg-white hover:border-brand'}`}>
                <span className="grid h-[34px] w-[34px] place-items-center rounded-full bg-[#f1f2f5] font-display font-bold">{'ABCDE'[j]}</span>
                <MathText as="span" text={a} />
              </button>
            )
          })}
        </div>
        {picked !== null && (
          <div className={`page-in mt-4 rounded-2xl p-4 text-sm ${ok ? 'bg-emerald-50' : 'bg-rose-50'}`}>
            <b className={ok ? 'text-emerald-700' : 'text-rose-700'}>{ok ? 'Acertou!' : 'Errou.'}</b>
            {!ok && q.resolucao && <MathText text={q.resolucao} className="mt-2 whitespace-pre-wrap text-slate-700" />}
            <div className="mt-3">
              <button onClick={next} className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2 font-bold text-white">
                Próxima <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
