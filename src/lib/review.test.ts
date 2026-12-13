import { describe, expect, it } from 'vitest'
import { applyRating, newReview, replay, retrievability, scheduleNext } from './review'

describe('revisão espaçada (FSRS)', () => {
  it('começa no dia seguinte', () => {
    expect(newReview('t', 's', '2026-11-10').due).toBe('2026-11-11')
  })
  it('Ok no dia seguinte ao estudo leva para cerca de uma semana, depois para perto de um mês', () => {
    const first = scheduleNext([], 'ok', '2026-11-11', '2026-11-10')
    expect(first).toBeGreaterThanOrEqual(5)
    expect(first).toBeLessThanOrEqual(9)
    const second = scheduleNext([{ date: '2026-11-11', rating: 'ok' }], 'ok', '2026-11-18', '2026-11-10')
    expect(second).toBeGreaterThan(18)
    expect(second).toBeLessThan(40)
  })
  it('Fácil espaça mais que Ok; Difícil volta para 1 dia', () => {
    const ok = scheduleNext([], 'ok', '2026-11-11', '2026-11-10')
    const easy = scheduleNext([], 'facil', '2026-11-11', '2026-11-10')
    expect(easy).toBeGreaterThan(ok)
    expect(scheduleNext([{ date: '2026-11-11', rating: 'ok' }], 'dificil', '2026-11-18', '2026-11-10')).toBe(1)
  })
  it('lembrar atrasado vale mais que lembrar no dia', () => {
    const h = [{ date: '2026-11-11', rating: 'ok' as const }]
    const onTime = scheduleNext(h, 'ok', '2026-11-18', '2026-11-10')
    const late = scheduleNext(h, 'ok', '2026-12-05', '2026-11-10')
    expect(late).toBeGreaterThan(onTime)
  })
  it('esquecer derruba a estabilidade', () => {
    const before = replay([{ date: '2026-11-11', rating: 'ok' }], '2026-11-10')!
    const after = replay([{ date: '2026-11-11', rating: 'ok' }, { date: '2026-11-18', rating: 'dificil' }], '2026-11-10')!
    expect(after.s).toBeLessThan(before.s)
    expect(after.d).toBeGreaterThan(before.d)
  })
  it('cartão novo: a 1ª nota começa a memória', () => {
    expect(scheduleNext([], 'ok', '2026-11-10')).toBeGreaterThanOrEqual(3)
    expect(scheduleNext([], 'facil', '2026-11-10')).toBeGreaterThanOrEqual(10)
  })
  it('chance de lembrar cai com o tempo', () => {
    expect(retrievability(0, 5)).toBe(1)
    expect(retrievability(5, 5)).toBeCloseTo(0.9, 2)
  })
  it('registra histórico e próxima data', () => {
    const r = applyRating({ ...newReview('t', 's', '2026-11-10'), createdAt: new Date(2026, 10, 10, 12).getTime() }, 'ok', '2026-11-11')
    expect(r.count).toBe(1)
    expect(r.history).toEqual([{ date: '2026-11-11', rating: 'ok' }])
    expect(r.due > '2026-11-15').toBe(true)
  })
})
