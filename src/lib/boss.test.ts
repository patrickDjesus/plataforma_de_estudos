import { describe, expect, it } from 'vitest'
import { BOSS_HIT, BOSS_HP, BOSS_LIVES, BOSS_QUESTIONS, bossPrizes, hitOf } from './boss'

describe('chefão de domingo', () => {
  it('resposta rápida bate mais forte', () => {
    expect(hitOf(10_000)).toBeGreaterThan(hitOf(60_000))
  })
  it('dá para vencer errando até 2 (vidas) e não dá só com metade', () => {
    expect((BOSS_QUESTIONS - (BOSS_LIVES - 1)) * BOSS_HIT).toBeGreaterThanOrEqual(BOSS_HP)
    expect((BOSS_QUESTIONS / 2) * hitOf(0)).toBeLessThan(BOSS_HP)
  })
  it('paga só a primeira vitória da semana', () => {
    const p = bossPrizes([
      { week: '2026-12-07', at: 3, won: true, correct: 9, total: 10, hp: 0 },
      { week: '2026-12-07', at: 2, won: true, correct: 8, total: 10, hp: 0 },
      { week: '2026-12-07', at: 1, won: false, correct: 4, total: 7, hp: 50 },
    ])
    expect(p).toEqual([{ at: 2, amount: 150 }])
  })
  it('vitória nova paga R$ 400 (v162)', () => {
    const at = new Date(2026, 11, 27, 10).getTime()
    expect(bossPrizes([{ week: '2026-12-21', at, won: true, correct: 8, total: 10, hp: 0 }])).toEqual([{ at, amount: 400 }])
  })
})
