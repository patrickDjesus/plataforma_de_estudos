import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Award, Building2, Check, ChevronRight, Coffee, Gift, Keyboard, Lock, PartyPopper, Palette, PawPrint, Recycle, Shirt, ShoppingBag, Sofa, X, type LucideIcon } from 'lucide-react'
import { RARITY, type Rarity } from '../lib/shopCatalog'
import { brl } from '../lib/wallet'
import { Coin } from './ShopArt'

/*
 * Peças da loja no padrão do site: cartões brancos, ícones com degradê, etiquetas em
 * chip e janela do item (no celular, folha de baixo). Os desenhos dos itens continuam
 * nos arquivos de arte (DeskItems, ShopPets, CosmeticArt).
 */

export type StoreId = 'moveis' | 'pets' | 'atelie' | 'oficina' | 'festa' | 'tintas' | 'cartorio' | 'imobiliaria' | 'conveniencia' | 'estacao' | 'brecho'

export const STORE_INFO: Record<StoreId, { name: string; icon: LucideIcon; grad: [string, string] }> = {
  moveis: { name: 'Móveis', icon: Sofa, grad: ['#ffb36b', '#ef7d2c'] },
  pets: { name: 'Pet shop', icon: PawPrint, grad: ['#4fd8c6', '#119a8a'] },
  atelie: { name: 'Ateliê da Mendi', icon: Shirt, grad: ['#b69bff', '#7650f0'] },
  oficina: { name: 'Oficina do Editor', icon: Keyboard, grad: ['#6b7490', '#262a36'] },
  festa: { name: 'Fogos & Festa', icon: PartyPopper, grad: ['#ff8a9a', '#e2405a'] },
  tintas: { name: 'Tintas', icon: Palette, grad: ['#7d97ff', '#3e63f2'] },
  cartorio: { name: 'Cartório', icon: Award, grad: ['#ffd76a', '#e39a00'] },
  imobiliaria: { name: 'Imobiliária', icon: Building2, grad: ['#5fe0a0', '#16935a'] },
  conveniencia: { name: 'Conveniência', icon: Coffee, grad: ['#ff9a7a', '#e0503a'] },
  brecho: { name: 'Brechó', icon: Recycle, grad: ['#e8c06a', '#b07e1e'] },
  estacao: { name: 'Época', icon: Gift, grad: ['#ff7a80', '#c92a35'] },
}

/** Quadradinho com degradê e ícone branco (padrão dos ícones do site). */
export function GradIcon({ icon: Icon, grad, size = 44, className = '' }: { icon: LucideIcon; grad: [string, string]; size?: number; className?: string }) {
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-[30%] text-white ${className}`}
      style={{ width: size, height: size, background: `linear-gradient(145deg, ${grad[0]}, ${grad[1]})`, boxShadow: `0 8px 16px -10px ${grad[1]}, inset 0 1px 0 rgba(255,255,255,.35)` }}
    >
      <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent" />
      <Icon size={size * 0.5} strokeWidth={2.2} className="relative drop-shadow-[0_1px_1px_rgba(0,0,0,.18)]" />
    </span>
  )
}

/** Fundo da área do desenho, levemente tingido pela raridade. */
export function rarityBg(r?: Rarity) {
  switch (r) {
    case 'raro':
      return 'radial-gradient(120% 90% at 50% 15%, #ffffff 0%, #eef5ff 55%, #dceaff 100%)'
    case 'epico':
      return 'radial-gradient(120% 90% at 50% 15%, #ffffff 0%, #f6efff 55%, #eadcff 100%)'
    case 'lendario':
      return 'radial-gradient(120% 90% at 50% 15%, #fffdf4 0%, #fff4d6 55%, #ffe6a8 100%)'
    default:
      return 'radial-gradient(120% 90% at 50% 15%, #ffffff 0%, #f6f7fa 60%, #eceff4 100%)'
  }
}

export type TagState = 'buy' | 'poor' | 'owned' | 'using' | 'locked' | 'free' | 'sell' | 'prize'

/** Etiqueta do item em chip: preço, "É seu", "Usando", cadeado. */
export function PriceChip({ state, price, old, lockText, stampText }: { state: TagState; price?: number; old?: number; lockText?: string; stampText?: string }) {
  const base = 'inline-flex min-w-0 items-center gap-1 rounded-full px-2 py-[3px] text-[11.5px] font-bold whitespace-nowrap'
  if (state === 'buy' || state === 'poor' || state === 'sell')
    return (
      <span className={`${base} ${state === 'sell' ? 'bg-[#e6f8ef] text-[#0f8a63]' : 'bg-[#fff4d6] text-[#8a5a00]'} ${state === 'poor' ? 'opacity-55' : ''}`}>
        <Coin size={14} />
        <span className="tabular-nums">{brl(price ?? 0)}</span>
        {old ? <s className="font-semibold text-[#b9a27a] tabular-nums">{brl(old)}</s> : null}
      </span>
    )
  if (state === 'using')
    return (
      <span className={`${base} bg-[#e6f8ef] text-[#0f8a63]`}>
        <Check size={12} strokeWidth={3} /> {stampText ?? 'Usando'}
      </span>
    )
  if (state === 'owned' || state === 'free') return <span className={`${base} bg-brand-soft text-brand`}>{stampText ?? (state === 'free' ? 'Grátis' : 'É seu')}</span>
  if (state === 'prize') return <span className={`${base} bg-[#f3e9ff] text-[#7a2bd6]`}>Prêmio</span>
  return (
    <span className={`${base} bg-[#f1f2f5] text-slate-500`}>
      <Lock size={11} strokeWidth={2.6} /> <span className="truncate">{lockText}</span>
    </span>
  )
}

/** Cartão de um item na grade da loja. */
export function ItemCard({ name, art, rarity, framed, selected, corner, onClick, tag }: { name: string; art: ReactNode; rarity?: Rarity; framed?: boolean; selected?: boolean; corner?: ReactNode; onClick: () => void; tag: ReactNode }) {
  const r = rarity ?? 'comum'
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shop-card group relative flex min-w-0 flex-col overflow-hidden rounded-[18px] border bg-white text-left transition ${selected ? 'border-brand ring-4 ring-brand/15' : 'border-line'}`}
      style={{ ['--ring' as string]: RARITY[r].color }}
    >
      <span className="relative block aspect-[5/4] w-full overflow-hidden" style={{ background: rarityBg(r) }}>
        {framed ? (
          <span className="absolute inset-[10%] overflow-hidden rounded-[12px] border border-black/5 bg-white shadow-[0_8px_18px_-12px_rgba(16,24,40,.45)]">{art}</span>
        ) : (
          <span className="shop-card-art absolute inset-[6%] block">{art}</span>
        )}
        {r === 'lendario' && <span className="spot-sparkle" aria-hidden="true" />}
        {corner}
      </span>
      <span className="flex flex-1 flex-col gap-1.5 border-t border-line/70 px-2.5 pt-2 pb-2.5">
        <span className="flex items-center gap-1.5">
          <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: RARITY[r].color }} />
          <span className="line-clamp-1 text-[13px] leading-tight font-semibold text-ink">{name}</span>
        </span>
        <span className="flex min-w-0">{tag}</span>
      </span>
    </button>
  )
}

/** Sacolinha: quantos itens levou agora (o item comprado voa até aqui). */
export function BagPill({ count, bump, refEl }: { count: number; bump: number; refEl: (el: HTMLSpanElement | null) => void }) {
  return (
    <span ref={refEl} key={bump} className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[12px] font-bold text-slate-600 ${bump ? 'bag-bump' : ''}`} aria-label={`Sacola: ${count} itens`}>
      <ShoppingBag size={15} className="text-brand" />
      <span className="tabular-nums">{count}</span>
    </span>
  )
}

/** Cartão de uma loja (na lista de lojas). */
export function StoreCard({ id, name, sub, badge, preview, onClick }: { id: StoreId; name: string; sub: string; badge?: ReactNode; preview: ReactNode; onClick: () => void }) {
  const s = STORE_INFO[id]
  return (
    <button type="button" onClick={onClick} className="shop-store group relative flex min-w-0 flex-col overflow-hidden rounded-[20px] border border-line bg-white text-left transition" style={{ ['--ring' as string]: s.grad[1] }}>
      <span className="relative flex h-[92px] items-end justify-center gap-1 overflow-hidden px-3 pt-3" style={{ background: `linear-gradient(180deg, ${s.grad[0]}22, ${s.grad[1]}14)` }}>
        {preview}
        {badge && <span className="absolute top-2 right-2">{badge}</span>}
      </span>
      <span className="flex items-center gap-2.5 px-3 py-2.5">
        <GradIcon icon={s.icon} grad={s.grad} size={34} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] leading-tight font-bold text-ink">{name}</span>
          <span className="block truncate text-[11.5px] text-muted">{sub}</span>
        </span>
        <ChevronRight size={16} className="shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500" />
      </span>
    </button>
  )
}

/** Janela do item: prévia grande, detalhes e ações (no celular sobe de baixo). */
export function ItemDialog({ name, rarity, rarityLabel, lines, preview, framed, price, priceLabel, old, paying, actions, onClose }: { name: string; rarity?: Rarity; rarityLabel?: ReactNode; lines: string[]; preview: ReactNode; framed?: boolean; price?: string; priceLabel?: string; old?: number; paying?: boolean; actions: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onClose])
  const r = rarity ?? 'comum'
  return (
    <div className="fixed inset-0 z-[55] flex items-end justify-center bg-[#0b1026]/45 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={onClose}>
      <div className="balcao-in thin-scroll max-h-[92vh] w-full max-w-[440px] overflow-y-auto rounded-t-[24px] bg-white shadow-2xl sm:rounded-[24px]" onMouseDown={(e) => e.stopPropagation()}>
        <div className="relative h-[230px] overflow-hidden sm:h-[250px]" style={{ background: rarityBg(r) }} data-balcao-art>
          {framed ? <div className="absolute inset-[9%] overflow-hidden rounded-[16px] border border-black/5 bg-white shadow-[0_14px_30px_-18px_rgba(16,24,40,.55)]">{preview}</div> : <div className="absolute inset-[5%]">{preview}</div>}
          {paying && (
            <span className="pointer-events-none absolute top-0 left-1/2 -ml-4 coin-fall" style={{ ['--fall' as string]: '200px', ['--spin' as string]: '540deg' }}>
              <Coin size={32} />
            </span>
          )}
          <button onClick={onClose} className="absolute top-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-slate-500 shadow-sm hover:bg-white" aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <div className="space-y-3 px-5 pt-4 pb-5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="min-w-0 flex-1 font-display text-[20px] leading-tight font-extrabold text-ink">{name}</h2>
            {rarityLabel}
          </div>
          {lines.length > 0 && (
            <ul className="space-y-1">
              {lines.map((l) => (
                <li key={l} className="flex gap-2 text-[13px] leading-snug text-slate-600">
                  <i className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: RARITY[r].color }} />
                  {l}
                </li>
              ))}
            </ul>
          )}
          {price && (
            <div className="flex items-center gap-2 rounded-2xl bg-[#f8f9fb] px-3.5 py-2.5">
              <span className="text-[12px] font-semibold text-muted">{priceLabel ?? 'Preço'}</span>
              <span className="ml-auto flex items-center gap-1.5 font-display text-[20px] font-extrabold text-ink tabular-nums">
                <Coin size={22} />
                {price}
              </span>
              {old ? <s className="text-[13px] font-semibold text-slate-400 tabular-nums">{brl(old)}</s> : null}
            </div>
          )}
          <div className="flex flex-wrap gap-2">{actions}</div>
        </div>
      </div>
    </div>
  )
}

/** Botão principal da loja (degradê, como os de ação do site). */
export function ShopBtn({ tone = 'brand', className = '', children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'brand' | 'gold' | 'green' | 'plain' }) {
  if (tone === 'plain')
    return (
      <button type="button" {...rest} className={`inline-flex items-center justify-center gap-2 rounded-2xl border border-line bg-white px-4 py-2.5 text-[14px] font-bold text-ink transition hover:bg-slate-50 disabled:opacity-50 ${className}`}>
        {children}
      </button>
    )
  const g = tone === 'gold' ? ['#ffc24d', '#e8930b'] : tone === 'green' ? ['#3fdca0', '#12a06f'] : ['#6d8bff', '#3e63f2']
  return (
    <button
      type="button"
      {...rest}
      className={`act-btn inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 font-display text-[15px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:transform-none ${className}`}
      style={{ background: `linear-gradient(145deg, ${g[0]}, ${g[1]})`, boxShadow: `0 12px 22px -12px ${g[1]}`, ...rest.style }}
    >
      {children}
    </button>
  )
}

/** Conjuntos: peças que você tem e o prêmio de quem completa. */
export function SetsCard({ sets }: { sets: { name: string; done: boolean; pieces: { id: string; name: string; have: boolean; art: ReactNode }[]; reward: { name: string; art: ReactNode } }[] }) {
  if (!sets.length) return null
  return (
    <div className="space-y-3">
      <h3 className="text-[13px] font-bold tracking-wide text-muted uppercase">Conjuntos</h3>
      <div className="grid gap-3 lg:grid-cols-2">
        {sets.map((s) => {
          const n = s.pieces.filter((p) => p.have).length
          return (
            <div key={s.name} className="min-w-0 overflow-hidden rounded-[18px] border border-line bg-white p-3.5">
              <div className="mb-2.5 flex items-center gap-2">
                <span className="text-[14px] font-bold text-ink">{s.name}</span>
                <span className="ml-auto h-1.5 w-16 overflow-hidden rounded-full bg-[#eef0f4]">
                  <span className="block h-full rounded-full bg-[#2fcf9b]" style={{ width: `${(n / s.pieces.length) * 100}%` }} />
                </span>
                <span className="text-[12px] font-bold text-muted tabular-nums">
                  {n}/{s.pieces.length}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {s.pieces.map((p) => (
                  <span key={p.id} title={p.name} className={`relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border p-0.5 sm:h-12 sm:w-12 ${p.have ? 'border-[#bfeed9] bg-[#f2fbf7]' : 'border-line bg-[#f6f7fa] opacity-45 grayscale'}`}>
                    {p.art}
                    {p.have && (
                      <span className="absolute right-0.5 bottom-0.5 grid h-3.5 w-3.5 place-items-center rounded-full bg-[#2fcf9b] text-white">
                        <Check size={9} strokeWidth={3.4} />
                      </span>
                    )}
                  </span>
                ))}
                <ChevronRight size={16} className="mx-0.5 shrink-0 text-slate-300" />
                <span title={s.reward.name} className={`relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border p-1 sm:h-12 sm:w-12 ${s.done ? 'border-[#ffd76a] bg-[#fff7e0]' : 'border-dashed border-[#d9c8f5] bg-[#faf6ff]'}`}>
                  {s.done ? s.reward.art : <Gift size={22} className="absolute inset-0 m-auto text-[#a47de6]" />}
                </span>
                <span className="hidden min-w-0 text-[12px] leading-tight text-muted sm:block">
                  <span className="block font-bold text-ink">{s.done ? s.reward.name : 'Prêmio secreto'}</span>
                  {s.done ? 'Liberado' : 'Complete o conjunto'}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Item comprado voando da janela até a sacolinha. */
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
