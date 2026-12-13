import { describe, expect, it } from 'vitest'
import { likelyGuesses, triScore } from './tri'

const mk = (ds: number[], ok: boolean[]) => ds.map((d, i) => ({ dificuldade: d, correct: ok[i] }))

describe('nota TRI', () => {
  const ds = [2, 3, 4, 5, 6, 7, 8, 9]
  it('mais acertos, mais nota', () => {
    expect(triScore(mk(ds, ds.map(() => true)))).toBeGreaterThan(triScore(mk(ds, ds.map((_, i) => i < 4))))
    expect(triScore(mk(ds, ds.map(() => false)))).toBeLessThan(450)
  })
  it('mesmos acertos: coerente vale mais que chute', () => {
    const coerente = triScore(mk(ds, [true, true, true, true, false, false, false, false]))
    const chute = triScore(mk(ds, [false, false, false, false, true, true, true, true]))
    expect(coerente).toBeGreaterThan(chute)
  })
  it('aponta acertos que parecem chute', () => {
    expect(likelyGuesses(mk(ds, [false, false, true, true, true, true, true, true]))).toBeGreaterThan(0)
    expect(likelyGuesses(mk(ds, [true, true, true, true, false, false, false, false]))).toBe(0)
  })
})
