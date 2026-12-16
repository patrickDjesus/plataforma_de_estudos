import type { ReactNode } from 'react'

/*
 * Kit isométrico dos itens da loja (padrão novo). Regras fixas para todos os itens:
 * - vista isométrica 2:1 (x vai para a direita-baixo, y para a esquerda-baixo, z sobe);
 * - luz de cima à esquerda: topo = tom claro, face da esquerda (+y) = tom médio,
 *   face da direita (+x) = tom escuro;
 * - sem contorno preto: só um fio de luz nas quinas de cima;
 * - sombra de contato embaixo (AO) e detalhes "colados" nas faces com `faceY`/`faceX`/`faceTop`.
 */

export const C = 0.866
export const S = 0.5
export type Pt = [number, number]
export type Proj = (x: number, y: number, z: number) => Pt

export const iso =
  (ox: number, oy: number): Proj =>
  (x, y, z) => [ox + (x - y) * C, oy + (x + y) * S - z]

export const poly = (pts: Pt[]) => `M${pts.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join(' L')} Z`

/** Transformações para desenhar em 2D "colado" numa face. Coordenadas locais: x para a direita, y para baixo. */
export const faceY = (p: Proj, x: number, y: number, z: number) => {
  const [a, b] = p(x, y, z)
  return `matrix(${C} ${S} 0 1 ${a} ${b})`
}
export const faceX = (p: Proj, x: number, y: number, z: number) => {
  const [a, b] = p(x, y, z)
  return `matrix(${C} ${-S} 0 1 ${a} ${b})`
}
export const faceTop = (p: Proj, x: number, y: number, z: number) => {
  const [a, b] = p(x, y, z)
  return `matrix(${C} ${S} ${-C} ${S} ${a} ${b})`
}

/** Três tons de um material: topo, esquerda, direita. */
export type Tones = { top: string; left: string; right: string; edge?: string }

export function Box({ p, x, y, z, w, d, h, t, edge = true }: { p: Proj; x: number; y: number; z: number; w: number; d: number; h: number; t: Tones; edge?: boolean }) {
  const top = [p(x, y, z + h), p(x + w, y, z + h), p(x + w, y + d, z + h), p(x, y + d, z + h)]
  const left = [p(x, y + d, z), p(x + w, y + d, z), p(x + w, y + d, z + h), p(x, y + d, z + h)]
  const right = [p(x + w, y, z), p(x + w, y + d, z), p(x + w, y + d, z + h), p(x + w, y, z + h)]
  return (
    <g>
      <path d={poly(left)} fill={t.left} />
      <path d={poly(right)} fill={t.right} />
      <path d={poly(top)} fill={t.top} />
      {edge && (
        <path
          d={`M${p(x, y + d, z + h).join(' ')} L${p(x + w, y + d, z + h).join(' ')} L${p(x + w, y, z + h).join(' ')}`}
          fill="none"
          stroke={t.edge ?? '#fff'}
          strokeOpacity=".55"
          strokeWidth=".8"
          strokeLinejoin="round"
        />
      )}
    </g>
  )
}

/** Raio de um círculo horizontal projetado. */
export const ell = (r: number) => ({ rx: r * 1.2247, ry: r * 0.7071 })

/** Cilindro em pé: lateral com degradê horizontal (claro à esquerda) e tampa. */
export function Cyl({ p, x, y, z, r, h, side, top, rim = true }: { p: Proj; x: number; y: number; z: number; r: number; h: number; side: string; top: string; rim?: boolean }) {
  const [cx, cy] = p(x, y, z)
  const { rx, ry } = ell(r)
  const ty = cy - h
  return (
    <g>
      <path d={`M${cx - rx} ${ty} L${cx - rx} ${cy} A${rx} ${ry} 0 0 0 ${cx + rx} ${cy} L${cx + rx} ${ty} Z`} fill={side} />
      <ellipse cx={cx} cy={ty} rx={rx} ry={ry} fill={top} />
      {rim && <path d={`M${cx - rx} ${ty} A${rx} ${ry} 0 0 0 ${cx + rx} ${ty}`} fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth=".8" />}
    </g>
  )
}

/** Sombra de contato (elipse macia). */
export function Shadow({ p, x = 0, y = 0, r, o = 0.3, id }: { p: Proj; x?: number; y?: number; r: number; o?: number; id: string }) {
  const [cx, cy] = p(x, y, 0)
  const { rx, ry } = ell(r)
  return (
    <g>
      <defs>
        <radialGradient id={id}>
          <stop offset="0" stopColor="#10142a" stopOpacity={o} />
          <stop offset=".6" stopColor="#10142a" stopOpacity={o * 0.45} />
          <stop offset="1" stopColor="#10142a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={cx} cy={cy + 1} rx={rx} ry={ry} fill={`url(#${id})`} />
    </g>
  )
}

export function Defs({ children }: { children: ReactNode }) {
  return <defs>{children}</defs>
}
