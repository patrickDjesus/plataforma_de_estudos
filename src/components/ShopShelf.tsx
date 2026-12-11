import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { RARITY, type Rarity } from '../lib/shopCatalog'
import { brl } from '../lib/wallet'
import { Coin } from './ShopArt'
import { Awning, type StoreLook } from './ShopStreet'

/*
 * Dentro da loja: prateleira de madeira, etiqueta de papel pendurada, carimbo,
 * quadro de conjuntos e o balcão (onde se prova e se leva).
 */

export type TagState = 'buy' | 'poor' | 'owned' | 'using' | 'locked' | 'free' | 'sell' | 'prize'

const PAPER: Record<Rarity, { bg: string; ink: string; edge: string }> = {
  comum: { bg: '#f3e5c8', ink: '#5a4220', edge: '#dcc89f' },
  raro: { bg: '#dbe9ff', ink: '#1f4fa8', edge: '#b3cdf5' },
  epico: { bg: '#ecdfff', ink: '#5e2ab0', edge: '#cdb4f5' },
  lendario: { bg: '#ffe7a3', ink: '#7a4a00', edge: '#f0c75a' },
}
export const rarityWord = (r?: Rarity) => (r ? RARITY[r].name.toLowerCase() : '')

/** Carimbo de borracha. */
export function Stamp({ text, tone = 'red', className = '' }: { text: string; tone?: 'red' | 'green' | 'blue'; className?: string }) {
  return <span className={`stamp stamp-${tone} ${className}`}>{text}</span>
}

/** Etiqueta de papel com barbante. */
export function PriceTag({ name, state, price, old, rarity = 'comum', lockText, stampText, tilt = 0 }: { name: string; state: TagState; price?: number; old?: number; rarity?: Rarity; lockText?: string; stampText?: string; tilt?: number }) {
  const p = PAPER[rarity]
  const main =
    state === 'free'
      ? 'grátis'
      : state === 'prize'
        ? 'prêmio'
        : state === 'locked'
          ? (lockText ?? 'esgotado')
          : state === 'sell'
            ? `paga ${brl(price ?? 0)}`
            : brl(price ?? 0)
  const small = state === 'locked' || state === 'prize' || state === 'sell'
  return (
    <div className="tag-wrap" style={{ ['--tilt' as string]: `${tilt}deg` }}>
      <span className="tag-string" />
      <div className={`price-tag ${state === 'poor' || state === 'locked' ? 'is-dim' : ''}`} style={{ background: p.bg, color: p.ink, ['--edge' as string]: p.edge }}>
        {(rarity === 'epico' || rarity === 'lendario') && <span className={`tag-seal tag-seal-${rarity}`} aria-hidden="true" />}
        <span className={`tag-name block text-[10.5px] leading-tight font-bold opacity-80 ${rarity === 'epico' || rarity === 'lendario' ? 'pr-3' : ''}`}>{name}</span>
        {state === 'owned' || state === 'using' ? (
          <Stamp text={stampText ?? (state === 'using' ? 'Usando' : 'É seu')} tone={state === 'using' ? 'green' : 'blue'} className="mt-1" />
        ) : (
          <span className={`block font-hand leading-none whitespace-nowrap ${small ? 'text-[17px]' : 'text-[23px]'}`}>
            {old ? <s className="mr-1 text-[14px] opacity-55">{brl(old)}</s> : null}
            {main}
          </span>
        )}
      </div>
    </div>
  )
}

/** Um lugar na prateleira: o item em pé na tábua e a etiqueta pendurada. */
export function ShelfSpot({ art, framed, tag, onClick, selected, sparkle, label }: { art: ReactNode; framed?: boolean; tag: ReactNode; onClick: (el: HTMLElement) => void; selected?: boolean; sparkle?: boolean; label: string }) {
  return (
    <div className="shelf-cell">
      <button type="button" onClick={(e) => onClick(e.currentTarget)} aria-label={label} className={`spot-art group ${selected ? 'is-selected' : ''}`}>
        {framed ? <span className="shelf-frame">{art}</span> : <span className="block h-full w-full">{art}</span>}
        {sparkle && <span className="spot-sparkle" aria-hidden="true" />}
      </button>
      <div className="shelf-plank" />
      {tag}
    </div>
  )
}

/** Prateleira com plaquinha escrita à mão. */
export function Shelf({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section>
      <div className="mb-1 flex items-end gap-3">
        <h3 className="shelf-label">{title}</h3>
        {aside}
      </div>
      <div className="shelf-grid">{children}</div>
    </section>
  )
}

/* ---------------- Conjuntos ---------------- */

export function SetBoard({ sets }: { sets: { name: string; pieces: { id: string; art: ReactNode; have: boolean; name: string }[]; reward: { art: ReactNode; name: string }; done: boolean }[] }) {
  if (!sets.length) return null
  return (
    <section className="corkboard rounded-[14px] p-3 sm:p-4">
      <h3 className="font-hand text-[26px] leading-none text-[#4a2c12]">Conjuntos</h3>
      <p className="mb-3 text-[12px] font-semibold text-[#6b4523]">Junte as peças e ganhe o prêmio</p>
      <div className="grid gap-3 lg:grid-cols-2">
        {sets.map((s, i) => (
          <div key={s.name} className="set-note relative rounded-[4px] bg-[#fffdf6] p-3 pt-4" style={{ transform: `rotate(${[-1.2, 0.8, -0.5, 1.1][i % 4]}deg)` }}>
            <span className="pin" aria-hidden="true" />
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <span className="font-hand text-[22px] leading-none text-ink">{s.name}</span>
              <span className="font-hand text-[18px] text-[#7a5200]">
                {s.pieces.filter((p) => p.have).length}/{s.pieces.length}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {s.pieces.map((p) => (
                <div key={p.id} title={p.name} className={`set-piece ${p.have ? '' : 'is-missing'}`}>
                  {p.art}
                </div>
              ))}
              <span className="px-0.5 font-hand text-[26px] text-[#a06536]">→</span>
              <div title={s.reward.name} className={`set-piece set-reward ${s.done ? 'is-done' : ''}`}>
                {s.done ? s.reward.art : <span className="font-hand text-[30px] text-[#a06536]">?</span>}
              </div>
            </div>
            <div className="mt-1.5 text-[11px] font-semibold text-muted">{s.done ? `Liberado: ${s.reward.name}` : 'Prêmio secreto'}</div>
          </div>
        ))}
      </div>
    </section>
  )
}

/* ---------------- Balcão ---------------- */

export function Balcao({
  look,
  name,
  rarity,
  lines,
  preview,
  framed,
  price,
  priceLabel = 'Preço',
  old,
  actions,
  onClose,
  paying,
}: {
  look: StoreLook
  name: string
  rarity?: Rarity
  lines: string[]
  preview: ReactNode
  framed?: boolean
  price?: ReactNode
  priceLabel?: string
  old?: number
  actions: ReactNode
  onClose: () => void
  /** Moeda caindo no caixa. */
  paying?: boolean
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [onClose])
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#1b1206]/55 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={onClose}>
      <div className="balcao-in relative w-full max-w-[460px] overflow-hidden rounded-t-[22px] bg-[#fffaf0] shadow-[0_30px_70px_-20px_rgba(0,0,0,.55)] sm:rounded-[22px]" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label={name}>
        <Awning colors={look.awning} stripe={20} height={16} />
        <button onClick={onClose} className="paper-x absolute top-7 right-3 z-10" aria-label="Fechar">
          <X size={16} strokeWidth={2.6} />
        </button>
        <div className="relative -mt-2 flex h-[230px] items-end justify-center px-6 pt-6 pb-2" style={{ background: look.inside }} data-balcao-art>
          {framed ? <div className="shelf-frame h-[86%] w-[78%]">{preview}</div> : <div className="h-full w-full">{preview}</div>}
        </div>
        <div className="counter-top" />
        <div className="relative px-5 pt-4 pb-5">
          <div className={`register ${paying ? 'is-paying' : ''}`} aria-hidden="true">
            <span className="register-coin">
              <Coin size={22} />
            </span>
          </div>
          <div className="pr-14">
            <div className="font-display text-[22px] leading-tight font-extrabold text-ink">{name}</div>
            {rarity && (
              <div className="font-hand text-[20px] leading-none" style={{ color: RARITY[rarity].text }}>
                {rarityWord(rarity)}
              </div>
            )}
          </div>
          {lines.filter(Boolean).map((l) => (
            <p key={l} className="mt-1.5 text-[13px] leading-snug text-slate-600">
              {l}
            </p>
          ))}
          {price !== undefined && (
            <div className="mt-3 flex items-baseline gap-2 border-t-2 border-dashed border-[#e7dcc4] pt-3">
              <span className="text-[12px] font-bold text-muted">{priceLabel}</span>
              <span className="ml-auto font-hand text-[34px] leading-none text-ink">
                {old ? <s className="mr-2 text-[20px] text-muted">{brl(old)}</s> : null}
                {price}
              </span>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">{actions}</div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export function InkButton({ children, onClick, disabled, className = '' }: { children: ReactNode; onClick?: () => void; disabled?: boolean; className?: string }) {
  return (
    <button onClick={onClick} disabled={disabled} className={`btn-ink ${className}`}>
      {children}
    </button>
  )
}
export function PaperButton({ children, onClick, disabled, className = '' }: { children: ReactNode; onClick?: () => void; disabled?: boolean; className?: string }) {
  return (
    <button onClick={onClick} disabled={disabled} className={`btn-paper ${className}`}>
      {children}
    </button>
  )
}

/* ---------------- Item voando para a sacola ---------------- */

export function FlyToBag({ art, from, to, onDone }: { art: ReactNode; from: DOMRect; to: () => DOMRect | undefined; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [size] = useState(() => Math.min(140, from.width, from.height))
  useLayoutEffect(() => {
    const el = ref.current
    const t = to()
    if (!el || !t) {
      onDone()
      return
    }
    const x0 = from.left + from.width / 2 - size / 2
    const y0 = from.top + from.height / 2 - size / 2
    const x1 = t.left + t.width / 2 - size / 2
    const y1 = t.top + t.height / 2 - size / 2
    const a = el.animate(
      [
        { transform: `translate(${x0}px, ${y0}px) scale(1)`, opacity: 1 },
        { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - 120}px) scale(.7) rotate(-12deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${x1}px, ${y1}px) scale(.12) rotate(10deg)`, opacity: 0.4 },
      ],
      { duration: 820, easing: 'cubic-bezier(.45,0,.3,1)' },
    )
    a.onfinish = onDone
    return () => a.cancel()
    // só no começo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return createPortal(
    <div ref={ref} className="pointer-events-none fixed top-0 left-0 z-[90]" style={{ width: size, height: size, transform: `translate(${from.left}px, ${from.top}px)` }}>
      {art}
    </div>,
    document.body,
  )
}

/** Sacola de papel com quantos itens você levou agora. */
export function Bag({ count, bump, refEl }: { count: number; bump: number; refEl: (el: HTMLSpanElement | null) => void }) {
  return (
    <span ref={refEl} key={bump} className={`paper-bag ${bump ? 'bag-bump' : ''}`} title="Levados agora" aria-label={`Sacola: ${count} itens`}>
      <svg viewBox="0 0 40 44" width="34" height="38" aria-hidden="true">
        <path d="M13 13 Q13 4 20 4 Q27 4 27 13" fill="none" stroke="#7a5200" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M5 12 L35 12 L37 41 L3 41 Z" fill="#d9a86c" />
        <path d="M5 12 L35 12 L35.4 17 L4.6 17 Z" fill="#c4924f" />
        <path d="M9 22 L10 36" stroke="#fff" strokeOpacity=".3" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      {count > 0 && <b className="bag-count">{count}</b>}
    </span>
  )
}
