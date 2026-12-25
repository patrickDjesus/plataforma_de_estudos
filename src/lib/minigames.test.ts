import { describe, expect, it } from 'vitest'
import { NONE, RULES, addRecord, bossDeck, buildOf, comboMult, deck, fill, hunts, judgeOf, optsOf, rng, sameWords, tagOf } from './minigames'
import { gameMarks } from '../components/EnglishGames'

describe('minijogos', () => {
  it('banco: toda frase tem 1 lacuna e a resposta está nas opções', () => {
    for (const r of RULES)
      for (const it of r.items) {
        expect(it.s.split('___').length, it.s).toBe(2)
        expect(optsOf(r, it), it.s).toContain(it.a)
        expect(r.groups[it.g], `${r.id} ${it.g}`).toBeTruthy()
      }
  })
  it('sem preposição some com o espaço', () => {
    expect(fill('See you ___ next Monday.', NONE)).toBe('See you next Monday.')
    expect(fill("I can't sleep ___ night.", 'at')).toBe("I can't sleep at night.")
  })
  it('toda regra tem exceção para a Caça e o Chefão', () => {
    for (const r of RULES) {
      expect(hunts([r], 6, rng(3)).length, r.id).toBeGreaterThan(0)
      const b = bossDeck(r, rng(5))
      expect(b).toHaveLength(10)
      expect(b.slice(-3).every((p) => p.it.why), r.id).toBe(true)
    }
  })
  it('caça: 3 seguem a regra e 1 foge', () => {
    for (const h of hunts(RULES, 40, rng(9))) {
      expect(h.cards).toHaveLength(4)
      expect(h.cards.filter((c) => tagOf(c) === h.tag)).toHaveLength(3)
      expect(tagOf(h.cards[h.odd])).not.toBe(h.tag)
    }
  })
  it('certo ou errado mostra a frase certa ou com outra opção', () => {
    const r = RULES[0]
    const rand = rng(11)
    for (let k = 0; k < 20; k++) {
      const j = judgeOf({ r, it: r.items[k % r.items.length] }, rand)
      expect(j.shown === fill(j.it.s, j.it.a)).toBe(j.right)
    }
  })
  it('monte a frase tem a frase certa + 1 peça a mais', () => {
    const r = RULES.find((x) => x.id === 'a-an')!
    const b = buildOf({ r, it: r.items[0] }, rng(2))
    expect(b.pieces).toHaveLength(b.target.length + 1)
    expect(sameWords(b.pieces.map((p) => p.w).filter((w) => w !== 'an'), b.target)).toBe(false)
  })
  it('leva não repete a mesma frase colada e cobre várias regras', () => {
    const d = deck(RULES, 40, null, rng(4))
    expect(d).toHaveLength(40)
    for (let k = 1; k < d.length; k++) expect(d[k].it).not.toBe(d[k - 1].it)
    expect(new Set(d.map((p) => p.r.id)).size).toBeGreaterThan(3)
  })
  it('combo e recorde', () => {
    expect([0, 3, 6, 10].map(comboMult)).toEqual([1, 2, 3, 4])
    const a = addRecord(null, 'encaixa', 120, '2026-12-25')
    expect(a.isBest).toBe(true)
    const b = addRecord(a.rec, 'encaixa', 90, '2026-12-26', 'a-an')
    expect(b.isBest).toBe(false)
    expect(b.rec.best.encaixa).toBe(120)
    expect(b.rec.boss['a-an']).toBe('2026-12-26')
  })
  it('ficha: no máximo 3 erros e 3 acertos por regra', () => {
    const r = RULES[0]
    const res = Array.from({ length: 10 }, (_, k) => ({ p: { r, it: r.items[k] }, ok: k % 2 === 0, picked: 'on' }))
    const m = gameMarks(res)
    expect(m.filter((x) => !x.ok)).toHaveLength(3)
    expect(m.filter((x) => x.ok)).toHaveLength(3)
    expect(m[0].k).toBe('g:prep-tempo')
  })
  it('banco grande: sem frase repetida, regras com id único e 20+ frases cada', () => {
    expect(new Set(RULES.map((r) => r.id)).size).toBe(RULES.length)
    const seen = new Set<string>()
    for (const r of RULES) {
      expect(r.items.length, r.id).toBeGreaterThanOrEqual(20)
      for (const it of r.items) {
        expect(seen.has(it.s), it.s).toBe(false)
        seen.add(it.s)
      }
    }
    expect(seen.size).toBeGreaterThan(450)
  })
})
