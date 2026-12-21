import { describe, expect, it } from 'vitest'
import { MAESTRIA, maestriaGains, maestriaOf, placementTier, placementWait, subjectStrength, type MaestriaInput } from './maestria'

const empty: MaestriaInput = { blocks: [], sessions: [], practice: [], reviews: [], cards: [], recalls: [], errors: [], challenges: [], deliveries: [] }

describe('maestria', () => {
  it('marcar o bloco dá pouco; acertar e fechar o dia dá mais', () => {
    const g = maestriaGains({ ...empty, blocks: [{ subjectId: 's', date: '2026-12-10', done: true, kind: 'study' }], practice: [{ subjectId: 's', date: '2026-12-10', done: 60, correct: 50 }] }, '2026-12-13')
    const by = Object.fromEntries(g.map((x) => [x.kind, x.pts]))
    expect(by.bloco).toBe(3)
    expect(by.dia).toBe(5)
    expect(by.acertos).toBe(40) // teto por dia
  })

  it('a força segura o nível do Ouro para cima', () => {
    const gains = [{ subjectId: 's', date: '2026-12-01', kind: 'acertos' as const, pts: 600 }]
    expect(maestriaOf(gains, 10).tier).toBe(1)
    expect(maestriaOf(gains, 10).heldByStrength).toBe(true)
    expect(maestriaOf(gains, 50).tier).toBe(3)
    expect(MAESTRIA[maestriaOf(gains, null).tier].name).toBe('Diamante')
  })

  it('a prova põe a matéria direto no nível e nunca baixa', () => {
    const at = new Date(2026, 11, 10).getTime()
    const s = maestriaOf([{ subjectId: 's', date: '2026-12-11', kind: 'bloco', pts: 30 }], 0, { tier: 2, at, score: [3, 2, 1, 0] })
    expect(s.tier).toBe(2)
    expect(s.points).toBe(MAESTRIA[2].min + 30)
    expect(maestriaOf([], 70, { tier: 9, at, score: [] }).tier).toBe(4)
    expect(maestriaOf([], 0, { tier: 9, at, score: [] }).tier).toBe(2) // força 0: a prova vale até Ouro
  })

  it('nivelamento para no primeiro nível que falhar', () => {
    expect(placementTier([3, 2, 1, 3])).toBe(2)
    expect(placementTier([1, 3, 3, 3])).toBe(0)
    expect(placementTier([2, 2, 3, 3])).toBe(4)
    expect(placementWait({ tier: 1, at: 0, score: [] }, 2 * 86400000)).toBe(5)
  })

  it('força média conta tópico não estudado como 0', () => {
    expect(subjectStrength([80, undefined, 40])).toBe(40)
    expect(subjectStrength([])).toBe(null)
  })
})

describe('nivelamento limitado pela força', () => {
  it('Esmeralda com força 16 vale só Ouro, e libera quando a força sobe', async () => {
    const { maestriaOf, placementTier } = await import('./maestria')
    const pl = { tier: 4, at: Date.UTC(2026, 11, 1), score: [3, 3, 4, 4] }
    expect(maestriaOf([], 16, pl).tier).toBe(2)
    expect(maestriaOf([], 16, pl).proved).toBe(4)
    expect(maestriaOf([], 62, pl).tier).toBe(4)
    // degraus altos pedem 3 de 4
    expect(placementTier([2, 2, 2, 2])).toBe(2)
    expect(placementTier([2, 2, 3, 3])).toBe(4)
  })
})
