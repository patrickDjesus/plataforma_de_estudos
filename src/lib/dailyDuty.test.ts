import { describe, expect, it } from 'vitest'
import { computeDuty } from './dailyDuty'

const now = new Date(2026, 10, 30, 21, 0)
const today = new Date(2026, 10, 30, 9, 0).getTime()
const yesterday = new Date(2026, 10, 29, 23, 30).getTime()

describe('computeDuty', () => {
  it('só conta o que foi feito hoje', () => {
    const d = computeDuty({ codeAt: [yesterday], sqlAt: [today], questionsToday: 4 }, now)
    expect(d).toMatchObject({ code: false, sql: true, done: false, count: 1 })
  })
  it('fecha o dia com os três', () => {
    expect(computeDuty({ codeAt: [today], sqlAt: [today], questionsToday: 10 }, now).done).toBe(true)
  })
})
