import { describe, expect, it } from 'vitest'
import type { SqlProject } from '../db/types'
import { HEAT, codeHeatRules, heatOf, heatPay, shownCriteria, slowFactor, sqlHeatRules } from './heat'
import { taskPay, walletEarnings } from './wallet'

describe('heat', () => {
  it('5 níveis, bônus de 0 a 100%', () => {
    expect(HEAT.map((h) => h.bonus)).toEqual([0, 0.2, 0.45, 0.7, 1])
    expect(heatOf(undefined).lv).toBe(1)
    expect(heatOf(9).lv).toBe(5)
    expect(heatPay(100, 3)).toBe(145)
    expect(heatPay(100, 5)).toBe(200)
  })
  it('Normal não muda o prompt; os outros têm a trava de nível', () => {
    expect(sqlHeatRules(1)).toBe('')
    expect(codeHeatRules(1)).toBe('')
    for (const lv of [2, 3, 4, 5]) {
      expect(sqlHeatRules(lv)).toContain('TRAVA DE NÍVEL')
      expect(codeHeatRules(lv)).toContain('TRAVA DE NÍVEL')
    }
  })
  it('critérios escondidos crescem com o caos', () => {
    expect([1, 2, 3, 4, 5].map((h) => shownCriteria(4, h))).toEqual([4, 4, 3, 2, 0])
  })
  it('salário do Empresarial sobe com a dificuldade', () => {
    const proj = (heat?: number): SqlProject => ({ id: 'p', createdAt: 0, level: 'Júnior', company: 'X', sector: '', pitch: '', manager: { name: 'A', role: 'B' }, setup: '', current: 1, heat, tasks: [{ id: 't', title: 't', kind: 'relatorio', message: '', answer: 'consulta', solution: '', code: '', done: true, attempts: 1, log: [], career: { role: 'Júnior', score: 10, at: 1 } }] })
    const sum = (h?: number) => walletEarnings([], [], [], [proj(h)], []).reduce((a, e) => a + e.amount, 0)
    expect(sum()).toBe(110)
    expect(sum(5)).toBe(220)
  })
})

describe('demora no pedido', () => {
  it('até 20 min paga tudo, 1 h paga metade, nunca menos', () => {
    expect(slowFactor(undefined)).toBe(1)
    expect(slowFactor(20 * 60_000)).toBe(1)
    expect(slowFactor(40 * 60_000)).toBeCloseTo(0.75)
    expect(slowFactor(60 * 60_000)).toBe(0.5)
    expect(slowFactor(5 * 3600_000)).toBe(0.5)
  })
  it('salário do pedido corta pela demora, depois do bônus', () => {
    expect(taskPay('Júnior', 10, 5, 60 * 60_000)).toBe(110)
    expect(taskPay('Júnior', 10, 5)).toBe(220)
  })
})
