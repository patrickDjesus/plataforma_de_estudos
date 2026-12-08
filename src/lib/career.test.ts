import { describe, expect, it } from 'vitest'
import { computeCareer, deliveryScore } from './career'

const marks = (role: string, scores: number[], from = 0) => scores.map((score, i) => ({ role, score, at: from + i }))

describe('carreira', () => {
  it('começa como estagiário', () => {
    const c = computeCareer([])
    expect(c.role).toBe('Estagiário')
    expect(c.done).toBe(0)
    expect(c.need).toBe(8)
    expect(c.avg).toBeNull()
  })
  it('sobe com 8 entregas e média >= 7', () => {
    const c = computeCareer(marks('Estagiário', [8, 8, 8, 8, 8, 8, 8, 7]))
    expect(c.role).toBe('Júnior')
    expect(c.done).toBe(0)
    expect(c.promotions).toHaveLength(1)
  })
  it('média baixa trava; depois melhora e sobe', () => {
    const low = marks('Estagiário', [4, 4, 4, 4, 4, 4, 4, 4])
    expect(computeCareer(low).role).toBe('Estagiário')
    const better = [...low, ...marks('Estagiário', [10, 10, 10, 10, 10, 10, 10, 10], 100)]
    expect(computeCareer(better).role).toBe('Júnior')
  })
  it('entrega de outro cargo não conta', () => {
    const c = computeCareer(marks('Júnior', [10, 10, 10, 10, 10, 10, 10, 10]))
    expect(c.role).toBe('Estagiário')
    expect(c.done).toBe(0)
  })
  it('chega a Pleno e para', () => {
    const all = [...marks('Estagiário', Array(8).fill(9)), ...marks('Júnior', Array(10).fill(9), 100), ...marks('Júnior+', Array(12).fill(9), 200), ...marks('Pleno', [9, 9], 300)]
    const c = computeCareer(all)
    expect(c.role).toBe('Pleno')
    expect(c.next).toBeUndefined()
    expect(c.need).toBe(0)
  })
  it('nota da entrega', () => {
    expect(deliveryScore(0, 0)).toBe(10)
    expect(deliveryScore(1, 1)).toBe(7.5)
    expect(deliveryScore(9, 3)).toBe(4)
  })
})
