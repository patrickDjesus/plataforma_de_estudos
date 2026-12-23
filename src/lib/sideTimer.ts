/*
 * Quando o urgente / o bug que volta chegam. O começo da espera fica salvo no aparelho:
 * trocar de pedido ou recarregar a página não zera a contagem (v177).
 */
type Side = 'urgent' | 'back'
const key = (id: string, side: Side) => `mendonca-chega-${id}-${side}`

/** Marca quando a espera começou (0 = chega já). */
export function setSideStart(id: string, side: Side, at: number) {
  try {
    localStorage.setItem(key(id, side), String(at))
  } catch {
    /* sem espaço */
  }
}

/** Quanto falta para chegar; a 1ª chamada começa a contar. */
export function sideWait(id: string, side: Side, total: number, now = Date.now()): number {
  let start = NaN
  try {
    start = Number(localStorage.getItem(key(id, side)) ?? NaN)
  } catch {
    /* nada */
  }
  if (!Number.isFinite(start)) {
    setSideStart(id, side, now)
    return total
  }
  return Math.max(0, total - (now - start))
}
