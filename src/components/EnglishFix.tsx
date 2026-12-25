import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, Flame, Lightbulb, RotateCcw, Wrench } from 'lucide-react'
import type { EnError, EnSound } from '../db/types'
import { logEnglish, markFicha, saveFix } from '../db/english'
import { tipoKey, tipoLabel } from '../lib/ficha'
import { ERR_TIPOS, fixMaybe, fixPrompt, fixedIt, similarity, wordCheck, wordDiff, type Misheard, type Verdict, type WordMark } from '../lib/english'
import { toISODate } from '../lib/dates'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { EnBtn, ListenButton, SayIt, needAI, useSpeaker } from './EnglishKit'
import { HowItSounds } from './EnglishSound'
import { WordLine } from './EnglishPractice'

/* Conserto relâmpago (v159): em vez de ler o toque, ele conserta falando e repete a certa. */

/** Conserto certo? Conta local primeiro; perto mas diferente (outra ordem/palavra), pergunta à IA. */
async function checkFix(orig: string, target: string, attempt: string, spoken = false): Promise<boolean> {
  if (fixedIt(orig, target, attempt)) return true
  if (!fixMaybe(target, attempt)) return false
  try {
    const ai = await needAI()
    const o = await ai.json<{ ok?: unknown }>(fixPrompt(orig, target, attempt, spoken), { tier: 'quick', fresh: true })
    return o?.ok === true
  } catch {
    return false
  }
}

/** Correção de relance: o que saiu riscado em vermelho, o que entrou em verde. */
export function DiffLine({ from, to, className = '' }: { from: string; to: string; className?: string }) {
  const toks = wordDiff(from, to)
  const same = toks.filter((t) => t.k === 'same').length
  // frase quase toda diferente: riscar palavra por palavra confunde; mostra a dele riscada e a certa embaixo
  if (from.trim() && same < Math.max(1, toks.filter((t) => t.k !== 'del').length * 0.4))
    return (
      <div className={className}>
        <p className="text-[0.72em] font-semibold text-rose-500 line-through decoration-rose-400">{from}</p>
        <p className="leading-snug text-emerald-700">{to}</p>
      </div>
    )
  return (
    <p className={`leading-snug ${className}`}>
      {toks.map((t, i) => (
        <span key={i}>
          {t.k === 'same' && <span className="text-ink">{t.w}</span>}
          {t.k === 'del' && <span className="font-semibold text-rose-500 line-through decoration-rose-400 decoration-2">{t.w}</span>}
          {t.k === 'add' && <span className="fx-add rounded-md bg-emerald-100 px-1 font-extrabold text-emerald-700">{t.w}</span>}{' '}
        </span>
      ))}
    </p>
  )
}

/** A frase dele com o pedaço errado piscando e um espaço onde falta palavra (sem entregar a resposta). */
function MarkedAnswer({ from, to }: { from: string; to: string }) {
  const toks = wordDiff(from, to)
  const out: { w: string; k: 'same' | 'bad' | 'gap' }[] = []
  for (const t of toks) {
    if (t.k === 'same') out.push({ w: t.w, k: 'same' })
    else if (t.k === 'del') out.push({ w: t.w, k: 'bad' })
    else if (out[out.length - 1]?.k !== 'bad' && out[out.length - 1]?.k !== 'gap') out.push({ w: '', k: 'gap' })
  }
  return (
    <p className="font-display text-[21px] leading-relaxed font-bold sm:text-[23px]">
      {out.map((t, i) => (
        <span key={i}>
          {t.k === 'same' && <span className="text-ink">{t.w}</span>}
          {t.k === 'bad' && <span className="fx-bad rounded-md px-1 text-rose-600 underline decoration-rose-400 decoration-wavy decoration-2 underline-offset-4">{t.w}</span>}
          {t.k === 'gap' && <span className="fx-gap inline-block h-[1.05em] w-10 translate-y-1 rounded-md border-2 border-dashed border-rose-400 bg-rose-50" />}{' '}
        </span>
      ))}
    </p>
  )
}

/** A frase certa com as palavras que mudaram em lacuna (só a 1ª letra aparece). */
function ClozeLine({ from, to }: { from: string; to: string }) {
  const toks = wordDiff(from, to).filter((t) => t.k !== 'del')
  return (
    <p className="font-display text-[19px] leading-relaxed font-bold text-ink">
      {toks.map((t, i) => {
        if (t.k === 'same') return <span key={i}>{t.w} </span>
        const m = t.w.match(/^([\p{L}\p{N}'’]+)(.*)$/u)
        const word = m ? m[1] : t.w
        return (
          <span key={i}>
            <span className="rounded-md bg-amber-100 px-1 tracking-[0.12em] text-amber-800">
              {word[0]}
              {'_'.repeat(Math.max(1, word.length - 1))}
            </span>
            {m ? m[2] : ''}{' '}
          </span>
        )
      })}
    </p>
  )
}

/** "Por quê?": a explicação fica fechada, só abre se ele quiser. */
export function WhyToggle({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="mt-3">
      <button type="button" onClick={() => setOpen((o) => !o)} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-bold transition ${open ? 'bg-[#6a3fd6] text-white' : 'bg-[#f3eeff] text-[#6a3fd6] hover:bg-[#e9e0ff]'}`}>
        <Lightbulb size={14} /> Por quê?
      </button>
      {open && <div className="en-rise mt-2 space-y-2">{children}</div>}
    </div>
  )
}

/** A Mendi fala a frase certa (uma vez) e ele repete. */
function RepeatStep({ text, onPass }: { text: string; onPass: () => void }) {
  const sp = useSpeaker()
  const said = useRef(false)
  const [marks, setMarks] = useState<WordMark[] | null>(null)
  useEffect(() => {
    if (!sp || said.current) return
    said.current = true
    void sp.speak(text).catch(() => undefined)
  }, [sp, text])
  return (
    <div className="mt-4">
      <div className="mb-2 flex items-center gap-2 text-[13px] font-extrabold tracking-wide text-[#6a3fd6] uppercase">
        <RotateCcw size={14} strokeWidth={2.8} /> Repita
      </div>
      {marks && <WordLine text={text} marks={marks} className="mb-2 font-display text-[17px] font-bold" />}
      <SayIt
        submitLabel="Repeti"
        onSubmit={(t, spoken) => {
          const r = wordCheck(text, t, !spoken)
          if (r.pass) {
            playSfx('ok')
            onPass()
          } else {
            playSfx('bad')
            setMarks(r.marks)
          }
        }}
      />
    </div>
  )
}

export interface FixResult {
  verdict: Verdict
  answer: string
  natural: string
  points: string[]
  tip?: string
  sound?: EnSound
  misheard: Misheard[]
  phraseId?: string
}

const HEAD: Record<Verdict, { label: string; color: string; bg: string }> = {
  ok: { label: 'Certo!', color: '#0f8a63', bg: '#eafaf3' },
  quase: { label: 'Quase', color: '#b45309', bg: '#fff7e6' },
  errou: { label: 'Conserta aí', color: '#be123c', bg: '#fff1f3' },
  travou: { label: 'Assim fica', color: '#475569', bg: '#f4f5f8' },
}

/**
 * Correção de toda frase do Inglês: 1) conserta o pedaço marcado falando; 2) se não der, vê a correção
 * riscada/verde, ouve a Mendi e repete; o motivo fica no "Por quê?".
 */
export function QuickFix({ r, onNext, nextLabel = 'Próxima' }: { r: FixResult; onNext: () => void; nextLabel?: string }) {
  const changed = !!r.answer.trim() && wordDiff(r.answer, r.natural).some((t) => t.k !== 'same')
  // frase dele muito longe da certa: marcar pedaço não ajuda, vai direto para ver e repetir
  const fixable = changed && similarity(r.answer, r.natural) >= 0.45
  const [step, setStep] = useState<'fix' | 'show' | 'done'>(r.verdict === 'ok' ? 'done' : fixable ? 'fix' : 'show')
  const [busy, setBusy] = useState(false)
  const [fixed, setFixed] = useState(false)
  const [tries, setTries] = useState(0)
  const [shake, setShake] = useState(0)
  // Dica em degraus (v180): 1 = o motivo, 2 = a frase certa com lacunas
  const [hint, setHint] = useState(0)
  const reason = r.points[0] || r.tip
  const box = useRef<HTMLDivElement>(null)
  const head = step === 'done' && fixed ? { label: 'Consertou!', color: '#0f8a63', bg: '#eafaf3' } : step === 'done' && r.verdict !== 'ok' ? { label: 'Isso!', color: '#0f8a63', bg: '#eafaf3' } : HEAD[r.verdict]
  const why = r.points.length > 0 || !!r.tip || !!r.sound || r.misheard.length > 0
  const Why = why ? (
    <WhyToggle>
      {r.points.map((p, i) => (
        <p key={i} className="flex gap-2 text-sm text-slate-700">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#6a3fd6]" />
          {p}
        </p>
      ))}
      {r.tip && <p className="text-[13px] font-semibold text-[#6a3fd6]">{r.tip}</p>}
      <HowItSounds text={r.natural} sound={r.sound} phraseId={r.phraseId} misheard={r.misheard} />
    </WhyToggle>
  ) : null

  const tryFix = async (t: string, spoken = false) => {
    setBusy(true)
    const ok = await checkFix(r.answer, r.natural, t, spoken)
    setBusy(false)
    if (ok) {
      setFixed(true)
      setStep('done')
      window.dispatchEvent(new Event('en:consertou'))
      playSfx('ok')
      const [x, y] = centerOf(box.current)
      confetti(x, y, 28, ['#22b573', '#6a3fd6', '#ffd34d'])
      return
    }
    playSfx('bad')
    setShake((s) => s + 1)
    if (tries >= 1) setStep('show')
    else {
      setTries(1)
      setHint((h) => Math.max(h, 1))
    }
  }

  return (
    <div className="en-rise" ref={box}>
      <div key={shake} className={`rounded-2xl p-4 ${shake ? 'fx-shake' : ''}`} style={{ background: head.bg }}>
        <div className="mb-2 flex items-center gap-2 text-sm font-extrabold" style={{ color: head.color }}>
          {step === 'fix' ? <Wrench size={15} strokeWidth={2.8} /> : step === 'done' ? <Check size={16} strokeWidth={3} /> : null} {step === 'fix' ? 'Conserta aí' : head.label}
          {step === 'fix' && tries > 0 && <span className="ml-auto rounded-full bg-white/80 px-2 py-0.5 text-[11px] text-rose-600">mais 1 chance</span>}
        </div>
        {step === 'fix' && <MarkedAnswer from={r.answer} to={r.natural} />}
        {step === 'fix' && hint > 0 && (
          <div className="en-rise mt-3 space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-3">
            {reason && (
              <p className="flex gap-2 text-[14px] text-slate-700">
                <Lightbulb size={16} className="mt-0.5 shrink-0 text-amber-600" /> {reason}
              </p>
            )}
            {(hint >= 2 || !reason) && <ClozeLine from={r.answer} to={r.natural} />}
          </div>
        )}
        {step === 'show' &&
          (changed ? (
            <DiffLine from={r.answer} to={r.natural} className="font-display text-[20px] font-bold sm:text-[22px]" />
          ) : (
            <p className="font-display text-[20px] leading-snug font-bold text-ink sm:text-[22px]">{r.natural}</p>
          ))}
        {step === 'done' && <p className="font-display text-[20px] leading-snug font-bold text-ink sm:text-[22px]">{r.natural}</p>}
        {step !== 'fix' && (
          <div className="mt-2 flex gap-1.5">
            <ListenButton text={r.natural} small />
            <ListenButton text={r.natural} small slow />
          </div>
        )}
      </div>

      {step === 'fix' && (
        <div className="mt-3">
          <SayIt key={tries} disabled={busy} submitLabel="Consertei" placeholder="Fale ou escreva a frase consertada…" onSubmit={(t, spoken) => void tryFix(t, spoken)} />
          <div className="mt-2 flex flex-wrap gap-2">
            {hint < (reason ? 2 : 1) && (
              <EnBtn tone="ambar" onClick={() => setHint((h) => h + 1)} disabled={busy}>
                <Lightbulb size={16} className="act-ic act-wiggle" /> {hint === 0 ? 'Dica' : 'Mais uma dica'}
              </EnBtn>
            )}
            <EnBtn tone="cinza" onClick={() => setStep('show')}>
              Ver a certa
            </EnBtn>
          </div>
        </div>
      )}
      {step === 'show' && (
        <>
          <RepeatStep text={r.natural} onPass={() => setStep('done')} />
          {Why}
          <div className="mt-3">
            <EnBtn tone="cinza" onClick={onNext}>
              Pular <ArrowRight size={15} />
            </EnBtn>
          </div>
        </>
      )}
      {step === 'done' && (
        <>
          {Why}
          <EnBtn autoFocus className="mt-3" onClick={onNext}>
            {nextLabel} <ArrowRight size={17} className="act-ic act-go" />
          </EnBtn>
        </>
      )}
    </div>
  )
}

/* ---------------- Aquecimento: os erros voltam como jogo ---------------- */

/** Erros dos dias anteriores voltam no começo do treino: conserta falando, combo sobe; o erro volta até acertar de primeira. */
export function WarmupDrill({ items, onDone }: { items: EnError[]; onDone: (r: { verdicts: Verdict[]; seconds: number }) => void }) {
  const [idx, setIdx] = useState(0)
  const [res, setRes] = useState<'ok' | 'miss' | null>(null)
  const [combo, setCombo] = useState(0)
  const [best, setBest] = useState(0)
  const [verdicts, setVerdicts] = useState<Verdict[]>([])
  const [repeated, setRepeated] = useState(false)
  const started = useRef(Date.now())
  const total = useRef(0)
  const box = useRef<HTMLDivElement>(null)
  const e = items[idx]

  const [tries, setTries] = useState(0)
  const [busy, setBusy] = useState(false)
  // Dicas em degraus: 1 = o motivo, 2 = a frase certa com lacunas, 3 = a frase certa (aí é só falar)
  const [hint, setHint] = useState(0)
  const maxHint = 3
  const nextHint = () => setHint((h) => Math.min(maxHint, h + 1 + (h === 0 && !e?.p ? 1 : 0)))
  const answer = async (t: string | null, spoken = false) => {
    setBusy(true)
    const ok = t !== null && (await checkFix(e.de, e.para, t, spoken))
    setBusy(false)
    // 1ª tentativa errada: mais 1 chance (não conta como "de primeira" se acertar depois)
    if (!ok && t !== null && tries === 0) {
      setTries(1)
      // errou a 1ª: já abre a próxima dica
      nextHint()
      playSfx('bad')
      return
    }
    const first = ok && tries === 0 && hint === 0
    const secs = Math.min(60, (Date.now() - started.current) / 1000)
    total.current += secs
    setRes(ok ? 'ok' : 'miss')
    setVerdicts((v) => [...v, ok ? 'ok' : t === null ? 'travou' : 'errou'])
    void saveFix(e.para, first)
    void markFicha([{ k: tipoKey(e.t), l: tipoLabel(e.t), ok: first, ex: first ? undefined : `${e.de.slice(0, 70)} → ${e.para.slice(0, 70)}` }])
    void logEnglish('erros', { seconds: secs, items: 1, correct: ok ? 1 : 0, stuck: t === null ? 1 : 0 })
    if (ok) {
      // combo só sobe de primeira e sem dica; com dica, segura o combo
      const c = first ? combo + 1 : combo
      setCombo(c)
      setBest((b) => Math.max(b, c))
      playSfx(first && c >= 2 ? 'big' : 'ok')
      const [x, y] = centerOf(box.current)
      confetti(x, y, first ? 18 + c * 10 : 14, ['#ff9a3c', '#ffd34d', '#6a3fd6'])
    } else {
      setCombo(0)
      playSfx('bad')
    }
  }
  const next = () => {
    if (idx + 1 >= items.length) return onDone({ verdicts, seconds: total.current })
    setIdx(idx + 1)
    setRes(null)
    setRepeated(false)
    setTries(0)
    setHint(0)
    started.current = Date.now()
  }
  if (!e) return null
  const tipo = ERR_TIPOS[e.t as keyof typeof ERR_TIPOS]
  return (
    <div ref={box}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <span className="flex items-center gap-1">
          {items.map((_, i) => (
            <span key={i} className="h-2 w-6 rounded-full transition-colors" style={{ background: i < verdicts.length ? (verdicts[i] === 'ok' ? '#0f8a63' : '#be123c') : i === idx ? '#ffb27a' : '#eceef3' }} />
          ))}
        </span>
        <span key={combo} className={`fx-combo inline-flex items-center gap-1 rounded-full px-3 py-1 font-display text-sm font-extrabold ${combo ? 'text-white' : 'bg-[#f4f5f8] text-slate-400'}`} style={combo ? { background: 'linear-gradient(145deg, #ffb347, #f0561d)', boxShadow: '0 10px 18px -10px #f0561d' } : undefined}>
          <Flame size={15} strokeWidth={2.6} /> ×{combo}
        </span>
      </div>
      <div className="mb-1 flex items-center gap-2 text-[13px] font-bold text-muted">
        Você disse {e.d && <span>· {dayName(e.d)}</span>}
        {tipo && <span className="rounded-full bg-[#fff1e2] px-2 py-0.5 text-[11px] font-extrabold text-[#c2560f]">{tipo}</span>}
      </div>
      {res === null ? <MarkedAnswer from={e.de} to={e.para} /> : <p className="font-display text-[20px] leading-snug font-bold text-rose-600">“{e.de}”</p>}
      {e.pt && <p className="mt-1 text-[13.5px] font-semibold text-muted">Queria dizer: {e.pt}</p>}
      {res === null && (
        <>
          <p className="mt-2 mb-3 text-[13px] font-bold text-[#6a3fd6]">Conserte o que está marcado e fale a frase inteira.</p>
          {hint > 0 && (
            <div className="en-rise mb-3 space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
              {e.p && (
                <p className="flex gap-2 text-[14px] text-slate-700">
                  <Lightbulb size={16} className="mt-0.5 shrink-0 text-amber-600" /> {e.p}
                </p>
              )}
              {hint === 2 && <ClozeLine from={e.de} to={e.para} />}
              {hint >= 3 && (
                <div className="flex items-center gap-2">
                  <p className="flex-1 font-display text-[19px] font-bold text-emerald-700">{e.para}</p>
                  <ListenButton text={e.para} small />
                </div>
              )}
            </div>
          )}
          {tries > 0 && <p className="fx-shake mb-2 text-sm font-extrabold text-rose-600">Ainda não · mais 1 chance</p>}
          <SayIt key={`${idx}-${tries}`} disabled={busy} submitLabel="Consertei" placeholder="Fale do jeito certo…" onSubmit={(t, spoken) => void answer(t, spoken)} onSkip={() => void answer(null)} />
          {hint < maxHint && (
            <EnBtn tone="ambar" className="mt-2" onClick={nextHint} disabled={busy}>
              <Lightbulb size={16} className="act-ic act-wiggle" /> {hint === 0 ? 'Dica' : hint === 1 ? 'Mais uma dica' : 'Mostrar a frase'}
            </EnBtn>
          )}
        </>
      )}
      {res === 'ok' && (
        <div className="en-rise">
          <div className="rounded-2xl bg-[#eafaf3] p-4">
            <div className="mb-1.5 flex items-center gap-2 text-sm font-extrabold text-[#0f8a63]">
              <Check size={16} strokeWidth={3} /> {tries === 0 && hint === 0 && combo >= 2 ? `Combo ×${combo}!` : 'Consertou!'}
            </div>
            <div className="flex items-center gap-2">
              <p className="flex-1 font-display text-[20px] font-bold text-ink">{e.para}</p>
              <ListenButton text={e.para} small />
            </div>
          </div>
          <EnBtn autoFocus className="mt-3" onClick={next}>
            {idx + 1 >= items.length ? 'Continuar' : 'Próxima'} <ArrowRight size={17} className="act-ic act-go" />
          </EnBtn>
        </div>
      )}
      {res === 'miss' && (
        <div className="en-rise">
          <div className="rounded-2xl bg-[#fff1f3] p-4">
            <div className="mb-1.5 text-sm font-extrabold text-[#be123c]">Assim fica · volta outro dia</div>
            <DiffLine from={e.de} to={e.para} className="font-display text-[20px] font-bold" />
          </div>
          {!repeated ? (
            <RepeatStep text={e.para} onPass={() => setRepeated(true)} />
          ) : (
            <p className="mt-3 flex items-center gap-1.5 text-sm font-bold text-[#0f8a63]">
              <Check size={15} strokeWidth={3} /> Repetiu certinho
            </p>
          )}
          {e.p && (
            <WhyToggle>
              <p className="text-sm text-slate-700">{e.p}</p>
            </WhyToggle>
          )}
          <div className="mt-3">
            {repeated ? (
              <EnBtn autoFocus onClick={next}>
                {idx + 1 >= items.length ? 'Continuar' : 'Próxima'} <ArrowRight size={17} className="act-ic act-go" />
              </EnBtn>
            ) : (
              <EnBtn tone="cinza" onClick={next}>
                Pular <ArrowRight size={15} />
              </EnBtn>
            )}
          </div>
        </div>
      )}
      {best >= 3 && idx + 1 >= items.length && res === 'ok' && <p className="mt-2 text-xs font-bold text-[#c2560f]">Melhor combo: ×{best}</p>}
    </div>
  )
}

function dayName(d: string) {
  const diff = Math.round((new Date(toISODate(new Date()) + 'T12:00:00').getTime() - new Date(d + 'T12:00:00').getTime()) / 86400000)
  return diff <= 1 ? 'ontem' : `há ${diff} dias`
}
