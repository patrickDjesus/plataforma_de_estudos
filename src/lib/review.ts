import type { Review, ReviewRating } from '../db/types'
import { addDays, fromISODate, toISODate } from './dates'

/**
 * Revisão espaçada no estilo FSRS: cada tópico/cartão tem uma estabilidade (dias até a chance de
 * lembrar cair para 90%) e uma dificuldade (1–10). O histórico de notas é reaplicado do zero a cada
 * avaliação, então revisar atrasado e ainda lembrar empurra a próxima data mais para frente.
 * Difícil = esqueceu (volta para perto), Ok = lembrou, Fácil = lembrou sem esforço.
 */
const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755]
const DECAY = -0.5
const FACTOR = 19 / 81
/** Intervalo máximo (dias). */
export const MAX_INTERVAL = 365

const GRADE: Record<ReviewRating, 1 | 3 | 4> = { dificil: 1, ok: 3, facil: 4 }

export interface MemoryModel {
  /** Estabilidade em dias. */
  s: number
  /** Dificuldade 1–10. */
  d: number
}

const clampD = (d: number) => Math.min(10, Math.max(1, d))
const initD = (g: number) => clampD(W[4] - (g - 3) * W[5])

/** Chance de lembrar depois de t dias com estabilidade s. */
export const retrievability = (t: number, s: number) => Math.pow(1 + (FACTOR * Math.max(0, t)) / s, DECAY)

export function step(prev: MemoryModel | null, rating: ReviewRating, elapsedDays: number): MemoryModel {
  const g = GRADE[rating]
  if (!prev) return { s: W[g - 1], d: initD(g) }
  const r = retrievability(elapsedDays, prev.s)
  const d = clampD(W[7] * initD(4) + (1 - W[7]) * (prev.d - W[6] * (g - 3)))
  const s =
    g === 1
      ? Math.min(prev.s, W[11] * Math.pow(prev.d, -W[12]) * (Math.pow(prev.s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)))
      : prev.s * (Math.exp(W[8]) * (11 - prev.d) * Math.pow(prev.s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * (g === 4 ? W[16] : 1) + 1)
  return { s: Math.max(0.1, s), d }
}

const daysBetween = (a: string, b: string) => Math.max(0, Math.round((fromISODate(b).getTime() - fromISODate(a).getTime()) / 86400000))

/**
 * Reaplica o histórico. `learnedOn`: dia em que o tópico foi estudado (conta como um "Ok" inicial);
 * cartões não têm, a 1ª nota começa a memória.
 */
export function replay(history: { date: string; rating: ReviewRating }[], learnedOn?: string): MemoryModel | null {
  let m: MemoryModel | null = learnedOn ? step(null, 'ok', 0) : null
  let last = learnedOn
  for (const h of history) {
    m = step(m, h.rating, last ? daysBetween(last, h.date) : 0)
    last = h.date
  }
  return m
}

/** Dias até a próxima vez (meta: 90% de chance de lembrar). */
export const intervalOf = (m: MemoryModel) => Math.min(MAX_INTERVAL, Math.max(1, Math.round(m.s)))

/** Próximo intervalo depois de dar `rating` hoje. */
export function scheduleNext(history: { date: string; rating: ReviewRating }[], rating: ReviewRating, today: string, learnedOn?: string): number {
  const m = replay([...history, { date: today, rating }], learnedOn)!
  return rating === 'dificil' ? 1 : intervalOf(m)
}

export function newReview(topicId: string, subjectId: string, today: string): Review {
  return { topicId, subjectId, due: addDays(today, 1), intervalDays: 1, count: 0, history: [], createdAt: Date.now() }
}

export function applyRating(r: Review, rating: ReviewRating, today: string): Review {
  const intervalDays = scheduleNext(r.history, rating, today, toISODate(new Date(r.createdAt)))
  return { ...r, intervalDays, due: addDays(today, intervalDays), count: r.count + 1, history: [...r.history, { date: today, rating }] }
}

/** "volta amanhã" / "volta em 9 d" para o botão de nota. */
export const backIn = (days: number) => (days <= 1 ? 'volta amanhã' : `volta em ${days} d`)

/** Dias até a revisão do tópico voltar se der essa nota hoje. */
export const reviewGap = (r: Review, rating: ReviewRating, today: string) => scheduleNext(r.history, rating, today, toISODate(new Date(r.createdAt)))

export const RATING_LABEL: Record<ReviewRating, { emoji: string; label: string }> = {
  dificil: { emoji: '😣', label: 'Difícil' },
  ok: { emoji: '🙂', label: 'Ok' },
  facil: { emoji: '😎', label: 'Fácil' },
}
