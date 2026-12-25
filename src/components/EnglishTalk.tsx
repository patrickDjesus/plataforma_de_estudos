import { useEffect, useRef, useState } from 'react'
import { DiffLine, WhyToggle } from './EnglishFix'
import { ArrowRight, BookmarkPlus, Check, Ear, Eye, Flag, Lightbulb, RotateCcw, Shuffle, Volume2, VolumeX, X } from 'lucide-react'
import type { EnSound } from '../db/types'
import { addPhrase, logEnglish, markDoor, noteErrors, noteWords, saveChapter, saveEnglishLevel, useSeries } from '../db/english'
import { toISODate } from '../lib/dates'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { SCENE_TURNS, cefrIndex, chapterPrompt, chapterStatus, countWords, parseMisheard, parseSound, pullLevel, retellPrompt, sceneFeedbackPrompt, sceneTurnPrompt, scenesFor, seriesFor, storyPrompt, storyTheme, type Foco, type Misheard, type Scene, type Turn } from '../lib/english'
import { Capybara } from './Capybara'
import { Spinner } from './Voice'
import { Ring } from './ui'
import { EN_COLOR, EnBtn, ListenButton, SayIt, aiMsg, needAI, useSpeaker } from './EnglishKit'
import { SceneFace } from './EnglishPeople'
import { MisheardList, SaidLike, rememberSound } from './EnglishSound'
import { SpeakRecorder, type Spoken } from './EnglishDrills'

/* ---------------- Correção (conversa e reconto) ---------------- */

export interface Erro {
  de: string
  para: string
  porque: string
  tipo?: unknown
}
export interface Frase {
  pt: string
  en: string
  say?: EnSound
}
export const parseErros = (x: unknown): Erro[] =>
  (Array.isArray(x) ? x : [])
    .map((e: { de?: unknown; para?: unknown; porque?: unknown; tipo?: unknown }) => ({ de: String(e?.de ?? '').trim(), para: String(e?.para ?? '').trim(), porque: String(e?.porque ?? '').trim(), tipo: e?.tipo }))
    .filter((e) => e.para)
    .slice(0, 3)
export const parseFrases = (x: unknown): Frase[] =>
  (Array.isArray(x) ? x : [])
    .map((e: { pt?: unknown; en?: unknown; fala?: unknown }) => ({ pt: String(e?.pt ?? '').trim(), en: String(e?.en ?? '').trim(), say: parseSound({ fala: e?.fala }) }))
    .filter((e) => e.pt && e.en)
    .slice(0, 3)

export const notaColor = (n: number) => (n >= 8 ? '#0f8a63' : n >= 6 ? '#e8930b' : '#e11d48')

export function Feedback({ nota, comentario, corrigido, erros, frases, misheard, ringLabel, children }: { nota: number | null; comentario: string; corrigido?: string; erros: Erro[]; frases: Frase[]; misheard: Misheard[]; ringLabel?: string; children?: React.ReactNode }) {
  return (
    <div className="en-rise space-y-4">
      <div className="flex items-center gap-4">
        {nota !== null && (
          <Ring value={nota / 10} size={84} stroke={8} color={notaColor(nota)}>
            <span className="font-display text-2xl leading-none font-extrabold tabular-nums">{String(nota).replace('.', ',')}</span>
            {ringLabel && <span className="mt-0.5 text-[10px] font-bold text-muted">{ringLabel}</span>}
          </Ring>
        )}
        {comentario && <p className="min-w-0 flex-1 text-[15px] font-semibold text-slate-700">{comentario}</p>}
      </div>
      {children}
      {corrigido && (
        <div className="rounded-2xl bg-[#eafaf3] p-4">
          <div className="mb-1.5 flex items-center gap-2">
            <span className="text-xs font-bold tracking-wider text-[#0f8a63] uppercase">Natural</span>
            <span className="ml-auto flex items-center gap-1.5">
              <ListenButton text={corrigido} small />
              <ListenButton text={corrigido} small slow />
            </span>
          </div>
          <p className="text-[15px] leading-relaxed text-ink">{corrigido}</p>
        </div>
      )}
      {misheard.length > 0 && (
        <div>
          <div className="mb-2 text-xs font-bold tracking-wider text-rose-600 uppercase">Pronúncia</div>
          <MisheardList items={misheard} />
        </div>
      )}
      {erros.length > 0 && (
        <div className="space-y-2">
          {erros.map((e, i) => (
            <div key={i} className="rounded-2xl border border-line p-3">
              <div className="flex items-start gap-2">
                <DiffLine from={e.de || ''} to={e.para} className="min-w-0 flex-1 text-[15px] font-semibold" />
                <ListenButton text={e.para} small />
              </div>
              {e.porque && (
                <WhyToggle>
                  <p className="text-xs text-muted">{e.porque}</p>
                </WhyToggle>
              )}
            </div>
          ))}
        </div>
      )}
      {frases.length > 0 && (
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#6a3fd6] uppercase">
            <BookmarkPlus size={14} /> Pro seu banco
          </div>
          <div className="space-y-2">
            {frases.map((f, i) => (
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
    </div>
  )
}

/* ---------------- Conversa encenada ---------------- */

export function ScenePicker({ level, foco, onPick }: { level: number; foco: Foco; onPick: (s: Scene) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {scenesFor(level, foco).map((s) => (
        <button key={s.id} onClick={() => onPick(s)} className="cl-door en-hov flex items-center gap-2.5 rounded-2xl border-2 border-line bg-white p-2.5 text-left hover:border-[#f3a6dc]">
          <SceneFace id={s.id} size={44} />
          <span className="min-w-0 text-[14px] leading-tight font-bold">{s.title}</span>
        </button>
      ))}
    </div>
  )
}

interface Msg extends Turn {
  pt?: string
}

/** Conversa com a Mendi fazendo um papel (voz do Claude), com correção no fim. */
export function RolePlay({ scene, level, onClose, onOther }: { scene: Scene; level: number; onClose: () => void; onOther: () => void }) {
  const sp = useSpeaker()
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [hint, setHint] = useState('')
  const [showHint, setShowHint] = useState(false)
  const [showPt, setShowPt] = useState<Set<number>>(new Set())
  const [voice, setVoice] = useState(true)
  const [phase, setPhase] = useState<'chat' | 'grading' | 'done'>('chat')
  const [fb, setFb] = useState<{ nota: number | null; comentario: string; erros: Erro[]; frases: Frase[]; misheard: Misheard[] } | null>(null)
  const spoken = useRef(false)
  const t0 = useRef(Date.now())
  const list = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const pending = useRef<{ history: Turn[]; last: boolean } | null>(null)
  const mine = msgs.filter((m) => m.who === 'eu').length
  const lastMendi = msgs.map((m) => m.who).lastIndexOf('mendi')
  const [talking, setTalking] = useState(false)
  useEffect(() => (sp ? sp.onState(setTalking) : undefined), [sp])

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' })
  }, [msgs.length, busy])

  // A 1ª fala chega antes da voz carregar: guarda e fala quando ela estiver pronta.
  const spRef = useRef(sp)
  const voiceRef = useRef(voice)
  const queued = useRef('')
  spRef.current = sp
  voiceRef.current = voice
  const say = (text: string) => {
    if (!voiceRef.current) return
    const s = spRef.current
    if (s === undefined) queued.current = text
    else if (s) s.speak(text, { voice: scene.voice }).catch(() => undefined)
  }
  useEffect(() => {
    if (!sp || !queued.current) return
    const text = queued.current
    queued.current = ''
    if (voiceRef.current) sp.speak(text, { voice: scene.voice }).catch(() => undefined)
  }, [sp, scene.voice])

  const grade = async (history: Turn[]) => {
    setPhase('grading')
    sp?.stop()
    try {
      const ai = await needAI()
      const o = await ai.json<{ nota?: unknown; comentario?: unknown; erros?: unknown; frases?: unknown; nivel?: unknown; ouvido?: unknown }>(sceneFeedbackPrompt(scene, level, history, spoken.current), { fresh: true })
      const nota = Number(o?.nota)
      const f = { nota: Number.isFinite(nota) ? Math.max(0, Math.min(10, Math.round(nota * 10) / 10)) : null, comentario: String(o?.comentario ?? '').trim(), erros: parseErros(o?.erros), frases: parseFrases(o?.frases), misheard: spoken.current ? parseMisheard(o?.ouvido) : [] }
      setFb(f)
      setPhase('done')
      const words = history.filter((t) => t.who === 'eu').reduce((n, t) => n + countWords(t.text), 0)
      void logEnglish('conversa', { seconds: Math.min(1800, (Date.now() - t0.current) / 1000), items: 1, words })
      void noteErrors(f.erros, f.misheard)
      void noteWords(history.filter((t) => t.who === 'eu').map((t) => t.text).join(' '))
      void markDoor('conversa', (f.nota ?? 5) / 10)
      for (const p of f.frases) {
        rememberSound(p.en, p.say)
        void addPhrase({ pt: p.pt, en: p.en, say: p.say, source: 'conversa' })
      }
      const heard = cefrIndex(String(o?.nivel ?? ''))
      if (heard) void saveEnglishLevel(pullLevel(level, heard))
      playSfx('big')
      window.setTimeout(() => {
        const [x, y] = centerOf(box.current)
        confetti(x, y, 60, ['#b5179e', '#ffd34d', '#ffffff', '#6a3fd6'])
      }, 150)
    } catch (e) {
      setError(aiMsg(e, 'A Mendi não conseguiu corrigir agora.'))
      setPhase('chat')
      pending.current = null
    }
  }

  const ask = async (history: Turn[], last: boolean) => {
    setBusy(true)
    setError('')
    pending.current = { history, last }
    try {
      const ai = await needAI()
      const o = await ai.json<{ fala?: unknown; pt?: unknown; dica?: unknown; fim?: unknown }>(sceneTurnPrompt(scene, level, history, last), { tier: 'quick', fresh: true })
      const line = String(o?.fala ?? '').trim()
      if (!line) throw new Error('vazio')
      const msg: Msg = { who: 'mendi', text: line, pt: String(o?.pt ?? '').trim() || undefined }
      setMsgs((m) => [...m, msg])
      setHint(String(o?.dica ?? '').trim())
      setShowHint(false)
      pending.current = null
      say(line)
      if (last || o?.fim === true) window.setTimeout(() => void grade([...history, msg]), 900)
    } catch (e) {
      setError(aiMsg(e))
    } finally {
      setBusy(false)
    }
  }

  const opened = useRef(false)
  useEffect(() => {
    if (opened.current) return
    opened.current = true
    void ask([], false)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const reply = (text: string, viaMic: boolean) => {
    // Já esperando a resposta da Mendi (ou a mesma fala de novo): não manda duas vezes
    if (busy || msgs.at(-1)?.who === 'eu') return
    if (viaMic) spoken.current = true
    const history: Turn[] = [...msgs.map(({ who, text }) => ({ who, text })), { who: 'eu', text }]
    setMsgs((m) => [...m, { who: 'eu', text }])
    playSfx('pop')
    void ask(history, mine + 1 >= SCENE_TURNS)
  }
  const endNow = () => void grade(msgs.map(({ who, text }) => ({ who, text })))

  return (
    <div ref={box}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SceneFace id={scene.id} size={30} talking={talking && msgs.length > 0} />
        <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-[#fdeefa] px-3 py-1 text-[13px] font-semibold text-[#9d1386]">
          <Flag size={13} className="shrink-0" /> {scene.goal}
        </span>
        <span className="ml-auto flex items-center gap-1" aria-label={`${mine} de ${SCENE_TURNS}`}>
          {Array.from({ length: SCENE_TURNS }, (_, i) => (
            <span key={i} className="h-2 w-4 rounded-full" style={{ background: i < mine ? '#b5179e' : '#eceef3' }} />
          ))}
        </span>
        {sp && (
          <button onClick={() => (setVoice((v) => !v), sp.stop())} aria-pressed={voice} className={`grid h-8 w-8 place-items-center rounded-full transition hover:scale-110 ${voice ? 'bg-[#fdeefa] text-[#b5179e]' : 'bg-[#f1f2f5] text-slate-400'}`} aria-label={voice ? 'Voz ligada' : 'Voz desligada'} title={voice ? 'Voz ligada' : 'Voz desligada'}>
            {voice ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
        )}
      </div>

      <div ref={list} className="max-h-[52vh] min-h-[220px] space-y-3 overflow-y-auto rounded-2xl bg-[#faf8fd] p-3 sm:p-4">
        {msgs.map((m, i) =>
          m.who === 'mendi' ? (
            <div key={i} className="en-rise flex items-end gap-2">
              <SceneFace id={scene.id} size={38} talking={talking && i === lastMendi} />
              <div className="max-w-[82%]">
                <div className="rounded-2xl rounded-bl-md border border-line bg-white px-3.5 py-2.5 text-[15px] leading-snug shadow-[0_6px_14px_-12px_rgba(16,24,40,.5)]">{m.text}</div>
                {showPt.has(i) && m.pt && <div className="mt-1 px-1 text-xs text-muted italic">{m.pt}</div>}
                <div className="mt-1 flex items-center gap-1.5 px-1">
                  <ListenButton text={m.text} small className="!h-7 !w-7" />
                  {m.pt && (
                    <button onClick={() => setShowPt((s) => new Set(s).add(i))} disabled={showPt.has(i)} className="rounded-full bg-[#f1f2f5] px-2 py-0.5 text-[10.5px] font-extrabold text-slate-500 hover:text-ink disabled:opacity-40">
                      PT
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div key={i} className="en-rise flex justify-end">
              <div className="max-w-[82%] rounded-2xl rounded-br-md px-3.5 py-2.5 text-[15px] leading-snug text-white shadow-[0_8px_16px_-12px_#6a3fd6]" style={{ background: 'linear-gradient(145deg, #9b6bff, #6a3fd6)' }}>
                {m.text}
              </div>
            </div>
          ),
        )}
        {busy && (
          <div className="flex items-end gap-2">
            <SceneFace id={scene.id} size={38} />
            <div className="rounded-2xl rounded-bl-md border border-line bg-white px-4 py-3">
              <svg width="34" height="10" viewBox="0 0 34 10" className="cl-dots" aria-label="Escrevendo">
                <circle cx="5" cy="5" r="3.4" fill="#b5179e" />
                <circle cx="17" cy="5" r="3.4" fill="#b5179e" style={{ animationDelay: '.15s' }} />
                <circle cx="29" cy="5" r="3.4" fill="#b5179e" style={{ animationDelay: '.3s' }} />
              </svg>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-rose-700">{error}</p>
          <EnBtn tone="cinza" onClick={() => (pending.current ? void ask(pending.current.history, pending.current.last) : endNow())}>
            <RotateCcw size={15} /> Tentar de novo
          </EnBtn>
        </div>
      )}

      {phase === 'chat' && msgs.length > 0 && (
        <div className="mt-3">
          {showHint && hint && (
            <div className="en-rise mb-2 flex items-center gap-2 rounded-2xl bg-[#fff7e6] px-3 py-2 text-[14px]">
              <Lightbulb size={15} className="shrink-0 text-[#e8930b]" />
              <span className="min-w-0 flex-1 font-semibold text-slate-700">{hint}</span>
              <ListenButton text={hint} small className="!h-7 !w-7" />
            </div>
          )}
          <SayIt key={mine} disabled={busy} onSubmit={reply} submitLabel="Responder" placeholder="Answer in English…" />
          <div className="mt-2 flex flex-wrap gap-2">
            {hint && !showHint && (
              <EnBtn tone="cinza" onClick={() => setShowHint(true)} disabled={busy}>
                <Lightbulb size={15} /> Dica
              </EnBtn>
            )}
            {mine >= 2 && (
              <EnBtn tone="cinza" onClick={endNow} disabled={busy}>
                <Check size={15} strokeWidth={3} /> Terminar
              </EnBtn>
            )}
          </div>
        </div>
      )}
      {phase === 'grading' && (
        <div className="flex flex-col items-center py-5">
          <Capybara pose="pensando" size={86} />
          <Spinner color={EN_COLOR} />
        </div>
      )}
      {phase === 'done' && fb && (
        <div className="mt-5">
          <Feedback {...fb} />
          <div className="mt-5 flex flex-wrap gap-2">
            <EnBtn big onClick={onOther}>
              <Shuffle size={18} className="act-ic act-spin" /> Outra cena
            </EnBtn>
            <EnBtn tone="cinza" onClick={onClose}>
              Fechar
            </EnBtn>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------------- Conte de novo ---------------- */

interface Story {
  titulo: string
  texto: string
  ideias: string[]
  /** Capítulo da série (sem = história avulsa). */
  cap?: number
  resumo?: string
}

/** Lê ou ouve uma história curta e reconta com as suas palavras. */
export function RetellDrill({ level, foco, onClose }: { level: number; foco: Foco; onClose: () => void }) {
  const series = seriesFor(foco)
  const allSeries = useSeries()
  const today = toISODate(new Date())
  const chs = allSeries?.[series.id] ?? []
  const status = chapterStatus(chs, today)
  // capítulo da semana primeiro (quando ainda não fez); depois, histórias avulsas
  const [serie, setSerie] = useState<boolean | null>(null)
  useEffect(() => {
    if (serie === null && allSeries !== undefined) setSerie(chapterStatus(allSeries[series.id] ?? [], today).open)
  }, [allSeries]) // eslint-disable-line react-hooks/exhaustive-deps
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1000))
  const [story, setStory] = useState<Story | null>(null)
  const [error, setError] = useState('')
  const [step, setStep] = useState<'ler' | 'contar' | 'nota'>('ler')
  const [onlyListen, setOnlyListen] = useState(false)
  const [spoken, setSpoken] = useState<Spoken | null>(null)
  const [busy, setBusy] = useState(false)
  const [fb, setFb] = useState<{ nota: number | null; comentario: string; corrigido: string; erros: Erro[]; frases: Frase[]; misheard: Misheard[]; got: boolean[] } | null>(null)
  const [peek, setPeek] = useState(false)
  const readSecs = useRef(0)
  const t0 = useRef(Date.now())
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (serie === null) return
    let alive = true
    setStory(null)
    setError('')
    setStep('ler')
    setFb(null)
    setSpoken(null)
    setPeek(false)
    const cap = serie ? status.next : undefined
    ;(async () => {
      const ai = await needAI()
      const o = await ai.json<{ titulo?: unknown; texto?: unknown; ideias?: unknown; resumo?: unknown }>(cap ? chapterPrompt(series, cap, chs, level) : storyPrompt(level, storyTheme(foco, seed)), { fresh: true })
      const s: Story = { titulo: String(o?.titulo ?? '').trim(), texto: String(o?.texto ?? '').trim(), ideias: (Array.isArray(o?.ideias) ? o.ideias : []).map((x) => String(x ?? '').trim()).filter(Boolean).slice(0, 6), cap, resumo: String(o?.resumo ?? '').trim() }
      if (!s.texto) throw new Error('vazio')
      return s
    })()
      .then((s) => {
        if (!alive) return
        setStory(s)
        t0.current = Date.now()
      })
      .catch((e) => alive && setError(aiMsg(e, 'Não consegui escrever a história agora.')))
    return () => {
      alive = false
    }
  }, [seed, serie]) // eslint-disable-line react-hooks/exhaustive-deps
  const avulsa = () => {
    setSerie(false)
    setSeed((x) => x + 1)
  }

  const grade = async (s: Spoken) => {
    if (!story) return
    setBusy(true)
    setError('')
    try {
      const ai = await needAI()
      const o = await ai.json<{ ideias?: unknown; nota?: unknown; corrigido?: unknown; erros?: unknown; frases?: unknown; comentario?: unknown; ouvido?: unknown }>(retellPrompt(story.texto, story.ideias, s.text, level, s.seconds, s.typed), { fresh: true })
      const nota = Number(o?.nota)
      const got = story.ideias.map((_, i) => (Array.isArray(o?.ideias) ? o.ideias[i] === true : false))
      const f = { nota: Number.isFinite(nota) ? Math.max(0, Math.min(10, Math.round(nota * 10) / 10)) : null, comentario: String(o?.comentario ?? '').trim(), corrigido: String(o?.corrigido ?? '').trim(), erros: parseErros(o?.erros), frases: parseFrases(o?.frases), misheard: s.typed ? [] : parseMisheard(o?.ouvido), got }
      setFb(f)
      setStep('nota')
      void logEnglish('reconto', { seconds: readSecs.current + s.seconds, items: 1, words: countWords(s.text), speakSeconds: s.typed ? 0 : s.seconds, stuck: s.stuck })
      void noteErrors(f.erros, f.misheard)
      void noteWords(s.text, f.corrigido)
      void markDoor('reconto', (f.nota ?? 5) / 10)
      if (story.cap) void saveChapter(series.id, { n: story.cap, d: today, titulo: story.titulo, resumo: story.resumo || story.titulo, nota: f.nota ?? undefined })
      for (const p of f.frases) {
        rememberSound(p.en, p.say)
        void addPhrase({ pt: p.pt, en: p.en, say: p.say, source: 'reconto' })
      }
      playSfx('big')
      window.setTimeout(() => {
        const [x, y] = centerOf(box.current)
        confetti(x, y, 60, ['#f08c00', '#ffd34d', '#ffffff', '#6a3fd6'])
      }, 150)
    } catch (e) {
      setError(aiMsg(e, 'A Mendi não conseguiu corrigir agora.'))
    } finally {
      setBusy(false)
    }
  }

  if (error && !story)
    return (
      <div className="py-6 text-center">
        <p className="mb-3 text-sm font-semibold text-rose-700">{error}</p>
        <EnBtn onClick={() => setSeed((x) => x + 1)}>
          <RotateCcw size={16} className="act-ic act-spin" /> Tentar de novo
        </EnBtn>
        {serie && (
          <EnBtn tone="cinza" className="ml-2" onClick={avulsa}>
            Outra história
          </EnBtn>
        )}
      </div>
    )
  if (!story)
    return (
      <div className="flex flex-col items-center py-8">
        <Capybara pose="estudando" size={96} />
        <div className="mt-2">
          <Spinner color={EN_COLOR} />
        </div>
      </div>
    )

  const seriesPill = story.cap ? (
    <span className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#fff1d6] px-3 py-1 text-[12.5px] font-extrabold text-[#b45309]">
      <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#f08c00] px-1 text-[11px] text-white tabular-nums">{story.cap}</span>
      {series.title}
    </span>
  ) : status.open ? (
    <button onClick={() => (setSerie(true), setSeed((x) => x + 1))} className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-[#fff1d6] px-3 py-1 text-[12.5px] font-extrabold text-[#b45309] transition hover:-translate-y-0.5">
      {series.title} · Cap. {status.next} <ArrowRight size={13} />
    </button>
  ) : (
    <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-[#f6f7fa] px-3 py-1 text-[12px] font-bold text-muted">
      {series.title} · Cap. {status.next} em {status.inDays} {status.inDays === 1 ? 'dia' : 'dias'}
    </span>
  )
  const text = (
    <div className="rounded-2xl bg-[#fff8ea] p-4 sm:p-5">
      <div className="mb-2 flex items-center gap-2">
        <h3 className="min-w-0 flex-1 font-display text-lg font-extrabold">{story.titulo}</h3>
        <ListenButton text={story.texto} />
        <ListenButton text={story.texto} slow />
      </div>
      <p className={`text-[16px] leading-relaxed text-slate-700 transition ${onlyListen && step === 'ler' ? 'blur-[6px] select-none' : ''}`}>{story.texto}</p>
    </div>
  )

  return (
    <div ref={box}>
      {step === 'ler' && (
        <div>
          {seriesPill}
          {text}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <EnBtn
              tone="rosa"
              big
              onClick={() => {
                readSecs.current = Math.min(600, (Date.now() - t0.current) / 1000)
                setStep('contar')
              }}
            >
              <RotateCcw size={18} className="act-ic act-spin" /> Recontar
            </EnBtn>
            <button onClick={() => setOnlyListen((v) => !v)} aria-pressed={onlyListen} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${onlyListen ? 'bg-[#16181d] text-white' : 'bg-[#f1f2f5] text-slate-600 hover:bg-[#e8e9ee]'}`}>
              <Ear size={14} /> Só ouvir
            </button>
            <button onClick={avulsa} className="ml-auto grid h-9 w-9 place-items-center rounded-xl text-muted hover:bg-[#f1f3f8] hover:text-ink" aria-label="Outra história" title="Outra história">
              <Shuffle size={17} />
            </button>
          </div>
        </div>
      )}
      {step === 'contar' &&
        (!spoken ? (
          <SpeakRecorder theme={story.titulo} seconds={0} onDone={(s) => (setSpoken(s), countWords(s.text) >= 5 ? void grade(s) : undefined)} />
        ) : busy ? (
          <div className="flex flex-col items-center py-5">
            <Capybara pose="pensando" size={86} />
            <Spinner color={EN_COLOR} />
          </div>
        ) : (
          <div className="py-3 text-center">
            <p className="mb-3 text-sm font-semibold text-rose-700">{error || 'Quase nada foi captado.'}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {error && (
                <EnBtn onClick={() => void grade(spoken)}>
                  <RotateCcw size={16} className="act-ic act-spin" /> Tentar de novo
                </EnBtn>
              )}
              <EnBtn tone="cinza" onClick={() => setSpoken(null)}>
                Falar de novo
              </EnBtn>
            </div>
          </div>
        ))}
      {step === 'nota' && fb && (
        <div>
          <Feedback nota={fb.nota} comentario={fb.comentario} corrigido={fb.corrigido} erros={fb.erros} frases={fb.frases} misheard={fb.misheard}>
            <div className="space-y-1.5">
              {story.ideias.map((idea, i) => (
                <div key={i} className={`flex items-start gap-2 rounded-xl px-3 py-2 text-sm ${fb.got[i] ? 'bg-[#eafaf3] text-[#0b5c43]' : 'bg-[#f6f7fa] text-slate-500'}`}>
                  <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full text-white ${fb.got[i] ? 'bg-[#22b573]' : 'bg-slate-300'}`}>{fb.got[i] ? <Check size={10} strokeWidth={4} /> : <X size={10} strokeWidth={4} />}</span>
                  {idea}
                </div>
              ))}
            </div>
          </Feedback>
          {peek && <div className="en-rise mt-4">{text}</div>}
          <div className="mt-5 flex flex-wrap gap-2">
            <EnBtn big onClick={avulsa}>
              <Shuffle size={18} className="act-ic act-spin" /> Outra história
            </EnBtn>
            {!peek && (
              <EnBtn tone="cinza" onClick={() => setPeek(true)}>
                <Eye size={16} /> Ver a história
              </EnBtn>
            )}
            <EnBtn tone="cinza" onClick={onClose}>
              Fechar
            </EnBtn>
          </div>
        </div>
      )}
    </div>
  )
}
