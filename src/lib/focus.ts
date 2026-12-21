export type Phase = { kind: 'foco' | 'pausa'; minutes: number }

/** Divide o bloco em ciclos de foco e pausa (ex.: 50 min com 25/5 → 25 + 5 + 25). */
export function buildPhases(totalMin: number, focus: number, pause: number): Phase[] {
  const n = Math.max(1, Math.round(totalMin / (focus + pause)))
  // As fases fecham o tamanho do bloco: o tempo de foco se ajusta (50 → 22 + 5 + 23; 30 → 30)
  const focusTotal = Math.max(n, totalMin - pause * (n - 1))
  const base = Math.floor(focusTotal / n)
  const extra = focusTotal - base * n
  const phases: Phase[] = []
  for (let i = 0; i < n; i++) {
    phases.push({ kind: 'foco', minutes: base + (i >= n - extra ? 1 : 0) })
    if (i < n - 1) phases.push({ kind: 'pausa', minutes: pause })
  }
  return phases
}

/** Onde o foco parou (para reabrir na mesma fase, ou na tela do fim). */
export interface FocusSaved {
  step: 'durante' | 'depois'
  phaseIdx: number
  endsAt: number
  pausedLeft?: number
  /** "Só 15 min" (celular, ônibus): uma fase só de 15 min. */
  short?: boolean
}
export const SHORT_FOCUS = 15
const focusKey = (blockId: string) => `mendonca-foco-${blockId}`
export function loadFocus(blockId: string): FocusSaved | null {
  try {
    const v = JSON.parse(localStorage.getItem(focusKey(blockId)) ?? 'null') as FocusSaved | null
    return v && typeof v.phaseIdx === 'number' ? v : null
  } catch {
    return null
  }
}
export function saveFocus(blockId: string, v: FocusSaved | null) {
  try {
    if (v) localStorage.setItem(focusKey(blockId), JSON.stringify(v))
    else localStorage.removeItem(focusKey(blockId))
  } catch {
    /* sem armazenamento */
  }
}
