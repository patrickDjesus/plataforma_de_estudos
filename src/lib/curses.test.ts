import { describe, expect, it } from 'vitest'
import { COUNT_ODDS, CURSE, atLeast, clashOf, curseBonus, drawCurses, rarityOdds, settleCurses, withChosen } from './curses'
import { taskPay } from './wallet'
import { slowFactor } from './heat'

const seq = (xs: number[]) => {
  let i = 0
  return () => xs[i++ % xs.length]
}

describe('cartas de maldição', () => {
  it('chances somam 1 e sobem com a dificuldade', () => {
    for (const odds of Object.values(COUNT_ODDS)) expect(odds.reduce((a, b) => a + b, 0)).toBeCloseTo(1)
    expect(atLeast(1, 1)).toBeLessThan(atLeast(3, 1))
    expect(atLeast(5, 1)).toBeCloseTo(1)
    expect(atLeast(5, 2)).toBeGreaterThan(atLeast(4, 2))
    expect(atLeast(2, 3)).toBe(0)
  })
  it('sorteia sem repetir, só da trilha e do nível', () => {
    for (let k = 0; k < 200; k++) {
      const got = drawCurses('codigo', 5)
      expect(new Set(got).size).toBe(got.length)
      expect(got.length).toBeGreaterThanOrEqual(1)
      for (const id of got) expect(CURSE[id].tracks).toContain('codigo')
    }
    expect(drawCurses('banco', 1, seq([0.5]))).toEqual([])
    for (let k = 0; k < 100; k++) for (const id of drawCurses('banco', 2)) expect(CURSE[id].minHeat).toBeLessThanOrEqual(2)
  })
  it('lendária só do nível 3 e fica mais comum no 5', () => {
    expect(rarityOdds('banco', 2).some((r) => r.rarity === 'lendario')).toBe(false)
    const l = (h: number) => rarityOdds('banco', h).find((r) => r.rarity === 'lendario')?.p ?? 0
    expect(l(5)).toBeGreaterThan(l(3))
    expect(rarityOdds('banco', 4).reduce((a, r) => a + r.p, 0)).toBeCloseTo(1)
  })
  it('cartas somam no salário', () => {
    expect(curseBonus(['qaSeco', 'semCaderno'])).toBeCloseTo(0.3)
    expect(taskPay('Estagiário', 10, 1, 0, { curses: ['qaSeco'] })).toBe(72)
    expect(taskPay('Estagiário', 10, 3, 0, { curses: ['producao'] })).toBe(Math.round(60 * 1.8))
  })
  it('prazo curto e incidente das 18h', () => {
    expect(slowFactor(15 * 60_000)).toBe(1)
    expect(slowFactor(15 * 60_000, true)).toBeLessThan(1)
    expect(slowFactor(30 * 60_000, true)).toBe(0.5)
    const c = ['incidente18h']
    expect(taskPay('Estagiário', 10, 1, 16 * 60_000, { curses: c, last: true })).toBe(Math.round(60 * 1.25 * 0.5))
    expect(taskPay('Estagiário', 10, 1, 16 * 60_000, { curses: c, last: false })).toBe(75)
  })
})

describe('cartas escolhidas', () => {
  it('juntam com as sorteadas, sem repetir e só da trilha', async () => {
    const { withChosen } = await import('./curses')
    expect(withChosen(['qaSeco'], ['producao', 'qaSeco', 'semCaderno'], 'banco')).toEqual(['semCaderno', 'qaSeco', 'producao'])
    expect(withChosen([], ['producao', 'colega'], 'codigo')).toEqual(['colega'])
    expect(withChosen([], undefined, 'codigo')).toEqual([])
  })
})

describe('cartas que não combinam', () => {
  it('a 2ª carta do par é barrada', () => {
    expect(settleCurses(['tresRodadas', 'esquema', 'qaSeco'])).toEqual(['esquema', 'qaSeco'])
    expect(settleCurses(['semExemplos', 'qaSeco'])).toEqual(['semExemplos'])
    expect(clashOf('tresRodadas', ['memoria'])?.with).toBe('memoria')
  })
  it('escolhida ganha da sorteada e o sorteio não junta par barrado', () => {
    expect(withChosen(['esquema', 'urgente'], ['tresRodadas'], 'banco')).toEqual(['tresRodadas', 'urgente'])
    for (let i = 0; i < 300; i++) {
      const got = drawCurses('banco', 5, Math.random)
      expect(settleCurses(got)).toEqual(got)
    }
  })
})
