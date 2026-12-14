/*
 * "Está aí?": o site só conta tempo enquanto você está nele.
 * - Outra aba ou outro programa: continua contando por 25 s (dá para pesquisar rapidinho) e para.
 * - Sem tecla, clique, rolagem ou mouse por 1 min: para.
 * - Fechou o navegador ou o computador dormiu: para no momento em que saiu (batida no localStorage).
 * Voltou e mexeu: volta a contar.
 */

export const AWAY_MS = 25_000
export const IDLE_MS = 60_000
/** Sem batida por mais que isso = a página estava fechada ou o computador dormiu. */
export const GAP_MS = 20_000
const SEEN_KEY = 'mendonca-presenca'

const now0 = Date.now()
let lastInput = now0
let awaySince: number | null = typeof document !== 'undefined' && document.visibilityState === 'hidden' ? now0 : null
const inputSubs = new Set<() => void>()

/** Quando parou de estar presente (null = presente agora). Funções puras para testar. */
export function presenceEndOf(now: number, last: number, away: number | null): number | null {
  const ends: number[] = []
  if (away != null && now - away > AWAY_MS) ends.push(away + AWAY_MS)
  if (now - last > IDLE_MS) ends.push(last + IDLE_MS)
  return ends.length ? Math.min(...ends) : null
}

/** Onde um cronômetro rodando desde `startedAt` deveria ter parado (null = continua). */
export function pauseAt(startedAt: number | null, now: number, end: number | null, lastBeat: number | null): number | null {
  if (!startedAt) return null
  let stop = end
  // Sem batida há um tempo: a página estava fechada (ou o computador dormiu)
  if (lastBeat != null && now - lastBeat > GAP_MS) stop = Math.min(stop ?? Infinity, lastBeat)
  if (stop == null) return null
  return Math.max(stop, startedAt)
}

export const presenceEnd = (now = Date.now()) => presenceEndOf(now, lastInput, awaySince)
export const isPresent = (now = Date.now()) => presenceEnd(now) == null
/** Motivo de não estar contando. */
export function absence(now = Date.now()): 'fora' | 'parado' | null {
  if (awaySince != null && now - awaySince > AWAY_MS) return 'fora'
  if (now - lastInput > IDLE_MS) return 'parado'
  return null
}

/** Avisa quem quiser saber que você mexeu (para voltar a contar na hora). */
export function onPresenceInput(f: () => void) {
  inputSubs.add(f)
  return () => void inputSubs.delete(f)
}

/** Última batida gravada (página aberta) e grava a de agora. */
export function heartbeat(now = Date.now()): number | null {
  let prev: number | null = null
  try {
    const v = Number(localStorage.getItem(SEEN_KEY))
    prev = v > 0 ? v : null
    localStorage.setItem(SEEN_KEY, String(now))
  } catch {
    /* sem localStorage: sem batida */
  }
  return prev
}

if (typeof window !== 'undefined') {
  let lastMove = 0
  const mark = () => {
    lastInput = Date.now()
    if (document.visibilityState === 'visible') awaySince = null
    inputSubs.forEach((f) => f())
  }
  const evs = ['keydown', 'pointerdown', 'wheel', 'touchstart', 'scroll'] as const
  evs.forEach((e) => window.addEventListener(e, mark, { passive: true, capture: true }))
  window.addEventListener(
    'pointermove',
    () => {
      const t = Date.now()
      if (t - lastMove < 2000) return
      lastMove = t
      mark()
    },
    { passive: true },
  )
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') awaySince ??= Date.now()
    else awaySince = null
  })
  window.addEventListener('blur', () => (awaySince ??= Date.now()))
  window.addEventListener('focus', () => {
    if (document.visibilityState === 'visible') awaySince = null
  })
}
