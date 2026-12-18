import { describe, expect, it } from 'vitest'
import { START_MODS, applyPerk, arcadePrizes, auditPayFor, canAccuse, casoPayFor, casoScore, comboMult, deadlineMs, deliveryPoints, drawPerks, sameName, turnoPay } from './sqlArcade'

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
  it('nota cai com erro, dica e acusação errada', () => {
    expect(casoScore({ solved: [], errors: 0, hints: 0, wrongAccuse: [], notes: '' })).toBe(100)
    expect(casoScore({ solved: [], errors: 2, hints: 1, wrongAccuse: ['x'], notes: '' })).toBe(34)
    expect(casoScore({ solved: [], errors: 20, hints: 0, wrongAccuse: [], notes: '' })).toBe(10)
    expect(casoPayFor('medio', 100)).toBe(360)
  })
  it('acusar só depois da 3ª pista', () => {
    const c = { pistas: [1, 2, 3, 4, 5] }
    expect(canAccuse(c, { solved: [0, 1], errors: 0, hints: 0, wrongAccuse: [], notes: '' })).toBe(false)
    expect(canAccuse(c, { solved: [0, 1, 2], errors: 0, hints: 0, wrongAccuse: [], notes: '' })).toBe(true)
  })
  it('nome do culpado sem acento e caixa', () => {
    expect(sameName('João  Melo', 'joao melo')).toBe(true)
    expect(sameName('Ana', 'Anabela')).toBe(false)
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
