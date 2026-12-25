import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, BookOpen, Check, Lightbulb, Wand2, Clock, GraduationCap, HelpCircle, MessageCircleQuestion, Plus, RotateCcw, SkipForward, Snail, Sparkles, Volume2, VolumeX, X } from 'lucide-react'
import { addPhrase, fichaHits, logEnglish, markDoor, markFicha, noteErrors, saveEnglishLevel, useFicha, weekEnglishErrors } from '../db/english'
import { STATUS_LABEL, fichaGroups, lessonKey, tipoKey, tipoLabel } from '../lib/ficha'
import { isPresent } from '../lib/presence'
import { DiffLine } from './EnglishFix'
import { getKV, setKV, useKV } from '../db/kv'
import { toISODate } from '../lib/dates'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { GRAMMAR, isJunk, nextLevel, type Foco, type Verdict } from '../lib/english'
import { ETAPAS, EXTRA_MIN, LESSON_MIN, LESSON_MIN_TASKS, TEACHER_KEY, type Etapa, type Quadro, checkTask, parseTurn, splitSegs, teacherPrompt, updateNote, voiceParts, type LessonMsg, type LessonSummary, type TeacherNote, type TeacherTask, looksQuestion, shuffleOpts, taskHint } from '../lib/teacher'
import { Capybara } from './Capybara'
import { Spinner } from './Voice'
import { EN_COLOR, EnBtn, ListenButton, SayIt, aiMsg, needAI, useSpeaker } from './EnglishKit'

/* Aula com a Mendi (v178): professora particular que conversa, explica, faz repetir e passa desafios. */

interface Shown extends LessonMsg {
  tarefa?: TeacherTask | null
  quadro?: Quadro
  /** Resultado do desafio na bolha dele ("sem" = a professora não deu nota). */
  mark?: 'ok' | 'quase' | 'errou' | 'duvida' | 'sem'
  /** Frase certa para mostrar riscado/verde debaixo da resposta errada. */
  fix?: string
  /** Onde o veredito dele está nas listas (para a professora trocar depois). */
  vi?: number
  lvi?: number
}

/** Aula em andamento: volta depois de F5, de fechar sem querer ou de trocar de aba (v180). */
const SAVE_KEY = 'mendonca-aula-atual'
interface SavedLesson {
  d: string
  at: number
  tema: string
  msgs: Shown[]
  goal: string
  etapa: Etapa
  active: number
  verdicts: Verdict[]
  levelV: Verdict[]
  attempts: number
  okN: number
  limit: number
}
function loadSaved(): SavedLesson | null {
  try {
    const x = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null') as SavedLesson | null
    if (!x || x.d !== toISODate(new Date()) || !x.msgs?.length || Date.now() - x.at > 6 * 3600_000) return null
    return x
  } catch {
    return null
  }
}
/** Para valer o treino do dia: tentativas de verdade, acertos e tempo presente. */
export const LESSON_MIN_OK = 2
export const LESSON_MIN_ACTIVE = 240

const TEAL = ['#14b8a6', '#0f766e'] as const

/** Fala da Mendi com o inglês destacado (toque para ouvir). */
function LessonText({ text, onSay, plain = false }: { text: string; onSay: (t: string) => void; plain?: boolean }) {
  return (
    <>
      {splitSegs(text).map((s, i) =>
        s.en && plain ? (
          <b key={i} lang="en" className="text-[#ffd34d]">
            {s.text}
          </b>
        ) : s.en ? (
          <button key={i} onClick={() => onSay(s.text)} className="mx-0.5 inline rounded-lg bg-[#efe8ff] px-1.5 py-px text-left font-semibold text-[#5b2fd0] decoration-[#b49cff] decoration-dotted underline-offset-4 hover:underline" lang="en" title="Ouvir">
            {s.text}
          </button>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  )
}

/** Lousa da teoria: regra, exemplos e o cuidado. */
function QuadroCard({ q }: { q: Quadro }) {
  return (
    <div className="en-rise mt-2 overflow-hidden rounded-2xl border-[6px] border-[#8a5a2b] bg-[#123d36] p-3.5 text-[#e8fff9] shadow-[0_12px_22px_-14px_rgba(0,0,0,.6)]">
      <div className="font-display text-[17px] font-extrabold text-[#ffd34d]">{q.titulo}</div>
      <ul className="mt-1.5 space-y-1 text-[14px] leading-snug">
        {q.regra.map((r) => (
          <li key={r} className="flex gap-1.5">
            <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#9ff3df]" />
            <span>
              <LessonText text={r} onSay={(t) => void t} plain />
            </span>
          </li>
        ))}
      </ul>
      {!!q.exemplos.length && (
        <div className="mt-2.5 space-y-1.5 border-t border-dashed border-white/20 pt-2.5">
          {q.exemplos.map((x) => (
            <div key={x.en} className="flex items-center gap-2">
              <ListenButton text={x.en} small className="!h-7 !w-7 !bg-white/10 !text-[#9ff3df]" />
              <span className="min-w-0 text-[14.5px]">
                <b lang="en">{x.en}</b>
                {x.pt && <span className="text-white/60"> · {x.pt}</span>}
              </span>
            </div>
          ))}
        </div>
      )}
      {q.atencao && (
        <div className="mt-2.5 flex gap-1.5 rounded-xl bg-[#ffd34d]/15 px-2.5 py-2 text-[13.5px] text-[#ffe9a3]">
          <Lightbulb size={16} className="mt-0.5 shrink-0" />
          <span>
            <LessonText text={q.atencao} onSay={(t) => void t} plain />
          </span>
        </div>
      )}
    </div>
  )
}

/** Em que parte da aula está. */
function Steps({ at }: { at: Etapa }) {
  const i = ETAPAS.findIndex((e) => e.id === at)
  return (
    <div className="mb-3 flex items-center gap-1">
      {ETAPAS.map((e, k) => (
        <div key={e.id} className="min-w-0 flex-1">
          <div className="h-1.5 rounded-full transition-colors" style={{ background: k < i ? '#5eead4' : k === i ? '#0f766e' : '#e5e7eb' }} />
          <div className={`mt-1 truncate text-[10.5px] font-extrabold tracking-wide uppercase ${k === i ? 'text-[#0f766e]' : 'text-slate-400'}`}>{e.label}</div>
        </div>
      ))}
    </div>
  )
}

/** Antes de começar: ele escolhe o tema ou deixa a Mendi escolher pela ficha. */
function TopicPick({ level, onGo, saved, onResume, combinado }: { level: number; onGo: (tema: string) => void; saved: SavedLesson | null; onResume: () => void; combinado?: string }) {
  const ficha = useFicha()
  const [txt, setTxt] = useState('')
  const g = fichaGroups(ficha)
  const need = [...g.fraco, ...g.escorregando].filter((r) => !r.k.startsWith('som:') && r.k !== 't:outro' && r.k !== 't:vocabulario').slice(0, 4)
  // pontos do nível dele (não só os do começo da lista)
  const gram = GRAMMAR.filter((x) => x.min <= level + 0.5 && x.max >= level - 1).slice(-8)
  const chip = (label: string, tone: 'need' | 'base', key: string) => (
    <button key={key} onClick={() => (playSfx('pop'), onGo(label))} className={`act-btn rounded-xl border-2 px-3 py-1.5 text-[13.5px] font-bold transition ${tone === 'need' ? 'border-[#fecaca] bg-[#fff5f5] text-[#b42318] hover:border-[#f87171]' : 'border-[#c9f0e8] bg-white text-[#0f766e] hover:border-[#14b8a6]'}`}>
      {label}
    </button>
  )
  return (
    <div className="en-rise">
      <div className="flex items-center gap-3">
        <Capybara pose="estudando" size={64} />
        <div className="min-w-0">
          <div className="font-display text-lg font-extrabold">Qual é a aula de hoje?</div>
          <p className="text-[13.5px] text-muted">Teoria no quadro, checagem, prática que vai complicando e desafio final.</p>
        </div>
      </div>
      {saved && (
        <button onClick={() => (playSfx('whoosh'), onResume())} className="act-btn mt-4 flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left font-display font-bold text-white" style={{ background: 'linear-gradient(145deg, #9b6bff, #6a3fd6)', boxShadow: '0 12px 22px -12px #6a3fd6' }}>
          <RotateCcw size={20} className="act-ic act-spin shrink-0" />
          <span className="min-w-0 flex-1 leading-tight">
            Continuar a aula
            <span className="block truncate text-[12px] font-semibold text-white/80">{saved.goal || saved.tema || 'de antes'}</span>
          </span>
          <ArrowRight size={18} className="act-ic act-go shrink-0" />
        </button>
      )}
      {combinado && (
        <button onClick={() => (playSfx('whoosh'), onGo(combinado))} className="act-btn mt-3 flex w-full items-center gap-3 rounded-2xl border-2 border-[#99e6d8] bg-[#effcf9] px-4 py-2.5 text-left font-display font-bold text-[#0f766e]">
          <BookOpen size={18} className="shrink-0" />
          <span className="min-w-0 flex-1 leading-tight">
            Combinado da aula passada
            <span className="block truncate text-[12.5px] font-semibold text-[#0f766e]/80">{combinado}</span>
          </span>
          <ArrowRight size={16} className="act-ic act-go shrink-0" />
        </button>
      )}
      <button onClick={() => (playSfx('whoosh'), onGo(''))} className="act-btn mt-3 flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left font-display font-bold text-white" style={{ background: `linear-gradient(145deg, ${TEAL[0]}, ${TEAL[1]})`, boxShadow: `0 12px 22px -12px ${TEAL[1]}` }}>
        <Wand2 size={20} className="act-ic act-wiggle shrink-0" />
        <span className="min-w-0 flex-1 leading-tight">
          A Mendi escolhe
          <span className="block text-[12px] font-semibold text-white/80">pelo que você mais erra e pelo que está escorregando</span>
        </span>
        <ArrowRight size={18} className="act-ic act-go shrink-0" />
      </button>
      {!!need.length && (
        <div className="mt-4">
          <div className="text-[11px] font-extrabold tracking-wider text-[#b42318] uppercase">Sua ficha pede</div>
          <div className="mt-1.5 flex flex-wrap gap-2">{need.map((r) => chip(r.l, 'need', r.k))}</div>
        </div>
      )}
      <div className="mt-4">
        <div className="text-[11px] font-extrabold tracking-wider text-[#0f766e] uppercase">Gramática</div>
        <div className="mt-1.5 flex flex-wrap gap-2">{gram.map((x) => chip(x.title, 'base', x.id))}</div>
      </div>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (txt.trim()) onGo(txt.trim())
        }}
      >
        <input value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Ou escreva o tema (ex.: a e an, phrasal verbs…)" className="min-w-0 flex-1 rounded-xl border-2 border-line bg-white px-3 py-2 text-[14px] outline-none focus:border-[#14b8a6]" />
        <button type="submit" disabled={!txt.trim()} className="act-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-[13.5px] font-bold text-white disabled:opacity-50" style={{ background: 'linear-gradient(145deg, #9b6bff, #6a3fd6)', boxShadow: '0 10px 18px -10px #6a3fd6' }}>
          Dar aula <ArrowRight size={15} className="act-ic act-go" />
        </button>
      </form>
    </div>
  )
}

/** Cartão do desafio dentro da conversa. */
function TaskCard({ t, onPick, locked, onSay, seed }: { t: TeacherTask; onPick: (opt: string) => void; locked: boolean; onSay: (t: string) => void; seed: number }) {
  const opts = useMemo(() => shuffleOpts(t.opcoes ?? [], seed), [t.opcoes, seed])
  const label = { repetir: 'Repita em voz alta', traduzir: 'Diga em inglês', completar: 'Complete', responder: 'Responda', escolher: 'Escolha a certa' }[t.tipo]
  return (
    <div className="en-rise mt-2 rounded-2xl border-2 border-[#99e6d8] bg-[#effcf9] p-3">
      <div className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-[#0f766e] uppercase">
        <Sparkles size={13} /> Desafio · {label}
      </div>
      <p className="mt-1 text-[14px] font-semibold text-slate-700">{t.pedido}</p>
      {t.tipo === 'repetir' && (
        <div className="mt-2 flex items-center gap-2 rounded-xl bg-white px-3 py-2">
          <span className="min-w-0 flex-1 text-[16px] font-bold text-ink" lang="en">
            {t.en}
          </span>
          <ListenButton text={t.en} small />
          <ListenButton text={t.en} small slow />
        </div>
      )}
      {(t.tipo === 'traduzir' || t.tipo === 'responder') && t.pt && (
        <div className="mt-2 rounded-xl bg-white px-3 py-2 text-[16px] font-bold text-ink">
          <LessonText text={t.pt} onSay={onSay} />
        </div>
      )}
      {t.tipo === 'completar' && t.lacuna && (
        <div className="mt-2 flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-[16px] font-bold text-ink" lang="en">
          <span className="min-w-0 flex-1">
            {t.lacuna.split(/_{2,}/).map((part, i, a) => (
              <span key={i}>
                {part}
                {i < a.length - 1 && <span className="mx-1 inline-block w-14 border-b-[3px] border-dashed border-[#14b8a6] align-baseline" />}
              </span>
            ))}
          </span>
        </div>
      )}
      {t.tipo === 'escolher' && t.opcoes && (
        <div className="mt-2 grid gap-1.5">
          {opts.map((o) => (
            <button key={o} disabled={locked} onClick={() => onPick(o)} className="act-btn rounded-xl border-2 border-[#c9f0e8] bg-white px-3 py-2 text-left text-[15px] font-semibold text-ink transition hover:border-[#14b8a6] disabled:opacity-50" lang="en">
              {o}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function EnglishLesson({ level, foco, onClose, immersion = false }: { level: number; foco: Foco; onClose: () => void; immersion?: boolean }) {
  const sp = useSpeaker()
  const note = useKV<TeacherNote | null>(TEACHER_KEY, null)
  const ficha = useFicha()
  const [saved] = useState(loadSaved)
  const [tema, setTema] = useState<string | null>(null)
  const [etapa, setEtapa] = useState<Etapa>('teoria')
  const etapaRef = useRef<Etapa>('teoria')
  const [msgs, setMsgs] = useState<Shown[]>([])
  const [goal, setGoal] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [voice, setVoice] = useState(true)
  const [ask, setAsk] = useState(false)
  const [hint, setHint] = useState(-1)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [limit, setLimit] = useState(LESSON_MIN)
  const [phase, setPhase] = useState<'aula' | 'fechando' | 'fim'>('aula')
  const [sum, setSum] = useState<LessonSummary | null>(null)
  // tempo da aula = só com ele presente (mexendo, aba aberta); parado ou fora, o relógio para
  const active = useRef(0)
  const [, setTick] = useState(0)
  const verdicts = useRef<Verdict[]>([])
  const levelV = useRef<Verdict[]>([])
  const streak = useRef({ ok: 0, bad: 0 })
  const attempts = useRef(0)
  const okN = useRef(0)
  const sending = useRef(false)
  const list = useRef<HTMLDivElement>(null)
  const lastEl = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const retry = useRef<(() => void) | null>(null)
  const ended = useRef(false)
  const minutes = active.current / 60

  useEffect(() => {
    const t = window.setInterval(() => {
      if (tema !== null && phase === 'aula' && isPresent()) active.current += 1
      setTick((x) => x + 1)
    }, 1000)
    return () => window.clearInterval(t)
  }, [tema, phase])
  useEffect(() => {
    // celular: a página rola até o começo da fala nova; computador: a conversa rola por dentro
    if (window.innerWidth < 640) lastEl.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    else list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' })
  }, [msgs.length, busy])

  // Guarda a aula a cada fala: F5 ou fechar sem querer não perde nada
  useEffect(() => {
    if (tema === null || !msgs.length || phase === 'fim') return
    const x: SavedLesson = { d: toISODate(new Date()), at: Date.now(), tema, msgs: msgs.slice(-40), goal, etapa, active: active.current, verdicts: verdicts.current, levelV: levelV.current, attempts: attempts.current, okN: okN.current, limit }
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(x))
    } catch {
      /* sem espaço: segue sem salvar */
    }
  }, [msgs, goal, etapa, limit, tema, phase])

  // Voz: lê a fala em pedaços, cada um no seu idioma (português com voz em português)
  const spRef = useRef(sp)
  spRef.current = sp
  const voiceRef = useRef(voice)
  voiceRef.current = voice
  const speakGen = useRef(0)
  const speakAll = async (text: string) => {
    const s = spRef.current
    if (!s || !voiceRef.current) return
    const gen = ++speakGen.current
    for (const part of voiceParts(text)) {
      if (gen !== speakGen.current || !voiceRef.current) return
      await s.speak(part.text, { lang: part.lang }).catch(() => undefined)
    }
  }
  const sayEn = (t: string) => {
    speakGen.current++
    spRef.current?.speak(t).catch(() => undefined)
  }
  useEffect(() => () => {
    speakGen.current++
    spRef.current?.stop()
  }, [])

  const current = [...msgs].reverse().find((m) => m.who === 'mendi')?.tarefa ?? null
  const openTask = msgs.at(-1)?.who === 'mendi' ? current : null
  const hintOn = hint === msgs.length

  const finish = async (s: LessonSummary | undefined) => {
    if (ended.current) return
    ended.current = true
    setPhase('fim')
    setSum(s ?? null)
    try {
      localStorage.removeItem(SAVE_KEY)
    } catch {
      /* nada */
    }
    const today = toISODate(new Date())
    const seconds = Math.min(3600, active.current)
    // vale o treino do dia só com tentativas de verdade, acertos e tempo presente (v180)
    const counts = attempts.current >= LESSON_MIN_TASKS && okN.current >= LESSON_MIN_OK && seconds >= LESSON_MIN_ACTIVE
    void logEnglish('aula', { seconds, items: counts ? 1 : 0, correct: okN.current })
    void markDoor('aula', verdicts.current.length ? okN.current / verdicts.current.length : 0.5)
    // aula vazia não vira "aula dada" no caderno da professora
    if (attempts.current >= 2) void setKV(TEACHER_KEY, updateNote(await getKV<TeacherNote | null>(TEACHER_KEY, null), s, goal, today))
    if (attempts.current >= 2) for (const f of s?.frases ?? []) void addPhrase({ pt: f.pt, en: f.en, source: 'aula' })
    // o nível anda só pela prática e pelo desafio final (repetir e checagem fácil não contam)
    if (levelV.current.length >= 2) void saveEnglishLevel(nextLevel(level, levelV.current))
    playSfx(counts ? 'big' : 'pop')
    if (counts)
      window.setTimeout(() => {
        const [x, y] = centerOf(box.current)
        confetti(x, y, 70, ['#14b8a6', '#ffd34d', '#ffffff', '#6a3fd6'])
      }, 150)
  }

  const setVerdict = (v: Verdict, tipo: TeacherTask['tipo'] | undefined, at?: { vi?: number; lvi?: number }) => {
    const ok = v === 'ok' || v === 'quase'
    let vi = at?.vi
    let lvi = at?.lvi
    if (vi !== undefined) {
      const was = verdicts.current[vi]
      if ((was === 'ok' || was === 'quase') !== ok) okN.current += ok ? 1 : -1
      verdicts.current[vi] = v
    } else {
      vi = verdicts.current.push(v) - 1
      if (ok) okN.current++
    }
    const counts = tipo !== 'repetir' && (etapaRef.current === 'pratica' || etapaRef.current === 'desafio')
    if (lvi !== undefined) levelV.current[lvi] = v
    else if (counts) lvi = levelV.current.push(v) - 1
    streak.current = v === 'errou' ? { ok: 0, bad: streak.current.bad + 1 } : { ok: streak.current.ok + 1, bad: 0 }
    return { vi, lvi }
  }
  const markPoint = (t: { ponto?: string; tipoErro?: string }, ok: boolean, ex?: string) => {
    const marks = []
    if (t.ponto) marks.push({ k: lessonKey(t.ponto), l: t.ponto, ok, ...(ex ? { ex } : {}) })
    // acerto também conta no tipo de erro (antes o tipo só recebia erro); o erro entra aqui uma vez só
    if (t.tipoErro) marks.push({ k: tipoKey(t.tipoErro), l: tipoLabel(t.tipoErro), ok })
    if (marks.length) void markFicha(marks)
  }

  const turn = async (history: Shown[], wrapUp = false) => {
    setBusy(true)
    setError('')
    retry.current = () => void turn(history, wrapUp)
    try {
      const ai = await needAI()
      const errors = await weekEnglishErrors().catch(() => [])
      const raw = await ai.json<unknown>(
        teacherPrompt({ level, foco, note, errors, history, goal, ficha, tema: tema || undefined, etapa: etapaRef.current, minutes: active.current / 60, tasksDone: attempts.current, wrapUp, streakOk: streak.current.ok, streakBad: streak.current.bad, immersion }),
        { fresh: true, tier: 'default' },
      )
      const o = parseTurn(raw)
      if (!o.fala) throw new Error('vazio')
      if (o.objetivo && !goal) setGoal(o.objetivo)
      // A professora julga a última resposta: a nota dela vale mais que a conferência automática
      const lastMe = history.at(-1) as Shown | undefined
      const prevTask = [...history].reverse().find((m) => m.who === 'mendi')?.tarefa
      if (lastMe?.who === 'eu' && lastMe.task) {
        const local = lastMe.task.local
        const av = o.avaliacao
        const canFlip = local === 'duvida' || (local === 'errou' && lastMe.task.tipo !== 'escolher')
        let patch: Partial<Shown> | null = null
        if (av && canFlip) {
          const v: Verdict = av === 'ok' && lastMe.task.dica ? 'quase' : av
          const at = setVerdict(v, lastMe.task.tipo, local === 'duvida' ? undefined : { vi: lastMe.vi, lvi: lastMe.lvi })
          const fix = v === 'ok' ? undefined : o.erro?.para || lastMe.task.certo || undefined
          patch = { mark: v, fix, ...at }
          if (prevTask) markPoint(prevTask, v === 'ok', v === 'ok' ? undefined : `${lastMe.text.slice(0, 70)} → ${(fix ?? '').slice(0, 70)}`)
          if (v === 'ok') void fichaHits([{ en: lastMe.task.certo || lastMe.text, ...(lastMe.task.pt ? { pt: lastMe.task.pt } : {}), s: 'aula' }])
        } else if (local === 'duvida') patch = { mark: 'sem' }
        if (patch) setMsgs((m) => m.map((x, i) => (i === m.length - 1 && x.who === 'eu' ? { ...x, ...patch } : x)))
      }
      if (o.etapa) {
        etapaRef.current = o.etapa
        setEtapa(o.etapa)
      }
      if (o.erro && lastMe?.task && !isJunk(o.erro.de, o.erro.para)) void noteErrors([{ ...o.erro, tipo: o.erro.tipo, ...(lastMe.task.pt ? { pt: lastMe.task.pt } : {}) }], [], new Date(), { ficha: false })
      const msg: Shown = { who: 'mendi', text: o.fala, tarefa: o.tarefa, etapa: o.etapa ?? etapaRef.current, ...(o.quadro ? { quadro: o.quadro } : {}) }
      setMsgs((m) => [...m, msg])
      retry.current = null
      void speakAll(o.fala)
      if (o.fim || wrapUp) {
        setPhase('fechando')
        void finish(o.resumo)
      }
    } catch (e) {
      setError(aiMsg(e))
    } finally {
      setBusy(false)
      sending.current = false
    }
  }

  const opened = useRef(false)
  const lessonNo = useRef(1)
  useEffect(() => {
    if (opened.current || note === undefined || ficha === undefined || tema === null) return
    opened.current = true
    lessonNo.current = (note?.lessons ?? 0) + 1
    if (!msgs.length) void turn([])
  }, [note, ficha, tema]) // eslint-disable-line react-hooks/exhaustive-deps

  const resume = () => {
    if (!saved) return
    active.current = saved.active
    verdicts.current = saved.verdicts
    levelV.current = saved.levelV
    attempts.current = saved.attempts
    okN.current = saved.okN
    etapaRef.current = saved.etapa
    setEtapa(saved.etapa)
    setGoal(saved.goal)
    setLimit(saved.limit)
    setMsgs(saved.msgs)
    setTema(saved.tema)
    // parou esperando a Mendi: pede a fala dela de novo
    if (saved.msgs.at(-1)?.who === 'eu') window.setTimeout(() => void turn(saved.msgs), 50)
  }

  /** Manda uma fala dele (resposta ao desafio ou pergunta). */
  const send = (text: string, asQuestion = false, spoken = false) => {
    if (sending.current || busy || phase !== 'aula' || msgs.at(-1)?.who === 'eu') return
    sending.current = true
    speakGen.current++
    sp?.stop()
    // "como assim?" na caixa do desafio é pergunta, não resposta errada
    const isQ = asQuestion || (!!openTask && openTask.tipo !== 'escolher' && looksQuestion(text))
    const t = !isQ ? openTask : null
    let me: Shown = { who: 'eu', text }
    if (t) {
      let local = checkTask(t, text, !spoken)
      const junk = !!t.en && isJunk(text, t.tipo === 'completar' && t.lacuna ? t.lacuna.replace(/_{2,}/, t.en) : t.en) && local !== 'ok'
      if (junk) local = 'errou'
      const certo = t.tipo === 'completar' && t.lacuna && t.en ? t.lacuna.replace(/_{2,}/, t.en) : t.en
      me = { ...me, task: { tipo: t.tipo, certo, local, ...(t.ponto ? { ponto: t.ponto } : {}), ...(t.pt ? { pt: t.pt } : {}), ...(hintOn ? { dica: true } : {}) }, mark: local }
      // resposta sem nada a ver (lixo, só "a") não conta como tentativa
      if (!junk) attempts.current++
      if (local !== 'duvida') {
        const v: Verdict = local === 'ok' ? (hintOn ? 'quase' : 'ok') : 'errou'
        Object.assign(me, setVerdict(v, t.tipo), { mark: v, ...(v === 'errou' && certo ? { fix: certo } : {}) })
        if (!junk) markPoint(t, v === 'ok', v === 'errou' ? `${text.slice(0, 70)} → ${certo.slice(0, 70)}` : undefined)
        if (v === 'ok' && t.tipo !== 'repetir') void fichaHits([{ en: certo || text, ...(t.pt ? { pt: t.pt } : {}), s: 'aula' }])
      }
      playSfx(local === 'ok' ? 'ok' : local === 'errou' ? 'bad' : 'pop')
    } else playSfx('pop')
    const history = [...msgs, me]
    setMsgs(history)
    setAsk(false)
    setHint(-1)
    void turn(history)
  }
  const quick = (text: string) => {
    if (sending.current || busy || phase !== 'aula') return
    sending.current = true
    const history = [...msgs, { who: 'eu' as const, text }]
    setMsgs(history)
    playSfx('pop')
    void turn(history)
  }
  const endNow = () => {
    if (busy || sending.current) return
    // 2 toques: o primeiro só pergunta (confirm() do navegador não abre dentro do app)
    if (!confirmEnd) {
      setConfirmEnd(true)
      window.setTimeout(() => setConfirmEnd(false), 4000)
      return
    }
    sending.current = true
    setPhase('fechando')
    void turn([...msgs, { who: 'eu', text: '(O aluno pediu para encerrar a aula agora.)' }], true)
  }

  const shownMsgs = useMemo(() => msgs.filter((m) => !(m.who === 'eu' && m.text.startsWith('(O aluno'))), [msgs])
  const lastMendi = msgs.map((m) => m.who).lastIndexOf('mendi')
  const left = Math.max(0, limit - minutes)
  const mmss = (m: number) => `${Math.floor(m)}:${String(Math.floor((m % 1) * 60)).padStart(2, '0')}`
  const tone = (from: string, to: string) => ({ background: `linear-gradient(145deg, ${from}, ${to})`, boxShadow: `0 10px 18px -10px ${to}` })
  const qb = 'act-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-display text-[13px] font-bold text-white disabled:opacity-60'

  const valid = attempts.current >= LESSON_MIN_TASKS && okN.current >= LESSON_MIN_OK && Math.min(3600, active.current) >= LESSON_MIN_ACTIVE
  const missing = [
    attempts.current < LESSON_MIN_TASKS && `mais ${LESSON_MIN_TASKS - attempts.current} ${LESSON_MIN_TASKS - attempts.current === 1 ? 'desafio' : 'desafios'}`,
    okN.current < LESSON_MIN_OK && `acertar ${LESSON_MIN_OK - okN.current} ${LESSON_MIN_OK - okN.current === 1 ? 'desafio' : 'desafios'}`,
    active.current < LESSON_MIN_ACTIVE && `${Math.ceil((LESSON_MIN_ACTIVE - active.current) / 60)} min de aula`,
  ]
    .filter(Boolean)
    .join(', ')

  if (tema === null)
    return (
      <TopicPick
        level={level}
        saved={saved}
        onResume={resume}
        combinado={note?.next}
        onGo={(t) => {
          active.current = 0
          setTema(t)
        }}
      />
    )

  return (
    <div ref={box}>
      {/* Etapas e relógio grudam no topo no celular */}
      <div className="sticky top-[57px] z-10 -mx-4 bg-white/95 px-4 pt-2 pb-1 backdrop-blur sm:static sm:mx-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        {phase === 'aula' && <Steps at={etapa} />}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-[#e6faf6] px-3 py-1 text-[13px] font-bold text-[#0f766e]">
            <GraduationCap size={14} className="shrink-0" /> <span className="truncate">{goal || 'Preparando a aula…'}</span>
          </span>
          {lessonNo.current > 1 && <span className="rounded-full bg-[#f1f3f8] px-2.5 py-1 text-[11.5px] font-bold text-slate-500">Aula {lessonNo.current}</span>}
          <span className={`ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-extrabold tabular-nums ${left < 2 ? 'bg-[#fff4e5] text-[#b45309]' : 'bg-[#f1f3f8] text-slate-600'}`} title="Tempo de aula (para quando você sai ou fica parado)">
            <Clock size={13} /> {phase === 'aula' ? mmss(left) : 'fim'}
          </span>
          {sp && (
            <button onClick={() => (setVoice((v) => !v), speakGen.current++, sp.stop())} aria-pressed={voice} className={`grid h-8 w-8 place-items-center rounded-full transition hover:scale-110 ${voice ? 'bg-[#e6faf6] text-[#0f766e]' : 'bg-[#f1f2f5] text-slate-400'}`} aria-label={voice ? 'Voz ligada' : 'Voz desligada'} title={voice ? 'Voz ligada' : 'Voz desligada'}>
              {voice ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>
          )}
        </div>
      </div>

      {/* Conversa: no celular a página rola; no computador, a caixa */}
      <div ref={list} className="min-h-[260px] space-y-3 rounded-2xl bg-[#f7fbfa] p-3 sm:max-h-[56vh] sm:overflow-y-auto sm:p-4">
        {shownMsgs.map((m, i) =>
          m.who === 'mendi' ? (
            <div key={i} ref={i === shownMsgs.length - 1 ? lastEl : undefined} className="en-rise scroll-mt-48">
              <div className="flex items-end gap-2">
                <span className="shrink-0">
                  <Capybara pose="estudando" size={44} />
                </span>
                <div className="max-w-[86%] min-w-0">
                  <div className="rounded-2xl rounded-bl-md border border-line bg-white px-3.5 py-2.5 text-[15px] leading-relaxed shadow-[0_6px_14px_-12px_rgba(16,24,40,.5)]">
                    <LessonText text={m.text} onSay={sayEn} />
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 px-1">
                    <button onClick={() => void speakAll(m.text)} className="grid h-7 w-7 place-items-center rounded-full bg-[#e6faf6] text-[#0f766e] transition hover:scale-110" aria-label="Ouvir de novo" title="Ouvir de novo">
                      <Volume2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
              {m.quadro && <QuadroCard q={m.quadro} />}
              {m.tarefa && (
                <div className="sm:ml-[52px]">
                  <TaskCard t={m.tarefa} seed={i + 1} onSay={sayEn} locked={busy || msgs.indexOf(m) !== lastMendi || msgs.at(-1)?.who === 'eu'} onPick={(o) => send(o)} />
                </div>
              )}
            </div>
          ) : (
            <div key={i} ref={i === shownMsgs.length - 1 ? lastEl : undefined} className="en-rise scroll-mt-48">
              <div className="flex items-center justify-end gap-2">
                {m.mark && m.mark !== 'duvida' && (
                  <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-white ${m.mark === 'ok' ? 'bg-[#16a34a]' : m.mark === 'quase' ? 'bg-[#f59e0b]' : m.mark === 'errou' ? 'bg-[#e11d48]' : 'bg-slate-300'}`} title={m.mark === 'ok' ? 'Certo' : m.mark === 'quase' ? 'Quase' : m.mark === 'errou' ? 'Errado' : 'Sem nota'}>
                    {m.mark === 'ok' ? <Check size={14} strokeWidth={3.5} /> : m.mark === 'quase' ? <span className="text-[13px] font-extrabold">~</span> : m.mark === 'errou' ? <X size={14} strokeWidth={3.5} /> : <span className="text-[13px] font-extrabold">–</span>}
                  </span>
                )}
                {m.mark === 'duvida' && busy && i === shownMsgs.length - 1 && <span className="text-[11px] font-bold text-slate-400">a Mendi confere…</span>}
                <div className="max-w-[82%] rounded-2xl rounded-br-md px-3.5 py-2.5 text-[15px] leading-snug text-white shadow-[0_8px_16px_-12px_#0f766e]" style={{ background: `linear-gradient(145deg, ${TEAL[0]}, ${TEAL[1]})` }}>
                  {m.text}
                </div>
              </div>
              {m.fix && (m.mark === 'errou' || m.mark === 'quase') && (
                <div className={`en-rise mt-1.5 ml-auto flex max-w-[92%] items-center gap-2 rounded-2xl px-3 py-2 ${m.mark === 'errou' ? 'bg-[#fff1f3]' : 'bg-[#fff7e6]'}`}>
                  <DiffLine from={m.text} to={m.fix} className="min-w-0 flex-1 text-[15px] font-bold" />
                  <ListenButton text={m.fix} small />
                </div>
              )}
            </div>
          ),
        )}
        {busy && (
          <div className="flex items-end gap-2">
            <Capybara pose="pensando" size={44} />
            <div className="rounded-2xl rounded-bl-md border border-line bg-white px-4 py-3">
              <svg width="34" height="10" viewBox="0 0 34 10" className="cl-dots" aria-label="Pensando">
                <circle cx="5" cy="5" r="3.4" fill="#14b8a6" />
                <circle cx="17" cy="5" r="3.4" fill="#14b8a6" style={{ animationDelay: '.15s' }} />
                <circle cx="29" cy="5" r="3.4" fill="#14b8a6" style={{ animationDelay: '.3s' }} />
              </svg>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-rose-700">{error}</p>
          <EnBtn tone="cinza" onClick={() => retry.current?.()}>
            <RotateCcw size={15} /> Tentar de novo
          </EnBtn>
        </div>
      )}

      {/* Acabou o tempo: ele escolhe (antes a próxima resposta fechava a aula mesmo errada) */}
      {phase === 'aula' && left <= 0 && !busy && msgs.length > 0 && (
        <div className="en-rise mt-3 flex flex-wrap items-center gap-2 rounded-2xl border-2 border-[#fde2b5] bg-[#fff7e6] p-3">
          <Clock size={18} className="shrink-0 text-[#b45309]" />
          <span className="min-w-0 flex-1 text-[14px] font-bold text-[#8a4b08]">Deu o tempo da aula.</span>
          <button onClick={() => setLimit((l) => Math.max(l, minutes) + EXTRA_MIN)} className={qb} style={tone(TEAL[0], TEAL[1])}>
            <Plus size={15} className="act-ic act-plus" /> Mais {EXTRA_MIN} min
          </button>
          <button onClick={() => (setConfirmEnd(true), endNow())} className={qb} style={tone('#ffb547', '#e8930b')}>
            <Check size={15} strokeWidth={3} className="act-ic act-wiggle" /> Fechar a aula
          </button>
        </div>
      )}

      {/* Vez dele */}
      {phase === 'aula' && msgs.length > 0 && (
        <div className="mt-3">
          {openTask && openTask.tipo !== 'escolher' && !ask ? (
            <SayIt key={`t${msgs.length}`} disabled={busy} onSubmit={(t, spoken) => send(t, false, spoken)} submitLabel="Responder" placeholder={openTask.tipo === 'completar' ? 'A palavra que falta…' : 'Fale ou escreva em inglês…'} />
          ) : !openTask || ask ? (
            <SayIt key={`q${msgs.length}`} disabled={busy} lang="pt-BR" onSubmit={(t) => send(t, true)} submitLabel="Mandar" placeholder="Pergunte ou responda (pode ser em português)…" />
          ) : null}
          {hintOn && openTask?.en && (
            <div className="en-rise mt-2 flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2">
              <Lightbulb size={16} className="shrink-0 text-amber-600" />
              <span className="font-display text-[17px] font-bold tracking-wide text-amber-900" lang="en">
                {taskHint(openTask.tipo === 'completar' ? openTask.en : openTask.en)}
              </span>
            </div>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            {!openTask && (
              <button onClick={() => quick('Entendi, pode seguir.')} disabled={busy} className={qb} style={tone('#22c55e', '#15803d')}>
                <Check size={15} strokeWidth={3} className="act-ic act-wiggle" /> Entendi, pode seguir
              </button>
            )}
            <button onClick={() => quick('Não entendi. Explica de outro jeito, mais simples?')} disabled={busy} className={qb} style={tone('#ffb547', '#e8930b')}>
              <HelpCircle size={15} className="act-ic act-wiggle" /> Não entendi
            </button>
            {openTask?.en && (openTask.tipo === 'traduzir' || openTask.tipo === 'completar') && !hintOn && (
              <button onClick={() => (playSfx('pop'), setHint(msgs.length))} disabled={busy} className={qb} style={tone('#fcd34d', '#d97706')}>
                <Lightbulb size={15} className="act-ic act-wiggle" /> Dica
              </button>
            )}
            {openTask && (
              <button onClick={() => setAsk((v) => !v)} disabled={busy} className={qb} style={tone('#9b6bff', '#6a3fd6')}>
                <MessageCircleQuestion size={15} className="act-ic act-wiggle" /> {ask ? 'Voltar ao desafio' : 'Perguntar'}
              </button>
            )}
            {openTask?.tipo === 'repetir' && (
              <button onClick={() => spRef.current?.speak(openTask.en, { slow: true }).catch(() => undefined)} className={qb} style={tone(TEAL[0], TEAL[1])}>
                <Snail size={15} className="act-ic act-wiggle" /> Devagar
              </button>
            )}
            {openTask && (
              <button onClick={() => quick('Pula esse, me dá outro desafio.')} disabled={busy} className={qb} style={tone('#94a3b8', '#5b6478')}>
                <SkipForward size={15} className="act-ic act-go" /> Pular
              </button>
            )}
            {msgs.length >= 3 && (
              <button onClick={endNow} disabled={busy} className={qb} style={confirmEnd ? tone('#fb7185', '#e11d48') : tone('#94a3b8', '#5b6478')}>
                <Check size={15} strokeWidth={3} /> {confirmEnd ? 'Toque de novo para encerrar' : 'Encerrar aula'}
              </button>
            )}
          </div>
        </div>
      )}
      {phase === 'fechando' && !sum && busy && (
        <div className="flex flex-col items-center py-4">
          <Spinner color={EN_COLOR} />
        </div>
      )}

      {/* Fim: o que aprendeu */}
      {phase === 'fim' && (
        <div className="en-rise mt-5 rounded-[22px] border-2 border-[#99e6d8] bg-white p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <Capybara pose={valid ? 'comemorando' : 'acenando'} size={72} />
            <div className="min-w-0">
              <div className="font-display text-xl font-extrabold">{attempts.current >= 2 ? 'Aula concluída!' : 'Aula encerrada'}</div>
              <p className="text-sm text-muted">
                {attempts.current} {attempts.current === 1 ? 'desafio' : 'desafios'} · {okN.current} {okN.current === 1 ? 'certo' : 'certos'} · {Math.max(1, Math.round(minutes))} min
                {valid ? ' · valeu o treino do dia' : ` · para valer o treino: ${missing}`}
              </p>
            </div>
          </div>
          {sum && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {!!sum.aprendeu.length && (
                <div className="rounded-2xl bg-[#effcf9] p-3">
                  <div className="text-[11px] font-extrabold tracking-wider text-[#0f766e] uppercase">Aprendeu</div>
                  <ul className="mt-1 space-y-1 text-[14px] text-slate-700">
                    {sum.aprendeu.map((x) => (
                      <li key={x} className="flex gap-1.5">
                        <Check size={15} className="mt-0.5 shrink-0 text-[#16a34a]" strokeWidth={3} /> {x}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {!!sum.revisar.length && (
                <div className="rounded-2xl bg-[#fff7e6] p-3">
                  <div className="text-[11px] font-extrabold tracking-wider text-[#b45309] uppercase">Ainda vamos treinar</div>
                  <ul className="mt-1 space-y-1 text-[14px] text-slate-700">
                    {sum.revisar.map((x) => (
                      <li key={x}>• {x}</li>
                    ))}
                  </ul>
                </div>
              )}
              {!!sum.frases.length && (
                <div className="rounded-2xl bg-[#f3eeff] p-3 sm:col-span-2">
                  <div className="text-[11px] font-extrabold tracking-wider text-[#6a3fd6] uppercase">Foram para o seu banco de frases</div>
                  <ul className="mt-1 space-y-1.5">
                    {sum.frases.map((f) => (
                      <li key={f.en} className="flex items-center gap-2 text-[14px]">
                        <ListenButton text={f.en} small className="!h-7 !w-7" />
                        <span className="min-w-0">
                          <b lang="en">{f.en}</b> <span className="text-muted">· {f.pt}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {sum.proxima && (
                <p className="flex items-center gap-1.5 text-[13.5px] font-semibold text-slate-600 sm:col-span-2">
                  <BookOpen size={15} className="text-[#0f766e]" /> Próxima aula: {sum.proxima}
                </p>
              )}
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <EnBtn onClick={onClose}>
              <Check size={17} strokeWidth={3} className="act-ic act-wiggle" /> Fechar
            </EnBtn>
          </div>
        </div>
      )}
    </div>
  )
}

/** Caderno da professora: o que ela anotou de você. */
export function TeacherNotebook() {
  const note = useKV<TeacherNote | null>(TEACHER_KEY, null)
  if (!note?.items.length) return null
  const weak = note.items.filter((i) => i.weak).slice(0, 4)
  const good = note.items.filter((i) => !i.weak).slice(0, 4)
  return (
    <div className="rounded-2xl bg-white/[.13] p-3 ring-1 ring-white/15">
      {note.next && <p className="text-[12.5px] font-bold">Combinado: {note.next}</p>}
      {!!weak.length && <p className="mt-1 truncate text-[12px] text-white/80">Treinando: {weak.map((i) => i.t).join(' · ')}</p>}
      {!!good.length && <p className="mt-0.5 truncate text-[12px] text-white/70">Já sabe: {good.map((i) => i.t).join(' · ')}</p>}
    </div>
  )
}

const FICHA_TONE = {
  fraco: { c: '#b42318', bg: '#fff5f5' },
  escorregando: { c: '#b45309', bg: '#fff7e6' },
  fixando: { c: '#1d4ed8', bg: '#eff4ff' },
  firme: { c: '#15803d', bg: '#effcf3' },
  novo: { c: '#475467', bg: '#f4f5f8' },
} as const

/** Ficha do aluno: o que ele acerta e erra, por ponto (a professora usa isso na aula). */
export function FichaCard({ onLesson }: { onLesson?: () => void }) {
  const ficha = useFicha()
  const g = fichaGroups(ficha)
  const cols = (['fraco', 'escorregando', 'fixando', 'firme', 'novo'] as const).filter((k) => g[k].length)
  const [open, setOpen] = useState<string | null>(null)
  return (
    <div className="rounded-[22px] border border-line bg-white p-5">
      <div className="flex items-center gap-2">
        <GraduationCap size={20} className="text-[#0f766e]" />
        <h3 className="font-display text-[17px] font-bold">Sua ficha</h3>
        <span className="text-[12px] font-semibold text-muted">acertos e erros por ponto</span>
        {onLesson && (
          <button onClick={onLesson} className="act-btn ml-auto inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-display text-[12.5px] font-bold text-white" style={{ background: `linear-gradient(145deg, ${TEAL[0]}, ${TEAL[1]})`, boxShadow: `0 10px 18px -10px ${TEAL[1]}` }}>
            Aula <ArrowRight size={14} className="act-ic act-go" />
          </button>
        )}
      </div>
      {!cols.length ? (
        <p className="mt-3 text-sm text-muted">Vai enchendo conforme você treina: cada acerto e erro entra aqui.</p>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {cols.map((k) => (
            <div key={k} className="rounded-2xl p-3" style={{ background: FICHA_TONE[k].bg }}>
              <div className="text-[11px] font-extrabold tracking-wider uppercase" style={{ color: FICHA_TONE[k].c }}>
                {STATUS_LABEL[k]}
              </div>
              <ul className="mt-1.5 space-y-1">
                {g[k].slice(0, 5).map((r) => (
                  <li key={r.k} className="text-[13.5px]">
                  <div className="flex items-center gap-2">
                    <button onClick={() => setOpen((o) => (o === r.k ? null : r.k))} disabled={!r.ex?.length} className="min-w-0 flex-1 truncate text-left font-semibold text-slate-700 enabled:hover:underline" aria-expanded={open === r.k}>
                      {r.l}
                      {!!r.ex?.length && <span className="ml-1 text-[11px] font-bold text-slate-400">{open === r.k ? '▴' : '▾'}</span>}
                    </button>
                    <span className="flex shrink-0 gap-0.5" aria-label={`${r.ok} de ${r.n}`}>
                      {r.h
                        .slice(-6)
                        .split('')
                        .map((c, i) => (
                          <span key={i} className="h-2.5 w-1.5 rounded-full" style={{ background: c === 'o' ? '#22c55e' : '#f43f5e' }} />
                        ))}
                    </span>
                    <span className="w-9 shrink-0 text-right text-[12px] font-bold text-slate-500 tabular-nums">{Math.round(r.rate * 100)}%</span>
                  </div>
                  {open === r.k && (
                    <ul className="en-rise mt-1 mb-1.5 space-y-0.5 rounded-xl bg-white/70 px-2.5 py-1.5 text-[12.5px] text-slate-600">
                      {r.ex!.map((x) => (
                        <li key={x}>{x}</li>
                      ))}
                    </ul>
                  )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
