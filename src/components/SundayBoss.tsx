import { useEffect, useMemo, useRef, useState } from 'react'
import { useNoPeek } from './NotePeek'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Heart, Swords, Trophy, Zap } from 'lucide-react'
import { db } from '../db/db'
import { useKV } from '../db/kv'
import { logSimulado, logSimuladoError } from '../db/practice'
import { useSettings, useSubjects, useTopics } from '../db/hooks'
import { AIError, getAI } from '../lib/ai'
import { BOSS_FAST_MS, BOSS_HP, BOSS_KEY, BOSS_LIVES, BOSS_PRIZE, BOSS_QUESTIONS, BOSS_TRIES, hitOf, isSunday, saveBoss, type BossRun } from '../lib/boss'
import type { RushQ } from '../lib/rush'
import { genMultipla } from '../lib/quizGen'
import { BOSS_EN_MAX, bossEnglishPrompt, parseBossEnglish } from '../lib/english'
import { englishSubjectId, getEnglishState, weekEnglishErrors } from '../db/english'
import { POINTS } from '../lib/rank'
import { weekStart } from '../lib/duel'
import { toISODate } from '../lib/dates'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { BossArt } from './BossArt'
import { MathText } from './MathText'
import { Spinner } from './Voice'
import { FireCanvas } from './FireCanvas'

const weekKey = (ms = Date.now()) => toISODate(new Date(weekStart(ms)))

/** O que entra no chefão: matérias e tópicos mexidos nesta semana (sessões, questões, notas, erros, revisões, blocos). */
async function weekFocus(): Promise<{ id: string; topicIds: string[]; weight: number }[]> {
  const start = weekStart(Date.now())
  const startIso = toISODate(new Date(start))
  const [sessions, practice, notes, errors, reviews, blocks, topics] = await Promise.all([
    db.sessions.filter((s) => s.startedAt >= start).toArray(),
    db.practice.filter((p) => p.date >= startIso).toArray(),
    db.notes.filter((n) => n.updatedAt >= start).toArray(),
    db.errors.filter((e) => e.createdAt >= start).toArray(),
    db.reviews.filter((r) => r.history.some((h) => h.date >= startIso)).toArray(),
    db.blocks.filter((b) => b.done && b.date >= startIso).toArray(),
    db.topics.toArray(),
  ])
  const subjOfTopic = new Map(topics.map((t) => [t.id, t.subjectId]))
  const bySub = new Map<string, { topics: Map<string, number>; weight: number }>()
  const add = (subjectId: string | undefined, topicId: string | undefined, w: number) => {
    const sid = subjectId ?? (topicId ? subjOfTopic.get(topicId) : undefined)
    if (!sid || sid === 'trilha-ia') return
    const e = bySub.get(sid) ?? { topics: new Map(), weight: 0 }
    e.weight += w
    if (topicId) e.topics.set(topicId, (e.topics.get(topicId) ?? 0) + w)
    bySub.set(sid, e)
  }
  sessions.forEach((s) => add(s.subjectId, s.topicId, s.seconds / 600))
  practice.forEach((p) => add(p.subjectId, p.topicId, p.done / 3))
  notes.forEach((n) => add(n.subjectId, n.topicId, 2))
  errors.forEach((e) => add(e.subjectId, e.topicId, 2))
  reviews.forEach((r) => add(r.subjectId, r.topicId, 2))
  blocks.forEach((b) => add(b.subjectId, b.topicId, 2))
  return [...bySub]
    .map(([id, e]) => ({ id, weight: e.weight, topicIds: [...e.topics].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([t]) => t) }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 4)
}

function useWeekFocus() {
  const [f, setF] = useState<Awaited<ReturnType<typeof weekFocus>> | null>(null)
  useEffect(() => {
    void weekFocus().then(setF)
  }, [])
  return f
}

function useEnglishWeekErrors() {
  const [n, setN] = useState(0)
  useEffect(() => {
    void weekEnglishErrors()
      .then((l) => setN(l.length))
      .catch(() => undefined)
  }, [])
  return n
}

/** Até 3 questões dos erros de inglês da semana (precisa de 2 erros ou mais). */
async function englishBossQs(ai: NonNullable<Awaited<ReturnType<typeof getAI>>>, subjectId: string | undefined): Promise<RushQ[]> {
  const errs = await weekEnglishErrors()
  if (errs.length < 2) return []
  const level = (await getEnglishState())?.level ?? 2
  const n = Math.min(BOSS_EN_MAX, errs.length)
  const o = await ai.json<unknown>(bossEnglishPrompt(errs, level, n), { tier: 'quick', fresh: true })
  return parseBossEnglish(o, n).map((q, i) => ({
    id: `en-${Date.now()}-${i}`,
    materia: subjectId ?? '',
    topico: 'Inglês',
    conceito: 'Seus erros de inglês',
    tipo: 'teoria',
    formato: 'multipla',
    enunciado: q.enunciado,
    alternativas: q.alternativas,
    correta: q.correta,
    gabarito: q.alternativas[q.correta],
    unidade: '',
    valor: null,
    tolerancia: 0,
    resolucao: q.explicacao,
    erros: [],
    ideia: q.explicacao,
    dica: '',
    dificuldade: 5,
    kind: 'nova',
    family: `en-boss-${i}`,
    gen: 0,
    boss: true,
  }))
}

/** Cartão do Início: no domingo chama para a luta; nos outros dias avisa o que vai cair. */
export function SundayBossCard() {
  const navigate = useNavigate()
  const runs = useKV<BossRun[]>(BOSS_KEY, []) ?? []
  const focus = useWeekFocus()
  const wk = weekKey()
  const mine = runs.filter((r) => r.week === wk)
  const won = mine.some((r) => r.won)
  const sunday = isSunday()
  const days = (7 - new Date().getDay()) % 7
  const topics = focus?.reduce((a, s) => a + s.topicIds.length, 0) ?? 0
  const allTopics = useTopics()
  const subjects = useSubjects()
  const names = (focus ?? []).flatMap((f) => f.topicIds.map((id) => allTopics.find((t) => t.id === id)?.name).filter((n): n is string => !!n))
  const enErrs = useEnglishWeekErrors()
  const chips = [...new Set([...(names.length ? names : (focus ?? []).map((f) => subjects.find((s) => s.id === f.id)?.name).filter((n): n is string => !!n)), ...(enErrs >= 2 ? ['Seus erros de inglês'] : [])])]
  return (
    <div className="relative flex h-full flex-col overflow-hidden rounded-[20px] p-4 text-white sm:p-5" style={{ background: 'radial-gradient(120% 120% at 100% 0%, #7b4dff 0%, #3a1d8f 55%, #1a0f45 100%)' }}>
      <div className="flex items-center gap-3">
        <BossArt size={96} defeated={won} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold tracking-wider text-white/70 uppercase">Chefão de domingo</div>
          <div className="font-display text-lg leading-tight font-extrabold">{won ? 'Derrotado nesta semana' : sunday ? 'Ele chegou. Bora?' : `Chega em ${days} ${days === 1 ? 'dia' : 'dias'}`}</div>
          <p className="mt-1 text-xs text-white/75">
            {BOSS_QUESTIONS} questões do que você estudou na semana{topics ? ` (${topics} ${topics === 1 ? 'tópico' : 'tópicos'} até agora)` : ''}. {BOSS_LIVES} vidas.
          </p>
        </div>
      </div>
      {chips.length > 0 && (
        <div className="mt-3">
          <div className="text-[11px] font-bold text-white/60">Vai cair</div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {chips.slice(0, 8).map((n) => (
              <span key={n} className="max-w-[180px] truncate rounded-full bg-white/12 px-2.5 py-1 text-[11px] font-semibold text-white/90">{n}</span>
            ))}
            {chips.length > 8 && <span className="rounded-full bg-white/12 px-2.5 py-1 text-[11px] font-semibold text-white/70">+{chips.length - 8}</span>}
          </div>
        </div>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
        {sunday && !won && mine.length < BOSS_TRIES && (
          <button onClick={() => navigate('/chefao')} className="act-btn inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-[#3a1d8f]">
            <Swords size={16} /> Enfrentar
          </button>
        )}
        {sunday && !won && mine.length >= BOSS_TRIES && <span className="text-xs font-semibold text-white/80">Sem tentativas hoje. Volta no próximo domingo.</span>}
        <span className="ml-auto rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold">
          {won ? `+R$ ${BOSS_PRIZE} e +${POINTS.boss} no rank` : `Prêmio: R$ ${BOSS_PRIZE} e +${POINTS.boss} no rank`}
        </span>
      </div>
    </div>
  )
}

type Phase = 'intro' | 'gerando' | 'luta' | 'fim'

const GOLD = { background: 'linear-gradient(145deg,#ffe066,#f5a524)', boxShadow: '0 12px 22px -10px #c27c0e' }

/** Anel do golpe rápido: esvazia em 25 s; enquanto tem tempo, o acerto bate mais forte. */
function FastRing({ start, stopped }: { start: number; stopped: boolean }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (stopped) return
    const t = window.setInterval(() => setNow(Date.now()), 200)
    return () => window.clearInterval(t)
  }, [stopped])
  const left = Math.max(0, BOSS_FAST_MS - (now - start))
  const frac = left / BOSS_FAST_MS
  const r = 22
  const c = 2 * Math.PI * r
  const color = frac > 0.5 ? '#ffcf4d' : frac > 0.2 ? '#ff9b3d' : '#ff5d8f'
  return (
    <div className="relative grid h-[56px] w-[56px] shrink-0 place-items-center" title={left > 0 ? 'Acertar antes do fim do anel bate mais forte' : 'Golpe rápido acabou'}>
      <svg viewBox="0 0 56 56" className="absolute inset-0 -rotate-90">
        <circle cx="28" cy="28" r={r} fill="rgba(0,0,0,.25)" stroke="rgba(255,255,255,.15)" strokeWidth="5" />
        <circle cx="28" cy="28" r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} style={{ transition: 'stroke-dashoffset .2s linear, stroke .3s' }} />
      </svg>
      <span className={`relative flex flex-col items-center leading-none ${left > 0 && frac <= 0.2 && !stopped ? 'boss-tick' : ''}`}>
        <Zap size={13} className={left > 0 ? 'fill-[#ffcf4d] text-[#ffcf4d]' : 'text-white/30'} />
        <b className="font-display text-sm tabular-nums">{Math.ceil(left / 1000)}</b>
      </span>
    </div>
  )
}

/** A luta: uma questão por vez; acerto bate no chefão, erro custa uma vida. */
export function SundayBossPage() {
  const navigate = useNavigate()
  const subjects = useSubjects()
  const topics = useTopics()
  const settings = useSettings()
  const runs = useKV<BossRun[]>(BOSS_KEY, []) ?? []
  const focus = useWeekFocus()
  const [phase, setPhase] = useState<Phase>('intro')
  useNoPeek(phase === 'luta')
  const [qs, setQs] = useState<RushQ[]>([])
  const [i, setI] = useState(0)
  const [hp, setHp] = useState(BOSS_HP)
  const [lives, setLives] = useState(BOSS_LIVES)
  const [picked, setPicked] = useState<number | null>(null)
  const [hit, setHit] = useState<{ n: number; key: number } | null>(null)
  const [broke, setBroke] = useState(false)
  const resRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState('')
  const [result, setResult] = useState<BossRun | null>(null)
  const answers = useRef<(number | null)[]>([])
  const qStart = useRef(0)
  const runAt = useRef(0)
  const box = useRef<HTMLDivElement>(null)
  const wk = weekKey()
  const mine = runs.filter((r) => r.week === wk)
  const alreadyWon = mine.some((r) => r.won)
  const canFight = isSunday() && !alreadyWon && mine.length < BOSS_TRIES
  const subjName = (id: string) => subjects.find((s) => s.id === id)?.name ?? 'Matéria'
  const topicName = (id: string) => topics.find((t) => t.id === id)?.name
  const focusNames = useMemo(() => (focus ?? []).map((f) => subjName(f.id)), [focus, subjects]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    setError('')
    setPhase('gerando')
    try {
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'A IA só funciona com o Mendonça aberto pelo claude.ai.')
      const list = focus && focus.length ? focus : subjects.slice(0, 3).map((s) => ({ id: s.id, topicIds: [] as string[], weight: 1 }))
      const levelText = settings.targetExam ? `estilo ${settings.targetExam}, nível de prova` : 'nível de prova, exigente'
      const enSub = englishSubjectId(subjects)
      const [main, en] = await Promise.all([
        Promise.all([6, 8].map((level) => genMultipla(ai, { subjects: list.map((f) => ({ id: f.id, topicIds: f.topicIds })), level, n: 5, levelText, subjName, topicName }))).then((x) => x.flat()),
        englishBossQs(ai, enSub).catch(() => [] as RushQ[]),
      ])
      if (main.length < 6) throw new AIError('empty_completion', 'O chefão não apareceu direito. Tente de novo.')
      // As de inglês entram espalhadas no meio (sem passar de 10)
      const out = main.slice(0, BOSS_QUESTIONS - en.length)
      en.forEach((q, k) => out.splice(Math.min(out.length, 2 + k * 3), 0, q))
      answers.current = []
      setQs(out.slice(0, BOSS_QUESTIONS))
      setI(0)
      setHp(BOSS_HP)
      setLives(BOSS_LIVES)
      setPicked(null)
      qStart.current = Date.now()
      // A tentativa conta desde já (nasce perdida); o fim da luta troca pelo resultado
      const startAt = Date.now()
      runAt.current = startAt
      await saveBoss({ week: wk, at: startAt, won: false, correct: 0, total: 0, hp: BOSS_HP })
      playSfx('boss')
      setPhase('luta')
    } catch (e) {
      setError(e instanceof AIError ? e.message : 'Não consegui chamar o chefão agora. Tente de novo.')
      setPhase('intro')
    }
  }

  const end = async (won: boolean, finalHp: number) => {
    const done = answers.current.length
    const list = qs.slice(0, done)
    const correct = list.filter((q, k) => answers.current[k] === q.correta).length
    const run: BossRun = { week: wk, at: runAt.current || Date.now(), won, correct, total: done, hp: Math.max(0, finalHp) }
    setResult(run)
    setPhase('fim')
    await saveBoss(run, runAt.current || undefined)
    const rows = new Map<string, { subjectId: string; topicId?: string; done: number; correct: number }>()
    list.forEach((q, k) => {
      if (!q.materia) return
      const key = `${q.materia}|${q.topicId ?? ''}`
      const r = rows.get(key) ?? { subjectId: q.materia, topicId: q.topicId, done: 0, correct: 0 }
      r.done++
      if (answers.current[k] === q.correta) r.correct++
      rows.set(key, r)
    })
    await logSimulado([...rows.values()]).catch(() => undefined)
    await Promise.all(list.map((q, k) => (answers.current[k] === q.correta || !q.materia ? null : logSimuladoError(q, answers.current[k])))).catch(() => undefined)
    if (won) {
      playSfx('ok')
      const [x, y] = centerOf(box.current)
      confetti(x, y, 140, ['#7b4dff', '#ffcf4d', '#ffffff', '#ff5d8f'])
    }
  }

  const choose = (k: number) => {
    if (picked !== null) return
    const q = qs[i]
    const ms = Date.now() - qStart.current
    setPicked(k)
    answers.current[i] = k
    // No celular o resultado e o Próxima ficam abaixo da tela: rola até eles
    window.setTimeout(() => resRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80)
    if (k === q.correta) {
      const n = hitOf(ms)
      const left = hp - n
      setHp(Math.max(0, left))
      setHit({ n, key: Date.now() })
      playSfx('zap')
      if (left <= 0) window.setTimeout(() => void end(true, 0), 1100)
    } else {
      const l = lives - 1
      setLives(l)
      setBroke(true)
      const el = box.current
      if (el) {
        el.classList.remove('rush-shake')
        void el.offsetWidth
        el.classList.add('rush-shake')
      }
      window.setTimeout(() => setBroke(false), 600)
      playSfx('bad')
      if (l <= 0) window.setTimeout(() => void end(false, hp), 1800)
    }
  }

  const next = () => {
    if (i + 1 >= qs.length) {
      void end(hp <= 0, hp)
      return
    }
    setI(i + 1)
    setPicked(null)
    setHit(null)
    qStart.current = Date.now()
  }

  if (phase === 'intro' || phase === 'gerando')
    return (
      <div className="mx-auto max-w-2xl">
        <div className="rounded-[24px] p-6 text-center text-white sm:p-8" style={{ background: 'radial-gradient(120% 120% at 50% 0%, #7b4dff 0%, #3a1d8f 55%, #1a0f45 100%)' }}>
          <BossArt size={180} className="mx-auto" />
          <h1 className="mt-2 font-display text-3xl font-extrabold">Chefão de domingo</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-white/80">
            {BOSS_QUESTIONS} questões do que você estudou na semana. Cada acerto tira vida dele (rápido, em menos de {BOSS_FAST_MS / 1000} s, bate mais forte). Errou {BOSS_LIVES} vezes, perdeu.
          </p>
          {focusNames.length > 0 && <p className="mt-3 text-xs font-semibold text-white/70">Vai cair: {focusNames.join(', ')}</p>}
          {error && <p className="mt-3 rounded-xl bg-rose-500/20 px-3 py-2 text-sm font-bold">{error}</p>}
          <div className="mt-5">
            {phase === 'gerando' ? (
              <span className="inline-flex items-center gap-3 rounded-2xl bg-white/15 px-5 py-3 font-bold">
                <Spinner color="#fff" /> O chefão está chegando…
              </span>
            ) : canFight ? (
              <button onClick={start} className="act-btn inline-flex items-center gap-2 rounded-2xl px-6 py-3 font-display text-base font-extrabold text-amber-950" style={GOLD}>
                <Swords size={18} /> Lutar ({BOSS_TRIES - mine.length} {BOSS_TRIES - mine.length === 1 ? 'tentativa' : 'tentativas'})
              </button>
            ) : (
              <p className="text-sm font-bold text-white/85">{alreadyWon ? 'Você já derrotou o chefão desta semana.' : isSunday() ? 'Sem tentativas hoje.' : 'O chefão só aparece no domingo.'}</p>
            )}
          </div>
          <button onClick={() => navigate('/')} className="mt-4 text-sm font-semibold text-white/70 hover:text-white">
            Voltar ao início
          </button>
        </div>
      </div>
    )

  if (phase === 'fim' && result)
    return (
      <div ref={box} className="mx-auto max-w-xl">
        <div className="rounded-[24px] p-6 text-center text-white sm:p-8" style={{ background: result.won ? 'radial-gradient(120% 120% at 50% 0%, #2fcf9b 0%, #0f6e55 60%, #083b2f 100%)' : 'radial-gradient(120% 120% at 50% 0%, #7b4dff 0%, #3a1d8f 55%, #1a0f45 100%)' }}>
          <BossArt size={160} defeated={result.won} className="mx-auto" />
          <h1 className="mt-2 font-display text-3xl font-extrabold">{result.won ? 'Chefão derrotado!' : 'O chefão venceu essa'}</h1>
          <p className="mt-1 text-sm text-white/80">
            {result.correct} de {result.total} certas{result.won ? '' : ` · ele ficou com ${result.hp} de vida`}
          </p>
          {result.won && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-2 font-bold">
              <Trophy size={18} /> +R$ {BOSS_PRIZE} na Carteira e +{POINTS.boss} no rank
            </div>
          )}
          <p className="mt-3 text-xs text-white/70">Os erros foram para o caderno de erros.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {!result.won && isSunday() && mine.length < BOSS_TRIES && (
              <button onClick={() => setPhase('intro')} className="act-btn inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 font-display font-bold text-amber-950" style={GOLD}>
                <Swords size={16} />
                Tentar de novo
              </button>
            )}
            <button onClick={() => navigate('/')} className="act-btn inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[.08] px-5 py-2.5 font-display font-bold">
              Voltar ao início
            </button>
          </div>
        </div>
      </div>
    )

  const q = qs[i]
  const ok = picked !== null && picked === q.correta
  return (
    <div ref={box} className="mx-auto max-w-3xl">
      {broke && <div aria-hidden="true" className="boss-flash pointer-events-none fixed inset-0 z-[60]" />}
      <div className="relative mb-3 flex items-center gap-4 overflow-hidden rounded-[22px] px-4 py-3 text-white" style={{ background: 'linear-gradient(135deg, #4b23b8, #1a0f45)' }}>
        <span aria-hidden="true" className="pointer-events-none absolute inset-0">
          <FireCanvas height={0.35 + 0.5 * (1 - hp / BOSS_HP)} intensity={0.25 + 0.6 * (1 - hp / BOSS_HP)} embers={6 + Math.round(10 * (1 - hp / BOSS_HP))} />
        </span>
        <div className="relative shrink-0">
          <BossArt size={86} hurt={!!hit} key={`art-${hit?.key ?? 0}`} defeated={hp <= 0} />
          {hit && (
            <span key={`dmg-${hit.key}`} className="boss-dmg absolute -top-1 right-0 font-display text-xl font-extrabold text-[#ffcf4d]">
              −{hit.n}
            </span>
          )}
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="mb-1 flex justify-between text-xs font-bold">
            <span>Chefão</span>
            <span className="tabular-nums">{hp}/{BOSS_HP}</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(hp / BOSS_HP) * 100}%`, background: hp > 50 ? '#ff5d8f' : hp > 25 ? '#ff9b3d' : '#ffcf4d' }} />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className={`flex gap-1 ${broke ? 'heart-break' : ''}`} aria-label={`${lives} vidas`}>
              {Array.from({ length: BOSS_LIVES }, (_, k) => (
                <Heart key={k} size={18} className={k < lives ? 'text-[#ff5d8f]' : 'text-white/25'} fill={k < lives ? 'currentColor' : 'none'} />
              ))}
            </span>
            <span className="font-bold text-white/75">
              Questão {i + 1} de {qs.length}
            </span>
          </div>
        </div>
        <FastRing key={q.id} start={qStart.current} stopped={picked !== null} />
      </div>
      <div key={q.id} className="page-in rounded-[22px] border border-line bg-white p-5 sm:p-7">
        <div className="mb-3 text-xs font-bold text-muted">
          {q.family.startsWith('en-boss') ? 'Inglês · seus erros da semana' : `${subjName(q.materia)}${q.topico ? ` · ${q.topico}` : ''}`}
        </div>
        <MathText text={q.enunciado} className="mb-5 text-[17px] leading-relaxed font-semibold whitespace-pre-wrap" />
        <div className="grid gap-2">
          {q.alternativas.map((a, k) => {
            const state = picked === null ? '' : k === q.correta ? 'border-emerald-500 bg-emerald-50' : k === picked ? 'border-rose-400 bg-rose-50' : 'opacity-60'
            return (
              <button key={k} disabled={picked !== null} onClick={() => choose(k)} className={`grid grid-cols-[34px_1fr] items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left font-semibold transition ${state || 'border-line bg-white hover:border-[#7b4dff]'}`}>
                <span className="grid h-[34px] w-[34px] place-items-center rounded-full bg-[#f1f2f5] font-display font-bold">{'ABCDE'[k]}</span>
                <MathText as="span" text={a} />
              </button>
            )
          })}
        </div>
        {picked !== null && (
          <div ref={resRef} className={`page-in mt-4 scroll-mb-28 rounded-2xl p-4 text-sm ${ok ? 'bg-emerald-50' : 'bg-rose-50'}`}>
            <b className={ok ? 'text-emerald-700' : 'text-rose-700'}>{ok ? `Acertou! −${hit?.n ?? 0} de vida nele${hit?.n === hitOf(0) ? ' (golpe rápido)' : ''}.` : 'Errou: ele te acertou.'}</b>
            {!ok && q.resolucao && <MathText text={q.resolucao} className="mt-2 whitespace-pre-wrap text-slate-700" />}
            {hp > 0 && lives > 0 && (
              <div className="mt-3">
                <button onClick={next} className="act-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 font-display font-bold text-white" style={{ background: 'linear-gradient(145deg,#9b74ff,#5b2fd6)', boxShadow: '0 12px 20px -10px #5b2fd6' }}>
                  {i + 1 >= qs.length ? 'Ver resultado' : 'Próxima'} <ArrowRight size={16} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
