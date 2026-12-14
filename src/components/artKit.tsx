import { useId } from 'react'

/*
 * Kit dos desenhos da loja: ids únicos para degradês (o mesmo item aparece várias vezes
 * na página), degradês curtos e a sombra macia no chão. Regra de acabamento dos itens:
 * luz vindo de cima à esquerda, lado direito mais escuro, contorno fino do próprio tom
 * (nunca preto), brilho branco nas quinas e sombra macia embaixo.
 */

/** `u('corpo')` devolve um id único; `url(u('corpo'))` vira o `fill`. */
export function useUid() {
  const base = useId().replace(/[^a-zA-Z0-9]/g, '')
  const u = (n: string) => `${base}-${n}`
  return { u, url: (n: string) => `url(#${base}-${n})` }
}

type Stop = [number, string] | [number, string, number]

export function Lin({ id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1 }: { id: string; stops: Stop[]; x1?: number; y1?: number; x2?: number; y2?: number }) {
  return (
    <linearGradient id={id} x1={x1} y1={y1} x2={x2} y2={y2}>
      {stops.map(([o, c, op], i) => (
        <stop key={i} offset={o} stopColor={c} stopOpacity={op ?? 1} />
      ))}
    </linearGradient>
  )
}

export function Rad({ id, stops, cx = 0.5, cy = 0.5, r = 0.5, fx, fy }: { id: string; stops: Stop[]; cx?: number; cy?: number; r?: number; fx?: number; fy?: number }) {
  return (
    <radialGradient id={id} cx={cx} cy={cy} r={r} fx={fx} fy={fy}>
      {stops.map(([o, c, op], i) => (
        <stop key={i} offset={o} stopColor={c} stopOpacity={op ?? 1} />
      ))}
    </radialGradient>
  )
}

/** Sombra macia no chão (degradê radial, some nas bordas). */
export function Ground({ cx = 60, cy = 108, rx = 30, ry = 5, o = 0.28 }: { cx?: number; cy?: number; rx?: number; ry?: number; o?: number }) {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Rad id={u('g')} stops={[[0, '#0b1026', o], [0.55, '#0b1026', o * 0.45], [1, '#0b1026', 0]]} />
      </defs>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={url('g')} />
    </g>
  )
}

/** Brilho de quina (traço branco curto e transparente). */
export function Shine({ d, w = 2.4, o = 0.55 }: { d: string; w?: number; o?: number }) {
  return <path d={d} fill="none" stroke="#fff" strokeOpacity={o} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
}

/** Estrelinha de brilho (4 pontas). */
export function Sparkle({ x, y, s = 1, c = '#fff', className = '', delay = 0 }: { x: number; y: number; s?: number; c?: string; className?: string; delay?: number }) {
  return (
    <path
      className={className}
      style={className ? { transformBox: 'fill-box', transformOrigin: 'center', animationDelay: `${delay}s` } : undefined}
      d={`M${x} ${y - 5 * s} Q${x + 0.9 * s} ${y - 0.9 * s} ${x + 5 * s} ${y} Q${x + 0.9 * s} ${y + 0.9 * s} ${x} ${y + 5 * s} Q${x - 0.9 * s} ${y + 0.9 * s} ${x - 5 * s} ${y} Q${x - 0.9 * s} ${y - 0.9 * s} ${x} ${y - 5 * s} Z`}
      fill={c}
    />
  )
}

/** Paleta de metais e madeiras usada em vários itens. */
export const MAT = {
  gold: [[0, '#fff3b0'], [0.35, '#ffd34d'], [0.6, '#f0a91c'], [0.8, '#ffd76a'], [1, '#c47a06']] as Stop[],
  silver: [[0, '#ffffff'], [0.3, '#e3e7ee'], [0.55, '#aab2c2'], [0.8, '#d9dde5'], [1, '#8a93a8']] as Stop[],
  steel: [[0, '#4a5064'], [1, '#262a36']] as Stop[],
  wood: [[0, '#e8b47c'], [0.5, '#c98b55'], [1, '#a76d3c']] as Stop[],
  woodDark: [[0, '#b77a45'], [1, '#7e4f28']] as Stop[],
}
