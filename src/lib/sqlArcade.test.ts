import { describe, expect, it } from 'vitest'
import { START_MODS, applyPerk, arcadePrizes, auditPayFor, casoPayFor, casoScore, pistaFound, upgradeProgress, comboMult, deadlineMs, deliveryPoints, drawPerks, sameName, turnoPay } from './sqlArcade'

describe('turno', () => {
  it('combo sobe 0,25 por entrega até ×3', () => {
    expect(comboMult(0)).toBe(1)
    expect(comboMult(4)).toBe(2)
    expect(comboMult(20)).toBe(3)
  })
  it('prazo encurta a cada onda e soma a hora extra', () => {
    expect(deadlineMs(1, 1)).toBe(210_000)
    expect(deadlineMs(1, 2)).toBeLessThan(210_000)
    expect(deadlineMs(2, 1, 45_000)).toBe(345_000)
  })
  it('pontos crescem com peso, nível, combo e gorjeta', () => {
    const a = deliveryPoints({ peso: 1, level: 'facil', combo: 1, leftMs: 0, totalMs: 1 })
    const b = deliveryPoints({ peso: 1, level: 'dificil', combo: 1, leftMs: 0, totalMs: 1 })
    const c = deliveryPoints({ peso: 1, level: 'facil', combo: 1, leftMs: 1, totalMs: 1 })
    expect(b).toBeGreaterThan(a)
    expect(c).toBe(a + 50)
    expect(deliveryPoints({ peso: 1, level: 'facil', combo: 1, leftMs: 0, totalMs: 1, tip: true })).toBe(Math.round(a * 1.3))
    expect(turnoPay(1000)).toBe(200)
  })
  it('cartas: 3 diferentes e vida não passa de 5', () => {
    const d = drawPerks(START_MODS, () => 0.5)
    expect(new Set(d).size).toBe(3)
    let m = START_MODS
    for (let i = 0; i < 4; i++) m = applyPerk(m, 'vida')
    expect(m.lives).toBe(5)
    expect(drawPerks(m)).not.toContain('vida')
    expect(applyPerk(START_MODS, 'tempo').extraMs).toBe(45_000)
  })
})

describe('caso', () => {
  const p = (ms: number, hints = 0, wrong = 0) => ({ ms, hints: Array.from({ length: hints }, (_, i) => i), wrongAccuse: Array(wrong).fill('x') })
  it('nota só pelo tempo (dica e acusação errada somam minutos)', () => {
    expect(casoScore(p(10 * 60_000))).toBe(100)
    expect(casoScore(p(45 * 60_000))).toBe(40)
    expect(casoScore(p(90 * 60_000))).toBe(40)
    expect(casoScore(p(6 * 60_000, 2))).toBe(100)
    expect(casoScore(p(6 * 60_000, 1, 1))).toBeLessThan(100)
    // pistas que ficaram sem achar descontam 10 cada
    expect(casoScore({ ...p(6 * 60_000), found: [0, 1, 2] }, 5)).toBe(80)
    expect(casoScore({ ...p(6 * 60_000), found: [] }, 5)).toBe(50)
    expect(casoPayFor('medio', 100)).toBe(360)
  })
  it('pista aparece com qualquer ordem e colunas a mais', () => {
    const exp = [['Ana', '2026-03-12'], ['Rui', '2026-03-12']]
    expect(pistaFound(exp, { columns: ['a', 'b', 'c'], rows: [['rui', '2026-03-12', 5], ['ANA', '2026-03-12', 7]] })).toBe(true)
    expect(pistaFound(exp, { columns: ['a'], rows: [['Ana']] })).toBe(false)
    const dump = Array.from({ length: 40 }, (_, i) => [i === 0 ? 'Ana' : i === 1 ? 'Rui' : 'x', '2026-03-12'])
    expect(pistaFound(exp, { columns: ['a', 'b'], rows: dump })).toBe(false)
  })
  it('nome do suspeito sem acento e caixa', () => {
    expect(sameName('João Silva', 'joao silva')).toBe(true)
  })
  it('contagem não aparece por acaso numa tabela de ids', () => {
    expect(pistaFound([[3]], { columns: ['id'], rows: [[1], [2], [3], [4]] })).toBe(false)
    expect(pistaFound([[3]], { columns: ['total'], rows: [[3]] })).toBe(true)
  })
  it('progresso antigo vira o novo', () => {
    expect(upgradeProgress({ solved: [0, 1], notes: 'a' } as never)).toMatchObject({ found: [0, 1], hints: [], ms: 0 })
  })
})
describe('auditoria e carteira', () => {
  it('paga o prêmio com 4 acertos, senão por acerto', () => {
    expect(auditPayFor('facil', 4, 5)).toBe(300)
    expect(auditPayFor('facil', 3, 5)).toBe(120)
    expect(auditPayFor('dificil', 5, 5)).toBe(660)
  })
  it('só a melhor auditoria da semana paga', () => {
    const p = arcadePrizes(
      [{ at: 1, day: 'd', level: 'facil', points: 500, deliveries: 3, bestCombo: 3, pay: 100, empresa: 'x' }],
      [{ at: 2, day: 'd', level: 'medio', titulo: 't', solved: false, score: 0, pay: 0 }],
      [
        { at: 3, week: 'w', level: 'facil', hits: 2, total: 5, won: false, pay: 80 },
        { at: 4, week: 'w', level: 'facil', hits: 5, total: 5, won: true, pay: 300 },
      ],
    )
    expect(p.map((x) => [x.kind, x.amount])).toEqual([
      ['turno', 100],
      ['auditoria', 300],
    ])
  })
})
