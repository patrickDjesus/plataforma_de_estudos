import { useEffect, useState } from 'react'
import { ArrowRight, Home, Laptop, Shuffle, TrendingDown, TrendingUp } from 'lucide-react'
import type { EnError } from '../db/types'
import { markChunks, markDoor, saveFoco } from '../db/english'
import { chunkPrompt, errorDrillPrompt, groupErrors, nextChunks, type Chunk, type ErrGroup, type Foco, type Verdict } from '../lib/english'
import { Capybara } from './Capybara'
import { Spinner } from './Voice'
import { Card } from './ui'
import { EN_COLOR, EnBtn, ListenButton, aiMsg, needAI } from './EnglishKit'
import { ErrorsArt } from './EnglishArt'
import { TranslateDrill, readItems, workFor, type TItem } from './EnglishDrills'
import { DoneScreen } from './EnglishPractice'

/* ---------------- Foco: vida, misto ou trabalho ---------------- */

const FOCOS: { id: Foco; label: string; icon: typeof Home }[] = [
  { id: 'vida', label: 'Vida', icon: Home },
  { id: 'misto', label: 'Misto', icon: Shuffle },
  { id: 'trabalho', label: 'Trabalho', icon: Laptop },
]

/** Tema das frases, falas, histórias e cenas. Trabalho usa o que você fez no Código. */
export function FocoToggle({ foco, className = '' }: { foco: Foco; className?: string }) {
  return (
    <div className={`flex rounded-2xl bg-[#f1f3f8] p-1 ${className}`} role="radiogroup" aria-label="Foco">
      {FOCOS.map(({ id, label, icon: Icon }) => {
        const on = foco === id
        return (
          <button
            key={id}
            role="radio"
            aria-checked={on}
            onClick={() => void saveFoco(id)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-[13px] font-bold transition ${on ? 'bg-white text-[#6a3fd6] shadow-[0_4px_10px_-6px_rgba(16,24,40,.4)]' : 'text-muted hover:text-ink'}`}
          >
            <Icon size={14} /> {label}
          </button>
        )
      })}
    </div>
  )
}

/* ---------------- Pedaços prontos ---------------- */

type ChunkItem = TItem & { chunk: Chunk }

/** Conhece 5 pedaços (phrasal verbs e expressões) e depois usa cada um numa tradução. */
export function ChunksDrill({ level, foco, seen, onClose, onMore }: { level: number; foco: Foco; seen: Record<string, string>; onClose: () => void; onMore: () => void }) {
  const [chunks] = useState(() => nextChunks(seen, level, foco, 5))
  const [items, setItems] = useState<ChunkItem[] | null>(null)
  const [error, setError] = useState('')
  const [load, setLoad] = useState(0)
  const [step, setStep] = useState<'conhecer' | 'praticar' | 'fim'>('conhecer')
  const [result, setResult] = useState<Verdict[]>([])

  useEffect(() => {
    let alive = true
    setError('')
    ;(async () => {
      const ai = await needAI()
      const o = await ai.json<{ frases?: { id?: unknown }[] }>(chunkPrompt(chunks, level, await workFor(foco)), { fresh: true })
      const raw = Array.isArray(o?.frases) ? o.frases : []
      const out: ChunkItem[] = []
      chunks.forEach((c, i) => {
        const f = raw.find((x) => String(x?.id ?? '') === c.id) ?? raw[i]
        try {
          const [it] = readItems([f], 1)
          out.push({ ...it, tip: `${c.en} = ${c.pt}`, chunk: c })
        } catch {
          /* sem frase para esse pedaço */
        }
      })
      if (!out.length) throw new Error('vazio')
      return out
    })()
      .then((x) => alive && setItems(x))
      .catch((e) => alive && setError(aiMsg(e, 'Não consegui montar os pedaços agora.')))
    return () => {
      alive = false
    }
  }, [load]) // eslint-disable-line react-hooks/exhaustive-deps

  if (error)
    return (
      <div className="py-6 text-center">
        <p className="mb-3 text-sm font-semibold text-rose-700">{error}</p>
        <EnBtn onClick={() => setLoad((l) => l + 1)}>Tentar de novo</EnBtn>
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
  if (step === 'praticar')
    return (
      <TranslateDrill
        level={level}
        batch={Promise.resolve(items)}
        refetch={() => Promise.resolve(items)}
        saveAll="pedaco"
        kind="pedacos"
        seconds={60}
        onDone={(r) => {
          setResult(r.verdicts)
          setStep('fim')
          void markChunks(items.map((i) => i.chunk.id))
          void markDoor('pedacos', r.verdicts.length ? r.verdicts.filter((v) => v === 'ok').length / r.verdicts.length : 0)
        }}
      />
    )
  if (step === 'fim') return <DoneScreen ok={result.filter((v) => v === 'ok').length} total={result.length} label="pedaços usados certinho" onAgain={onMore} onClose={onClose} />
  return (
    <div>
      <div className="space-y-2.5">
        {items.map((it, i) => (
          <div key={it.chunk.id} className="en-rise rounded-2xl border border-line bg-white p-3.5" style={{ animationDelay: `${i * 60}ms` }}>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-display text-[18px] font-extrabold text-[#4c9f12]">{it.chunk.en}</span>
              <span className="text-sm font-semibold text-slate-500">{it.chunk.pt}</span>
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-semibold text-ink">{it.en}</div>
                <div className="text-xs text-muted">{it.pt}</div>
              </div>
              <ListenButton text={it.en} small />
            </div>
          </div>
        ))}
      </div>
      <EnBtn big className="mt-4" onClick={() => setStep('praticar')}>
        Praticar <ArrowRight size={18} className="act-ic act-go" />
      </EnBtn>
    </div>
  )
}

/* ---------------- Erros da semana ---------------- */

/** O que você mais errou nos últimos 7 dias, com treino de cada tipo. */
export function ErrorsCard({ errors, today, compact = false, onTrain }: { errors: EnError[]; today: string; compact?: boolean; onTrain: (g: ErrGroup) => void }) {
  const groups = groupErrors(errors, today)
  if (!groups.length && compact) return null
  const total = groups.reduce((n, g) => n + g.n, 0)
  const shown = compact ? groups.slice(0, 3) : groups
  return (
    <Card className={compact ? 'p-5' : 'p-5 sm:p-6'}>
      <div className="en-hov mb-3 flex items-center gap-3">
        <ErrorsArt size={compact ? 40 : 46} />
        <h3 className="min-w-0 flex-1 font-display text-lg font-bold">Erros da semana</h3>
        {total > 0 && <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-extrabold text-rose-600 tabular-nums">{total}</span>}
      </div>
      {!groups.length ? (
        <p className="text-sm text-muted">Nenhum erro anotado nos últimos 7 dias.</p>
      ) : (
        <div className="space-y-2">
          {shown.map((g) => {
            const better = g.before > g.n
            const worse = g.before > 0 && g.n > g.before
            return (
              <div key={g.t} className="rounded-2xl border border-line p-3">
                <div className="flex items-center gap-2.5">
                  <span className={`grid h-9 min-w-9 shrink-0 place-items-center rounded-xl px-1.5 font-display text-sm font-extrabold tabular-nums ${g.sound ? 'bg-[#fff1ec] text-[#c2410c]' : 'bg-rose-50 text-rose-600'}`}>{g.n}×</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-bold">{g.label}</span>
                    {(better || worse) && (
                      <span className={`flex items-center gap-1 text-[11px] font-bold ${better ? 'text-[#0f8a63]' : 'text-rose-600'}`}>
                        {better ? <TrendingDown size={12} /> : <TrendingUp size={12} />} {g.before} na semana anterior
                      </span>
                    )}
                  </span>
                  <button onClick={() => onTrain(g)} className="act-btn inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-[13px] font-bold text-white" style={{ background: 'linear-gradient(145deg, #ff8a9a, #e11d48)', boxShadow: '0 10px 18px -12px #e11d48' }}>
                    Treinar <ArrowRight size={14} className="act-ic act-go" />
                  </button>
                </div>
                {!compact && (
                  <div className="mt-2 space-y-1 pl-1">
                    {g.examples.slice(0, 2).map((e, i) => (
                      <div key={i} className="flex flex-wrap items-center gap-x-1.5 text-[13px]">
                        <span className="text-rose-600 line-through decoration-rose-300">{e.de}</span>
                        <ArrowRight size={12} className="text-muted" />
                        <b className="text-[#0f8a63]">{e.para}</b>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}

/** 5 frases feitas para o tipo de erro que mais aparece. */
export function ErrorDrill({ group, level, onClose }: { group: ErrGroup; level: number; onClose: () => void }) {
  const make = () => {
    const p = (async () => {
      const ai = await needAI()
      const o = await ai.json<{ frases?: unknown }>(errorDrillPrompt(level, group.label, group.examples, 5), { fresh: true })
      return readItems(o?.frases, 5)
    })()
    p.catch(() => undefined)
    return p
  }
  const [batch, setBatch] = useState(make)
  const [done, setDone] = useState<Verdict[] | null>(null)
  if (done)
    return (
      <DoneScreen
        ok={done.filter((v) => v === 'ok').length}
        total={done.length}
        label={group.label}
        onAgain={() => {
          setBatch(make())
          setDone(null)
        }}
        onClose={onClose}
      />
    )
  return (
    <div>
      <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-rose-50 px-3 py-1 text-[13px] font-bold text-rose-600">{group.label}</div>
      <TranslateDrill level={level} batch={batch} refetch={make} saveAll="erros" kind="erros" onDone={(r) => setDone(r.verdicts)} />
    </div>
  )
}

