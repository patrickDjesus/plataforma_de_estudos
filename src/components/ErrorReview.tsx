import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, ChevronDown, RotateCcw, Sparkles, X } from 'lucide-react'
import { reviewErrorEntry, setErrorReason } from '../db/repo'
import type { ErrorEntry, ErrorReason } from '../db/types'
import type { useSubjectMap } from '../db/hooks'
import { getAI } from '../lib/ai'
import { REASON_LABEL, CATEGORY_LABEL } from '../lib/errors'
import { canVary, errTag, parseReviewQ, questionOf, reviewPrompt, stepsOf, type StoredQ } from '../lib/errorReview'
import { playSfx } from '../lib/sfx'
import { Capybara } from './Capybara'
import { Fx, FxText } from './Fx'
import { MathText } from './MathText'
import { SubjectIcon } from './SubjectIcon'

const SOURCE_LABEL = { desafio: 'Desafio', questoes: 'Questões', flashcard: 'Flashcard', escrita: 'Escrita', rush: 'Rush', simulado: 'Simulado', codigo: 'Código', banco: 'Banco de dados' }
const L = 'ABCDE'
/** Questão nova já montada (não pede de novo ao voltar para a mesma revisão). */
const made = new Map<string, StoredQ>()

type Src = 'nova' | 'original'

/** Revisão de um erro: questão nova da mesma ideia (ou a original), alternativas clicáveis e correção na hora. */
export function ReviewCard({ e, subjects, position, onNext }: { e: ErrorEntry; subjects: ReturnType<typeof useSubjectMap>; position: string; onNext: () => void }) {
  const s = e.subjectId ? subjects.get(e.subjectId) : undefined
  const color = s?.color ?? '#0284c7'
  const orig = questionOf(e)
  const key = `${e.id}|${e.due}`
  const vary = canVary(e)
  const [src, setSrc] = useState<Src>(vary ? 'nova' : 'original')
  const [nova, setNova] = useState<StoredQ | null>(() => made.get(key) ?? null)
  const [loading, setLoading] = useState(vary && !made.has(key))
  const [failed, setFailed] = useState(false)
  const [pick, setPick] = useState<number | null>(null)
  const [typed, setTyped] = useState('')
  const [shown, setShown] = useState(false)
  const [ok, setOk] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const ctl = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!vary || made.has(key)) return
    const c = (ctl.current = new AbortController())
    ;(async () => {
      try {
        const ai = await getAI()
        if (!ai) throw new Error('sem IA')
        const text = await ai.text(reviewPrompt(orig, e, s?.name ?? 'Geral'), { tier: 'default', fresh: true, signal: c.signal })
        const q = parseReviewQ(text, orig)
        if (!q) throw new Error('questão inválida')
        made.set(key, q)
        if (!c.signal.aborted) setNova(q)
      } catch {
        if (!c.signal.aborted) {
          setFailed(true)
          setSrc('original')
        }
      } finally {
        if (!c.signal.aborted) setLoading(false)
      }
    })()
    return () => c.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const q = src === 'nova' && nova ? nova : orig
  const mc = q.alternativas.length >= 2 && q.correta !== null
  const answered = mc ? pick !== null : shown

  const choose = (i: number) => {
    if (pick !== null) return
    setPick(i)
    const good = i === q.correta
    setOk(good)
    playSfx(good ? 'ok' : 'bad')
  }
  const switchTo = (to: Src) => {
    if (answered || to === src) return
    setSrc(to)
    setPick(null)
    setOk(null)
  }
  const finish = async (good: boolean) => {
    if (busy) return
    setBusy(true)
    await reviewErrorEntry(e.id, good)
    onNext()
  }

  const steps = stepsOf(q.resolucao)
  const wrongWhy = mc && pick !== null && pick !== q.correta ? q.erros[pick] : ''
  const tag = wrongWhy ? errTag(wrongWhy) : null

  return (
    <div className="page-in mx-auto max-w-2xl">
      <div className="overflow-hidden rounded-[28px] border border-line bg-white shadow-[0_24px_50px_-28px_rgba(16,24,40,0.4)]">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs font-semibold sm:px-6" style={{ background: `${color}14`, color }}>
          <span className="flex min-w-0 items-center gap-2">
            {s && <SubjectIcon subject={s} size={22} />}
            <span className="truncate">
              {s?.name ?? (e.source === 'codigo' || e.source === 'banco' ? 'Programação' : 'Treino de escrita')} · {SOURCE_LABEL[e.source]}
              {e.category ? ` · ${CATEGORY_LABEL[e.category]}` : ''}
            </span>
          </span>
          <span className="flex items-center gap-2 text-muted">
            {position}
            <span className="flex gap-1" title="Acerte 2 vezes seguidas para resolver">
              {[0, 1].map((k) => (
                <span key={k} className={`h-2 w-2 rounded-full ${k < e.streak ? 'bg-emerald-500' : 'bg-slate-300'}`} />
              ))}
            </span>
          </span>
        </div>

        <div className="px-5 py-5 sm:px-7 sm:py-6">
          {vary && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="flex rounded-xl bg-[#f1f2f5] p-1 text-xs font-bold">
                {(['nova', 'original'] as Src[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    disabled={answered || (t === 'nova' && !nova)}
                    onClick={() => switchTo(t)}
                    className={`flex items-center gap-1 rounded-lg px-3 py-1.5 transition disabled:opacity-50 ${src === t ? 'bg-white shadow-sm' : 'text-muted'}`}
                  >
                    {t === 'nova' ? <Sparkles size={13} /> : <RotateCcw size={13} />}
                    {t === 'nova' ? 'Questão nova' : 'A original'}
                  </button>
                ))}
              </div>
              {e.concept && <span className="truncate rounded-full bg-[#f6f7f9] px-2.5 py-1 text-[11px] font-semibold text-muted">{e.concept}</span>}
              {failed && <span className="text-[11px] text-muted">Sem questão nova agora, vai a original.</span>}
            </div>
          )}

          {src === 'nova' && loading ? (
            <div className="grid justify-items-center gap-3 py-8 text-center">
              <Capybara pose="pensando" size={84} />
              <div className="font-display font-bold">Montando uma questão nova da mesma ideia…</div>
              <div className="w-full max-w-md space-y-2">
                {[90, 70, 80, 60].map((w, k) => (
                  <div key={k} className="h-3 animate-pulse rounded-full bg-[#eef0f4]" style={{ width: `${w}%` }} />
                ))}
              </div>
              <button type="button" onClick={() => (ctl.current?.abort(), setLoading(false), setSrc('original'))} className="text-xs font-bold text-muted underline">
                Responder a original
              </button>
            </div>
          ) : (
            <>
              <MathText text={q.enunciado} className="text-[15.5px] leading-relaxed whitespace-pre-wrap text-ink" />

              {mc ? (
                <div className="mt-4 grid gap-2">
                  {q.alternativas.map((a, i) => {
                    const right = pick !== null && i === q.correta
                    const wrong = pick === i && i !== q.correta
                    return (
                      <button
                        key={i}
                        type="button"
                        disabled={pick !== null}
                        onClick={() => choose(i)}
                        className={`grid grid-cols-[30px_1fr] items-start gap-3 rounded-2xl border-2 px-3 py-2.5 text-left text-[14.5px] leading-snug transition ${
                          right
                            ? 'border-emerald-400 bg-emerald-50'
                            : wrong
                              ? 'border-rose-400 bg-rose-50'
                              : pick !== null
                                ? 'border-line opacity-60'
                                : 'border-line hover:-translate-y-0.5 hover:border-brand'
                        }`}
                      >
                        <span
                          className={`grid h-[28px] w-[28px] place-items-center rounded-full font-display text-sm font-bold ${
                            right ? 'bg-emerald-500 text-white' : wrong ? 'bg-rose-500 text-white' : 'bg-[#f1f2f5] text-ink'
                          }`}
                        >
                          {right ? <Check size={15} /> : wrong ? <X size={15} /> : L[i]}
                        </span>
                        <MathText as="span" text={a} className="pt-0.5 break-words" />
                      </button>
                    )
                  })}
                </div>
              ) : (
                !shown && (
                  <div className="mt-4 grid gap-2">
                    <textarea
                      value={typed}
                      onChange={(ev) => setTyped(ev.target.value)}
                      rows={2}
                      placeholder="Sua resposta (opcional)"
                      className="w-full resize-none rounded-xl border-2 border-line px-3 py-2 text-sm outline-none focus:border-brand"
                    />
                    <button type="button" onClick={() => setShown(true)} className="justify-self-start rounded-2xl bg-ink px-5 py-2.5 text-sm font-bold text-white hover:bg-black">
                      Ver a resposta
                    </button>
                  </div>
                )
              )}

              {answered && (
                <div className="capi-pop mt-5 grid gap-3">
                  {mc && (
                    <div className={`flex items-center gap-3 rounded-2xl px-4 py-3 ${ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
                      <Capybara pose={ok ? 'comemorando' : 'pensando'} size={48} />
                      <div className="text-sm">
                        <div className="font-display text-base font-bold">{ok ? 'Agora foi!' : `Ainda não. Era a ${L[q.correta ?? 0]}.`}</div>
                        {tag ? (
                          <div>
                            <span className="mr-1.5 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold">{tag[0]}</span>
                            <MathText as="span" text={tag[1]} />
                          </div>
                        ) : wrongWhy ? (
                          <MathText as="span" text={wrongWhy} />
                        ) : null}
                      </div>
                    </div>
                  )}

                  {!mc && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="rounded-2xl bg-[#f6f7f9] p-3.5 text-sm">
                        <div className="text-[11px] font-bold text-muted uppercase">{typed.trim() ? 'Você respondeu agora' : 'Da primeira vez'}</div>
                        <MathText text={typed.trim() || e.yourAnswer || '—'} className="font-semibold whitespace-pre-wrap" />
                      </div>
                      <div className="rounded-2xl bg-emerald-50 p-3.5 text-sm">
                        <div className="text-[11px] font-bold text-emerald-700 uppercase">Certo</div>
                        <MathText text={q.gabarito} className="font-semibold whitespace-pre-wrap" />
                      </div>
                    </div>
                  )}

                  {steps.length > 0 && (
                    <div className="grid gap-2 rounded-2xl bg-[#f6f7f9] px-4 py-3">
                      <span className="text-[11px] font-bold tracking-wider text-muted uppercase">Como resolver</span>
                      <ol className="grid gap-1.5">
                        {steps.map((l, k) => (
                          <li key={k} className="grid grid-cols-[24px_1fr] items-start gap-2.5 rounded-xl bg-white px-3 py-2 text-sm leading-relaxed">
                            <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-brand font-display text-xs font-bold text-white">{k + 1}</span>
                            <MathText as="span" text={l} className="break-words" />
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {q.ideia && (
                    <div className="rounded-2xl bg-amber-50 px-4 py-3 text-sm">
                      <b>
                        <Fx name="bulb" /> Ideia-chave:{' '}
                      </b>
                      <MathText as="span" text={q.ideia} />
                    </div>
                  )}

                  {src === 'nova' && <Original q={orig} e={e} />}

                  {!e.reason && ok === false && (
                    <div>
                      <div className="mb-1.5 text-xs font-semibold text-muted">Por que errou da primeira vez?</div>
                      <div className="flex flex-wrap gap-1.5">
                        {(Object.keys(REASON_LABEL) as ErrorReason[]).map((r) => (
                          <button key={r} type="button" onClick={() => setErrorReason(e.id, r)} className="rounded-full bg-[#f1f2f5] px-3 py-1.5 text-xs font-semibold hover:bg-[#e8e9ee]">
                            <FxText text={REASON_LABEL[r].emoji} /> {REASON_LABEL[r].label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {mc ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => finish(!!ok)}
                      className="mt-1 flex items-center justify-center gap-2 rounded-2xl bg-ink py-3 font-bold text-white hover:bg-black disabled:opacity-60"
                    >
                      Próxima <ArrowRight size={17} />
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <button type="button" disabled={busy} onClick={() => finish(false)} className="flex items-center justify-center gap-2 rounded-2xl bg-rose-50 py-3 font-bold text-rose-700 hover:bg-rose-100">
                        <X size={18} /> Errei
                      </button>
                      <button type="button" disabled={busy} onClick={() => finish(true)} className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-50 py-3 font-bold text-emerald-700 hover:bg-emerald-100">
                        <Check size={18} /> Acertei
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/** A questão que ele errou antes, fechada por padrão. */
function Original({ q, e }: { q: StoredQ; e: ErrorEntry }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-2xl border border-line">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-bold text-muted">
        A questão que você errou antes
        <ChevronDown size={15} className={`transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="grid gap-2 border-t border-line px-4 py-3 text-sm">
          <MathText text={q.enunciado} className="leading-relaxed whitespace-pre-wrap" />
          {q.alternativas.length > 0 && (
            <ul className="grid gap-1">
              {q.alternativas.map((a, i) => (
                <li key={i} className={`grid grid-cols-[20px_1fr] gap-1.5 ${i === q.correta ? 'font-semibold text-emerald-700' : 'text-slate-600'}`}>
                  <b>{L[i]})</b>
                  <MathText as="span" text={a} />
                </li>
              ))}
            </ul>
          )}
          <div className="text-xs text-rose-700">
            Você marcou: <MathText as="span" text={e.yourAnswer || '—'} />
          </div>
        </div>
      )}
    </div>
  )
}
