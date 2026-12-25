import { useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { GRAMMAR, GRAMMAR_ITEMS, grammarPrompt, pickThemes, type Foco, type GrammarPoint, type Verdict } from '../lib/english'
import { markDoor, markFicha, saveGrammarStat, useGrammarStats } from '../db/english'
import { grammarKey, tipoKey, tipoLabel } from '../lib/ficha'
import { DoneScreen } from './EnglishPractice'
import { EnBtn, ListenButton, needAI } from './EnglishKit'
import { GrammarArt } from './EnglishArt'
import { TranslateDrill, readItems, type TItem } from './EnglishDrills'

/** Pede as frases daquele ponto de gramática. */
export function fetchGrammar(level: number, g: GrammarPoint, foco: Foco = 'misto', n = GRAMMAR_ITEMS): Promise<TItem[]> {
  const p = (async () => {
    const ai = await needAI()
    const o = await ai.json<{ frases?: unknown }>(grammarPrompt(level, g, n, pickThemes(foco)), { fresh: true })
    return readItems(o?.frases, n)
  })()
  p.catch(() => undefined)
  return p
}

/** Cartão da regra: título, regra curta e exemplos com áudio. */
export function GrammarRule({ g }: { g: GrammarPoint }) {
  return (
    <div className="rounded-2xl border border-[#ffd9b0] bg-gradient-to-br from-[#fff8ef] to-[#fff1e2] p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <GrammarArt size={46} live />
        <div className="min-w-0">
          <div className="text-[11px] font-extrabold tracking-wider text-[#d0621b]">BASE</div>
          <div className="font-display text-lg leading-tight font-extrabold">{g.title}</div>
        </div>
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-ink">{g.rule}</p>
      <div className="mt-3 space-y-1.5">
        {g.ex.map(([en, pt]) => (
          <div key={en} className="flex items-center gap-2 rounded-xl bg-white/80 px-3 py-2">
            <ListenButton text={en} small />
            <div className="min-w-0">
              <div className="text-[15px] font-bold">{en}</div>
              <div className="text-xs text-muted">{pt}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Etapa Base: lê a regra e diz as frases que obrigam a usar aquele ponto. */
export function GrammarDrill({ level, point, foco, onDone, n = GRAMMAR_ITEMS }: { level: number; point: GrammarPoint; foco: Foco; onDone: (r: { verdicts: Verdict[]; seconds: number }) => void; n?: number }) {
  const [batch] = useState(() => fetchGrammar(level, point, foco, n))
  const [go, setGo] = useState(false)
  if (!go)
    return (
      <div className="en-rise space-y-4">
        <GrammarRule g={point} />
        <EnBtn big onClick={() => setGo(true)}>
          Bora praticar <ArrowRight size={18} strokeWidth={2.6} className="act-ic" />
        </EnBtn>
      </div>
    )
  return (
    <div>
      <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#fff1e2] px-3 py-1 text-[13px] font-bold text-[#c2560f]">{point.title}</div>
      <TranslateDrill
        level={level}
        batch={batch}
        refetch={() => fetchGrammar(level, point, foco, n)}
        kind="gramatica"
        onDone={(r) => {
          void saveGrammarStat(point.id, r.verdicts.length, r.verdicts.filter((v) => v === 'ok').length)
          // "quase" é erro no ponto treinado (v180); o tipo de erro do ponto também ganha o acerto
          void markFicha(r.verdicts.flatMap((v) => [{ k: grammarKey(point.id), l: point.title, ok: v === 'ok' }, { k: tipoKey(point.err), l: tipoLabel(point.err), ok: v === 'ok' }]))
          onDone(r)
        }}
      />
    </div>
  )
}

/** Porta "Base da gramática" (aba Treinos): escolhe o ponto, treina 5 frases e vê como foi. */
export function GrammarHome({ level, foco, onClose }: { level: number; foco: Foco; onClose: () => void }) {
  const stats = useGrammarStats() ?? {}
  const [point, setPoint] = useState<GrammarPoint | null>(null)
  const [done, setDone] = useState<Verdict[] | null>(null)
  const [n, setN] = useState(0)
  if (point && done)
    return (
      <DoneScreen
        ok={done.filter((v) => v === 'ok').length}
        total={done.length}
        label={point.title}
        onAgain={() => (setDone(null), setN((x) => x + 1))}
        onClose={onClose}
      />
    )
  if (point)
    return (
      <div>
        <button onClick={() => setPoint(null)} className="mb-3 text-xs font-bold text-muted hover:text-ink">
          ← Outro ponto
        </button>
        <GrammarDrill
          key={`${point.id}-${n}`}
          level={level}
          point={point}
          foco={foco}
          n={5}
          onDone={(r) => {
            const ok = r.verdicts.filter((v) => v === 'ok').length
            void markDoor('base', r.verdicts.length ? ok / r.verdicts.length : 0)
            setDone(r.verdicts)
          }}
        />
      </div>
    )
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {GRAMMAR.map((g) => {
        const s = stats[g.id]
        const pct = s?.t ? Math.round((s.ok / s.t) * 100) : null
        return (
          <button key={g.id} onClick={() => setPoint(g)} className="flex items-center gap-3 rounded-2xl border border-line bg-white px-3.5 py-3 text-left transition hover:-translate-y-0.5 hover:border-[#ffbe7a] hover:bg-[#fffaf3]">
            <span className="min-w-0 flex-1">
              <span className="block text-[14.5px] leading-tight font-bold">{g.title}</span>
              <span className="mt-0.5 block truncate text-xs text-muted">{g.ex[0][0]}</span>
            </span>
            {pct === null ? (
              <span className="shrink-0 rounded-full bg-[#fff1e2] px-2 py-0.5 text-[11px] font-extrabold text-[#c2560f]">Novo</span>
            ) : (
              <span className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${pct >= 80 ? 'bg-emerald-50 text-emerald-700' : pct >= 50 ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}`}>
                {pct >= 80 && <Check size={11} strokeWidth={3.4} />}
                {pct}%
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
