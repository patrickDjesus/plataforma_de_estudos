import { describe, expect, it } from 'vitest'
import { MASTER_POS, applyDelta, challengePoints, deliveryPoints, nextMonthStart, questionPoints, rankFromEvents, rankName, seasonPrize, seasons, weekPoints } from './rank'

describe('rank', () => {
  it('nomes e divisões', () => {
    expect(rankName(0)).toBe('Ferro III')
    expect(rankName(2)).toBe('Ferro I')
    expect(rankName(10)).toBe('Ouro II')
    expect(rankName(MASTER_POS)).toBe('Mestre')
  })
  it('sobe de divisão ao completar os pontos, levando a sobra', () => {
    expect(applyDelta({ pos: 0, points: 95 }, 10)).toEqual({ pos: 1, points: 5, change: 'subiu' })
  })
  it('escudo: chegar a 0 não rebaixa; a perda seguinte sim, com 75% da divisão de baixo', () => {
    const a = applyDelta({ pos: 6, points: 4 }, -6)
    expect(a).toEqual({ pos: 6, points: 0 })
    expect(applyDelta(a, -6)).toEqual({ pos: 5, points: 75, change: 'caiu' })
  })
  it('Ferro III é o piso', () => {
    expect(applyDelta({ pos: 0, points: 0 }, -15)).toEqual({ pos: 0, points: 0 })
  })
  it('Mestre acumula sem limite', () => {
    const r = applyDelta({ pos: MASTER_POS, points: 900 }, 300)
    expect(r).toEqual({ pos: MASTER_POS, points: 1200 })
  })
  it('histórico em ordem de tempo e melhor rank guardado', () => {
    const s = rankFromEvents([
      { at: 2, delta: -6, label: 'perdido' },
      { at: 1, delta: 120, label: 'muito estudo' },
    ])
    expect(s.pos).toBe(1)
    expect(s.points).toBe(14)
    expect(s.best).toEqual({ pos: 1, points: 20 })
    expect(s.log[0].change).toBe('subiu')
  })
  it('questões feitas: +1 a cada 2, teto de 10, bônus com 80%+', () => {
    expect(questionPoints(0)).toBe(0)
    expect(questionPoints(5)).toBe(3)
    expect(questionPoints(50)).toBe(10)
    expect(questionPoints(20, 16)).toBe(13)
    expect(questionPoints(20, 10)).toBe(10)
  })
  it('pontos de desafio e de semana', () => {
    expect(challengePoints(1)).toBe(15)
    expect(challengePoints(0.5)).toBe(5)
    expect(weekPoints(0.9)).toBe(25)
    expect(weekPoints(0.5)).toBe(0)
    expect(weekPoints(0.1)).toBe(-15)
  })
})

describe('temporada do mês', () => {
  const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime()
  it('cada mês recomeça do zero e só o mês fechado paga', () => {
    const ev = [
      { at: at(2026, 12, 2), delta: 10, label: 'a' },
      { at: at(2026, 12, 20), delta: 60, label: 'b' },
      { at: at(2027, 1, 3), delta: 10, label: 'c' },
    ]
    const list = seasons(ev, at(2027, 1, 10))
    expect(list.map((s) => s.month)).toEqual(['2026-12', '2027-01'])
    expect(list[0].done).toBe(true)
    expect(list[0].prize).toBe(seasonPrize(list[0].pos))
    expect(list[1].done).toBe(false)
    expect(list[1].prize).toBe(0)
    expect(list[1].points).toBe(10)
  })
  it('meses antes do lançamento não pagam', () => {
    const list = seasons([{ at: at(2026, 11, 5), delta: 500, label: 'x' }], at(2026, 12, 13))
    expect(list[0].month).toBe('2026-11')
    expect(list[0].prize).toBe(0)
    expect(list[1].month).toBe('2026-12')
  })
  it('mês corrente aparece mesmo sem eventos', () => {
    expect(seasons([], at(2026, 12, 13))).toHaveLength(1)
  })
  it('prêmio cresce com o tier e vira o mês certo', () => {
    expect(seasonPrize(0)).toBe(0)
    expect(seasonPrize(3)).toBeGreaterThan(0)
    expect(seasonPrize(MASTER_POS)).toBeGreaterThan(seasonPrize(MASTER_POS - 1))
    expect(new Date(nextMonthStart('2026-12')).getMonth()).toBe(0)
  })
  it('entrega vira pontos pela nota', () => {
    expect(deliveryPoints(10)).toBe(10)
    expect(deliveryPoints(7.5)).toBe(8)
    expect(deliveryPoints(-1)).toBe(0)
  })
})
