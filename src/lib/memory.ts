/**
 * Memória de um tópico: quanto ele ainda está "fresco" na cabeça.
 * Cada dia em que você mexeu no tópico (concluiu, estudou, revisou, escreveu nota, fez questão)
 * conta como um reforço. A memória cai pela metade a cada "meia-vida", e a meia-vida cresce
 * conforme você reforça em dias diferentes (curva do esquecimento).
 */
const DAY = 86400000
/** Meia-vida em dias pelo número de dias de estudo (1, 2, 3, 4, 5, 6+). */
export const HALF_LIFE = [3, 6, 12, 24, 45, 80]

export type MemoryState = 'fresco' | 'bom' | 'esquecendo' | 'revisar'

export interface Memory {
  /** 0–1: 1 = acabou de estudar. */
  value: number
  last: number
  /** Dias diferentes em que houve contato. */
  days: number
  halfLife: number
  state: MemoryState
}

const dayKey = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

export function computeMemory(touches: number[], now = Date.now()): Memory | null {
  const valid = touches.filter((t) => Number.isFinite(t) && t > 0 && t <= now + DAY)
  if (!valid.length) return null
  const last = Math.max(...valid)
  const days = new Set(valid.map(dayKey)).size
  const halfLife = HALF_LIFE[Math.min(days, HALF_LIFE.length) - 1]
  const elapsed = Math.max(0, now - last) / DAY
  const value = Math.pow(0.5, elapsed / halfLife)
  return { value, last, days, halfLife, state: memoryState(value) }
}

export function memoryState(v: number): MemoryState {
  if (v >= 0.75) return 'fresco'
  if (v >= 0.5) return 'bom'
  if (v >= 0.25) return 'esquecendo'
  return 'revisar'
}

export const MEMORY_LABEL: Record<MemoryState, string> = {
  fresco: 'Fresco na cabeça',
  bom: 'Ainda lembra',
  esquecendo: 'Esquecendo',
  revisar: 'Hora de revisar',
}

/** Verde → amarelo → vermelho, contínuo. */
export function memoryColor(v: number | null | undefined): string {
  if (v === null || v === undefined) return '#94a3b8'
  const stops: [number, [number, number, number]][] = [
    [0, [239, 68, 68]],
    [0.3, [249, 115, 22]],
    [0.55, [234, 179, 8]],
    [0.78, [132, 204, 22]],
    [1, [16, 185, 129]],
  ]
  const x = Math.min(1, Math.max(0, v))
  let i = 0
  while (i < stops.length - 2 && x > stops[i + 1][0]) i++
  const [a, ca] = stops[i]
  const [b, cb] = stops[i + 1]
  const f = (x - a) / (b - a)
  const c = ca.map((n, k) => Math.round(n + (cb[k] - n) * f))
  return `#${c.map((n) => n.toString(16).padStart(2, '0')).join('')}`
}

/** "hoje", "ontem", "há 5 dias", "há 3 semanas". */
export function agoLabel(ms: number, now = Date.now()) {
  const d = Math.floor((new Date(now).setHours(0, 0, 0, 0) - new Date(ms).setHours(0, 0, 0, 0)) / DAY)
  if (d <= 0) return 'hoje'
  if (d === 1) return 'ontem'
  if (d < 14) return `há ${d} dias`
  if (d < 60) return `há ${Math.round(d / 7)} semanas`
  return `há ${Math.round(d / 30)} meses`
}

/** Daqui a quantos dias a memória chega em "hora de revisar" (0 = já chegou). */
export function daysUntilReview(m: Memory, now = Date.now()) {
  const at = m.last + m.halfLife * 2 * DAY // 0.5^2 = 25%
  return Math.max(0, Math.ceil((at - now) / DAY))
}
