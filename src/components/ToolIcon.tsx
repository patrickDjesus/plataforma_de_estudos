import { useId, type ReactNode } from 'react'

/*
 * Ícones desenhados das ferramentas do Caderno, no mesmo estilo de selo dos ícones das matérias.
 * Quadro 48×48. As partes com classe ti-* se mexem quando o mouse passa no botão (.tool-btn:hover).
 */
export type ToolName = 'desafio' | 'explicar' | 'mapa' | 'melhorar' | 'checar'

export const TOOL_COLORS: Record<ToolName, [string, string]> = {
  desafio: ['#ff9a4d', '#e5484d'],
  explicar: ['#7d9bff', '#3e63f2'],
  mapa: ['#3fd6d0', '#0e8fa3'],
  melhorar: ['#b190ff', '#6a3be0'],
  checar: ['#3fdba5', '#0f8a63'],
}

const star = (x: number, y: number, r: number) => `M${x} ${y - r}l${r * 0.32} ${r * 0.68} ${r * 0.68} ${r * 0.32} -${r * 0.68} ${r * 0.32} -${r * 0.32} ${r * 0.68} -${r * 0.32} -${r * 0.68} -${r * 0.68} -${r * 0.32} ${r * 0.68} -${r * 0.32}z`

const ART: Record<ToolName, (c: string) => ReactNode> = {
  desafio: () => (
    <>
      <g className="ti-sword-l">
        <path d="M13 11l17 17" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M13 11l17 17" stroke="#e8ecf3" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M27 31.5l4.5-4.5" stroke="#ffd34d" strokeWidth="3" strokeLinecap="round" />
        <path d="M31.5 31.5l3.5 3.5" stroke="#7a3b16" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g className="ti-sword-r">
        <path d="M35 11L18 28" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M35 11L18 28" stroke="#e8ecf3" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M21 31.5L16.5 27" stroke="#ffd34d" strokeWidth="3" strokeLinecap="round" />
        <path d="M16.5 31.5L13 35" stroke="#7a3b16" strokeWidth="3" strokeLinecap="round" />
      </g>
      <path className="ti-spark" d={star(24, 15.5, 4.2)} fill="#ffe66d" />
    </>
  ),
  explicar: (c) => (
    <>
      <g className="ti-rays" stroke="#ffe66d" strokeWidth="2" strokeLinecap="round">
        <path d="M24 6.5v2.6M12.6 11.2l1.8 1.8M35.4 11.2l-1.8 1.8M9 21.5h2.6M39 21.5h-2.6" />
      </g>
      <g className="ti-bulb">
        <path d="M24 11.5a9.5 9.5 0 0 0-5.6 17.2c.9.7 1.4 1.6 1.4 2.6v.7h8.4v-.7c0-1 .5-1.9 1.4-2.6A9.5 9.5 0 0 0 24 11.5z" fill="#fff" />
        <path className="ti-glow" d="M21 25.5l1.6-4 1.4 3 1.4-3 1.6 4" fill="none" stroke="#ffb020" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="20" y="33" width="8" height="2.6" rx="1.2" fill="#e3e8f5" />
        <rect x="21" y="36.2" width="6" height="2.4" rx="1.2" fill="#e3e8f5" />
        <ellipse cx="20.6" cy="16.5" rx="2.2" ry="1.4" fill={c} opacity=".18" />
      </g>
    </>
  ),
  mapa: (c) => (
    <>
      <g stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity=".9">
        <path className="ti-line" d="M15 15.5L24 23.5" />
        <path className="ti-line" d="M24 23.5L34 14" style={{ animationDelay: '.08s' }} />
        <path className="ti-line" d="M24 23.5L16.5 33" style={{ animationDelay: '.16s' }} />
        <path className="ti-line" d="M24 23.5L33 32.5" style={{ animationDelay: '.24s' }} />
      </g>
      <circle className="ti-node" cx="24" cy="23.5" r="5.2" fill="#fff" />
      <circle cx="24" cy="23.5" r="2.2" fill={c} />
      <circle className="ti-node" cx="15" cy="15.5" r="3.4" fill="#ffd34d" style={{ animationDelay: '.1s' }} />
      <circle className="ti-node" cx="34" cy="14" r="3" fill="#fff" style={{ animationDelay: '.18s' }} />
      <circle className="ti-node" cx="16.5" cy="33" r="3" fill="#fff" style={{ animationDelay: '.26s' }} />
      <circle className="ti-node" cx="33" cy="32.5" r="3.4" fill="#ff8fb1" style={{ animationDelay: '.34s' }} />
    </>
  ),
  melhorar: () => (
    <>
      <g className="ti-wand">
        <path d="M14 35l15-15" stroke="#2b1f4a" strokeWidth="4.4" strokeLinecap="round" />
        <path d="M14 35l15-15" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M26.5 22.5l2.5-2.5" stroke="#ffd34d" strokeWidth="2.6" strokeLinecap="round" />
        <path d={star(31.5, 17.5, 5.4)} fill="#ffe66d" />
      </g>
      <path className="ti-twinkle" d={star(18, 14, 3.4)} fill="#fff" />
      <path className="ti-twinkle" d={star(36.5, 29, 2.8)} fill="#fff" style={{ animationDelay: '.5s' }} />
      <circle className="ti-twinkle" cx="38" cy="10" r="1.4" fill="#fff" style={{ animationDelay: '1s' }} />
    </>
  ),
  checar: (c) => (
    <>
      <g className="ti-shield">
        <path d="M24 8.5l11.5 4.3v8.4c0 7.6-4.8 13.2-11.5 16.3-6.7-3.1-11.5-8.7-11.5-16.3v-8.4z" fill="#fff" />
        <path d="M24 8.5l11.5 4.3v8.4c0 7.6-4.8 13.2-11.5 16.3z" fill="#e6f7f0" />
        <path className="ti-check" d="M18.2 22.6l4.3 4.3 7.6-8.4" fill="none" stroke={c} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <path className="ti-twinkle" d={star(37, 9.5, 3)} fill="#ffe66d" style={{ animationDelay: '.3s' }} />
    </>
  ),
}

/** Selo da ferramenta (mesmo volume dos ícones das matérias). */
export function ToolIcon({ name, size = 32 }: { name: ToolName; size?: number }) {
  const id = useId().replace(/:/g, '')
  const [from, to] = TOOL_COLORS[name]
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className="tool-ic shrink-0 overflow-visible" aria-hidden="true" style={{ display: 'block' }}>
      <defs>
        <linearGradient id={`ti-${id}`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <rect x="2" y="5" width="44" height="41" rx="13" style={{ fill: `color-mix(in srgb, ${to} 60%, #000)` }} />
      <rect x="2" y="2" width="44" height="41" rx="13" fill={`url(#ti-${id})`} />
      <ellipse cx="15" cy="8.5" rx="9" ry="3.2" fill="#fff" opacity=".28" />
      <ellipse cx="24" cy="38" rx="11" ry="2" fill="#000" opacity=".12" />
      {ART[name](to)}
    </svg>
  )
}
