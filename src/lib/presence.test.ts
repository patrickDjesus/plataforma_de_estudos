import { describe, expect, it } from 'vitest'
import { AWAY_MS, IDLE_MS, pauseAt, presenceEndOf } from './presence'

describe('presença', () => {
  const T = 1_000_000
  it('mexendo e na aba: presente', () => {
    expect(presenceEndOf(T + 30_000, T, null)).toBeNull()
  })
  it('1 min sem mexer: para no minuto', () => {
    expect(presenceEndOf(T + IDLE_MS + 5000, T, null)).toBe(T + IDLE_MS)
  })
  it('outra aba: conta 25 s e para', () => {
    expect(presenceEndOf(T + 20_000, T + 10_000, T + 5000)).toBeNull()
    expect(presenceEndOf(T + 40_000, T + 30_000, T + 10_000)).toBe(T + 10_000 + AWAY_MS)
  })
  it('vale o que acontecer primeiro', () => {
    expect(presenceEndOf(T + 120_000, T, T + 50_000)).toBe(T + IDLE_MS)
  })
})

describe('cronômetro pausa sozinho', () => {
  const T = 5_000_000
  it('presente: continua', () => {
    expect(pauseAt(T, T + 60_000, null, T + 56_000)).toBeNull()
  })
  it('pausado à mão: nada a fazer', () => {
    expect(pauseAt(null, T, T - 1000, null)).toBeNull()
  })
  it('navegador fechado: para na última batida', () => {
    expect(pauseAt(T, T + 3_600_000, null, T + 600_000)).toBe(T + 600_000)
  })
  it('saiu antes de começar: não fica negativo', () => {
    expect(pauseAt(T, T + 90_000, T - 10_000, null)).toBe(T)
  })
})
