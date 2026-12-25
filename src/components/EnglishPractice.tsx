import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, Ear, Eye, Mic, RotateCcw, Snail, Square, Volume2, X } from 'lucide-react'
import type { EnError } from '../db/types'
import { latestPhrases, logEnglish, markDoor, noteErrors, saveSoundStat } from '../db/english'
import { getVoice, VOICE_ERRORS, type VoiceEngine } from '../lib/voice'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { ECHO_PASS, LISTEN_VOICES, NATIVE_RATE, VOICE_NAME, guessSound, listenPrompt, pickThemes, rankSounds, wordCheck, type Foco, type Misheard, type SoundItem, type SoundStat, type Verdict, type WordMark } from '../lib/english'
import { Capybara } from './Capybara'
import { Spinner } from './Voice'
import { EN_COLOR, EnBtn, ListenButton, MicBars, aiMsg, needAI, useSpeaker } from './EnglishKit'
import { HowItSounds } from './EnglishSound'
import { Dots, SFX, readItems, workFor, type TItem } from './EnglishDrills'

/* ---------------- Peças comuns ---------------- */

/** Microfone em inglês: undefined carregando, null sem ditado. */
export function useMic(): VoiceEngine | null | undefined {
  const [e, setE] = useState<VoiceEngine | null | undefined>(undefined)
  useEffect(() => {
    let alive = true
    void getVoice().then((x) => alive && setE(x))
    return () => {
      alive = false
    }
  }, [])
  return e
}

/**
 * Grava uma frase curta: para sozinho 1,6 s depois que você para de falar (ou em 15 s).
 * start() precisa ser chamado direto do clique.
 */
function useShortRec(engine: VoiceEngine | null | undefined) {
  const [state, setState] = useState<'idle' | 'rec'>('idle')
  const [live, setLive] = useState('')
  const [msg, setMsg] = useState('')
  const r = useRef({ finals: '', partial: '', last: 0, t0: 0, timer: 0, stopping: false })
  useEffect(
    () => () => {
      window.clearInterval(r.current.timer)
      if (r.current.t0 && !r.current.stopping) engine?.stop()
    },
    [engine],
  )
  const stop = () => {
    if (r.current.stopping) return
    r.current.stopping = true
    engine?.stop()
  }
  const start = (onDone: (text: string) => void) => {
    if (!engine || state === 'rec') return
    const now = Date.now()
    r.current = { finals: '', partial: '', last: now, t0: now, timer: 0, stopping: false }
    setLive('')
    setMsg('')
    setState('rec')
    engine.start(
      {
        onPartial: (t) => {
          if (t && t !== r.current.partial) r.current.last = Date.now()
          r.current.partial = t
          setLive(`${r.current.finals} ${t}`.trim())
        },
        onFinal: (t) => {
          if (!t) return
          r.current.finals = `${r.current.finals} ${t}`.trim()
          r.current.partial = ''
          r.current.last = Date.now()
          setLive(r.current.finals)
        },
        onEnd: (reason) => {
          window.clearInterval(r.current.timer)
          r.current.t0 = 0
          setState('idle')
          const text = `${r.current.finals} ${r.current.partial}`.trim()
          if (!text && reason && VOICE_ERRORS[reason]) setMsg(VOICE_ERRORS[reason])
          onDone(text)
        },
      },
      'en-US',
    )
    r.current.timer = window.setInterval(() => {
      const t = Date.now()
      if ((r.current.finals || r.current.partial) && t - r.current.last > 1600) stop()
      if (t - r.current.t0 > 15000) stop()
    }, 200)
  }
  return { state, live, msg, start, stop }
}

/** A frase com cada palavra marcada: verde = o ditado ouviu certo, vermelho = não. Toque na palavra para ouvir. */
export function WordLine({ text, marks, className = '' }: { text: string; marks?: WordMark[]; className?: string }) {
  const sp = useSpeaker()
  if (!marks) return <p className={className}>{text}</p>
  return (
    <p className={className}>
      {marks.map((m, i) => (
        <span key={i}>
          <button
            type="button"
            onClick={() => sp?.speak(m.t.replace(/[^\p{L}\p{N}' -]/gu, ''), { slow: true }).catch(() => undefined)}
            title={m.ok ? undefined : m.heard ? `Ouviu: ${m.heard}` : 'Não ouviu'}
            className={`rounded-md px-0.5 transition ${m.ok ? 'text-[#0f8a63]' : 'bg-rose-50 text-rose-600 underline decoration-rose-300 decoration-wavy underline-offset-4'} ${sp ? 'hover:bg-[#f3eeff]' : 'cursor-default'}`}
          >
            {m.t}
          </button>{' '}
        </span>
      ))}
    </p>
  )
}

function ScoreChip({ score }: { score: number }) {
  const pct = Math.round(score * 100)
  const color = score >= ECHO_PASS ? '#0f8a63' : score >= 0.6 ? '#b45309' : '#be123c'
  return (
    <span className="rk-pop-in inline-flex items-center gap-1 rounded-full px-3 py-1 font-display text-sm font-extrabold tabular-nums" style={{ color, background: `${color}14` }}>
      {score >= ECHO_PASS && <Check size={14} strokeWidth={3} />} {pct}%
    </span>
  )
}

const verdictOf = (score: number): Verdict => (score >= ECHO_PASS ? 'ok' : score >= 0.6 ? 'quase' : 'errou')

/** Lista as palavras que o ditado ouviu diferente (vira pista do som). */
function heardMisses(marks: WordMark[]): Misheard[] {
  return marks
    .filter((m) => !m.ok && m.heard)
    .map((m) => {
      const meant = m.t.replace(/[^\p{L}\p{N}']/gu, '')
      return { heard: m.heard!, meant, tip: '', sound: guessSound(meant, m.heard!) }
    })
    .filter((m) => m.sound)
}

function Loading() {
  return (
    <div className="flex flex-col items-center py-8">
      <Capybara pose="pensando" size={96} />
      <div className="mt-2">
        <Spinner color={EN_COLOR} />
      </div>
    </div>
  )
}

function Failed({ msg, onRetry }: { msg: string; onRetry: () => void }) {
  return (
    <div className="py-6 text-center">
      <p className="mb-3 text-sm font-semibold text-rose-700">{msg}</p>
      <EnBtn onClick={onRetry}>
        <RotateCcw size={16} className="act-ic act-spin" /> Tentar de novo
      </EnBtn>
    </div>
  )
}

export function DoneScreen({ ok, total, label, onAgain, onClose, box }: { ok: number; total: number; label: string; onAgain: () => void; onClose: () => void; box?: React.Ref<HTMLDivElement> }) {
  return (
    <div ref={box} className="rk-pop-in flex flex-col items-center py-2 text-center">
      <Capybara pose={ok >= total * 0.7 ? 'comemorando' : 'acenando'} size={104} />
      <div className="mt-1 font-display text-4xl font-extrabold text-[#6a3fd6] tabular-nums">
        {ok}/{total}
      </div>
      <div className="text-sm font-bold text-muted">{label}</div>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <EnBtn big onClick={onAgain}>
          <RotateCcw size={18} className="act-ic act-spin" /> De novo
        </EnBtn>
        <EnBtn tone="cinza" onClick={onClose}>
          Fechar
        </EnBtn>
      </div>
    </div>
  )
}

/** Frases para ouvir e repetir: da IA (com a pronúncia real); sem IA, as do banco. */
export async function fetchListen(level: number, n: number, foco: Foco): Promise<TItem[]> {
  try {
    const ai = await needAI()
    const o = await ai.json<{ frases?: unknown }>(listenPrompt(level, n, pickThemes(foco), await workFor(foco)), { fresh: true })
    return readItems(o?.frases, n)
  } catch (e) {
    const bank = await latestPhrases(n)
    if (bank.length >= 3) return bank.map((p) => ({ pt: p.pt, en: p.en, alts: [], sound: p.say }))
    throw e
  }
}

/* ---------------- Repita comigo ---------------- */

/** Ouve a frase do jeito que se fala e repete; o ditado confere palavra por palavra. */
export function EchoDrill({ level, foco, onClose }: { level: number; foco: Foco; onClose: () => void }) {
  const mic = useMic()
  const sp = useSpeaker()
  const [items, setItems] = useState<TItem[] | null>(null)
  const [error, setError] = useState('')
  const [load, setLoad] = useState(0)
  const [idx, setIdx] = useState(0)
  const [tries, setTries] = useState(0)
  const [res, setRes] = useState<{ marks: WordMark[]; score: number; heard: string } | null>(null)
  const [best, setBest] = useState(0)
  const [verdicts, setVerdicts] = useState<Verdict[]>([])
  const rec = useShortRec(mic)
  const t0 = useRef(Date.now())
  const firstMiss = useRef<Misheard[] | null>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    setItems(null)
    setError('')
    fetchListen(level, 5, foco)
      .then((x) => {
        if (!alive) return
        setItems(x)
        setIdx(0)
        setVerdicts([])
        t0.current = Date.now()
      })
      .catch((e) => alive && setError(aiMsg(e, 'Não consegui montar as frases agora.')))
    return () => {
      alive = false
    }
  }, [load]) // eslint-disable-line react-hooks/exhaustive-deps

  const it = items?.[idx]
  // toca a frase quando ela aparece
  useEffect(() => {
    if (it && sp) sp.speak(it.en).catch(() => undefined)
  }, [it?.en, sp]) // eslint-disable-line react-hooks/exhaustive-deps

  const record = () => {
    if (!it) return
    sp?.stop()
    rec.start((heard) => {
      if (!heard) return
      const r = wordCheck(it.en, heard)
      setRes({ ...r, heard })
      setTries((t) => t + 1)
      setBest((b) => Math.max(b, r.score))
      if (firstMiss.current === null) firstMiss.current = heardMisses(r.marks)
      playSfx(r.score >= ECHO_PASS ? 'ok' : 'pop')
    })
  }
  const next = (selfDone = false) => {
    if (!items || !it) return
    const v: Verdict = selfDone ? 'ok' : tries ? verdictOf(best) : 'travou'
    const secs = Math.min(180, (Date.now() - t0.current) / 1000)
    void logEnglish('eco', { seconds: secs, items: 1, correct: !selfDone && v === 'ok' ? 1 : 0 })
    if (firstMiss.current?.length) void noteErrors([], firstMiss.current)
    firstMiss.current = null
    const vs = [...verdicts, v]
    setVerdicts(vs)
    setRes(null)
    setTries(0)
    setBest(0)
    t0.current = Date.now()
    if (idx + 1 >= items.length) {
      void markDoor('eco', vs.filter((x) => x === 'ok').length / items.length)
      playSfx('big')
      window.setTimeout(() => {
        const [x, y] = centerOf(box.current)
        confetti(x, y, 50, ['#12a37a', '#ffd34d', '#ffffff', '#6a3fd6'])
      }, 120)
    }
    setIdx(idx + 1)
  }

  if (error) return <Failed msg={error} onRetry={() => setLoad((l) => l + 1)} />
  if (!items || mic === undefined) return <Loading />
  if (!it) {
    const ok = verdicts.filter((v) => v === 'ok').length
    return <DoneScreen box={box} ok={ok} total={items.length} label="frases repetidas certinho" onAgain={() => setLoad((l) => l + 1)} onClose={onClose} />
  }
  const passed = !!res && res.score >= ECHO_PASS
  return (
    <div ref={box}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <Dots total={items.length} done={verdicts.length} results={verdicts} />
        {res && <ScoreChip score={res.score} />}
      </div>
      <WordLine text={it.en} marks={res?.marks} className="font-display text-[24px] leading-snug font-bold sm:text-[26px]" />
      <p className="mt-1 text-sm text-muted">{it.pt}</p>
      <HowItSounds className="mt-3 !bg-[#f0fbf6]" text={it.en} sound={it.sound} />

      <div className="mt-4">
        {!mic ? (
          <div className="flex flex-wrap items-center gap-2">
            <EnBtn tone="rosa" onClick={() => next(true)}>
              <Check size={17} strokeWidth={3} className="act-ic act-wiggle" /> Repeti em voz alta
            </EnBtn>
            <span className="text-xs font-semibold text-muted">Sem microfone aqui</span>
          </div>
        ) : rec.state === 'rec' ? (
          <div className="rounded-2xl border border-line bg-white p-3">
            <div className="flex items-center gap-3">
              <MicBars on />
              <span className="min-w-0 flex-1 truncate text-[15px] text-slate-600">{rec.live || '…'}</span>
              <EnBtn tone="cinza" onClick={rec.stop}>
                <Square size={13} fill="currentColor" /> Pronto
              </EnBtn>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {!passed && tries < 3 && (
              <EnBtn tone="rosa" big={!tries} onClick={record}>
                <Mic size={18} className="act-ic act-wiggle" /> {tries ? 'De novo' : 'Repetir'}
              </EnBtn>
            )}
            {(tries > 0 || passed) && (
              <EnBtn autoFocus={passed} onClick={() => next()}>
                {idx + 1 >= items.length ? 'Terminar' : 'Próxima'} <ArrowRight size={17} className="act-ic act-go" />
              </EnBtn>
            )}
            {passed && res!.score < 1 && tries < 3 && (
              <EnBtn tone="cinza" onClick={record}>
                <Mic size={15} /> De novo
              </EnBtn>
            )}
            {!tries && (
              <EnBtn tone="cinza" onClick={() => next()}>
                Pular
              </EnBtn>
            )}
          </div>
        )}
        {rec.msg && <p className="mt-2 text-xs font-semibold text-rose-600">{rec.msg}</p>}
        {res && res.score < 1 && (
          <p className="en-rise mt-3 text-sm text-slate-600">
            <span className="text-muted">O ditado ouviu: </span>
            <i>{res.heard}</i>
          </p>
        )}
      </div>
    </div>
  )
}

/* ---------------- Sons que o brasileiro erra ---------------- */

const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5)

/** A lista dos sons, com o sugerido na frente. */
export function SoundsHome({ stats, errors, today, onPick }: { stats: Record<string, SoundStat>; errors: EnError[]; today: string; onPick: (s: SoundItem) => void }) {
  const ranked = useMemo(() => rankSounds(stats, errors, today), [stats, errors, today])
  return (
    <div className="grid gap-2.5 sm:grid-cols-2">
      {ranked.map((s, i) => {
        const st = stats[s.id]
        const pct = st?.n ? Math.round((st.ok / st.n) * 100) : null
        return (
          <button key={s.id} onClick={() => onPick(s)} className={`cl-door flex items-center gap-3 rounded-2xl border-2 bg-white p-3 text-left ${i === 0 ? 'border-[#ec5b3c] shadow-[0_12px_22px_-16px_#ec5b3c]' : 'border-line'}`}>
            <span className="grid h-12 min-w-12 shrink-0 place-items-center rounded-[14px] px-2 font-display text-[15px] font-extrabold text-white shadow-[0_6px_14px_-8px_#b23a1f]" style={{ background: 'linear-gradient(160deg, #ffa98a, #ec5b3c)' }}>
              {s.short}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14.5px] leading-tight font-bold">{s.label}</span>
              {i === 0 && <span className="mt-1 inline-block rounded-full bg-[#fff1ec] px-2 py-0.5 text-[10.5px] font-extrabold tracking-wide text-[#c2410c] uppercase">Sugerido</span>}
            </span>
            {pct !== null && <span className={`shrink-0 text-xs font-extrabold tabular-nums ${pct >= 80 ? 'text-[#0f8a63]' : 'text-muted'}`}>{pct}%</span>}
          </button>
        )
      })}
    </div>
  )
}

type Round = { kind: 'par'; pair: [string, string]; which: 0 | 1 } | { kind: 'quiz'; word: string; options: string[]; answer: number }

/** Treino de um som: dica, ouvir e escolher, depois falar. */
export function SoundsDrill({ sound, onClose, onOther }: { sound: SoundItem; onClose: () => void; onOther: () => void }) {
  const sp = useSpeaker()
  const mic = useMic()
  const [step, setStep] = useState<'dica' | 'ouvir' | 'falar' | 'fim'>('dica')
  const [take, setTake] = useState(0)
  const rounds = useMemo<Round[]>(() => {
    if (sound.pairs) return shuffle(sound.pairs).slice(0, 6).map((pair) => ({ kind: 'par', pair, which: Math.random() < 0.5 ? 0 : 1 }))
    return shuffle(sound.quiz ?? [])
      .slice(0, 6)
      .map((q) => {
        const order = sound.id === 'ed' ? q.options.map((_, i) => i) : shuffle(q.options.map((_, i) => i))
        return { kind: 'quiz', word: q.word, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) }
      })
  }, [sound, take])
  const sayList = useMemo(() => [...shuffle(sound.say).slice(0, 3), ...(sound.pairs ? shuffle(sound.pairs).slice(0, 2).map((p) => p[0]) : [])], [sound, take])
  const [ri, setRi] = useState(0)
  const [pick, setPick] = useState<number | null>(null)
  const [heardOk, setHeardOk] = useState(0)
  const seq = useRef<boolean[]>([])
  const [si, setSi] = useState(0)
  const [sres, setSres] = useState<{ score: number; marks: WordMark[]; heard: string } | null>(null)
  const [stries, setStries] = useState(0)
  const [saidOk, setSaidOk] = useState(0)
  const misses = useRef<Misheard[]>([])
  const t0 = useRef(Date.now())
  const rec = useShortRec(mic)
  const box = useRef<HTMLDivElement>(null)
  const canHear = !!sp || rounds[0]?.kind === 'quiz'

  const round = rounds[ri]
  const playRound = () => {
    if (!sp || !round) return
    const w = round.kind === 'par' ? round.pair[round.which] : round.word
    sp.speak(w).catch(() => undefined)
  }
  useEffect(() => {
    if (step === 'ouvir' && round?.kind === 'par' && pick === null) playRound()
  }, [step, ri]) // eslint-disable-line react-hooks/exhaustive-deps

  const finish = () => {
    setStep('fim')
    const n = (canHear ? rounds.length : 0) + (mic ? sayList.length : 0)
    const ok = (canHear ? heardOk : 0) + (mic ? saidOk : 0)
    void saveSoundStat(sound.id, n, ok, new Date(), seq.current.length ? seq.current : undefined)
    void markDoor('sons', n ? ok / n : 0)
    void logEnglish('sons', { seconds: Math.min(900, (Date.now() - t0.current) / 1000), items: n, correct: ok })
    // o som já foi contado acima: os erros entram na lista, não de novo na ficha
    if (misses.current.length) void noteErrors([], misses.current.slice(0, 3), new Date(), { ficha: false })
    playSfx('big')
    window.setTimeout(() => {
      const [x, y] = centerOf(box.current)
      confetti(x, y, 50, ['#ec5b3c', '#ffd34d', '#ffffff'])
    }, 120)
  }
  const toSpeak = () => (mic ? setStep('falar') : finish())
  const restart = () => {
    setTake((t) => t + 1)
    setStep('dica')
    setRi(0)
    setPick(null)
    setHeardOk(0)
    seq.current = []
    setSi(0)
    setSres(null)
    setStries(0)
    setSaidOk(0)
    misses.current = []
    t0.current = Date.now()
  }

  const choose = (i: number) => {
    if (pick !== null || !round) return
    setPick(i)
    const right = round.kind === 'par' ? i === round.which : i === round.answer
    if (right) setHeardOk((n) => n + 1)
    seq.current.push(right)
    playSfx(right ? 'ok' : 'bad')
  }
  const nextRound = () => {
    setPick(null)
    if (ri + 1 >= rounds.length) toSpeak()
    else setRi(ri + 1)
  }
  const sayIt = () => {
    const target = sayList[si]
    sp?.stop()
    rec.start((heard) => {
      if (!heard) return
      const r = wordCheck(target, heard)
      setSres({ ...r, heard })
      const first = stries === 0
      if (first) seq.current.push(r.pass)
      setStries((t) => t + 1)
      if (r.score >= ECHO_PASS) {
        setSaidOk((n) => n + 1)
        playSfx('ok')
      } else {
        playSfx('pop')
        if (first)
          misses.current.push(
            ...r.marks
              .filter((m) => !m.ok && m.heard)
              .map((m) => ({ heard: m.heard!, meant: m.t.replace(/[^\p{L}']/gu, ''), tip: '', sound: sound.id })),
          )
      }
    })
  }
  const nextSay = () => {
    setSres(null)
    setStries(0)
    if (si + 1 >= sayList.length) finish()
    else setSi(si + 1)
  }

  const head = (
    <div className="mb-4 flex items-center gap-3">
      <span className="grid h-12 min-w-12 shrink-0 place-items-center rounded-[14px] px-2 font-display text-[15px] font-extrabold text-white" style={{ background: 'linear-gradient(160deg, #ffa98a, #ec5b3c)' }}>
        {sound.short}
      </span>
      <div className="min-w-0 flex-1 font-display text-lg leading-tight font-bold">{sound.label}</div>
    </div>
  )

  if (step === 'dica') {
    const ex = sound.pairs ? sound.pairs.slice(0, 3).flat() : (sound.quiz ?? []).slice(0, 4).map((q) => q.word)
    return (
      <div>
        {head}
        <p className="rounded-2xl bg-[#fff4ef] p-4 text-[15px] leading-relaxed text-slate-700">{sound.tip}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {ex.map((w, i) => (
            <span key={`${w}-${i}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white py-1 pr-1 pl-3 text-[15px] font-bold">
              {w}
              <ListenButton text={w} small className="!h-7 !w-7" />
            </span>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <EnBtn big onClick={() => (canHear ? setStep('ouvir') : toSpeak())}>
            Começar <ArrowRight size={18} className="act-ic act-go" />
          </EnBtn>
          <EnBtn tone="cinza" onClick={onOther}>
            Outro som
          </EnBtn>
        </div>
      </div>
    )
  }

  if (step === 'ouvir' && round) {
    const right = round.kind === 'par' ? round.which : round.answer
    const opts = round.kind === 'par' ? round.pair : round.options
    return (
      <div>
        {head}
        <div className="mb-4 flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold tracking-wider text-[#c2410c] uppercase">{round.kind === 'par' ? 'Qual você ouviu?' : (sound.quizTitle ?? 'Escolha')}</span>
          <span className="text-xs font-bold text-muted tabular-nums">
            {ri + 1}/{rounds.length}
          </span>
        </div>
        {round.kind === 'par' ? (
          <div className="flex justify-center">
            <button onClick={playRound} className="act-btn grid h-20 w-20 place-items-center rounded-full text-white shadow-[0_14px_26px_-12px_#ec5b3c]" style={{ background: 'linear-gradient(145deg, #ffa98a, #ec5b3c)' }} aria-label="Ouvir de novo">
              <Volume2 size={34} />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2">
            <span className="font-display text-[28px] font-extrabold">{round.word}</span>
            <ListenButton text={round.word} />
          </div>
        )}
        <div className={`mt-5 grid gap-2.5 ${opts.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {opts.map((o, i) => {
            const state = pick === null ? 'border-line bg-white hover:-translate-y-0.5 hover:border-[#ffb59a]' : i === right ? 'rk-right border-[#22b573] bg-[#eafaf3] text-[#0f8a63]' : i === pick ? 'rk-wrong border-rose-300 bg-rose-50 text-rose-600' : 'border-line bg-white opacity-50'
            return (
              <button key={o} onClick={() => choose(i)} disabled={pick !== null} className={`rounded-2xl border-2 px-3 py-4 font-display text-[19px] font-extrabold transition ${state}`}>
                {o}
              </button>
            )
          })}
        </div>
        {pick !== null && (
          <div className="en-rise mt-4 flex flex-wrap items-center gap-2">
            {round.kind === 'par' &&
              round.pair.map((w) => (
                <span key={w} className="inline-flex items-center gap-1.5 rounded-full bg-[#f6f7fa] py-1 pr-1 pl-3 text-sm font-bold">
                  {w}
                  <ListenButton text={w} small className="!h-7 !w-7" />
                </span>
              ))}
            <EnBtn autoFocus className="ml-auto" onClick={nextRound}>
              Próxima <ArrowRight size={17} className="act-ic act-go" />
            </EnBtn>
          </div>
        )}
      </div>
    )
  }

  if (step === 'falar') {
    const target = sayList[si]
    const ok = !!sres && sres.score >= ECHO_PASS
    return (
      <div>
        {head}
        <div className="mb-4 flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold tracking-wider text-[#c2410c] uppercase">Agora fala</span>
          <span className="text-xs font-bold text-muted tabular-nums">
            {si + 1}/{sayList.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <WordLine text={target} marks={sres?.marks} className="font-display text-[26px] leading-snug font-extrabold" />
          <ListenButton text={target} />
          <ListenButton text={target} slow />
          {sres && <ScoreChip score={sres.score} />}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {rec.state === 'rec' ? (
            <div className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white p-3">
              <MicBars on />
              <span className="min-w-0 flex-1 truncate text-[15px] text-slate-600">{rec.live || '…'}</span>
              <EnBtn tone="cinza" onClick={rec.stop}>
                <Square size={13} fill="currentColor" /> Pronto
              </EnBtn>
            </div>
          ) : (
            <>
              {!ok && stries < 2 && (
                <EnBtn tone="rosa" big={!stries} onClick={sayIt}>
                  <Mic size={18} className="act-ic act-wiggle" /> {stries ? 'De novo' : 'Falar'}
                </EnBtn>
              )}
              {(ok || stries > 0) && (
                <EnBtn autoFocus={ok} onClick={nextSay}>
                  {si + 1 >= sayList.length ? 'Terminar' : 'Próxima'} <ArrowRight size={17} className="act-ic act-go" />
                </EnBtn>
              )}
            </>
          )}
        </div>
        {rec.msg && <p className="mt-2 text-xs font-semibold text-rose-600">{rec.msg}</p>}
        {sres && !ok && (
          <p className="en-rise mt-3 text-sm text-slate-600">
            <span className="text-muted">O ditado ouviu: </span>
            <i>{sres.heard}</i>
          </p>
        )}
      </div>
    )
  }

  const n = (canHear ? rounds.length : 0) + (mic ? sayList.length : 0)
  const okAll = (canHear ? heardOk : 0) + (mic ? saidOk : 0)
  return (
    <div ref={box}>
      {head}
      <div className="rk-pop-in flex flex-col items-center text-center">
        <Capybara pose={okAll >= n * 0.7 ? 'comemorando' : 'acenando'} size={100} />
        <div className="mt-3 grid w-full max-w-sm grid-cols-2 gap-2">
          {canHear && (
            <div className="rounded-2xl bg-[#fff4ef] py-2.5">
              <div className="font-display text-xl font-extrabold text-[#c2410c] tabular-nums">
                {heardOk}/{rounds.length}
              </div>
              <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-muted">
                <Ear size={12} /> {rounds[0]?.kind === 'par' ? 'ouvido' : 'acertos'}
              </div>
            </div>
          )}
          {!!mic && (
            <div className="rounded-2xl bg-[#fdf0f7] py-2.5">
              <div className="font-display text-xl font-extrabold text-[#d6337f] tabular-nums">
                {saidOk}/{sayList.length}
              </div>
              <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-muted">
                <Mic size={12} /> fala
              </div>
            </div>
          )}
        </div>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <EnBtn big onClick={restart}>
            <RotateCcw size={18} className="act-ic act-spin" /> De novo
          </EnBtn>
          <EnBtn tone="cinza" onClick={onOther}>
            Outro som
          </EnBtn>
          <EnBtn tone="cinza" onClick={onClose}>
            Fechar
          </EnBtn>
        </div>
      </div>
    </div>
  )
}

/* ---------------- Escuta ---------------- */

const NATIVE_KEY = 'mendonca-en-nativo'
const VOICE_TINT: Record<string, string> = { buttery: '#f5a524', airy: '#36c2b4', glassy: '#7c4dff', rounded: '#e8553e' }
/** Bolinha com a cor de cada voz. */
function VoiceDot({ voice }: { voice: string }) {
  return (
    <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden>
      <circle cx="7" cy="7" r="6" fill={VOICE_TINT[voice] ?? '#1f7ae0'} />
      <path d="M4.2 7.6v-1.2M7 9.4V4.6M9.8 8.2V5.8" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

/** A voz fala na velocidade real; você escreve o que entendeu. */
export function ListenDrill({ level, foco, onClose }: { level: number; foco: Foco; onClose: () => void }) {
  const sp = useSpeaker()
  const [items, setItems] = useState<TItem[] | null>(null)
  const [error, setError] = useState('')
  const [load, setLoad] = useState(0)
  const [idx, setIdx] = useState(0)
  const [text, setText] = useState('')
  const [res, setRes] = useState<{ marks: WordMark[]; score: number; v: Verdict } | null>(null)
  const [verdicts, setVerdicts] = useState<Verdict[]>([])
  const [plays, setPlays] = useState(0)
  // vozes diferentes a cada frase e velocidade de nativo (lembrada neste aparelho)
  const [native, setNative] = useState(() => {
    try {
      return localStorage.getItem(NATIVE_KEY) === '1'
    } catch {
      return false
    }
  })
  const t0 = useRef(Date.now())
  const box = useRef<HTMLDivElement>(null)
  const toggleNative = () => {
    const v = !native
    setNative(v)
    try {
      localStorage.setItem(NATIVE_KEY, v ? '1' : '0')
    } catch {
      /* ok */
    }
  }

  useEffect(() => {
    let alive = true
    setItems(null)
    setError('')
    fetchListen(level, 5, foco)
      .then((x) => {
        if (!alive) return
        setItems(x)
        setIdx(0)
        setVerdicts([])
        t0.current = Date.now()
      })
      .catch((e) => alive && setError(aiMsg(e, 'Não consegui montar as frases agora.')))
    return () => {
      alive = false
    }
  }, [load]) // eslint-disable-line react-hooks/exhaustive-deps

  const it = items?.[idx]
  const voice = LISTEN_VOICES[(idx + load) % LISTEN_VOICES.length]
  const play = (slow = false) => {
    if (!it || !sp) return
    setPlays((p) => p + 1)
    sp.speak(it.en, slow ? { slow, voice } : { voice, rate: native ? NATIVE_RATE : undefined }).catch(() => undefined)
  }
  useEffect(() => {
    if (it && sp) {
      setPlays(1)
      sp.speak(it.en, { voice, rate: native ? NATIVE_RATE : undefined }).catch(() => undefined)
    }
  }, [it?.en, sp]) // eslint-disable-line react-hooks/exhaustive-deps

  const check = (gaveUp = false) => {
    if (!it) return
    const r = gaveUp ? wordCheck(it.en, '') : wordCheck(it.en, text, true)
    const v: Verdict = gaveUp ? 'travou' : r.pass ? 'ok' : r.score >= 0.6 ? 'quase' : 'errou'
    setRes({ ...r, v })
    playSfx(SFX[v])
    void logEnglish('escuta', { seconds: Math.min(180, (Date.now() - t0.current) / 1000), items: 1, correct: v === 'ok' ? 1 : 0, stuck: gaveUp ? 1 : 0 })
  }
  const next = () => {
    if (!items || !res) return
    const vs = [...verdicts, res.v]
    setVerdicts(vs)
    setRes(null)
    setText('')
    t0.current = Date.now()
    if (idx + 1 >= items.length) {
      const share = vs.filter((x) => x === 'ok').length / items.length
      void markDoor('escuta', share)
      // festa só quando foi bem (0 de 5 com confete não combina)
      playSfx(share >= 0.5 ? 'big' : 'pop')
      if (share >= 0.5) window.setTimeout(() => {
        const [x, y] = centerOf(box.current)
        confetti(x, y, 50, ['#1f7ae0', '#ffd34d', '#ffffff'])
      }, 120)
    }
    setIdx(idx + 1)
  }

  if (sp === null)
    return (
      <div className="flex flex-col items-center py-6 text-center">
        <Capybara pose="pensando" size={90} />
        <p className="mt-2 text-sm font-semibold text-muted">Este aparelho não tem voz para ler em inglês.</p>
      </div>
    )
  if (error) return <Failed msg={error} onRetry={() => setLoad((l) => l + 1)} />
  if (!items || sp === undefined) return <Loading />
  if (!it) {
    const ok = verdicts.filter((v) => v === 'ok').length
    return <DoneScreen box={box} ok={ok} total={items.length} label="frases entendidas" onAgain={() => setLoad((l) => l + 1)} onClose={onClose} />
  }
  const missed = res?.marks.filter((m) => !m.ok) ?? []
  return (
    <div ref={box}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <Dots total={items.length} done={verdicts.length} results={verdicts} />
        {res && <ScoreChip score={res.score} />}
      </div>
      {!res ? (
        <>
          <div className="flex items-center justify-center gap-3 py-2">
            <button onClick={() => play()} className="act-btn grid h-20 w-20 place-items-center rounded-full text-white shadow-[0_14px_26px_-12px_#1f7ae0]" style={{ background: 'linear-gradient(145deg, #7cc8ff, #1f7ae0)' }} aria-label="Ouvir de novo" title="Ouvir de novo">
              <Volume2 size={34} />
            </button>
            <button onClick={() => play(true)} className="grid h-12 w-12 place-items-center rounded-full bg-[#eaf4ff] text-[#1f7ae0] transition hover:scale-110" aria-label="Ouvir devagar" title="Ouvir devagar">
              <Snail size={20} />
            </button>
          </div>
          <div className="mb-3 flex flex-wrap items-center justify-center gap-2 text-xs font-bold text-muted tabular-nums">
            <span key={voice} className="en-rise inline-flex items-center gap-1.5 rounded-full bg-[#eaf4ff] px-2.5 py-1 text-[#1f7ae0]">
              <VoiceDot voice={voice} /> {VOICE_NAME[voice]}
            </span>
            <span>{plays}× ouvida</span>
            <span className="flex rounded-full bg-[#f1f2f5] p-0.5" role="group" aria-label="Velocidade">
              {[false, true].map((v) => (
                <button key={String(v)} onClick={() => native !== v && toggleNative()} aria-pressed={native === v} className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-extrabold transition ${native === v ? 'bg-[#1f7ae0] text-white' : 'text-slate-500 hover:text-ink'}`}>
                  {v ? 'Nativo' : '1x'}
                </button>
              ))}
            </span>
          </div>
          <textarea
            autoFocus
            rows={2}
            value={text}
            placeholder="Type what you heard…"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                if (text.trim()) check()
              }
            }}
            className="w-full resize-none rounded-2xl border border-line bg-white px-4 py-3 text-[16px] leading-snug outline-none transition focus:border-[#1f7ae0] focus:ring-4 focus:ring-[#1f7ae0]/10"
          />
          <div className="mt-2.5 flex flex-wrap gap-2">
            <EnBtn onClick={() => check()} disabled={!text.trim()}>
              <Check size={17} strokeWidth={3} className="act-ic act-wiggle" /> Conferir
            </EnBtn>
            <EnBtn tone="cinza" onClick={() => check(true)}>
              <Eye size={16} /> Não entendi
            </EnBtn>
          </div>
        </>
      ) : (
        <div className="en-rise">
          <WordLine text={it.en} marks={res.marks} className="font-display text-[22px] leading-snug font-bold sm:text-[24px]" />
          <p className="mt-1 text-sm text-muted">{it.pt}</p>
          {text.trim() && res.v !== 'ok' && <p className="mt-2 text-sm text-slate-500 line-through decoration-slate-300">{text}</p>}
          {missed.length > 0 && res.v !== 'travou' && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[13px]">
              <span className="flex items-center gap-1 font-bold text-rose-600">
                <X size={14} strokeWidth={3} /> Escapou:
              </span>
              {missed.slice(0, 6).map((m, i) => (
                <span key={i} className="rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
                  {m.t}
                </span>
              ))}
            </div>
          )}
          <HowItSounds className="mt-3 !bg-[#eef6ff]" text={it.en} sound={it.sound} />
          <EnBtn autoFocus className="mt-3" onClick={next}>
            {idx + 1 >= items.length ? 'Terminar' : 'Próxima'} <ArrowRight size={17} className="act-ic act-go" />
          </EnBtn>
        </div>
      )}
    </div>
  )
}

