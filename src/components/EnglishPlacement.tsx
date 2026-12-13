import { useRef, useState } from 'react'
import { ArrowRight, BookOpen, Languages, Mic, X } from 'lucide-react'
import { addPhrase, logEnglish, saveEnglishLevel } from '../db/english'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { CEFR_NAME, PLACEMENT_READING, PLACEMENT_SPEAK, PLACEMENT_TRANSLATE, cefrIndex, cefrOf, placementLevel, placementPrompt, similarity } from '../lib/english'
import { Capybara } from './Capybara'
import { Spinner } from './Voice'
import { Card } from './ui'
import { EN_COLOR, EnBtn, LevelBadge, SayIt, needAI } from './EnglishKit'
import { FlashArt, OutsideArt, SpeakArt } from './EnglishArt'
import { SpeakRecorder, type Spoken } from './EnglishDrills'

type Step = 'leitura' | 'traducao' | 'fala' | 'avaliando' | 'resultado'
const STEPS = [
  { id: 'leitura', label: 'Leitura', icon: BookOpen },
  { id: 'traducao', label: 'Tradução', icon: Languages },
  { id: 'fala', label: 'Fala', icon: Mic },
] as const

/** Nivelamento (~8 min): leitura, traduções que vão ficando difíceis e 1 minuto falando. */
export function EnglishPlacement({ onDone, onCancel }: { onDone: (level: number) => void; onCancel: () => void }) {
  const [step, setStep] = useState<Step>('leitura')
  const [pIdx, setPIdx] = useState(0)
  const [picks, setPicks] = useState<(number | null)[]>([null, null])
  const [reading, setReading] = useState<number[]>([])
  const [answers, setAnswers] = useState<string[]>([])
  const [result, setResult] = useState<{ level: number; reading: number; translate: number; speak: number | null } | null>(null)
  const t0 = useRef(Date.now())
  const box = useRef<HTMLDivElement>(null)

  const nextPassage = () => {
    const p = PLACEMENT_READING[pIdx]
    const ok = p.questions.filter((q, i) => picks[i] === q.answer).length
    const r = [...reading, ok]
    setReading(r)
    if (ok < 2 || pIdx + 1 >= PLACEMENT_READING.length) setStep('traducao')
    else {
      setPIdx(pIdx + 1)
      setPicks([null, null])
    }
  }

  const answer = (text: string) => {
    const a = [...answers, text]
    setAnswers(a)
    // duas seguidas sem saber: para aqui
    const skipped2 = a.length >= 2 && !a[a.length - 1] && !a[a.length - 2]
    if (skipped2 || a.length >= PLACEMENT_TRANSLATE.length) setStep('fala')
  }

  const evaluate = async (s: Spoken | null) => {
    setStep('avaliando')
    const items = PLACEMENT_TRANSLATE.slice(0, answers.length).map((t, i) => ({ pt: t.pt, answer: answers[i] }))
    let notes: number[] = items.map((it, i) => (it.answer ? (similarity(it.answer, PLACEMENT_TRANSLATE[i].en) >= 0.9 ? 2 : similarity(it.answer, PLACEMENT_TRANSLATE[i].en) >= 0.6 ? 1 : 0) : 0))
    let naturals = PLACEMENT_TRANSLATE.map((t) => t.en)
    let speak: number | null = null
    try {
      const ai = await needAI()
      const o = await ai.json<{ traducoes?: { nota?: unknown; natural?: unknown }[]; fala?: { nivel?: unknown } }>(placementPrompt(items, s?.text ?? '', !!s?.typed), { fresh: true })
      const tr = Array.isArray(o?.traducoes) ? o.traducoes : []
      if (tr.length) {
        notes = items.map((it, i) => (it.answer ? Math.max(0, Math.min(2, Math.round(Number(tr[i]?.nota) || 0))) : 0))
        naturals = naturals.map((n, i) => String(tr[i]?.natural ?? '').trim() || n)
      }
      speak = s && s.text.trim() ? cefrIndex(String(o?.fala?.nivel ?? '')) : null
    } catch {
      /* sem IA: fica a conta local */
    }
    const level = placementLevel(reading, notes, speak)
    await saveEnglishLevel(level, true)
    void logEnglish('nivel', { seconds: (Date.now() - t0.current) / 1000, items: items.length, correct: notes.filter((n) => n === 2).length })
    for (let i = 0; i < PLACEMENT_TRANSLATE.length; i++) if ((notes[i] ?? 0) < 2 && PLACEMENT_TRANSLATE[i].level <= level + 1) void addPhrase({ pt: PLACEMENT_TRANSLATE[i].pt, en: naturals[i], source: 'nivel' })
    setResult({ level, reading: reading.reduce((a, b) => a + b, 0), translate: notes.reduce((a, b) => a + b, 0), speak })
    setStep('resultado')
    playSfx('badge')
    window.setTimeout(() => {
      const [x, y] = centerOf(box.current)
      confetti(x, y, 90, ['#6a3fd6', '#ffd34d', '#ffffff', '#e66fb5'])
    }, 200)
  }

  const cur = STEPS.findIndex((s) => s.id === step)
  const head = (
    <div className="mb-5 flex items-center gap-2">
      {STEPS.map((s, i) => {
        const Icon = s.icon
        const on = i === cur
        const done = cur < 0 || i < cur
        return (
          <span key={s.id} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${on ? 'bg-[#6a3fd6] text-white' : done ? 'bg-[#f3eeff] text-[#6a3fd6]' : 'bg-[#f1f2f5] text-slate-500'}`}>
            <Icon size={14} /> <span className={on ? '' : 'max-sm:hidden'}>{s.label}</span>
          </span>
        )
      })}
      {step !== 'resultado' && (
        <button onClick={onCancel} className="ml-auto grid h-9 w-9 place-items-center rounded-xl text-muted hover:bg-[#f1f3f8] hover:text-ink" aria-label="Sair">
          <X size={18} />
        </button>
      )}
    </div>
  )

  return (
    <Card className="mx-auto max-w-3xl p-5 sm:p-7">
      <div ref={box}>
        {head}
        {step === 'leitura' && (
          <div key={pIdx} className="rk-pop-in">
            <p className="mb-5 rounded-2xl bg-[#f6f3ff] p-4 text-[15px] leading-relaxed sm:text-base">{PLACEMENT_READING[pIdx].text}</p>
            <div className="space-y-4">
              {PLACEMENT_READING[pIdx].questions.map((q, qi) => (
                <div key={qi}>
                  <p className="mb-2 font-bold">{q.q}</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((o, oi) => (
                      <button
                        key={oi}
                        onClick={() => setPicks((p) => p.map((v, i) => (i === qi ? oi : v)))}
                        className={`rounded-xl border px-3 py-2.5 text-left text-sm transition ${picks[qi] === oi ? 'border-[#6a3fd6] bg-[#f3eeff] font-semibold text-[#6a3fd6]' : 'border-line bg-white hover:border-[#c9b8ff]'}`}
                      >
                        {o}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <EnBtn className="mt-5" disabled={picks.some((p) => p === null)} onClick={nextPassage}>
              Continuar <ArrowRight size={17} className="act-ic act-go" />
            </EnBtn>
          </div>
        )}
        {step === 'traducao' && (
          <div key={answers.length} className="rk-pop-in">
            <div className="mb-3 text-xs font-bold text-muted tabular-nums">
              {answers.length + 1}/{PLACEMENT_TRANSLATE.length}
            </div>
            <p className="mb-4 font-display text-[22px] leading-snug font-bold">{PLACEMENT_TRANSLATE[answers.length].pt}</p>
            <SayIt submitLabel="Próxima" onSubmit={answer} onSkip={() => answer('')} />
          </div>
        )}
        {step === 'fala' && (
          <SpeakRecorder
            theme={PLACEMENT_SPEAK}
            onDone={(s) => void evaluate(s)}
          />
        )}
        {step === 'avaliando' && (
          <div className="flex flex-col items-center py-8">
            <Capybara pose="pensando" size={110} />
            <div className="mt-2">
              <Spinner color={EN_COLOR} />
            </div>
          </div>
        )}
        {step === 'resultado' && result && (
          <div className="rk-pop-in flex flex-col items-center py-2 text-center">
            <LevelBadge level={result.level} size={112} />
            <h2 className="mt-3 font-display text-2xl font-extrabold">{CEFR_NAME[cefrOf(result.level)]}</h2>
            <div className="mt-4 grid w-full max-w-md grid-cols-3 gap-2">
              {[
                { art: <OutsideArt kind="leitura" size={38} />, v: `${result.reading}/6`, l: 'Leitura' },
                { art: <FlashArt size={38} />, v: `${result.translate}/12`, l: 'Tradução' },
                { art: <SpeakArt size={38} />, v: result.speak ? cefrOf(result.speak) : '–', l: 'Fala' },
              ].map(({ art, v, l }) => (
                <div key={l} className="en-hov flex flex-col items-center gap-1 rounded-2xl bg-[#f6f3ff] p-3">
                  {art}
                  <b className="font-display text-lg tabular-nums">{v}</b>
                  <span className="text-[11px] font-bold text-muted">{l}</span>
                </div>
              ))}
            </div>
            <EnBtn big className="mt-6" onClick={() => onDone(result.level)}>
              Começar o treino <ArrowRight size={18} className="act-ic act-go" />
            </EnBtn>
          </div>
        )}
      </div>
    </Card>
  )
}

