import { useEffect, useRef, useState } from 'react'
import { ArrowRight, BookmarkPlus, Check, Lightbulb, Loader2, Mic, Plus, RotateCcw, Shuffle, Square } from 'lucide-react'
import type { EnKind, EnPhrase, EnSound } from '../db/types'
import { addPhrase, logEnglish, markDoor, noteErrors, noteWords, ratePhrase, recentWork } from '../db/english'
import { getVoice, VOICE_ERRORS, type VoiceEngine } from '../lib/voice'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { STUCK_GAP_MS, pickThemes, type Foco, TRANSLATE_SECONDS, bridgePrompt, cefrIndex, countWords, judgePrompt, localCheck, parseMisheard, parseSound, phraseRating, recallPrompt, speakPrompt, translatePrompt, wpmOf, type Misheard, type Verdict } from '../lib/english'
import { Capybara } from './Capybara'
import { Spinner, MicButton } from './Voice'
import { Btn, Card, Ring } from './ui'
import { EN_COLOR, EnBtn, ListenButton, MicBars, SayIt, aiMsg, needAI, strList } from './EnglishKit'
import { BridgeArt } from './EnglishArt'
import { HowItSounds, MisheardList, SaidLike, rememberSound } from './EnglishSound'

/* ---------------- Frases da tradução relâmpago ---------------- */

export interface TItem {
  pt: string
  en: string
  alts: string[]
  tip?: string
  sound?: EnSound
}

const SEEN_KEY = 'mendonca-en-vistas'
const seen = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')
  } catch {
    return []
  }
}

type RawItem = { pt?: unknown; en?: unknown; alts?: unknown; dica?: unknown; som?: unknown }
/** Lê as frases que a IA mandou (tradução, pedaços, erros). */
export function readItems(list: unknown, n: number): TItem[] {
  const items = (Array.isArray(list) ? (list as RawItem[]) : [])
    .map((f) => ({ pt: String(f?.pt ?? '').trim(), en: String(f?.en ?? '').trim(), alts: strList(f?.alts, 3), tip: String(f?.dica ?? '').trim() || undefined, sound: parseSound(f?.som) }))
    .filter((f) => f.pt && f.en)
    .slice(0, n)
  if (!items.length) throw new Error('vazio')
  for (const it of items) rememberSound(it.en, it.sound)
  return items
}

/** O que ele fez no Código/Banco, só quando o foco tem trabalho. */
export const workFor = (foco: Foco) => (foco === 'vida' ? Promise.resolve([] as string[]) : recentWork().catch(() => [] as string[]))

/** Pede à IA um lote de frases do nível, sobre a vida dele (e o trabalho, pelo foco). */
export async function fetchTranslations(level: number, n: number, foco: Foco = 'misto'): Promise<TItem[]> {
  const ai = await needAI()
  const work = await workFor(foco)
  const o = await ai.json<{ frases?: unknown }>(translatePrompt(level, n, pickThemes(foco), seen(), work), { fresh: true })
  const items = readItems(o?.frases, n)
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen(), ...items.map((i) => i.pt)].slice(-60)))
  } catch {
    /* ok */
  }
  return items
}

export const VERDICT: Record<Verdict, { label: string; color: string; bg: string }> = {
  ok: { label: 'Certo!', color: '#0f8a63', bg: '#eafaf3' },
  quase: { label: 'Quase', color: '#b45309', bg: '#fff7e6' },
  errou: { label: 'Assim fica', color: '#be123c', bg: '#fff1f3' },
  travou: { label: 'Assim fica', color: '#475569', bg: '#f4f5f8' },
}
export const SFX: Record<Verdict, 'ok' | 'pop' | 'bad' | 'skip'> = { ok: 'ok', quase: 'pop', errou: 'bad', travou: 'skip' }

export function Dots({ total, done, results }: { total: number; done: number; results: Verdict[] }) {
  return (
    <span className="flex items-center gap-1">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className="h-2 w-6 rounded-full transition-colors" style={{ background: i < done ? VERDICT[results[i]]?.color ?? EN_COLOR : i === done ? '#c9b8ff' : '#eceef3' }} />
      ))}
    </span>
  )
}

export interface Shown {
  verdict: Verdict
  answer: string
  natural: string
  points: string[]
  tip?: string
  sound?: EnSound
  misheard: Misheard[]
  phraseId?: string
}

export function ResultBox({ r, onNext, nextLabel = 'Próxima' }: { r: Shown; onNext: () => void; nextLabel?: string }) {
  const v = VERDICT[r.verdict]
  return (
    <div className="en-rise">
      <div className="rounded-2xl p-4" style={{ background: v.bg }}>
        <div className="mb-1.5 flex items-center gap-2 text-sm font-extrabold" style={{ color: v.color }}>
          {r.verdict === 'ok' && <Check size={16} strokeWidth={3} />} {v.label}
        </div>
        {r.answer && r.verdict !== 'ok' && <p className="mb-2 text-sm text-slate-500 line-through decoration-slate-300">{r.answer}</p>}
        <p className="font-display text-[19px] leading-snug font-bold text-ink">{r.natural}</p>
        {r.points.length > 0 && (
          <ul className="mt-2.5 space-y-1">
            {r.points.map((p, i) => (
              <li key={i} className="flex gap-2 text-sm text-slate-700">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: v.color }} />
                {p}
              </li>
            ))}
          </ul>
        )}
        {r.tip && (
          <p className="mt-2.5 flex items-start gap-1.5 text-[13px] font-semibold text-[#6a3fd6]">
            <Lightbulb size={15} className="mt-0.5 shrink-0" /> {r.tip}
          </p>
        )}
        <HowItSounds className="mt-3" text={r.natural} sound={r.sound} phraseId={r.phraseId} misheard={r.misheard} />
      </div>
      <EnBtn autoFocus className="mt-3" onClick={onNext}>
        {nextLabel} <ArrowRight size={17} className="act-ic act-go" />
      </EnBtn>
    </div>
  )
}

/* ---------------- Tradução relâmpago ---------------- */

/**
 * Tradução relâmpago (também usada pelos Pedaços prontos e pelo treino dos Erros da semana).
 * saveAll: guarda todas no banco (não só as erradas). kind: onde soma no registro do dia.
 */
export function TranslateDrill({ level, batch, refetch, onDone, saveAll, kind = 'traducao', seconds = TRANSLATE_SECONDS }: { level: number; batch: Promise<TItem[]>; refetch?: () => Promise<TItem[]>; onDone: (r: { verdicts: Verdict[]; seconds: number }) => void; saveAll?: 'pedaco' | 'erros'; kind?: EnKind; seconds?: number }) {
  const [items, setItems] = useState<TItem[] | null>(null)
  const [error, setError] = useState('')
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<'answer' | 'checking' | 'result'>('answer')
  const [shown, setShown] = useState<Shown | null>(null)
  const [verdicts, setVerdicts] = useState<Verdict[]>([])
  const [left, setLeft] = useState(seconds)
  const [retry, setRetry] = useState(0)
  const started = useRef(Date.now())
  const total = useRef(0)
  const hasInput = useRef(false)

  useEffect(() => {
    let alive = true
    setError('')
    ;(retry === 0 ? batch : (refetch ?? (() => fetchTranslations(level, 5)))())
      .then((it) => {
        if (!alive) return
        setItems(it)
        started.current = Date.now()
      })
      .catch((e) => alive && setError(aiMsg(e, 'Não consegui montar as frases agora.')))
    return () => {
      alive = false
    }
  }, [batch, retry, level]) // eslint-disable-line react-hooks/exhaustive-deps

  const finish = (v: Verdict, answer: string, natural: string, points: string[], extra: { sound?: EnSound; misheard?: Misheard[]; tipo?: unknown } = {}) => {
    const it = items![idx]
    const secs = Math.min(120, (Date.now() - started.current) / 1000)
    total.current += secs
    // a pronúncia é da frase mostrada: a do lote quando é a mesma, senão a que veio na correção
    const sound = extra.sound ?? (natural === it.en ? it.sound : undefined)
    setShown({ verdict: v, answer, natural, points, tip: v === 'ok' ? undefined : it.tip, sound, misheard: extra.misheard ?? [] })
    setVerdicts((vs) => [...vs, v])
    setPhase('result')
    playSfx(SFX[v])
    void logEnglish(kind, { seconds: secs, items: 1, correct: v === 'ok' ? 1 : 0, stuck: v === 'travou' ? 1 : 0 })
    if (v !== 'ok' || saveAll) void addPhrase({ pt: it.pt, en: natural, alts: [...new Set([it.en, ...it.alts])].filter((a) => a !== natural), tip: it.tip, say: sound, source: saveAll ?? 'traducao' })
    void noteErrors(v === 'quase' || v === 'errou' ? [{ de: answer, para: natural, porque: points[0], tipo: extra.tipo }] : [], extra.misheard)
  }

  const check = async (answer: string, spoken = false) => {
    const it = items![idx]
    setPhase('checking')
    const local = localCheck(answer, [it.en, ...it.alts])
    if (local === 'ok') return finish('ok', answer, it.en, [])
    try {
      const ai = await needAI()
      const o = await ai.json<{ veredito?: string; natural?: string; pontos?: unknown; som?: unknown; ouvido?: unknown; tipo?: unknown }>(judgePrompt(it.pt, it.en, answer, level, spoken), { tier: 'quick', fresh: true })
      const v: Verdict = o?.veredito === 'ok' ? 'ok' : o?.veredito === 'quase' ? 'quase' : 'errou'
      const natural = String(o?.natural || it.en).trim()
      finish(v, answer, natural, strList(o?.pontos, 2), { sound: parseSound(o?.som), misheard: parseMisheard(o?.ouvido), tipo: o?.tipo })
    } catch {
      finish(local === 'errou' ? 'errou' : 'quase', answer, it.en, [])
    }
  }

  // Cronômetro: acabou o tempo sem resposta = travou
  useEffect(() => {
    if (!items || phase !== 'answer') return
    setLeft(seconds)
    hasInput.current = false
    const t0 = Date.now()
    const t = window.setInterval(() => {
      const l = Math.max(0, seconds - Math.floor((Date.now() - t0) / 1000))
      setLeft(l)
      if (l === 0 && !hasInput.current) {
        window.clearInterval(t)
        finish('travou', '', items[idx].en, [])
      }
    }, 250)
    return () => window.clearInterval(t)
  }, [items, idx, phase]) // eslint-disable-line react-hooks/exhaustive-deps

  const next = () => {
    if (idx + 1 >= items!.length) return onDone({ verdicts, seconds: total.current })
    setIdx(idx + 1)
    setShown(null)
    setPhase('answer')
    started.current = Date.now()
  }

  if (error)
    return (
      <div className="py-6 text-center">
        <p className="mb-3 text-sm font-semibold text-rose-700">{error}</p>
        <EnBtn onClick={() => setRetry((r) => r + 1)}>
          <RotateCcw size={16} className="act-ic act-spin" /> Tentar de novo
        </EnBtn>
      </div>
    )
  if (!items)
    return (
      <div className="flex flex-col items-center py-8">
        <Capybara pose="pensando" size={96} />
        <div className="mt-2">
          <Spinner color={EN_COLOR} />
        </div>
      </div>
    )
  const it = items[idx]
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <Dots total={items.length} done={verdicts.length} results={verdicts} />
        {phase === 'answer' && <span className={`font-display text-sm font-bold tabular-nums ${left <= 10 ? 'text-rose-600' : 'text-muted'}`}>{left}s</span>}
      </div>
      {phase === 'answer' && (
        <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-[#eef0f4]">
          <div className="essential-motion h-full rounded-full transition-[width] duration-300 ease-linear" style={{ width: `${(left / seconds) * 100}%`, background: left <= 10 ? '#e11d48' : EN_COLOR }} />
        </div>
      )}
      <p className="mb-4 font-display text-[22px] leading-snug font-bold sm:text-[24px]">{it.pt}</p>
      {phase === 'result' && shown ? (
        <ResultBox r={shown} onNext={next} nextLabel={idx + 1 >= items.length ? 'Continuar' : 'Próxima'} />
      ) : (
        <SayIt key={idx} disabled={phase === 'checking'} onInput={(h) => (hasInput.current = h)} onSubmit={check} onSkip={() => finish('travou', '', it.en, [])} />
      )}
      {phase === 'checking' && (
        <p className="mt-2 flex items-center gap-2 text-sm text-muted">
          <Loader2 size={15} className="animate-spin" /> Conferindo…
        </p>
      )}
    </div>
  )
}

/* ---------------- Frases para lembrar (banco) ---------------- */

export function PhraseDrill({ phrases, onDone }: { phrases: EnPhrase[]; onDone: (r: { verdicts: Verdict[]; seconds: number }) => void }) {
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<'answer' | 'checking' | 'result'>('answer')
  const [shown, setShown] = useState<Shown | null>(null)
  const [verdicts, setVerdicts] = useState<Verdict[]>([])
  const started = useRef(Date.now())
  const total = useRef(0)
  const p = phrases[idx]

  const finish = (v: Verdict, answer: string, point?: string, misheard: Misheard[] = [], tipo?: unknown) => {
    const secs = Math.min(90, (Date.now() - started.current) / 1000)
    if (tipo !== undefined || misheard.length) void noteErrors(answer && (v === 'quase' || v === 'errou') && tipo ? [{ de: answer, para: p.en, porque: point, tipo }] : [], misheard)
    total.current += secs
    setShown({ verdict: v, answer, natural: p.en, points: point ? [point] : [], tip: v === 'ok' ? undefined : p.tip, sound: p.say, misheard, phraseId: p.say ? undefined : p.id })
    setVerdicts((vs) => [...vs, v])
    setPhase('result')
    playSfx(SFX[v])
    void ratePhrase(p.id, phraseRating(v, secs))
    void logEnglish('frases', { seconds: secs, items: 1, correct: v === 'ok' ? 1 : 0, stuck: v === 'travou' ? 1 : 0 })
  }
  const check = async (answer: string, spoken = false) => {
    setPhase('checking')
    const local = localCheck(answer, [p.en, ...(p.alts ?? [])])
    if (local !== 'duvida') return finish(local, answer)
    try {
      const ai = await needAI()
      const o = await ai.json<{ veredito?: string; ponto?: string; ouvido?: unknown; tipo?: unknown }>(recallPrompt(p.pt, p.en, answer, spoken), { tier: 'quick', fresh: true })
      finish(o?.veredito === 'ok' ? 'ok' : o?.veredito === 'quase' ? 'quase' : 'errou', answer, String(o?.ponto ?? '').trim() || undefined, parseMisheard(o?.ouvido), o?.tipo || undefined)
    } catch {
      finish('quase', answer)
    }
  }
  const next = () => {
    if (idx + 1 >= phrases.length) return onDone({ verdicts, seconds: total.current })
    setIdx(idx + 1)
    setShown(null)
    setPhase('answer')
    started.current = Date.now()
  }
  if (!p) return null
  return (
    <div>
      <div className="mb-4">
        <Dots total={phrases.length} done={verdicts.length} results={verdicts} />
      </div>
      <p className="mb-4 font-display text-[22px] leading-snug font-bold sm:text-[24px]">{p.pt}</p>
      {phase === 'result' && shown ? (
        <ResultBox r={shown} onNext={next} nextLabel={idx + 1 >= phrases.length ? 'Continuar' : 'Próxima'} />
      ) : (
        <SayIt key={idx} disabled={phase === 'checking'} onSubmit={check} onSkip={() => finish('travou', '')} />
      )}
      {phase === 'checking' && (
        <p className="mt-2 flex items-center gap-2 text-sm text-muted">
          <Loader2 size={15} className="animate-spin" /> Conferindo…
        </p>
      )}
    </div>
  )
}

/* ---------------- Fala de 1 minuto ---------------- */

export interface Spoken {
  text: string
  seconds: number
  stuck: number
  typed: boolean
}

/** Grava 1 minuto de fala (ou de escrita, sem microfone) e conta as travadas. */
export function SpeakRecorder({ theme, seconds = 60, onDone, onShuffle }: { theme: string; seconds?: number; onDone: (r: Spoken) => void; onShuffle?: () => void }) {
  const [engine, setEngine] = useState<VoiceEngine | null | undefined>(undefined)
  const [typed, setTyped] = useState(false)
  const [state, setState] = useState<'idle' | 'rec' | 'ending'>('idle')
  const [finals, setFinals] = useState('')
  const [partial, setPartial] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const [stuck, setStuck] = useState(0)
  const [msg, setMsg] = useState('')
  const [hearing, setHearing] = useState(false)
  const r = useRef({ start: 0, last: 0, gap: false, stuck: 0, finals: '', partial: '', done: false, typedText: '' })

  useEffect(() => {
    void getVoice().then((e) => {
      setEngine(e)
      if (!e) setTyped(true)
    })
  }, [])

  const end = () => {
    if (r.current.done) return
    r.current.done = true
    const text = typed ? r.current.typedText : `${r.current.finals} ${r.current.partial}`.trim()
    onDone({ text, seconds: Math.min(seconds, (Date.now() - r.current.start) / 1000), stuck: r.current.stuck, typed })
  }

  // relógio e travadas
  useEffect(() => {
    if (state !== 'rec') return
    const gapMs = typed ? STUCK_GAP_MS * 2 : STUCK_GAP_MS
    const t = window.setInterval(() => {
      const now = Date.now()
      const el = (now - r.current.start) / 1000
      setElapsed(el)
      setHearing(now - r.current.last < 1200)
      if (!r.current.gap && now - r.current.last > gapMs) {
        r.current.gap = true
        r.current.stuck++
        setStuck(r.current.stuck)
      }
      if (el >= seconds) {
        window.clearInterval(t)
        if (typed) end()
        else {
          setState('ending')
          engine?.stop()
        }
      }
    }, 200)
    return () => window.clearInterval(t)
  }, [state, typed]) // eslint-disable-line react-hooks/exhaustive-deps

  const begin = () => {
    const now = Date.now()
    r.current = { start: now, last: now, gap: false, stuck: 0, finals: '', partial: '', done: false, typedText: '' }
    setFinals('')
    setPartial('')
    setStuck(0)
    setElapsed(0)
    setMsg('')
    setState('rec')
  }
  const startVoice = () => {
    if (!engine) return
    begin()
    engine.start(
      {
        onPartial: (t) => {
          if (t && t !== r.current.partial) {
            r.current.last = Date.now()
            r.current.gap = false
          }
          r.current.partial = t
          setPartial(t)
        },
        onFinal: (t) => {
          if (!t) return
          r.current.finals = `${r.current.finals} ${t}`.trim()
          r.current.partial = ''
          r.current.last = Date.now()
          r.current.gap = false
          setFinals(r.current.finals)
          setPartial('')
        },
        onEnd: (reason) => {
          if (!r.current.finals && !r.current.partial && reason && VOICE_ERRORS[reason]) {
            setMsg(VOICE_ERRORS[reason])
            setState('idle')
            if (reason === 'not_granted' || reason === 'unavailable') setTyped(true)
            return
          }
          end()
        },
      },
      'en-US',
    )
  }

  const left = Math.max(0, Math.ceil(seconds - elapsed))
  const wc = countWords(`${finals} ${partial}`)
  // microfone vivo: anel pulsa e o contador pula a cada palavra nova
  const ring = (
    <div className="relative shrink-0">
      {state === 'rec' && wc > 0 && <span key={wc} className="mic-ping pointer-events-none absolute inset-1 rounded-full" />}
      <Ring value={state === 'idle' ? 1 : left / seconds} size={128} stroke={10} color={left <= 10 && state !== 'idle' ? '#e11d48' : EN_COLOR}>
        <span className="font-display text-3xl font-extrabold tabular-nums">{state === 'idle' ? seconds : left}</span>
        <span className="text-[11px] font-bold text-muted">seg</span>
      </Ring>
    </div>
  )
  const counter = (
    <span>
      <b key={wc} className="mic-bump inline-block font-display text-[15px] font-extrabold text-ink tabular-nums">
        {wc}
      </b>{' '}
      {wc === 1 ? 'palavra' : 'palavras'}
      {stuck ? ` · travou ${stuck}x` : ''}
    </span>
  )
  const header = (
    <div className="mb-4 flex items-start gap-3">
      <p className="min-w-0 flex-1 font-display text-[20px] leading-snug font-bold sm:text-[22px]">{theme}</p>
      {onShuffle && state === 'idle' && (
        <button onClick={onShuffle} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-muted hover:bg-[#f1f3f8] hover:text-ink" aria-label="Outro tema" title="Outro tema">
          <Shuffle size={17} />
        </button>
      )}
    </div>
  )

  if (engine === undefined) return <Spinner color={EN_COLOR} />

  if (typed)
    return (
      <div>
        {header}
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          {ring}
          <div className="w-full min-w-0 flex-1">
            <textarea
              autoFocus
              rows={6}
              disabled={r.current.done}
              placeholder="Write in English without stopping…"
              onPaste={(e) => e.preventDefault()}
              onChange={(e) => {
                if (state === 'idle') begin()
                r.current.typedText = e.target.value
                r.current.last = Date.now()
                r.current.gap = false
                setFinals(e.target.value)
              }}
              className="w-full resize-none rounded-2xl border border-line bg-white p-4 text-[15px] leading-relaxed outline-none focus:border-[#6a3fd6]"
            />
            <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted">
              {counter}
              {state === 'rec' && (
                <EnBtn tone="rosa" onClick={end} disabled={countWords(finals) < 3}>
                  <Check size={16} strokeWidth={3} className="act-ic act-wiggle" /> Terminar
                </EnBtn>
              )}
            </div>
          </div>
        </div>
      </div>
    )

  return (
    <div>
      {header}
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
        {ring}
        <div className="w-full min-w-0 flex-1">
          {state === 'idle' ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl bg-[#fdf0f7] p-5 sm:items-start">
              <EnBtn tone="rosa" big onClick={startVoice}>
                <Mic size={19} className="act-ic act-wiggle" /> Começar a falar
              </EnBtn>
              {msg && <p className="text-xs font-semibold text-rose-600">{msg}</p>}
            </div>
          ) : (
            <div>
              <div className="min-h-[120px] rounded-2xl border border-line bg-white p-4 text-[15px] leading-relaxed">
                {finals}
                {partial && <span className="text-muted"> {partial}</span>}
                {!finals && !partial && <span className="text-muted">…</span>}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs text-muted">
                  <MicBars on={hearing && state === 'rec'} />
                  {counter}
                </span>
                {state === 'rec' ? (
                  <Btn variant="muted" onClick={() => (setState('ending'), engine?.stop())}>
                    <Square size={14} fill="currentColor" /> Parar
                  </Btn>
                ) : (
                  <Loader2 size={16} className="animate-spin text-muted" />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export interface SpeakFeedback {
  corrigido: string
  erros: { de: string; para: string; porque: string; tipo?: unknown }[]
  frases: { pt: string; en: string; say?: EnSound }[]
  nivel: number | null
  comentario: string
  sound?: EnSound
  misheard: Misheard[]
}

/** Fala de 1 minuto completa: grava, a Mendi corrige, as frases que faltaram vão pro banco. */
export function SpeakDrill({ level, theme, onShuffle, onDone, kind = 'fala', onGraded }: { level: number; theme: string; onShuffle?: () => void; onDone: (r: { seconds: number; heard: number | null }) => void; kind?: 'fala' | 'retrato'; onGraded?: (s: Spoken, f: SpeakFeedback) => void }) {
  const [spoken, setSpoken] = useState<Spoken | null>(null)
  const [fresh, setFresh] = useState(0)
  const [fb, setFb] = useState<SpeakFeedback | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [take, setTake] = useState(0)
  const [view, setView] = useState<'escrito' | 'fala'>('escrito')
  const box = useRef<HTMLDivElement>(null)

  const grade = async (s: Spoken) => {
    setBusy(true)
    setError('')
    try {
      const ai = await needAI()
      const o = await ai.json<{ corrigido?: string; erros?: { de?: unknown; para?: unknown; porque?: unknown; tipo?: unknown }[]; frases?: { pt?: unknown; en?: unknown; fala?: unknown }[]; nivel?: string; comentario?: string; som?: unknown; ouvido?: unknown }>(speakPrompt(theme, s.text, level, s.seconds, s.typed), { fresh: true })
      const f: SpeakFeedback = {
        corrigido: String(o?.corrigido ?? '').trim(),
        erros: (Array.isArray(o?.erros) ? o.erros : []).map((e) => ({ de: String(e?.de ?? ''), para: String(e?.para ?? ''), porque: String(e?.porque ?? ''), tipo: e?.tipo })).filter((e) => e.para).slice(0, 3),
        frases: (Array.isArray(o?.frases) ? o.frases : [])
          .map((e) => ({ pt: String(e?.pt ?? '').trim(), en: String(e?.en ?? '').trim(), say: parseSound({ fala: e?.fala }) }))
          .filter((e) => e.pt && e.en)
          .slice(0, 3),
        nivel: cefrIndex(String(o?.nivel ?? '')),
        comentario: String(o?.comentario ?? '').trim(),
        sound: parseSound(o?.som),
        misheard: s.typed ? [] : parseMisheard(o?.ouvido),
      }
      if (!f.corrigido) throw new Error('vazio')
      setFb(f)
      setView('escrito')
      for (const p of f.frases) {
        rememberSound(p.en, p.say)
        void addPhrase({ pt: p.pt, en: p.en, say: p.say, source: kind })
      }
      void noteErrors(f.erros, f.misheard)
      const words = countWords(s.text)
      void logEnglish(kind, { seconds: s.seconds, items: 1, words, speakSeconds: s.typed ? 0 : s.seconds, stuck: s.stuck })
      void noteWords(s.text).then((w) => setFresh(w.length))
      void markDoor(kind, kind === 'retrato' ? 1 : Math.max(0.1, 1 - f.erros.length * 0.15 - Math.min(5, s.stuck) * 0.06))
      onGraded?.(s, f)
      playSfx('ok')
      const [x, y] = centerOf(box.current)
      confetti(x, y, 40, ['#6a3fd6', '#ffd34d', '#ffffff', '#e66fb5'])
    } catch (e) {
      setError(aiMsg(e, 'A Mendi não conseguiu corrigir agora.'))
    } finally {
      setBusy(false)
    }
  }

  if (!spoken)
    return (
      <SpeakRecorder
        key={take}
        theme={theme}
        onShuffle={onShuffle}
        onDone={(s) => {
          setSpoken(s)
          if (countWords(s.text) >= 5) void grade(s)
        }}
      />
    )

  const words = countWords(spoken.text)
  const wpm = wpmOf(words, spoken.seconds)
  const again = () => {
    setSpoken(null)
    setFb(null)
    setError('')
    setTake((t) => t + 1)
  }
  const stat = (n: string | number, label: string) => (
    <div className="rounded-2xl bg-[#f6f3ff] px-3 py-2.5 text-center">
      <div className="font-display text-xl font-extrabold text-[#6a3fd6] tabular-nums">{n}</div>
      <div className="text-[11px] font-bold text-muted">{label}</div>
    </div>
  )
  return (
    <div ref={box}>
      <p className="mb-3 font-display text-lg leading-snug font-bold">{theme}</p>
      <div className="mb-4 grid grid-cols-3 gap-2">
        {stat(spoken.typed ? words : wpm || '–', spoken.typed ? 'palavras' : 'palavras/min')}
        {stat(Math.round(spoken.seconds), 'segundos')}
        {stat(spoken.stuck, 'travadas')}
      </div>
      {fresh > 0 && (
        <div className="mic-bump mb-4 inline-flex items-center gap-1.5 rounded-full bg-[#eafaf3] px-3 py-1 text-[12.5px] font-extrabold text-[#0f8a63]">
          <Plus size={13} strokeWidth={3} /> {fresh} {fresh === 1 ? 'palavra nova' : 'palavras novas'}
        </div>
      )}
      {words < 5 ? (
        <div className="py-2 text-center">
          <p className="mb-3 text-sm text-muted">Quase nada foi captado.</p>
          <EnBtn tone="rosa" onClick={again}>
            <RotateCcw size={16} className="act-ic act-spin" /> De novo
          </EnBtn>
        </div>
      ) : busy ? (
        <div className="flex flex-col items-center py-4">
          <Capybara pose="pensando" size={90} />
          <Spinner color={EN_COLOR} />
        </div>
      ) : error ? (
        <div className="py-2 text-center">
          <p className="mb-3 text-sm font-semibold text-rose-700">{error}</p>
          <EnBtn onClick={() => grade(spoken)}>
            <RotateCcw size={16} className="act-ic act-spin" /> Tentar de novo
          </EnBtn>
        </div>
      ) : (
        fb && (
          <div className="en-rise space-y-4">
            {fb.comentario && <p className="text-sm font-semibold text-slate-700">{fb.comentario}</p>}
            <div className="rounded-2xl bg-[#eafaf3] p-4">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {fb.sound ? (
                  <div className="flex rounded-xl bg-white/80 p-0.5" role="tablist">
                    {(
                      [
                        ['escrito', 'Natural'],
                        ['fala', 'Como se fala'],
                      ] as const
                    ).map(([k, l]) => (
                      <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)} className={`rounded-[10px] px-3 py-1 text-xs font-extrabold transition ${view === k ? (k === 'fala' ? 'bg-[#0e8fa3] text-white' : 'bg-[#0f8a63] text-white') : 'text-slate-500 hover:text-ink'}`}>
                        {l}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs font-bold tracking-wider text-[#0f8a63] uppercase">Natural</span>
                )}
                <span className="ml-auto flex items-center gap-1.5">
                  <ListenButton text={fb.corrigido} small />
                  <ListenButton text={fb.corrigido} small slow />
                </span>
              </div>
              {view === 'fala' && fb.sound ? (
                <p className="font-display text-[16px] leading-relaxed text-slate-700">
                  <SaidLike say={fb.sound.say} />
                </p>
              ) : (
                <p className="text-[15px] leading-relaxed text-ink">{fb.corrigido}</p>
              )}
              {view === 'fala' && !!fb.sound?.links?.length && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {fb.sound.links.map((l, i) => (
                    <span key={i} className="inline-flex flex-wrap items-center gap-x-1.5 rounded-xl bg-white/80 px-2.5 py-1 text-[12.5px]">
                      <span className="font-semibold text-slate-500">{l.written}</span>
                      <ArrowRight size={12} className="text-[#0e8fa3]" />
                      <b className="text-[#0b6b7a]">{l.spoken}</b>
                      {l.tip && <span className="text-[11.5px] text-slate-500">{l.tip}</span>}
                    </span>
                  ))}
                </div>
              )}
            </div>
            {fb.misheard.length > 0 && (
              <div>
                <div className="mb-2 text-xs font-bold tracking-wider text-rose-600 uppercase">Pronúncia</div>
                <MisheardList items={fb.misheard} />
              </div>
            )}
            {fb.erros.length > 0 && (
              <div className="space-y-2">
                {fb.erros.map((e, i) => (
                  <div key={i} className="rounded-2xl border border-line p-3 text-sm">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-rose-600 line-through decoration-rose-300">{e.de}</span>
                      <ArrowRight size={14} className="text-muted" />
                      <b className="text-[#0f8a63]">{e.para}</b>
                    </div>
                    {e.porque && <p className="mt-1 text-xs text-muted">{e.porque}</p>}
                  </div>
                ))}
              </div>
            )}
            {fb.frases.length > 0 && (
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#6a3fd6] uppercase">
                  <BookmarkPlus size={14} /> Pro seu banco
                </div>
                <div className="space-y-2">
                  {fb.frases.map((f, i) => (
                    <div key={i} className="flex items-center gap-3 rounded-2xl bg-[#f6f3ff] p-3">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold">{f.en}</div>
                        {f.say && (
                          <div className="text-[13px] text-slate-600">
                            <SaidLike say={f.say.say} />
                          </div>
                        )}
                        <div className="text-xs text-muted">{f.pt}</div>
                      </div>
                      <ListenButton text={f.en} small />
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <EnBtn onClick={() => onDone({ seconds: spoken.seconds, heard: fb.nivel })}>
                Continuar <ArrowRight size={17} className="act-ic act-go" />
              </EnBtn>
              <Btn variant="muted" onClick={again}>
                <RotateCcw size={16} /> Falar de novo
              </Btn>
            </div>
          </div>
        )
      )}
    </div>
  )
}

/* ---------------- Como eu digo isso? ---------------- */

interface Bridge {
  pt: string
  simples: string
  natural: string
  formal: string
  pedacos: { en: string; pt: string }[]
  som?: EnSound
}
const BRIDGE_KEY = 'mendonca-ponte'
const loadBridges = (): Bridge[] => {
  try {
    return JSON.parse(localStorage.getItem(BRIDGE_KEY) ?? '[]')
  } catch {
    return []
  }
}

/** bare: sem cartão nem título (dentro da tela do treino). */
export function BridgeCard({ level, compact = false, bare = false }: { level: number; compact?: boolean; bare?: boolean }) {
  const [text, setText] = useState('')
  const [partial, setPartial] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [cur, setCur] = useState<Bridge | null>(null)
  const [history, setHistory] = useState<Bridge[]>(loadBridges)
  const [saved, setSaved] = useState<Set<string>>(new Set())
  const t0 = useRef(0)

  const ask = async (pt = text) => {
    const q = pt.trim()
    if (!q || busy) return
    setBusy(true)
    setError('')
    try {
      const ai = await needAI()
      const o = await ai.json<{ simples?: string; natural?: string; formal?: string; pedacos?: { en?: unknown; pt?: unknown }[]; som?: unknown }>(bridgePrompt(q, level), { tier: 'quick', fresh: true })
      const b: Bridge = {
        pt: q,
        simples: String(o?.simples ?? '').trim(),
        natural: String(o?.natural ?? '').trim(),
        formal: String(o?.formal ?? '').trim(),
        pedacos: (Array.isArray(o?.pedacos) ? o.pedacos : []).map((p) => ({ en: String(p?.en ?? '').trim(), pt: String(p?.pt ?? '').trim() })).filter((p) => p.en).slice(0, 3),
        som: parseSound(o?.som),
      }
      if (!b.natural) throw new Error('vazio')
      setCur(b)
      setText('')
      const h = [b, ...history.filter((x) => x.pt !== b.pt)].slice(0, 8)
      setHistory(h)
      try {
        localStorage.setItem(BRIDGE_KEY, JSON.stringify(h))
      } catch {
        /* ok */
      }
      void logEnglish('ponte', { seconds: Math.min(120, t0.current ? (Date.now() - t0.current) / 1000 : 30), items: 1 })
      void markDoor('ponte', 1)
      t0.current = 0
    } catch (e) {
      setError(aiMsg(e))
    } finally {
      setBusy(false)
    }
  }
  const save = (pt: string, en: string) => {
    void addPhrase({ pt, en, say: en === cur?.natural ? cur.som : undefined, source: 'ponte' })
    setSaved((s) => new Set(s).add(en))
    playSfx('pop')
  }
  const row = (label: string, en: string, color: string) =>
    en && (
      <div className="flex items-center gap-2.5 rounded-2xl border border-line p-3">
        <span className="w-16 shrink-0 text-[11px] font-bold tracking-wider uppercase" style={{ color }}>
          {label}
        </span>
        <span className="min-w-0 flex-1 text-[15px] font-semibold">{en}</span>
        <ListenButton text={en} small />
        <button onClick={() => save(cur!.pt, en)} disabled={saved.has(en)} className={`grid h-7 w-7 shrink-0 place-items-center rounded-full transition ${saved.has(en) ? 'bg-[#eafaf3] text-[#0f8a63]' : 'bg-[#f1f2f5] text-slate-500 hover:text-[#6a3fd6]'}`} aria-label="Guardar no banco" title="Guardar no banco">
          {saved.has(en) ? <Check size={14} strokeWidth={3} /> : <BookmarkPlus size={14} />}
        </button>
      </div>
    )

  return (
    <Wrap bare={bare} className={compact ? 'p-5' : 'p-6'}>
      {!bare && (
        <div className="en-hov mb-3 flex items-center gap-3">
          <BridgeArt size={compact ? 40 : 46} />
          <h2 className="font-display text-lg font-bold">Como eu digo isso?</h2>
        </div>
      )}
      <div className="flex items-start gap-2">
        <textarea
          rows={2}
          value={text}
          placeholder="Escreva ou fale em português…"
          onChange={(e) => {
            if (!t0.current) t0.current = Date.now()
            setText(e.target.value)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              void ask()
            }
          }}
          className="min-w-0 flex-1 resize-none rounded-2xl border border-line bg-white px-4 py-3 text-[15px] outline-none focus:border-[#6a3fd6]"
        />
        <MicButton
          big
          color={EN_COLOR}
          onPartial={setPartial}
          onLive={(on) => on && !t0.current && (t0.current = Date.now())}
          onFinal={(t) => setText((c) => c + (c && !/\s$/.test(c) ? ' ' : '') + t)}
        />
      </div>
      {partial && <p className="mt-1 text-xs text-muted italic">{partial}…</p>}
      <EnBtn className="mt-2.5" onClick={() => ask()} disabled={busy || !text.trim()}>
        {busy ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={17} className="act-ic act-go" />} Traduzir
      </EnBtn>
      {error && <p className="mt-2 text-sm font-semibold text-rose-700">{error}</p>}
      {cur && (
        <div className="en-rise mt-4 space-y-2">
          <p className="text-sm text-muted">{cur.pt}</p>
          {row('Simples', cur.simples, '#e8930b')}
          {row('Natural', cur.natural, '#0f8a63')}
          {row('Formal', cur.formal, '#3e63f2')}
          <HowItSounds text={cur.natural} sound={cur.som} className="!bg-[#f3fbfb]" />
          {cur.pedacos.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {cur.pedacos.map((p, i) => (
                <span key={i} className="rounded-full bg-[#f3eeff] px-2.5 py-1 text-xs">
                  <b className="text-[#6a3fd6]">{p.en}</b> <span className="text-muted">{p.pt}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
      {!compact && history.filter((h) => h.pt !== cur?.pt).length > 0 && (
        <div className="mt-5 border-t border-line pt-4">
          <div className="space-y-1.5">
            {history
              .filter((h) => h.pt !== cur?.pt)
              .map((h) => (
                <button key={h.pt} onClick={() => setCur(h)} className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-sm hover:bg-[#f6f3ff]">
                  <span className="min-w-0 flex-1 truncate text-muted">{h.pt}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold">{h.natural}</span>
                </button>
              ))}
          </div>
        </div>
      )}
    </Wrap>
  )
}

const Wrap = ({ bare, className, children }: { bare: boolean; className: string; children: React.ReactNode }) => (bare ? <div>{children}</div> : <Card className={className}>{children}</Card>)
