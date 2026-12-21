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
  it('com o inglês no obrigatório, são quatro', () => {
    const d = computeDuty({ codeAt: [today], sqlAt: [today], questionsToday: 10, english: false }, now)
    expect(d).toMatchObject({ done: false, count: 3, total: 4 })
    expect(computeDuty({ codeAt: [today], sqlAt: [today], questionsToday: 10, english: true }, now).done).toBe(true)
  })
})

describe('dutyStreak', () => {
  it('conta dias seguidos fechados, domingo não quebra', async () => {
    const { dutyStreak } = await import('./dailyDuty')
    // 2026-12-07 é segunda; 06 é domingo
    expect(dutyStreak(new Set(['2026-12-04', '2026-12-05', '2026-12-07']), '2026-12-07')).toBe(3)
    expect(dutyStreak(new Set(['2026-12-04', '2026-12-05']), '2026-12-07')).toBe(2)
    expect(dutyStreak(new Set(['2026-12-03', '2026-12-05']), '2026-12-07')).toBe(1)
  })
})

describe('folga comprada', () => {
  it('não quebra a sequência', async () => {
    const { dutyStreak } = await import('./dailyDuty')
    // qua 9, ter 8 (folga), seg 7 de dez de 2026
    expect(dutyStreak(new Set(['2026-12-09', '2026-12-07']), '2026-12-09')).toBe(1)
    expect(dutyStreak(new Set(['2026-12-09', '2026-12-07']), '2026-12-09', new Set(['2026-12-08']))).toBe(2)
  })
})

describe('maior sequência do obrigatório', () => {
  it('domingo não quebra, dia útil vazio quebra', async () => {
    const { longestDutyRun } = await import('./dailyDuty')
    // 2026-12-12 é sábado, 13 domingo, 14 segunda
    expect(longestDutyRun(new Set(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-14']))).toBe(4)
    expect(longestDutyRun(new Set(['2026-12-08', '2026-12-10', '2026-12-11']))).toBe(2)
    expect(longestDutyRun(new Set())).toBe(0)
  })
})

describe('dia leve', () => {
  it('1 por semana, só com inglês e sem obrigatório', async () => {
    const { lightDays, lightUsedThisWeek, dutyStreak } = await import('./dailyDuty')
    const duty = new Set(['2026-12-21', '2026-12-23'])
    const eng = new Set(['2026-12-21', '2026-12-22', '2026-12-24', '2026-12-29', '2026-12-10'])
    const light = lightDays(duty, eng, '2026-12-30')
    expect([...light].sort()).toEqual(['2026-12-22', '2026-12-29'])
    expect(lightUsedThisWeek(light, '2026-12-24')).toBe(true)
    expect(lightUsedThisWeek(light, '2026-12-22')).toBe(false)
    expect(dutyStreak(duty, '2026-12-23', light)).toBe(2)
  })
})
