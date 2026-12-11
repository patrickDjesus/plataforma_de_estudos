import type { CSSProperties, ReactNode } from 'react'

/*
 * A rua da loja: fachadas desenhadas (toldo listrado, letreiro, vitrine com itens de
 * verdade, porta e calçada) e a banca da Feira do dia.
 */

export type StoreId = 'moveis' | 'pets' | 'atelie' | 'oficina' | 'festa' | 'tintas' | 'cartorio' | 'imobiliaria' | 'conveniencia' | 'estacao' | 'brecho'

export interface StoreLook {
  id: StoreId
  name: string
  awning: [string, string]
  wall: string
  /** Detalhes (cornija, batentes). */
  trim: string
  signBg: string
  signInk: string
  door: string
  /** Fonte do letreiro. */
  font: 'hand' | 'display' | 'mono'
  /** Andar de cima (prédio mais alto). */
  tall?: boolean
  /** Parede de dentro da loja. */
  inside: string
  insideInk?: string
}

export const STORES: Record<StoreId, StoreLook> = {
  moveis: { id: 'moveis', name: 'Móveis & Cia', awning: ['#ef8d3c', '#fff4e2'], wall: '#f3d2a6', trim: '#c98b55', signBg: '#7a4a22', signInk: '#ffe9c4', door: '#8a5a2b', font: 'display', tall: true, inside: '#fbecd6' },
  pets: { id: 'pets', name: 'Pet shop', awning: ['#18a999', '#f2fffb'], wall: '#cdeee6', trim: '#4fb8a6', signBg: '#ffffff', signInk: '#0e7a6d', door: '#0e7a6d', font: 'hand', inside: '#e3f6f1' },
  atelie: { id: 'atelie', name: 'Ateliê da Mendi', awning: ['#8f6bff', '#f4efff'], wall: '#e7defc', trim: '#a891f0', signBg: '#2b1f5e', signInk: '#f4efff', door: '#5b3fd6', font: 'hand', tall: true, inside: '#f2edff' },
  oficina: { id: 'oficina', name: 'Oficina do Editor', awning: ['#2b2f3a', '#ffcf4d'], wall: '#3a3f4d', trim: '#23263a', signBg: '#14161d', signInk: '#7ef0b5', door: '#23263a', font: 'mono', inside: '#e9ebf1' },
  festa: { id: 'festa', name: 'Fogos & Festa', awning: ['#e24f55', '#ffd34d'], wall: '#ffe1e6', trim: '#f08aa0', signBg: '#e24f55', signInk: '#fff8dc', door: '#b8323a', font: 'display', tall: true, inside: '#fff0f3' },
  tintas: { id: 'tintas', name: 'Tintas', awning: ['#3e63f2', '#eef3ff'], wall: '#e1e9ff', trim: '#8fa6f5', signBg: '#ffffff', signInk: '#3e63f2', door: '#2f4fd0', font: 'display', inside: '#eef2ff' },
  cartorio: { id: 'cartorio', name: 'Cartório', awning: ['#1f5f46', '#f6efdc'], wall: '#efe6d2', trim: '#c9b48a', signBg: '#1f5f46', signInk: '#f6efdc', door: '#5a4127', font: 'display', tall: true, inside: '#f8f3e6' },
  imobiliaria: { id: 'imobiliaria', name: 'Imobiliária', awning: ['#2fa36b', '#f0fff6'], wall: '#dff2e6', trim: '#7cc79f', signBg: '#ffffff', signInk: '#1f7a4c', door: '#1f7a4c', font: 'display', inside: '#eef8f1' },
  conveniencia: { id: 'conveniencia', name: 'Conveniência', awning: ['#ff5a4e', '#ffffff'], wall: '#ffffff', trim: '#ffb3ad', signBg: '#ff5a4e', signInk: '#ffffff', door: '#c9433a', font: 'display', inside: '#fff6f5' },
  brecho: { id: 'brecho', name: 'Brechó', awning: ['#c9922e', '#fff6e0'], wall: '#f1e2c6', trim: '#b9935a', signBg: '#fff6e0', signInk: '#7a5200', door: '#7a5200', font: 'hand', inside: '#f8efdc' },
  estacao: { id: 'estacao', name: 'Lojinha de Natal', awning: ['#d42f3a', '#1f8a4c'], wall: '#fff1ec', trim: '#e9a3a3', signBg: '#1f8a4c', signInk: '#fff8dc', door: '#a01f2a', font: 'hand', tall: true, inside: '#fff5f1' },
}

const FONT_CLASS = { hand: 'font-hand text-[clamp(17px,4.6vw,26px)] leading-none', display: 'font-display font-extrabold tracking-tight text-[clamp(11px,2.8vw,15px)] uppercase', mono: 'font-mono font-bold text-[clamp(10px,2.6vw,13px)]' }

/** Listras do toldo + babado embaixo (CSS, não estica). */
export function awningStyle(a: string, b: string, stripe = 22): CSSProperties {
  return { backgroundImage: `repeating-linear-gradient(90deg, ${a} 0 ${stripe}px, ${b} ${stripe}px ${stripe * 2}px)` }
}
export function scallopStyle(a: string, b: string, stripe = 22): CSSProperties {
  const r = stripe / 2
  return {
    backgroundImage: `radial-gradient(circle at ${r}px 0, ${a} ${r}px, transparent ${r + 0.5}px), radial-gradient(circle at ${r}px 0, ${b} ${r}px, transparent ${r + 0.5}px)`,
    backgroundSize: `${stripe * 2}px ${r + 1}px, ${stripe * 2}px ${r + 1}px`,
    backgroundPosition: `0 0, ${stripe}px 0`,
    backgroundRepeat: 'repeat-x',
  }
}

/** Toldo em faixa (topo da loja e da feira). */
export function Awning({ colors, stripe = 26, height = 30, className = '' }: { colors: [string, string]; stripe?: number; height?: number; className?: string }) {
  return (
    <div className={`relative ${className}`} aria-hidden="true">
      <div style={{ ...awningStyle(colors[0], colors[1], stripe), height }} className="shadow-[inset_0_-6px_10px_-6px_rgba(0,0,0,.25)]" />
      <div style={{ ...scallopStyle(colors[0], colors[1], stripe), height: stripe / 2 + 1 }} className="drop-shadow-[0_3px_2px_rgba(0,0,0,.12)]" />
    </div>
  )
}

/* ---------------- Fachada ---------------- */

const W = 200
const H = 250
const pct = (v: number, of: number) => `${(v / of) * 100}%`

export function Facade({ look, windowItems, onClick, badge, closed }: { look: StoreLook; windowItems: ReactNode; onClick: () => void; badge?: ReactNode; closed?: boolean }) {
  const top = look.tall ? 6 : 46
  const signY = top + (look.tall ? 54 : 12)
  const awY = signY + 34
  const winY = awY + 32
  const base = 222
  const stripes = 8
  const sw = 192 / stripes
  return (
    <button type="button" onClick={onClick} className="facade group relative block w-full text-left" style={{ aspectRatio: `${W} / ${H}` }} aria-label={`Entrar: ${look.name}`}>
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden="true">
        {/* prédio */}
        <rect x="6" y={top} width="188" height={base - top} fill={look.wall} />
        {look.id === 'moveis' && Array.from({ length: Math.floor((base - top) / 9) }, (_, r) => <path key={r} d={`M6 ${top + 9 * r + 9} H194`} stroke="#e2b98a" strokeWidth="1" opacity=".5" />)}
        <rect x="2" y={top - 4} width="196" height="10" rx="2" fill={look.trim} />
        <rect x="2" y={top + 4} width="196" height="3" fill="#000" opacity=".08" />
        {look.tall && (
          <g>
            {[34, 122].map((x) => (
              <g key={x}>
                <rect x={x} y={top + 14} width="44" height="30" rx="3" fill="#fff" opacity=".9" />
                <rect x={x + 3} y={top + 17} width="38" height="24" rx="2" fill="#bfe0f5" />
                <path d={`M${x + 22} ${top + 17} V${top + 41} M${x + 3} ${top + 29} H${x + 41}`} stroke="#fff" strokeWidth="2" />
                <path d={`M${x + 6} ${top + 38} L${x + 16} ${top + 20}`} stroke="#fff" strokeWidth="3" opacity=".5" strokeLinecap="round" />
                <rect x={x - 3} y={top + 44} width="50" height="4" rx="2" fill={look.trim} />
              </g>
            ))}
            {look.id === 'atelie' && <path d={`M34 ${top + 44} q8 -10 16 0 q8 -10 16 0`} fill="none" stroke="#ff8fc0" strokeWidth="2" />}
          </g>
        )}
        {/* letreiro */}
        <rect x="20" y={signY} width="160" height="28" rx="5" fill={look.signBg} stroke={look.trim} strokeWidth="2" />
        {look.id === 'tintas' && [34, 70, 120, 158].map((x, i) => <path key={x} d={`M${x} ${signY + 27} v${6 + (i % 2) * 6} a3 3 0 0 0 6 0 v-${6 + (i % 2) * 6} z`} fill={['#ff5d8f', '#ffcf4d', '#2fcf9b', '#3e63f2'][i]} />)}
        {look.id === 'festa' &&
          Array.from({ length: 10 }, (_, i) => {
            const x = 12 + i * 19
            return <path key={i} d={`M${x} ${top + 6} l9 0 l-4.5 10 z`} fill={['#ffd34d', '#3e63f2', '#2fcf9b', '#ff5d8f'][i % 4]} />
          })}
        {look.id === 'estacao' && <path d={`M2 ${top - 4} q12 -8 24 0 q12 -6 24 0 q12 -9 24 0 q12 -6 24 0 q12 -8 24 0 q12 -6 24 0 q12 -9 24 0 q12 -6 28 0 v6 h-196 z`} fill="#ffffff" />}
        {/* toldo */}
        <path d={`M8 ${awY} H192 L198 ${awY + 20} H2 Z`} fill={look.awning[1]} />
        {Array.from({ length: stripes }, (_, i) =>
          i % 2 ? null : <path key={i} d={`M${8 + i * (184 / stripes)} ${awY} H${8 + (i + 1) * (184 / stripes)} L${2 + (i + 1) * sw} ${awY + 20} H${2 + i * sw} Z`} fill={look.awning[0]} />,
        )}
        {Array.from({ length: stripes }, (_, i) => (
          <path key={`s${i}`} d={`M${2 + i * sw} ${awY + 20} a${sw / 2} ${sw / 2.6} 0 0 0 ${sw} 0 Z`} fill={look.awning[i % 2]} />
        ))}
        <path d={`M8 ${awY} H192`} stroke="#000" strokeOpacity=".12" strokeWidth="2" />
        {/* vitrine */}
        <rect x="14" y={winY - 4} width="118" height={base - winY + 4} rx="3" fill={look.trim} />
        <rect x="18" y={winY} width="110" height={base - winY - 10} rx="2" fill="#e8f5ff" />
        <path d={`M24 ${winY + 34} L48 ${winY + 4} M30 ${winY + 50} L70 ${winY + 4}`} stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".8" />
        <rect x="18" y={base - 18} width="110" height="8" fill={look.trim} opacity=".55" />
        {/* porta */}
        <rect x="138" y={winY - 4} width="50" height={base - winY + 4} rx="3" fill={look.trim} />
        <rect x="142" y={winY} width="42" height={base - winY} rx="2" fill={closed ? '#6f7891' : look.door} />
        <rect x="148" y={winY + 6} width="30" height="28" rx="2" fill="#bfe0f5" opacity=".9" />
        <circle cx="176" cy={winY + 52} r="2.6" fill="#ffcf4d" />
        <g transform={`rotate(-4 163 ${winY + 44})`}>
          <path d={`M155 ${winY + 34} L163 ${winY + 29} L171 ${winY + 34}`} fill="none" stroke="#6f7891" strokeWidth=".8" />
          <rect x="151" y={winY + 34} width="24" height="11" rx="1.5" fill={closed ? '#e24f55' : '#ffffff'} />
          <text x="163" y={winY + 42} textAnchor="middle" fontSize="6.4" fontWeight="800" fill={closed ? '#fff' : '#1f7a4c'} fontFamily="Inter, sans-serif">
            {closed ? 'FECHADO' : 'ABERTO'}
          </text>
        </g>
        {look.id === 'estacao' && (
          <g>
            <circle cx="163" cy={winY + 66} r="9" fill="none" stroke="#1f8a4c" strokeWidth="5" />
            <circle cx="163" cy={winY + 75} r="2.4" fill="#e24f55" />
          </g>
        )}
        {look.id === 'pets' && (
          <g fill="#0e7a6d" opacity=".65" transform={`translate(163 ${winY + 20})`}>
            <ellipse cx="0" cy="2" rx="5" ry="4" />
            <circle cx="-5" cy="-4" r="2" />
            <circle cx="-1.6" cy="-6.5" r="2" />
            <circle cx="1.6" cy="-6.5" r="2" />
            <circle cx="5" cy="-4" r="2" />
          </g>
        )}
        {look.id === 'conveniencia' && (
          <g transform={`translate(176 ${signY - 16})`}>
            <circle r="12" fill="#ffcf4d" stroke="#fff" strokeWidth="2" />
            <text y="4" textAnchor="middle" fontSize="10" fontWeight="900" fill="#c9433a" fontFamily="Sora, sans-serif">
              24h
            </text>
          </g>
        )}
        {look.id === 'imobiliaria' && (
          <g transform={`rotate(-6 100 ${winY + 22})`}>
            <rect x="78" y={winY + 12} width="44" height="18" rx="2" fill="#fffbe6" stroke="#e24f55" strokeWidth="1.4" />
            <text x="100" y={winY + 24.5} textAnchor="middle" fontSize="8" fontWeight="900" fill="#e24f55" fontFamily="Inter, sans-serif">
              ALUGA-SE
            </text>
          </g>
        )}
        {look.id === 'cartorio' &&
          [6, 186].map((x) => (
            <g key={x}>
              <rect x={x} y={signY - 6} width="8" height={base - signY + 6} fill="#f6efdc" />
              <rect x={x - 2} y={signY - 8} width="12" height="4" fill={look.trim} />
            </g>
          ))}
        {/* calçada */}
        <rect x="0" y={base} width={W} height={H - base} fill="#d6dbe5" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <path key={i} d={`M${i * 25 + 12} ${base} V${H - 6}`} stroke="#c3c9d6" strokeWidth="1.4" />
        ))}
        <rect x="0" y={H - 6} width={W} height="6" fill="#aeb6c6" />
        <rect x="0" y={base} width={W} height="2.5" fill="#000" opacity=".08" />
      </svg>
      {/* nome no letreiro */}
      <div className="absolute flex items-center justify-center px-1 text-center whitespace-nowrap" style={{ left: pct(22, W), right: pct(22, W), top: pct(signY, H), height: pct(28, H), color: look.signInk }}>
        <span className={`truncate pr-[.22em] pl-[.08em] ${FONT_CLASS[look.font]} ${look.font === 'mono' ? 'neon-text' : ''}`}>{look.name}</span>
      </div>
      {/* itens na vitrine */}
      <div className="absolute flex items-end justify-center gap-0.5 overflow-hidden px-1" style={{ left: pct(18, W), width: pct(110, W), top: pct(winY + 4, H), height: pct(base - winY - 22, H) }}>
        {windowItems}
      </div>
      {badge && <div className="absolute top-[3%] right-[4%]">{badge}</div>}
      <span className="pointer-events-none absolute inset-0 rounded-sm ring-brand/0 transition group-hover:ring-4 group-hover:ring-brand/25 group-focus-visible:ring-4 group-focus-visible:ring-brand/40" />
    </button>
  )
}

/** Latas de tinta (vitrine da loja de Tintas). */
export function PaintCans() {
  const cans: [number, string, number][] = [
    [6, '#ff5d8f', 30],
    [40, '#ffcf4d', 38],
    [76, '#2fcf9b', 32],
  ]
  return (
    <svg viewBox="0 0 120 80" className="block h-full w-full" aria-hidden="true" preserveAspectRatio="xMidYMax meet">
      {cans.map(([x, c, h], i) => (
        <g key={i}>
          <ellipse cx={x + 17} cy={78} rx="18" ry="2.5" fill="#000" opacity=".12" />
          <rect x={x} y={78 - h} width="34" height={h} rx="3" fill="#e7ebf3" />
          <rect x={x} y={78 - h + 8} width="34" height={h - 14} fill={c} />
          <rect x={x + 6} y={78 - h + 12} width="10" height={h - 22} rx="2" fill="#fff" opacity=".35" />
          <ellipse cx={x + 17} cy={78 - h} rx="17" ry="4" fill="#cfd5e2" />
          <path d={`M${x + 4} ${78 - h} q13 -14 26 0`} fill="none" stroke="#9aa3b5" strokeWidth="1.6" />
          <path d={`M${x + 3} ${78 - h + 1} q1 7 4 9 v-6 z`} fill={c} />
        </g>
      ))}
      <g transform="translate(104 30) rotate(18)">
        <rect x="-4" y="0" width="8" height="26" rx="3" fill="#c98b55" />
        <rect x="-6" y="24" width="12" height="7" fill="#aeb6c6" />
        <path d="M-7 31 h14 v12 q-7 4 -14 0 z" fill="#3e63f2" />
      </g>
    </svg>
  )
}

/** Caixote de madeira da feira (o item fica em cima). */
export function Crate({ tone = '#c98b55' }: { tone?: string }) {
  return (
    <svg viewBox="0 0 120 44" className="block h-auto w-full" aria-hidden="true">
      <rect x="4" y="4" width="112" height="38" rx="3" fill={tone} />
      <rect x="4" y="4" width="112" height="10" rx="2" fill="#e0a86f" />
      <rect x="4" y="18" width="112" height="9" fill="#d89a62" />
      <rect x="4" y="31" width="112" height="9" fill="#d89a62" />
      <rect x="4" y="4" width="10" height="38" fill="#a06536" />
      <rect x="106" y="4" width="10" height="38" fill="#a06536" />
      {[9, 111].map((x) => [9, 37].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.6" fill="#6b3f1c" />))}
    </svg>
  )
}

/** Lousa de giz (Feira do dia). */
export function Chalkboard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`chalkboard relative rounded-[10px] border-[7px] border-[#a06536] px-4 py-3 text-[#f4f1e8] shadow-[0_8px_16px_-8px_rgba(0,0,0,.45)] ${className}`}>
      {children}
    </div>
  )
}
