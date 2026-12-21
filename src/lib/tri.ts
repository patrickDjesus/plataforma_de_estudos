/**
 * Nota estimada no estilo TRI (modelo de 3 parâmetros, como no ENEM).
 * A dificuldade da questão (0–10, vinda da IA) vira o parâmetro b; a chance de chute é 20% (5 alternativas).
 * Acertar a difícil errando as fáceis rende menos (parece chute), igual na prova de verdade.
 */
export interface TriItem {
  /** 0–10 */
  dificuldade: number
  correct: boolean
}

const A = 1.7
const C = 0.2
const b = (d: number) => (Math.max(0, Math.min(10, d)) - 5) / 2
const prob = (theta: number, d: number) => C + (1 - C) / (1 + Math.exp(-A * (theta - b(d))))

/** Habilidade estimada (média a posteriori, com a curva normal como ponto de partida). */
export function triTheta(items: TriItem[]): number {
  let num = 0
  let den = 0
  for (let t = -4; t <= 4.0001; t += 0.05) {
    let like = Math.exp(-(t * t) / 2)
    for (const it of items) {
      const p = prob(t, it.dificuldade)
      like *= it.correct ? p : 1 - p
    }
    num += t * like
    den += like
  }
  return den ? num / den : 0
}

/** Escala parecida com a do ENEM: 500 é a média, cada desvio vale 100. */
export const triScore = (items: TriItem[]) => Math.round(Math.max(250, Math.min(950, 500 + 100 * triTheta(items))))

/** Acertos que parecem chute: questão difícil certa enquanto erra mais fáceis. */
export function likelyGuesses(items: TriItem[]): number {
  return guessIndexes(items).length
}
/** Quais acertos parecem chute (acertou a difícil e errou 2+ bem mais fáceis): posições na prova. */
export function guessIndexes(items: TriItem[]): number[] {
  const wrongEasy = items.filter((i) => !i.correct).map((i) => i.dificuldade)
  return items.flatMap((i, k) => (i.correct && wrongEasy.filter((d) => d <= i.dificuldade - 3).length >= 2 ? [k] : []))
}
