import { useEffect, useId, useMemo, type CSSProperties, type ReactNode } from 'react'
import { ITEM, RARITY } from '../lib/shopCatalog'
import { ACCENTS, FONTS, fontStack, loadFont } from '../lib/cosmetics'
import { Capybara } from './Capybara'
import { RankEmblem } from './RankArt'
import { themeById } from '../lib/editorThemes'
import { Lin, MAT, Rad, useUid as useArtUid } from './artKit'
import { leafD } from './DeskItems'

/*
 * Desenhos dos itens de personalização da loja (títulos, cor e fundo do site, cursor,
 * digitação, sons, vitórias, clique, rastro) e a Caixa surpresa. Mesmo estilo da Mendi:
 * formas cheias, brilho branco, sem contorno preto.
 */

const useUid = () => useId().replace(/:/g, '')

/* ---------------- Formas ---------------- */

const starD = (cx: number, cy: number, r: number, inner = 0.45) => {
  let d = ''
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * inner : r
    const a = (i * Math.PI) / 5 - Math.PI / 2
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)} `
  }
  return d + 'Z'
}
const heartD = (cx: number, cy: number, s: number) =>
  `M${cx} ${cy + s * 0.9} C${cx - s * 1.4} ${cy + s * 0.1} ${cx - s * 0.9} ${cy - s * 0.95} ${cx} ${cy - s * 0.35} C${cx + s * 0.9} ${cy - s * 0.95} ${cx + s * 1.4} ${cy + s * 0.1} ${cx} ${cy + s * 0.9} Z`
const sparkleD = (cx: number, cy: number, r: number) => `M${cx} ${cy - r} Q${cx + r * 0.18} ${cy - r * 0.18} ${cx + r} ${cy} Q${cx + r * 0.18} ${cy + r * 0.18} ${cx} ${cy + r} Q${cx - r * 0.18} ${cy + r * 0.18} ${cx - r} ${cy} Q${cx - r * 0.18} ${cy - r * 0.18} ${cx} ${cy - r} Z`

function Heart({ x, y, s, c }: { x: number; y: number; s: number; c: string }) {
  return (
    <g>
      <path d={heartD(x, y, s)} fill={c} />
      <ellipse cx={x - s * 0.45} cy={y - s * 0.2} rx={s * 0.22} ry={s * 0.14} fill="#fff" opacity=".5" transform={`rotate(-35 ${x - s * 0.45} ${y - s * 0.2})`} />
    </g>
  )
}
function MiniCoin({ x, y, r, flip = 1 }: { x: number; y: number; r: number; flip?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip} 1)`}>
      <circle cy={r * 0.14} r={r} fill="#d48a0f" />
      <circle r={r} fill="#ffcf4d" />
      <circle r={r * 0.7} fill="none" stroke="#fff3c4" strokeWidth={r * 0.14} />
      <rect x={-r * 0.1} y={-r * 0.45} width={r * 0.2} height={r * 0.9} rx={r * 0.1} fill="#b56d06" />
      <path d={`M${-r * 0.6} ${-r * 0.35} Q${-r * 0.4} ${-r * 0.7} 0 ${-r * 0.78}`} fill="none" stroke="#fff" strokeWidth={r * 0.14} strokeLinecap="round" opacity=".7" />
    </g>
  )
}
/** Setinha do mouse. */
function Arrow({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 0 L0 24 L6.5 18.5 L11 28 L15.5 26 L11 16.8 L19 16.4 Z" fill="#fff" stroke="#23263a" strokeWidth="2.2" strokeLinejoin="round" />
    </g>
  )
}

/* ---------------- Títulos ---------------- */

type Pt = [number, number]

/** Ramo de louro ao longo de uma curva (P0 → C → P2), folhas dos dois lados com nervura. */
function Branch({ p0, c, p2, n = 7, len = 9, fill, vein = '#fff', stem }: { p0: Pt; c: Pt; p2: Pt; n?: number; len?: number; fill: string; vein?: string; stem: string }) {
  const at = (t: number): Pt => [(1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p2[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p2[1]]
  const tan = (t: number): Pt => {
    const x = 2 * (1 - t) * (c[0] - p0[0]) + 2 * t * (p2[0] - c[0])
    const y = 2 * (1 - t) * (c[1] - p0[1]) + 2 * t * (p2[1] - c[1])
    const m = Math.hypot(x, y) || 1
    return [x / m, y / m]
  }
  const leaves: ReactNode[] = []
  for (let i = 0; i < n; i++) {
    const t = 0.08 + (i / (n - 1)) * 0.86
    const [x, y] = at(t)
    const [tx, ty] = tan(t)
    const l = len * (1 - t * 0.35)
    for (const side of [1, -1]) {
      const dx = tx + side * 0.95 * -ty
      const dy = ty + side * 0.95 * tx
      const deg = (Math.atan2(dx, -dy) * 180) / Math.PI
      leaves.push(
        <g key={`${i}${side}`} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${deg.toFixed(1)})`}>
          <path d={leafD(l, l * 0.36)} fill={fill} />
          <path d={`M0 -1 L0 ${(-l * 0.82).toFixed(2)}`} stroke={vein} strokeOpacity=".5" strokeWidth={l * 0.06} strokeLinecap="round" />
        </g>,
      )
    }
  }
  const [ex, ey] = at(1)
  const [tx, ty] = tan(1)
  return (
    <g>
      <path d={`M${p0[0]} ${p0[1]} Q${c[0]} ${c[1]} ${p2[0]} ${p2[1]}`} fill="none" stroke={stem} strokeWidth={len * 0.16} strokeLinecap="round" />
      {leaves}
      <g transform={`translate(${ex} ${ey}) rotate(${((Math.atan2(tx, -ty) * 180) / Math.PI).toFixed(1)})`}>
        <path d={leafD(len * 0.7, len * 0.26)} fill={fill} />
      </g>
    </g>
  )
}

/** Selo desenhado à esquerda do título: medalha, escudo, gema ou coroa. */
function TitleIcon({ rar }: { rar: string }) {
  const { u, url } = useArtUid()
  return (
    <svg viewBox="0 0 24 24" className="h-[1.45em] w-[1.45em] shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,.18)]" aria-hidden="true">
      <defs>
        <Lin id={u('s')} x2={1} y2={1} stops={MAT.silver} />
        <Lin id={u('g')} x2={1} y2={1} stops={MAT.gold} />
        <Lin id={u('b')} stops={[[0, '#bcd6ff'], [0.5, '#5b9bff'], [1, '#1f4fc0']]} />
        <Lin id={u('p')} x2={1} y2={1} stops={[[0, '#f1d9ff'], [0.4, '#b46bff'], [1, '#5a1aa8']]} />
      </defs>
      {rar === 'comum' && (
        <g>
          <circle cx="12" cy="12" r="9" fill={url('s')} stroke="#8a93a8" strokeWidth=".7" />
          <circle cx="12" cy="12" r="6.4" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth=".8" />
          <path d={starD(12, 12.3, 4.2)} fill="#8a93a8" />
        </g>
      )}
      {rar === 'raro' && (
        <g>
          <path d="M12 2.4 L20 5.4 L19.4 12.6 Q18.4 18.4 12 21.6 Q5.6 18.4 4.6 12.6 L4 5.4 Z" fill={url('s')} stroke="#6f7891" strokeWidth=".6" />
          <path d="M12 4.6 L18 6.9 L17.5 12.4 Q16.7 16.9 12 19.4 Q7.3 16.9 6.5 12.4 L6 6.9 Z" fill={url('b')} />
          <path d={starD(12, 11.8, 4)} fill="#fff" />
          <path d="M7.4 8 Q9 6.6 11 6.2" stroke="#fff" strokeOpacity=".6" strokeWidth="1" fill="none" strokeLinecap="round" />
        </g>
      )}
      {rar === 'epico' && (
        <g>
          <path d="M6 4 L18 4 L22.4 9.4 L12 21.4 L1.6 9.4 Z" fill={url('p')} stroke="#4a148f" strokeWidth=".6" strokeLinejoin="round" />
          <path d="M1.6 9.4 L22.4 9.4 M6 4 L8.6 9.4 L12 4 L15.4 9.4 L18 4 M8.6 9.4 L12 21.4 L15.4 9.4" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth=".6" strokeLinejoin="round" />
          <path d="M6 4 L8.6 9.4 L1.6 9.4 Z" fill="#fff" opacity=".35" />
          <path d={sparkleD(19.6, 3.2, 2.4)} fill="#fff" />
        </g>
      )}
      {rar === 'lendario' && (
        <g>
          <path d="M3 8 L7.6 12 L12 4.4 L16.4 12 L21 8 L19.4 18 L4.6 18 Z" fill={url('g')} stroke="#a96d10" strokeWidth=".7" strokeLinejoin="round" />
          <rect x="4.4" y="17.6" width="15.2" height="3.4" rx="1" fill={url('g')} stroke="#a96d10" strokeWidth=".6" />
          <circle cx="12" cy="13.4" r="1.7" fill="#e24f55" stroke="#8e1d25" strokeWidth=".4" />
          <circle cx="7.6" cy="15" r="1" fill="#3e63f2" />
          <circle cx="16.4" cy="15" r="1" fill="#2fbf71" />
          {[
            [3, 8],
            [12, 4.4],
            [21, 8],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="1.3" fill="#fff3b0" stroke="#a96d10" strokeWidth=".4" />
          ))}
          <path d="M6 16.4 L18 16.4" stroke="#fff" strokeOpacity=".55" strokeWidth=".6" />
        </g>
      )}
    </svg>
  )
}

/** Título comprado na loja (aparece no Início): plaquinha com selo e brilho. */
export function TitleBadge({ id, size = 'sm', className = '' }: { id?: string; size?: 'sm' | 'lg'; className?: string }) {
  const it = id ? ITEM[id] : undefined
  if (!it) return null
  const rar = it.rarity ?? 'comum'
  return (
    <span className={`title-plate title-${rar} relative inline-flex max-w-full items-center gap-1.5 overflow-hidden rounded-full border font-display font-extrabold whitespace-nowrap ${size === 'lg' ? 'py-1 pr-4 pl-1.5 text-[13px]' : 'py-[2px] pr-2.5 pl-1 text-[11px]'} ${className}`}>
      <TitleIcon rar={rar} />
      <span className="relative truncate">{it.name}</span>
      {rar === 'lendario' && <TitleSpark className="text-[#fff8dc]" />}
    </span>
  )
}

function TitleSpark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={`h-[1em] w-[1em] shrink-0 ${className}`} aria-hidden="true">
      <path d={sparkleD(10, 10, 9)} fill="currentColor" />
    </svg>
  )
}

/** Plaquinha do título no cartão da loja: asas no raro, louros no épico e no lendário. */
export function TitleArt({ id }: { id: string }) {
  const rar = ITEM[id]?.rarity ?? 'comum'
  const { u, url } = useArtUid()
  const leaf = rar === 'lendario' ? 'g' : 'p'
  return (
    <div className="@container relative flex h-full items-center justify-center px-2">
      {rar !== 'comum' && (
        <svg viewBox="0 0 200 80" className="absolute inset-x-0 top-1/2 h-[86%] w-full -translate-y-1/2" aria-hidden="true">
          <defs>
            <Lin id={u('g')} x2={1} y2={1} stops={MAT.gold} />
            <Lin id={u('p')} x2={1} y2={1} stops={[[0, '#e2c2ff'], [0.5, '#9b4dff'], [1, '#5a1aa8']]} />
            <Lin id={u('w')} x2={1} y2={0} stops={[[0, '#dceaff', 0.2], [1, '#5b9bff']]} />
            <Rad id={u('ray')} stops={[[0, '#ffe27a', 0.55], [1, '#ffe27a', 0]]} />
          </defs>
          {rar === 'lendario' && (
            <g className="shop-spin" style={{ transformOrigin: '100px 40px', animationDuration: '24s' }}>
              {Array.from({ length: 12 }, (_, i) => (
                <path key={i} d="M100 40 L94 -30 L106 -30 Z" fill={url('ray')} opacity=".5" transform={`rotate(${i * 30} 100 40)`} />
              ))}
            </g>
          )}
          {rar === 'raro' &&
            [0, 1].map((side) => (
              <g key={side} transform={side ? 'translate(200 0) scale(-1 1)' : undefined}>
                {[0, 1, 2, 3].map((i) => (
                  <g key={i}>
                    <path d={`M40 ${38 + i * 2} Q${22 - i * 3} ${24 + i * 6} ${4 + i * 2} ${16 + i * 10} Q${22 - i * 2} ${36 + i * 4} 40 ${44 + i * 2} Z`} fill={url('w')} opacity={1 - i * 0.16} />
                    <path d={`M38 ${41 + i * 2} Q${22 - i * 2} ${32 + i * 5} ${8 + i * 2} ${19 + i * 10}`} stroke="#fff" strokeOpacity=".55" strokeWidth=".7" fill="none" />
                  </g>
                ))}
              </g>
            ))}
          {(rar === 'epico' || rar === 'lendario') &&
            [0, 1].map((side) => (
              <g key={side} transform={side ? 'translate(200 0) scale(-1 1)' : undefined}>
                <Branch p0={[52, 74]} c={[8, 64]} p2={[18, 6]} n={8} len={12} fill={url(leaf)} stem={rar === 'lendario' ? '#b77900' : '#6a2bb8'} />
              </g>
            ))}
          {rar === 'lendario' && (
            <g>
              <path d={sparkleD(168, 14, 5)} fill="#ffd34d" className="shop-twinkle" style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
              <path d={sparkleD(30, 66, 3.6)} fill="#ffd34d" className="shop-twinkle" style={{ transformBox: 'fill-box', transformOrigin: 'center', animationDelay: '.8s' }} />
            </g>
          )}
        </svg>
      )}
      <TitleBadge id={id} size="lg" className="@max-[190px]:gap-1 @max-[190px]:rounded-2xl @max-[190px]:pr-2.5 @max-[190px]:text-[11px] @max-[190px]:leading-tight @max-[190px]:[&>span]:text-center @max-[190px]:[&>span]:whitespace-normal" />
    </div>
  )
}

/* ---------------- Cor do site ---------------- */

export function AccentPreview({ id }: { id: string }) {
  const a = ACCENTS[id] ?? ACCENTS['']
  return (
    <div className={`flex h-full flex-col gap-2 rounded-xl bg-white p-2.5 shadow-[0_10px_20px_-12px_rgba(16,24,40,.45)] ${id === 'cor-ouro' ? 'accent-gold' : ''}`}>
      <div className="flex items-center gap-1.5">
        <span className="h-3.5 w-3.5 rounded-full" style={{ background: a.brand }} />
        <span className="h-1.5 w-7 rounded-full bg-[#e3e6ee]" />
        <span className="relative h-1.5 w-7 rounded-full" style={{ background: a.brand }}>
          <span className="absolute inset-x-0 -bottom-2 h-[3px] rounded-full" style={{ background: a.brand }} />
        </span>
        <span className="h-1.5 w-6 rounded-full bg-[#e3e6ee]" />
      </div>
      <div className="mt-1 flex gap-1.5">
        <span className="rounded-full px-2 py-1 text-[9px] font-extrabold" style={{ background: a.soft, color: a.brand }}>
          Hoje
        </span>
        <span className="rounded-full bg-[#f3f4f7] px-2 py-1 text-[9px] font-bold text-slate-500">Semana</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-[#eef0f4]">
        <div className="h-full w-[62%] rounded-full" style={{ background: a.brand }} />
      </div>
      <span className="mt-auto self-start rounded-lg px-3 py-1.5 text-[10px] font-extrabold text-white shadow-[0_6px_12px_-6px_currentColor]" style={{ background: a.brand, color: '#fff' }}>
        Começar
      </span>
    </div>
  )
}

/* ---------------- Editor: cursor e digitação ---------------- */

function MiniEditor({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  const t = themeById()
  return (
    <div className={`relative h-full overflow-hidden rounded-xl text-left font-mono text-[11px] leading-[1.7] shadow-[0_10px_20px_-12px_rgba(0,0,0,.6)] ${className}`} style={{ background: t.bg, color: t.text, ...style }}>
      <div className="flex gap-1 px-2.5 pt-2 pb-1" style={{ background: t.gutter }}>
        <i className="h-2 w-2 rounded-full bg-[#ff5f57]" />
        <i className="h-2 w-2 rounded-full bg-[#febc2e]" />
        <i className="h-2 w-2 rounded-full bg-[#28c840]" />
      </div>
      <div className="px-3 py-1.5">{children}</div>
    </div>
  )
}

export function CursorPreview({ id }: { id: string }) {
  const t = themeById()
  return (
    <MiniEditor>
      <div>
        <span style={{ color: t.keyword }}>def</span> <span style={{ color: t.type }}>media</span>(xs):
      </div>
      <div className="pl-3">
        s <span style={{ color: t.operator }}>=</span> <span style={{ color: t.property }}>sum</span>(xs)
      </div>
      <div className="flex items-center pl-3">
        <span style={{ color: t.keyword }}>return</span>&nbsp;s<span className="cur-demo" data-cur={id || undefined} />
      </div>
    </MiniEditor>
  )
}

export function TypingPreview({ id }: { id: string }) {
  const t = themeById()
  return (
    <MiniEditor className={id === 'dig-tremer' ? 'demo-shake' : ''}>
      <div>
        <span style={{ color: t.keyword }}>for</span> p <span style={{ color: t.keyword }}>in</span> lista:
      </div>
      <div className="relative flex items-center pl-3">
        <span className="demo-type overflow-hidden whitespace-nowrap">
          <span style={{ color: t.property }}>print</span>(p)
        </span>
        <span className="relative inline-block h-[14px] w-0 border-l-2" style={{ borderColor: t.caret }}>
          {id === 'dig-faisca' &&
            [0, 1, 2, 3, 4].map((i) => (
              <i key={i} className="demo-spark absolute top-1/2 left-0 block h-[2px] w-[7px] rounded-full" style={{ background: i % 2 ? t.caret : '#ffd34d', ['--a' as string]: `${-160 + i * 35}deg`, animationDelay: `${(i % 3) * 0.08}s` }} />
            ))}
          {id === 'dig-estrela' &&
            [0, 1, 2].map((i) => (
              <svg key={i} viewBox="0 0 20 20" className="demo-starfloat absolute -top-1 left-0 h-2.5 w-2.5" style={{ animationDelay: `${i * 0.35}s`, ['--dx' as string]: `${(i - 1) * 8}px` }}>
                <path d={starD(10, 10, 9)} fill={i === 1 ? '#fff' : '#ffd34d'} />
              </svg>
            ))}
        </span>
      </div>
      {id === 'dig-combo' && (
        <span className="demo-combo absolute top-8 right-2.5 flex flex-col items-end leading-none">
          <span className="text-[8px] font-extrabold tracking-[.18em] text-[#ffd34d]">COMBO</span>
          <span className="font-display text-[22px] font-extrabold text-white">42</span>
        </span>
      )}
    </MiniEditor>
  )
}

/* ---------------- Som das teclas ---------------- */

function Keycap({ x, y, w, label, top, side, text = '#4a5266', press }: { x: number; y: number; w: number; label: string; top: string; side: string; text?: string; press?: boolean }) {
  return (
    <g className={press ? 'shop-press' : undefined} style={press ? { transformOrigin: `${x + w / 2}px ${y + 30}px` } : undefined}>
      <rect x={x} y={y + 6} width={w} height="30" rx="7" fill={side} />
      <rect x={x + 3} y={y} width={w - 6} height="26" rx="6" fill={top} />
      <rect x={x + 7} y={y + 3} width={w - 14} height="4" rx="2" fill="#fff" opacity=".45" />
      <text x={x + w / 2} y={y + 18} textAnchor="middle" fontSize="10" fontWeight="800" fill={text} fontFamily="Sora, Inter, sans-serif">
        {label}
      </text>
    </g>
  )
}

export function KeySoundArt({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 160 120" className="h-full w-full" aria-hidden="true">
      {id === '' && (
        <g>
          <ellipse cx="80" cy="96" rx="44" ry="5" fill="#0b1026" opacity=".12" />
          <Keycap x={52} y={52} w={56} label="Tab" top="#f3f4f7" side="#cfd4de" />
          <circle cx="122" cy="38" r="13" fill="#fff" />
          <path d="M115 38 L129 38" stroke="#9aa3b5" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {id === 'tec-mecanico' && (
        <g>
          <ellipse cx="80" cy="100" rx="66" ry="5" fill="#0b1026" opacity=".14" />
          <rect x="12" y="62" width="136" height="36" rx="9" fill="#2b2f3a" />
          <Keycap x={18} y={56} w={36} label="Esc" top="#ff8a3d" side="#d4631d" text="#fff" />
          <Keycap x={58} y={56} w={44} label="A" top="#f3f4f7" side="#cfd4de" press />
          <Keycap x={106} y={56} w={36} label="↵" top="#5b7cff" side="#3a57d4" text="#fff" />
          <path d="M80 30 Q86 22 80 14 M92 32 Q102 22 94 10" fill="none" stroke="#9aa3b5" strokeWidth="2.6" strokeLinecap="round" className="shop-blink" />
        </g>
      )}
      {id === 'tec-bolha' && (
        <g>
          <path d="M20 30 L140 22 L146 96 L24 102 Z" fill="#e6f3ff" />
          {Array.from({ length: 4 }, (_, row) =>
            Array.from({ length: 6 }, (_, col) => {
              const cx = 36 + col * 19 + row * 1.5
              const cy = 40 + row * 17 - col * 0.6
              const popped = (row * 6 + col) % 7 === 3
              return popped ? (
                <ellipse key={`${row}${col}`} cx={cx} cy={cy + 2} rx="7" ry="3" fill="#cfe4fa" />
              ) : (
                <g key={`${row}${col}`} className={(row + col) % 5 === 0 ? 'shop-press' : undefined} style={{ transformOrigin: `${cx}px ${cy}px` }}>
                  <circle cx={cx} cy={cy} r="7.6" fill="#bfe0ff" opacity=".9" />
                  <circle cx={cx} cy={cy} r="7.6" fill="none" stroke="#9cc9f5" strokeWidth="1.2" />
                  <circle cx={cx - 2.4} cy={cy - 2.6} r="2.1" fill="#fff" />
                </g>
              )
            }),
          )}
        </g>
      )}
      {id === 'tec-maquina' && (
        <g>
          <ellipse cx="80" cy="104" rx="60" ry="5" fill="#0b1026" opacity=".14" />
          <rect x="54" y="10" width="52" height="40" rx="2" fill="#fffdf6" />
          {[18, 25, 32].map((y, i) => (
            <rect key={y} x="61" y={y} width={[38, 30, 22][i]} height="3" rx="1.5" fill="#23263a" opacity=".55" />
          ))}
          <rect x="30" y="42" width="100" height="12" rx="6" fill="#2d3b33" />
          <rect x="20" y="44" width="14" height="6" rx="3" fill="#c9ced8" />
          <path d="M26 56 L134 56 L146 98 L14 98 Z" fill="#3f5a4a" />
          <path d="M26 56 L134 56 L136 64 L24 64 Z" fill="#4f6f5c" />
          {[0, 1, 2].map((row) =>
            Array.from({ length: 8 - row }, (_, i) => <circle key={`${row}${i}`} cx={36 + row * 6 + i * 12.5} cy={72 + row * 9} r="4.4" fill="#f3f4f7" stroke="#23263a" strokeWidth="1.4" />),
          )}
          <circle cx="132" cy="34" r="6" fill="#ffd34d" className="shop-blink" />
        </g>
      )}
      {id === 'tec-8bit' && (
        <g shapeRendering="crispEdges">
          <rect x="0" y="0" width="160" height="120" fill="#1d1b38" />
          {[
            [44, 38, 72, 8, '#ffffff'],
            [36, 46, 88, 40, '#ffffff'],
            [44, 86, 72, 8, '#c2c3c7'],
            [44, 46, 72, 32, '#c2c3c7'],
            [52, 46, 56, 24, '#ffffff'],
            [64, 54, 8, 8, '#29adff'],
            [72, 54, 8, 8, '#29adff'],
            [64, 62, 16, 8, '#29adff'],
            [96, 54, 8, 16, '#ff004d'],
          ].map(([x, y, w, h, c], i) => (
            <rect key={i} x={x as number} y={y as number} width={w as number} height={h as number} fill={c as string} />
          ))}
          {[
            [120, 22],
            [128, 14],
            [136, 22],
            [20, 92],
            [28, 100],
          ].map(([x, y], i) => (
            <rect key={i} className="shop-blink" x={x} y={y} width="6" height="6" fill={i % 2 ? '#ffec27' : '#00e436'} style={{ animationDelay: `${i * 0.2}s` }} />
          ))}
        </g>
      )}
    </svg>
  )
}

/* ---------------- Vitórias ---------------- */

export function VictoryArt({ id }: { id: string }) {
  const u = useUid()
  const conf = ['#3e63f2', '#22b573', '#ffc93c', '#ff5d8f', '#7c8cff']
  const scatter = useMemo(() => Array.from({ length: 22 }, (_, i) => ({ a: (i / 22) * Math.PI * 2 + (i % 3) * 0.3, d: 22 + ((i * 37) % 34), s: 4 + (i % 4) * 1.5, r: (i * 47) % 360, i })), [])
  const night = id === 'vit-fogos' || id === 'vit-codigo' || id === 'vit-vagalumes'
  return (
    <svg viewBox="0 0 160 120" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id={`gl${u}`}>
          <stop offset="0" stopColor="#fff" />
          <stop offset=".3" stopColor="#fff27a" />
          <stop offset="1" stopColor="#fff27a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`sky${u}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={id === 'vit-vagalumes' ? '#0d2a25' : id === 'vit-codigo' ? '#07130c' : '#1a1446'} />
          <stop offset="1" stopColor={id === 'vit-vagalumes' ? '#163d2e' : id === 'vit-codigo' ? '#0c2216' : '#3b2a7a'} />
        </linearGradient>
      </defs>
      {night && <rect width="160" height="120" fill={`url(#sky${u})`} />}
      {id === 'vit-neve' && <rect width="160" height="120" fill="#e3eeff" />}
      {id === 'vit-arcoiris' && <rect width="160" height="120" fill="#eaf6ff" />}
      {id === 'vit-patas' && (
        <g>
          <rect width="160" height="120" fill="#fff3e3" />
          {[
            [30, 86, -20, 1, '#c97a3a'],
            [52, 62, 10, 0.9, '#8a5a2b'],
            [80, 40, -10, 1.15, '#e0a15f'],
            [108, 64, 20, 0.95, '#c97a3a'],
            [130, 32, -15, 0.8, '#5b3a1e'],
            [124, 96, 5, 0.85, '#e0a15f'],
          ].map(([x, y, r, k, c], i) => (
            <g key={i} className="shop-float" style={{ animationDelay: `${i * 0.35}s` }} transform={`translate(${x} ${y}) rotate(${r}) scale(${k})`}>
              <ellipse cx="0" cy="4" rx="9" ry="7.4" fill={c as string} />
              <ellipse cx="-9" cy="-4" rx="3.4" ry="4.2" fill={c as string} />
              <ellipse cx="-3.4" cy="-9" rx="3.6" ry="4.4" fill={c as string} />
              <ellipse cx="3.4" cy="-9" rx="3.6" ry="4.4" fill={c as string} />
              <ellipse cx="9" cy="-4" rx="3.4" ry="4.2" fill={c as string} />
            </g>
          ))}
        </g>
      )}

      {id === 'confete' && (
        <g className="shop-float">
          {scatter.map(({ a, d, s, r, i }) =>
            i % 4 === 0 ? (
              <path key={i} d={starD(80 + Math.cos(a) * d, 62 + Math.sin(a) * d * 0.8, s)} fill={conf[i % 5]} />
            ) : (
              <rect key={i} x={80 + Math.cos(a) * d} y={62 + Math.sin(a) * d * 0.8} width={s * 1.4} height={s * 0.8} rx="1" fill={conf[i % 5]} transform={`rotate(${r} ${80 + Math.cos(a) * d} ${62 + Math.sin(a) * d * 0.8})`} />
            ),
          )}
        </g>
      )}
      {id === 'vit-estrelas' &&
        scatter.slice(0, 14).map(({ a, d, s, i }) => <path key={i} className="shop-twinkle" style={{ animationDelay: `${i * 0.13}s`, transformOrigin: `${80 + Math.cos(a) * d}px ${62 + Math.sin(a) * d * 0.8}px` }} d={starD(80 + Math.cos(a) * d, 62 + Math.sin(a) * d * 0.8, s * 1.4)} fill={['#ffd34d', '#ffb648', '#ffe98a'][i % 3]} />)}
      {id === 'vit-estrelas' && <path d={starD(80, 62, 18)} fill="#ffcf4d" />}
      {id === 'vit-coracoes' && (
        <g className="shop-float">
          {[
            [56, 74, 10, '#ff5d8f'],
            [84, 52, 15, '#ff3b6b'],
            [108, 78, 9, '#ff9ec4'],
            [70, 32, 7, '#e8336d'],
            [118, 40, 8, '#ff5d8f'],
            [40, 46, 6, '#ff9ec4'],
          ].map(([x, y, s, c], i) => (
            <Heart key={i} x={x as number} y={y as number} s={s as number} c={c as string} />
          ))}
        </g>
      )}
      {id === 'vit-pixel' && (
        <g shapeRendering="crispEdges">
          {scatter.map(({ a, d, i }) => (
            <rect key={i} x={Math.round((80 + Math.cos(a) * d) / 4) * 4} y={Math.round((62 + Math.sin(a) * d * 0.8) / 4) * 4} width="8" height="8" fill={['#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#ff77a8'][i % 6]} />
          ))}
          {['0010100', '0111110', '1111111', '0111110', '0010100'].flatMap((row, ry) => [...row].map((v, rx) => (v === '1' ? <rect key={`${rx}${ry}`} x={68 + rx * 4} y={52 + ry * 4} width="4" height="4" fill="#ffec27" /> : null)))}
        </g>
      )}
      {id === 'vit-moedas' && (
        <g>
          {[
            [34, 30, 9, 1],
            [62, 18, 8, 0.4],
            [118, 26, 10, 0.7],
            [100, 50, 7, 1],
            [48, 60, 7, 0.5],
          ].map(([x, y, r, f], i) => (
            <g key={i} className="shop-float" style={{ animationDelay: `${i * 0.3}s` }}>
              <MiniCoin x={x} y={y} r={r} flip={f} />
            </g>
          ))}
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <ellipse cx="80" cy={100 - i * 7} rx="22" ry="6" fill="#d48a0f" />
              <ellipse cx="80" cy={97 - i * 7} rx="22" ry="6" fill="#ffcf4d" />
            </g>
          ))}
        </g>
      )}
      {id === 'vit-baloes' &&
        [
          [44, 50, '#ff5d8f', 0],
          [70, 38, '#ffd34d', 0.4],
          [96, 46, '#5b7cff', 0.2],
          [120, 34, '#2fcf9b', 0.6],
        ].map(([x, y, c, dl], i) => (
          <g key={i} className="shop-float" style={{ animationDelay: `${dl}s` }}>
            <path d={`M${x} ${(y as number) + 20} Q${(x as number) + 6} ${(y as number) + 40} ${(x as number) - 2} ${(y as number) + 62}`} fill="none" stroke="#7a8296" strokeWidth="1.2" />
            <ellipse cx={x as number} cy={y as number} rx="13" ry="16" fill={c as string} />
            <path d={`M${(x as number) - 3} ${(y as number) + 16} L${(x as number) + 3} ${(y as number) + 16} L${x} ${(y as number) + 20} Z`} fill={c as string} />
            <ellipse cx={(x as number) - 5} cy={(y as number) - 6} rx="3" ry="5.5" fill="#fff" opacity=".5" transform={`rotate(-20 ${(x as number) - 5} ${(y as number) - 6})`} />
          </g>
        ))}
      {id === 'vit-fogos' && (
        <g>
          {[
            [56, 46, '#ff5d8f', 26],
            [112, 34, '#ffd34d', 22],
            [96, 78, '#5be3ff', 16],
          ].map(([x, y, c, r], k) => (
            <g key={k} className="shop-pop" style={{ transformOrigin: `${x}px ${y}px`, animationDelay: `${k * 0.5}s` }}>
              {Array.from({ length: 14 }, (_, i) => {
                const a = (i / 14) * Math.PI * 2
                const rr = r as number
                return <line key={i} x1={(x as number) + Math.cos(a) * rr * 0.35} y1={(y as number) + Math.sin(a) * rr * 0.35} x2={(x as number) + Math.cos(a) * rr} y2={(y as number) + Math.sin(a) * rr} stroke={c as string} strokeWidth="2.4" strokeLinecap="round" />
              })}
              <circle cx={x as number} cy={y as number} r="2.6" fill="#fff" />
            </g>
          ))}
          <path d="M56 120 Q54 90 56 72" fill="none" stroke="#ff5d8f" strokeWidth="1.6" strokeDasharray="2 4" opacity=".6" />
          {[
            [20, 16],
            [140, 70],
            [30, 90],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="1.2" fill="#fff" opacity=".7" />
          ))}
        </g>
      )}
      {id === 'vit-codigo' && (
        <g fontFamily="ui-monospace, Menlo, monospace" fontWeight="800">
          {Array.from({ length: 9 }, (_, col) => (
            <g key={col} className="shop-rain" style={{ animationDelay: `${(col % 4) * 0.4}s` }}>
              {Array.from({ length: 7 }, (_, row) => (
                <text key={row} x={10 + col * 18} y={10 + row * 17 + (col % 3) * 6} fontSize="12" fill={row === 6 ? '#d1ffe0' : '#22c55e'} opacity={0.25 + row * 0.12}>
                  {'01{}<>=;'[(col * 3 + row * 5) % 8]}
                </text>
              ))}
            </g>
          ))}
        </g>
      )}
      {id === 'vit-neve' &&
        [
          [30, 26, 9],
          [70, 18, 6],
          [112, 30, 11],
          [48, 64, 7],
          [92, 70, 10],
          [130, 82, 6],
          [24, 92, 6],
          [70, 98, 5],
        ].map(([x, y, r], i) => (
          <g key={i} className="shop-float" style={{ animationDelay: `${i * 0.25}s` }} stroke={i % 2 ? '#7fa6f0' : '#5b86e0'} strokeWidth="2" strokeLinecap="round">
            {[0, 60, 120].map((rot) => (
              <g key={rot} transform={`rotate(${rot} ${x} ${y})`}>
                <line x1={x} y1={y - r} x2={x} y2={y + r} />
                <path d={`M${x - r * 0.3} ${y - r * 0.75} L${x} ${y - r * 0.5} L${x + r * 0.3} ${y - r * 0.75} M${x - r * 0.3} ${y + r * 0.75} L${x} ${y + r * 0.5} L${x + r * 0.3} ${y + r * 0.75}`} fill="none" />
              </g>
            ))}
          </g>
        ))}
      {id === 'vit-vagalumes' && (
        <g>
          <path d="M0 104 Q40 90 80 100 Q120 110 160 96 L160 120 L0 120 Z" fill="#0b2018" />
          {[
            [30, 40, 14],
            [62, 70, 10],
            [90, 34, 16],
            [122, 62, 12],
            [140, 30, 8],
            [46, 90, 8],
            [108, 92, 9],
          ].map(([x, y, r], i) => (
            <circle key={i} className="shop-glow" style={{ animationDelay: `${i * 0.35}s` }} cx={x} cy={y} r={r} fill={`url(#gl${u})`} />
          ))}
        </g>
      )}
      {id === 'vit-arcoiris' && (
        <g>
          {['#ff5d6c', '#ff9b3d', '#ffd34d', '#4fd38a', '#4fb3ff', '#7c6bff'].map((c, i) => (
            <path key={c} d={`M${22 + i * 7} 100 A${58 - i * 7} ${58 - i * 7} 0 0 1 ${138 - i * 7} 100`} fill="none" stroke={c} strokeWidth="7" />
          ))}
          {[
            [26, 100],
            [134, 100],
          ].map(([x, y], i) => (
            <g key={i} fill="#fff">
              <circle cx={x - 8} cy={y} r="9" />
              <circle cx={x + 4} cy={y - 4} r="11" />
              <circle cx={x + 14} cy={y + 2} r="8" />
            </g>
          ))}
          {[
            [40, 24, 6],
            [120, 18, 5],
            [80, 14, 7],
          ].map(([x, y, r], i) => (
            <path key={i} className="shop-twinkle" style={{ animationDelay: `${i * 0.3}s`, transformOrigin: `${x}px ${y}px` }} d={sparkleD(x, y, r)} fill="#ffd34d" />
          ))}
        </g>
      )}
    </svg>
  )
}

export function VictorySoundArt({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 160 120" className="h-full w-full" aria-hidden="true">
      {id === '' && (
        <g>
          <path d="M46 50 L62 50 L82 34 L82 86 L62 70 L46 70 Z" fill="#5b6375" />
          <path d="M92 46 Q100 60 92 74 M102 38 Q116 60 102 82" fill="none" stroke="#9aa3b5" strokeWidth="4" strokeLinecap="round" className="shop-blink" />
        </g>
      )}
      {id === 'som-sinos' && (
        <g>
          {[
            [62, -12],
            [98, 12],
          ].map(([x, rot], i) => (
            <g key={i} className="shop-ring" style={{ transformOrigin: `${x}px 30px`, animationDelay: `${i * 0.25}s` }} transform={`rotate(${rot} ${x} 30)`}>
              <path d={`M${x - 20} 82 Q${x - 20} 40 ${x} 38 Q${x + 20} 40 ${x + 20} 82 L${x + 26} 90 L${x - 26} 90 Z`} fill="#ffcf4d" />
              <path d={`M${x - 14} 80 Q${x - 14} 48 ${x - 4} 44`} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="3.4" strokeLinecap="round" />
              <rect x={x - 26} y="86" width="52" height="6" rx="3" fill="#f0a91c" />
              <circle cx={x} cy="96" r="6" fill="#e0901a" />
            </g>
          ))}
          <path d="M80 26 Q66 16 70 30 Q74 36 80 30 Q86 36 90 30 Q94 16 80 26 Z" fill="#e24f55" />
          <circle cx="80" cy="28" r="4" fill="#c9383f" />
          <path d={sparkleD(28, 34, 6)} fill="#ffd34d" className="shop-twinkle" style={{ transformOrigin: '28px 34px' }} />
          <path d={sparkleD(134, 30, 5)} fill="#ffd34d" className="shop-twinkle" style={{ transformOrigin: '134px 30px', animationDelay: '.4s' }} />
        </g>
      )}
      {id === 'som-arcade' && (
        <g>
          <ellipse cx="80" cy="104" rx="62" ry="5" fill="#0b1026" opacity=".14" />
          <path d="M18 64 L142 64 L150 100 L10 100 Z" fill="#2b2f3a" />
          <path d="M18 64 L142 64 L144 72 L16 72 Z" fill="#3a3f4d" />
          <rect x="46" y="60" width="8" height="10" rx="2" fill="#1d2130" />
          <g className="shop-joy" style={{ transformOrigin: '50px 66px' }}>
            <rect x="47" y="34" width="6" height="32" rx="3" fill="#9aa3b5" />
            <circle cx="50" cy="32" r="12" fill="#ff5d6c" />
            <circle cx="46" cy="28" r="3.6" fill="#fff" opacity=".55" />
          </g>
          {[
            [92, '#5b7cff'],
            [112, '#ffd34d'],
            [132, '#2fcf9b'],
          ].map(([x, c], i) => (
            <g key={i}>
              <ellipse cx={x as number} cy="72" rx="9" ry="4" fill="#1d2130" />
              <ellipse cx={x as number} cy="69" rx="9" ry="4.5" fill={c as string} className={i === 1 ? 'shop-press' : undefined} style={{ transformOrigin: `${x}px 72px` }} />
            </g>
          ))}
          <g shapeRendering="crispEdges">
            {[
              [100, 22],
              [108, 14],
              [116, 22],
              [108, 30],
            ].map(([x, y], i) => (
              <rect key={i} className="shop-blink" x={x} y={y} width="8" height="8" fill="#ffec27" style={{ animationDelay: `${i * 0.15}s` }} />
            ))}
          </g>
        </g>
      )}
      {id === 'som-fanfarra' && (
        <g>
          <g className="shop-tilt" style={{ transformOrigin: '40px 70px' }}>
            <rect x="34" y="60" width="70" height="9" rx="4.5" fill="#f0a91c" />
            <path d="M100 52 Q118 50 140 30 L140 98 Q118 78 100 76 Z" fill="#ffcf4d" />
            <ellipse cx="140" cy="64" rx="7" ry="34" fill="#f0a91c" />
            <rect x="18" y="58" width="18" height="13" rx="4" fill="#f0a91c" />
            {[54, 66, 78].map((x) => (
              <g key={x}>
                <rect x={x} y="44" width="6" height="18" rx="3" fill="#e0901a" />
                <circle cx={x + 3} cy="43" r="4.4" fill="#fff3c4" />
              </g>
            ))}
            <path d="M58 68 Q56 90 70 92 L90 92 Q102 90 100 72" fill="none" stroke="#f0a91c" strokeWidth="6" />
            <path d="M104 56 Q118 54 134 40" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="3" strokeLinecap="round" />
            <path d="M70 92 L92 92 L92 108 Q81 102 70 108 Z" fill="#e24f55" />
          </g>
          {[
            [26, 26],
            [150, 20],
          ].map(([x, y], i) => (
            <path key={i} d={sparkleD(x, y, 6)} fill="#ff5d8f" className="shop-twinkle" style={{ transformOrigin: `${x}px ${y}px`, animationDelay: `${i * 0.3}s` }} />
          ))}
        </g>
      )}
      {id === 'som-orquestra' && (
        <g>
          {[42, 52, 62, 72, 82].map((y) => (
            <line key={y} x1="12" y1={y} x2="148" y2={y} stroke="#c9b37a" strokeWidth="1.4" />
          ))}
          {[
            [56, 72, 50],
            [84, 62, 40],
            [112, 52, 30],
          ].map(([x, y, top], i) => (
            <g key={i} className="shop-float" style={{ animationDelay: `${i * 0.25}s` }}>
              <ellipse cx={x} cy={y} rx="7.5" ry="5.6" fill="#23263a" transform={`rotate(-20 ${x} ${y})`} />
              <rect x={x + 5.6} y={top - 14} width="2.6" height={y - top + 12} fill="#23263a" />
            </g>
          ))}
          <path d="M86 26 L114 16 L114 22 L86 32 Z" fill="#23263a" />
          <g className="shop-tilt" style={{ transformOrigin: '130px 100px' }}>
            <line x1="130" y1="100" x2="152" y2="60" stroke="#fff8dc" strokeWidth="3" strokeLinecap="round" />
            <circle cx="130" cy="100" r="4" fill="#b77900" />
          </g>
          <path d={sparkleD(150, 26, 7)} fill="#ffcf4d" className="shop-twinkle" style={{ transformOrigin: '150px 26px' }} />
        </g>
      )}
    </svg>
  )
}

/* ---------------- Clique e rastro ---------------- */

export function ClickArt({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 160 120" className="h-full w-full" aria-hidden="true">
      <g>
        {id === 'cli-onda' && (
          <g>
            <circle className="shop-ripple" cx="78" cy="58" r="24" fill="none" stroke="var(--color-brand)" strokeWidth="3" style={{ transformOrigin: '78px 58px' }} />
            <circle className="shop-ripple" cx="78" cy="58" r="24" fill="none" stroke="var(--color-brand)" strokeWidth="3" style={{ transformOrigin: '78px 58px', animationDelay: '.6s' }} />
          </g>
        )}
        {id === 'cli-faisca' && (
          <g className="shop-pop" style={{ transformOrigin: '78px 58px' }}>
            {Array.from({ length: 9 }, (_, i) => {
              const a = (i / 9) * Math.PI * 2
              return <line key={i} x1={78 + Math.cos(a) * 12} y1={58 + Math.sin(a) * 12} x2={78 + Math.cos(a) * 24} y2={58 + Math.sin(a) * 24} stroke={i % 3 ? 'var(--color-brand)' : '#ffc93c'} strokeWidth="3.4" strokeLinecap="round" />
            })}
          </g>
        )}
        {id === 'cli-coracao' && (
          <g className="shop-float">
            <Heart x={70} y={36} s={9} c="#ff5d8f" />
            <Heart x={92} y={28} s={7} c="#ff3b6b" />
            <Heart x={84} y={46} s={5} c="#ff9ec4" />
          </g>
        )}
        {id === 'cli-moeda' && (
          <g>
            <g className="shop-float">
              <MiniCoin x={80} y={30} r={12} flip={0.6} />
            </g>
            {[
              [60, 36],
              [102, 26],
              [96, 50],
            ].map(([x, y], i) => (
              <path key={i} d={starD(x, y, 4)} fill="#ffd34d" className="shop-twinkle" style={{ transformOrigin: `${x}px ${y}px`, animationDelay: `${i * 0.2}s` }} />
            ))}
          </g>
        )}
        <Arrow x={76} y={56} s={1.5} />
      </g>
    </svg>
  )
}

export function TrailArt({ id }: { id: string }) {
  const pts = Array.from({ length: 9 }, (_, i) => ({ x: 22 + i * 12, y: 74 - Math.sin(i * 0.55) * 26, k: i / 8 }))
  return (
    <svg viewBox="0 0 160 120" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="trail-comet" x1="0" x2="1">
          <stop offset="0" stopColor="#ff5d8f" stopOpacity="0" />
          <stop offset=".5" stopColor="#7c6bff" stopOpacity=".7" />
          <stop offset="1" stopColor="#5be3ff" />
        </linearGradient>
      </defs>
      {id === '' && <path d="M24 74 Q60 40 116 52" fill="none" stroke="#cfd4de" strokeWidth="2.4" strokeDasharray="3 6" strokeLinecap="round" />}
      {id === 'ras-bolhas' &&
        pts.map((p, i) => (
          <g key={i} opacity={0.25 + p.k * 0.75}>
            <circle cx={p.x} cy={p.y} r={2 + p.k * 5} fill="none" stroke="var(--color-brand)" strokeWidth="1.6" />
            <circle cx={p.x - 1.4 - p.k} cy={p.y - 1.4 - p.k} r={0.8 + p.k} fill="#fff" />
          </g>
        ))}
      {id === 'ras-estrelas' && pts.map((p, i) => <path key={i} d={starD(p.x, p.y, 2.5 + p.k * 5)} fill={['#ffd34d', '#ffb648', '#ffe98a'][i % 3]} opacity={0.25 + p.k * 0.75} />)}
      {id === 'ras-cometa' && (
        <g>
          <path d="M14 84 Q60 34 118 50 L116 60 Q60 50 14 84 Z" fill="url(#trail-comet)" />
          <circle cx="118" cy="55" r="9" fill="#5be3ff" opacity=".35" />
          <circle cx="118" cy="55" r="5" fill="#fff" />
        </g>
      )}
      <Arrow x={114} y={50} s={1.3} />
    </svg>
  )
}

/* ---------------- Fundo do site ---------------- */

const n01 = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}

/** Fundo do site atrás de tudo (ou dentro de um cartão da loja, com `contained`). */
export function SiteBg({ id, contained = false }: { id?: string; contained?: boolean }) {
  if (!id) return null
  const box = contained ? 'absolute inset-0 overflow-hidden' : 'pointer-events-none fixed inset-0 -z-10 overflow-hidden'
  /** O que cai (neve, pétalas, bolhas) passa por cima das páginas, abaixo do topo e das janelas. */
  const front = contained ? box : 'bg-front pointer-events-none fixed inset-0 z-30 overflow-hidden'
  const fall = contained ? '170px' : '112vh'
  if (id === 'fundo-pontos') return <div aria-hidden="true" className={`${box} bg-dots`} />
  if (id === 'fundo-caderno') return <div aria-hidden="true" className={`${box} bg-grid`} />
  if (id === 'fundo-ondas')
    return (
      <div aria-hidden="true" className={box}>
        <svg className="bg-waves absolute bottom-0 left-0 h-[48%] w-[200%]" viewBox="0 0 800 100" preserveAspectRatio="none">
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M0 ${30 + i * 20} Q100 ${8 + i * 20} 200 ${30 + i * 20} T400 ${30 + i * 20} T600 ${30 + i * 20} T800 ${30 + i * 20} L800 100 L0 100 Z`} fill="var(--color-brand)" opacity={0.18 + i * 0.09} />
          ))}
        </svg>
      </div>
    )
  if (id === 'fundo-bolhas')
    return (
      <div aria-hidden="true" className={front}>
        {Array.from({ length: contained ? 9 : 16 }, (_, i) => {
          const s = contained ? 10 + n01(i, 1) * 26 : 16 + n01(i, 1) * 46
          return <span key={i} className="bg-bubble absolute rounded-full" style={{ width: s, height: s, left: `${n01(i, 2) * 96}%`, bottom: -s, animationDuration: `${14 + n01(i, 3) * 16}s`, animationDelay: `${-n01(i, 4) * 30}s`, ['--fall' as string]: contained ? '-190px' : '-115vh' }} />
        })}
      </div>
    )
  if (id === 'fundo-neve')
    return (
      <>
        {!contained && <div aria-hidden="true" className={`${box} bg-snowsky`} />}
        <div aria-hidden="true" className={contained ? `${box} bg-snowsky` : front}>
          {Array.from({ length: contained ? 18 : 44 }, (_, i) => {
            const s = (contained ? 5 : 3) + n01(i, 1) * (contained ? 5 : 6)
            return <span key={i} className="bg-flake absolute top-0 rounded-full" style={{ width: s, height: s, left: `${n01(i, 2) * 100}%`, animationDuration: `${8 + n01(i, 3) * 12}s`, animationDelay: `${-n01(i, 4) * 20}s`, ['--fall' as string]: fall, ['--dx' as string]: `${(n01(i, 5) - 0.5) * 80}px` }} />
          })}
        </div>
      </>
    )
  if (id === 'fundo-aurora')
    return (
      <div aria-hidden="true" className={box}>
        {[
          ['#6dffb3', '8%', '-10%', 0],
          ['#b38cff', '48%', '0%', -6],
          ['#5ce1ff', '20%', '40%', -12],
        ].map(([c, l, t, d], i) => (
          <span key={i} className="bg-aurora absolute rounded-full" style={{ background: c as string, left: l as string, top: t as string, width: contained ? '70%' : '55vw', height: contained ? '70%' : '55vw', filter: `blur(${contained ? 18 : 70}px)`, animationDelay: `${d}s` }} />
        ))}
      </div>
    )
  if (id === 'fundo-sakura')
    return (
      <>
        {!contained && <div aria-hidden="true" className={`${box} bg-sakurasky`} />}
        <div aria-hidden="true" className={contained ? `${box} bg-sakurasky` : front}>
        {Array.from({ length: contained ? 12 : 28 }, (_, i) => {
          const s = (contained ? 7 : 11) + n01(i, 1) * (contained ? 5 : 9)
          return (
            <span key={i} className="bg-petal-wrap absolute top-0" style={{ left: `${n01(i, 2) * 100}%`, animationDuration: `${9 + n01(i, 3) * 10}s`, animationDelay: `${-n01(i, 4) * 20}s`, ['--fall' as string]: fall, ['--dx' as string]: `${(n01(i, 5) - 0.3) * 160}px` }}>
              <span className="bg-petal block" style={{ width: s, height: s * 0.8, animationDuration: `${2 + n01(i, 6) * 3}s` }} />
            </span>
          )
        })}
        </div>
      </>
    )
  return null
}

/** Miniatura do fundo: janelinha do site com o fundo atrás dos cartões. */
export function BgPreview({ id }: { id: string }) {
  return (
    <div className="relative h-full overflow-hidden rounded-xl bg-canvas shadow-[0_10px_20px_-12px_rgba(16,24,40,.45)]">
      <SiteBg id={id} contained />
      <div className="relative flex h-full flex-col gap-1.5 p-2">
        <div className="h-3 rounded-md bg-white/95" />
        <div className="flex flex-1 gap-1.5">
          <div className="w-1/2 rounded-md bg-white/95" />
          <div className="flex w-1/2 flex-col gap-1.5">
            <div className="h-1/2 rounded-md bg-white/95" />
          </div>
        </div>
      </div>
    </div>
  )
}

/* ---------------- Caixa surpresa ---------------- */

export function BoxArt({ open = false, glow }: { open?: boolean; glow?: string }) {
  const u = useUid()
  return (
    <svg viewBox="0 0 160 140" className="h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={`bx${u}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#5b2fd1" />
        </linearGradient>
        <radialGradient id={`bg${u}`}>
          <stop offset="0" stopColor={glow ?? '#ffe27a'} stopOpacity=".9" />
          <stop offset="1" stopColor={glow ?? '#ffe27a'} stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className={open ? undefined : 'box-wobble'} style={{ transformOrigin: '80px 120px' }}>
        {open && <circle cx="80" cy="64" r="62" fill={`url(#bg${u})`} className="shop-glow" />}
        {open &&
          Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * Math.PI * 2
            return <path key={i} d={`M80 70 L${80 + Math.cos(a - 0.12) * 90} ${70 + Math.sin(a - 0.12) * 90} L${80 + Math.cos(a + 0.12) * 90} ${70 + Math.sin(a + 0.12) * 90} Z`} fill={glow ?? '#ffe27a'} opacity=".18" className="box-rays" style={{ transformOrigin: '80px 70px' }} />
          })}
        <ellipse cx="80" cy="128" rx="48" ry="6" fill="#0b1026" opacity=".16" />
        <rect x="36" y="66" width="88" height="62" rx="8" fill={`url(#bx${u})`} />
        <rect x="36" y="66" width="88" height="10" fill="#4a22b8" opacity=".45" />
        <rect x="72" y="66" width="16" height="62" fill="#ffcf4d" />
        <rect x="72" y="66" width="5" height="62" fill="#fff" opacity=".3" />
        <path d="M54 96 Q54 86 62 86 Q70 86 70 93 Q70 98 64 100 L64 104 M64 110 L64 111" fill="none" stroke="#fff" strokeWidth="4.4" strokeLinecap="round" opacity=".85" />
        <path d="M40 72 L40 120" stroke="#fff" strokeOpacity=".18" strokeWidth="4" strokeLinecap="round" />
        <g className={open ? 'box-lid-open' : undefined} style={{ transformOrigin: '30px 60px' }}>
          <rect x="30" y="50" width="100" height="20" rx="6" fill="#7c4dff" />
          <rect x="72" y="50" width="16" height="20" fill="#ffcf4d" />
          <path d="M80 50 Q62 30 56 40 Q52 50 80 50 Q108 50 104 40 Q98 30 80 50 Z" fill="#ffcf4d" />
          <path d="M80 50 Q66 38 62 42 M80 50 Q94 38 98 42" fill="none" stroke="#f0a91c" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="80" cy="50" r="5" fill="#f0a91c" />
          <rect x="34" y="53" width="36" height="4" rx="2" fill="#fff" opacity=".3" />
        </g>
      </g>
      {!open &&
        [
          [24, 40, 6],
          [138, 30, 7],
          [128, 92, 5],
        ].map(([x, y, r], i) => <path key={i} d={sparkleD(x, y, r)} fill="#ffd34d" className="shop-twinkle" style={{ transformOrigin: `${x}px ${y}px`, animationDelay: `${i * 0.3}s` }} />)}
    </svg>
  )
}

/** Selo de raridade. */
export function RarityChip({ id }: { id: string }) {
  const rar = ITEM[id]?.rarity
  if (!rar) return null
  const c = RARITY[rar]
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold tracking-wider uppercase ${rar === 'lendario' ? 'rar-chip-legend' : ''}`} style={{ background: rar === 'lendario' ? undefined : c.soft, color: c.text }}>
      {c.name}
    </span>
  )
}

/* ---------------- Fonte do editor ---------------- */

export function FontArt({ id }: { id: string }) {
  useEffect(() => {
    if (id) loadFont(id)
  }, [id])
  const fam = fontStack(id) || 'ui-monospace, Menlo, Consolas, monospace'
  const big = FONTS[id]?.size ? 1.25 : 1
  return (
    <div className="flex h-full flex-col justify-center rounded-xl bg-[#16181d] px-3 text-left text-[#e6e9f2] shadow-[0_10px_20px_-12px_rgba(0,0,0,.6)]" style={{ fontFamily: fam }}>
      <div className="leading-none text-[#ffd866]" style={{ fontSize: 30 * big }}>
        Aa{'{}'}
      </div>
      <div className="mt-2 leading-[1.45]" style={{ fontSize: 11.5 * big }}>
        <span className="text-[#ff7ab2]">def</span> soma(a, b):
        <br />
        &nbsp;&nbsp;<span className="text-[#ff7ab2]">return</span> a <span className="text-[#7fd7f5]">{'>='}</span> b <span className="text-[#7fd7f5]">{'!='}</span> 0
      </div>
    </div>
  )
}

/* ---------------- Dança da Mendi ---------------- */

export function DanceArt({ id, size = 96 }: { id: string; size?: number }) {
  return (
    <div className="flex h-full items-end justify-center">
      <span className={`inline-block ${id ? `mendi-dance-${id.replace('dan-', '')} dance-loop` : ''}`}>
        <Capybara pose={id ? 'comemorando' : 'acenando'} size={size} alive={false} />
      </span>
    </div>
  )
}

/* ---------------- Moldura do rank ---------------- */

const pol = (r: number, deg: number, cx = 50, cy = 50): Pt => [cx + Math.cos((deg * Math.PI) / 180) * r, cy + Math.sin((deg * Math.PI) / 180) * r]

/** Moldura em volta do emblema do rank (Início). */
export function RankMoldura({ id, size, children }: { id?: string; size: number; children: ReactNode }) {
  const { u, url } = useArtUid()
  if (!id) return <>{children}</>
  const box = size * 1.42
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="pointer-events-none absolute" style={{ width: box, height: box, left: (size - box) / 2, top: (size - box) / 2 }} aria-hidden="true">
        {id === 'mol-madeira' && (
          <g>
            <defs>
              <Lin id={u('w')} x2={1} y2={1} stops={[[0, '#f0bf86'], [0.35, '#c98b55'], [0.7, '#a76d3c'], [1, '#7e4f28']]} />
              <Rad id={u('riv')} cx={0.35} cy={0.3} r={0.7} stops={MAT.gold} />
            </defs>
            <circle cx="50" cy="50" r="40.4" fill="none" stroke="#5e3412" strokeWidth="10.4" />
            <circle cx="50" cy="50" r="40.4" fill="none" stroke={url('w')} strokeWidth="8.8" />
            {[
              [38.4, '7 3 14 5'],
              [40.6, '18 4 6 3'],
              [42.6, '10 6 20 4'],
            ].map(([r, d]) => (
              <circle key={r as number} cx="50" cy="50" r={r as number} fill="none" stroke="#6a3d1a" strokeOpacity=".35" strokeWidth=".6" strokeDasharray={d as string} />
            ))}
            <circle cx="50" cy="50" r="36" fill="none" stroke="#5e3412" strokeWidth="1" />
            <circle cx="50" cy="50" r="36.8" fill="none" stroke="#f6cf9e" strokeOpacity=".5" strokeWidth=".6" />
            <path d="M14.6 38 A37.6 37.6 0 0 1 38 12.4" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1.6" strokeLinecap="round" />
            {[45, 135, 225, 315].map((a) => {
              const [x, y] = pol(40.4, a)
              return (
                <g key={a}>
                  <circle cx={x} cy={y + 0.5} r="2.6" fill="#3e2414" opacity=".35" />
                  <circle cx={x} cy={y} r="2.4" fill={url('riv')} stroke="#a96d10" strokeWidth=".4" />
                  <path d={`M${x - 1.2} ${y} L${x + 1.2} ${y}`} stroke="#a96d10" strokeWidth=".5" />
                </g>
              )
            })}
          </g>
        )}
        {id === 'mol-louros' && (
          <g>
            <defs>
              <Lin id={u('g')} x2={1} y2={1} stops={MAT.gold} />
              <Lin id={u('rb')} stops={[[0, '#ff7a80'], [1, '#b81f2a']]} />
            </defs>
            {[0, 1].map((side) => (
              <g key={side} transform={side ? 'translate(100 0) scale(-1 1)' : undefined}>
                <Branch p0={[44, 92]} c={[0, 74]} p2={[24, 10]} n={8} len={10} fill={url('g')} vein="#fff7d6" stem="#b77900" />
                {[
                  [16, 66],
                  [13, 40],
                ].map(([x, y]) => (
                  <g key={y}>
                    <circle cx={x} cy={y} r="1.7" fill="#e24f55" />
                    <circle cx={x - 0.5} cy={y - 0.5} r=".5" fill="#fff" />
                  </g>
                ))}
              </g>
            ))}
            <path d="M44 92 L38 100 L42 99.4 L43 103 L48 94 Z M56 92 L62 100 L58 99.4 L57 103 L52 94 Z" fill={url('rb')} />
            <path d="M50 92 Q41 85 39.6 90 Q40 95 50 92 Q59 85 60.4 90 Q60 95 50 92 Z" fill={url('rb')} stroke="#8e1d25" strokeWidth=".5" />
            <circle cx="50" cy="92" r="2.6" fill="#c92a35" stroke="#8e1d25" strokeWidth=".4" />
            <path d="M42 89 Q44 87.6 46.6 89" stroke="#fff" strokeOpacity=".5" strokeWidth=".6" fill="none" />
            <path d={starD(50, 6, 4)} fill={url('g')} stroke="#a96d10" strokeWidth=".5" />
          </g>
        )}
        {id === 'mol-neon' && (
          <g className="neon-pulse">
            <defs>
              <Lin id={u('cl')} stops={MAT.steel} />
            </defs>
            <circle cx="50" cy="50" r="41" fill="none" stroke="#ff4fd8" strokeOpacity=".18" strokeWidth="8" />
            <circle cx="50" cy="50" r="41" fill="none" stroke="#ff4fd8" strokeWidth="2.8" />
            <circle cx="50" cy="50" r="41" fill="none" stroke="#ffe0f7" strokeWidth=".8" />
            <circle cx="50" cy="50" r="36.4" fill="none" stroke="#3df5ff" strokeOpacity=".18" strokeWidth="6" />
            <circle cx="50" cy="50" r="36.4" fill="none" stroke="#3df5ff" strokeWidth="2" />
            <circle cx="50" cy="50" r="36.4" fill="none" stroke="#e0feff" strokeWidth=".6" />
            {[0, 90, 180, 270].map((a) => (
              <rect key={a} x="47.4" y="5.6" width="5.2" height="12.4" rx="1.4" fill={url('cl')} stroke="#1a1d27" strokeWidth=".4" transform={`rotate(${a} 50 50)`} />
            ))}
          </g>
        )}
        {id === 'mol-chamas' && (
          <g>
            <defs>
              <Lin id={u('f')} stops={[[0, '#ff2d1a'], [0.45, '#ff7a1a'], [1, '#ffd34d']]} />
              <Lin id={u('fi')} stops={[[0, '#ffb31a'], [1, '#fff6c4']]} />
              <Lin id={u('r')} x2={1} y2={1} stops={[[0, '#6a3a1a'], [0.5, '#2a1408'], [1, '#5a2a0e']]} />
            </defs>
            {Array.from({ length: 14 }, (_, i) => (
              <g key={i} transform={`rotate(${(i / 14) * 360} 50 50)`}>
                <path className="flame-flick" style={{ animationDelay: `${(i % 4) * 0.15}s` }} d="M50 1 Q58.4 9.6 56 15.4 Q54.6 12.6 52.6 13.4 Q55.6 17.6 50 19.6 Q44.4 17.6 47.4 12.4 Q45 14 45 16.4 Q42.6 8.6 50 1 Z" fill={url('f')} />
                <path className="flame-flick" style={{ animationDelay: `${(i % 4) * 0.15 + 0.1}s` }} d="M50 9 Q53.4 13 52 16.6 Q50 18.4 48 16.6 Q46.8 13 50 9 Z" fill={url('fi')} />
              </g>
            ))}
            <circle cx="50" cy="50" r="37.4" fill="none" stroke={url('r')} strokeWidth="4.4" />
            <circle cx="50" cy="50" r="35.6" fill="none" stroke="#ffb31a" strokeWidth=".9" />
            <circle cx="50" cy="50" r="39.4" fill="none" stroke="#ff7a1a" strokeOpacity=".7" strokeWidth=".6" />
          </g>
        )}
        {id === 'mol-galaxia' && (
          <g>
            <defs>
              <Rad id={u('gx')} stops={[[0.62, '#1a1446', 0], [0.68, '#2a1d63'], [0.82, '#4b2fb0'], [0.93, '#7a4dff', 0.7], [1, '#b98cff', 0]]} />
              <Rad id={u('pk')} stops={[[0, '#ff7ab2', 0.75], [1, '#ff7ab2', 0]]} />
              <Rad id={u('cy')} stops={[[0, '#3df5ff', 0.6], [1, '#3df5ff', 0]]} />
              <Rad id={u('pl')} cx={0.35} cy={0.3} r={0.7} stops={[[0, '#ffe2b8'], [0.6, '#ff9a4d'], [1, '#c4500d']]} />
            </defs>
            <circle cx="50" cy="50" r="49" fill={url('gx')} />
            <ellipse cx="22" cy="30" rx="14" ry="8" fill={url('pk')} transform="rotate(-40 22 30)" />
            <ellipse cx="80" cy="72" rx="15" ry="8" fill={url('cy')} transform="rotate(-40 80 72)" />
            <ellipse cx="76" cy="20" rx="9" ry="5" fill={url('pk')} opacity=".6" transform="rotate(40 76 20)" />
            <g className="shop-spin" style={{ transformOrigin: '50px 50px', animationDuration: '18s' }}>
              {Array.from({ length: 14 }, (_, i) => {
                const [x, y] = pol(38 + (i % 3) * 3.4, (i / 14) * 360 + (i % 2) * 9)
                return <path key={i} d={i % 4 ? sparkleD(x, y, 1.6) : starD(x, y, 2.8)} fill={i % 4 ? '#fff' : '#ffd34d'} />
              })}
              <g transform="translate(50 8)">
                <ellipse rx="7" ry="2" fill="none" stroke="#ffd9a0" strokeWidth=".9" transform="rotate(-18)" />
                <circle r="3.6" fill={url('pl')} />
                <path d="M-6.6 1.6 A7 2 -18 0 0 6.6 -2.4" fill="none" stroke="#ffd9a0" strokeWidth=".9" transform="rotate(-18) rotate(18)" />
              </g>
            </g>
            <circle cx="50" cy="50" r="35" fill="none" stroke="#b98cff" strokeWidth="1.2" opacity=".85" />
            <circle cx="50" cy="50" r="35" fill="none" stroke="#fff" strokeWidth=".4" strokeDasharray="1 3" opacity=".7" />
          </g>
        )}
      </svg>
      <div className="relative">{children}</div>
    </div>
  )
}

export function MolduraArt({ id, pos = 6 }: { id: string; pos?: number }) {
  return (
    <div className="flex h-full items-center justify-center">
      <RankMoldura id={id} size={72}>
        <RankEmblem pos={pos} size={64} animated={false} />
      </RankMoldura>
    </div>
  )
}
