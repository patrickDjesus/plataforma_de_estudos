import { describe, expect, it } from 'vitest'
import { computeMemory, daysUntilReview, memoryColor } from './memory'

const DAY = 86400000
const now = new Date('2026-11-29T15:00:00').getTime()

describe('computeMemory', () => {
  it('sem contato não tem memória', () => {
    expect(computeMemory([], now)).toBeNull()
  })
  it('estudado hoje fica verde e vai ficando vermelho', () => {
    expect(computeMemory([now - 1000], now)!.state).toBe('fresco')
    expect(computeMemory([now - 3 * DAY], now)!.value).toBeCloseTo(0.5)
    expect(computeMemory([now - 10 * DAY], now)!.state).toBe('revisar')
  })
  it('estudar em dias diferentes faz durar mais', () => {
    const once = computeMemory([now - 6 * DAY], now)!
    const thrice = computeMemory([now - 20 * DAY, now - 12 * DAY, now - 6 * DAY], now)!
    expect(thrice.days).toBe(3)
    expect(thrice.value).toBeGreaterThan(once.value)
  })
  it('vários contatos no mesmo dia contam como um', () => {
    expect(computeMemory([now - 1000, now - 2000, now - 3000], now)!.days).toBe(1)
  })
  it('diz quando revisar', () => {
    expect(daysUntilReview(computeMemory([now], now)!, now)).toBe(6)
  })
  it('cor vai de vermelho a verde', () => {
    expect(memoryColor(0)).toBe('#ef4444')
    expect(memoryColor(1)).toBe('#10b981')
  })
})
