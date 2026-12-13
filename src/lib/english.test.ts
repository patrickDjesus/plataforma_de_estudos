import { describe, expect, it } from 'vitest'
import { addToDay, flattenDay, cefrOf, cefrIndex, englishDone, englishMaestria, hoursTo, localCheck, monthsAtPace, nextLevel, normalizeEn, phraseRating, placementLevel, pullLevel, similarity, speakTheme, wpmOf } from './english'

describe('conferência local', () => {
  it('abre contrações e tira pontuação', () => {
    expect(normalizeEn("I'm gonna, CAN'T stop!")).toBe('i am going to can not stop')
    expect(normalizeEn("It's what's next")).toBe('it is what is next')
  })
  it('mesma frase com contração é igual', () => {
    expect(similarity("I've been trying to improve my English", 'I have been trying to improve my english.')).toBe(1)
  })
  it('decide sozinho os casos claros e pergunta à IA no meio', () => {
    const acc = ['I should have asked for help before the deadline.']
    expect(localCheck('i should have asked for help before the deadline', acc)).toBe('ok')
    expect(localCheck('I like pizza', acc)).toBe('errou')
    expect(localCheck('I should asked help before deadline', acc)).toBe('duvida')
    expect(localCheck('   ', acc)).toBe('errou')
  })
})

describe('nível', () => {
  it('anda com o desempenho e fica entre A1 e C1', () => {
    expect(nextLevel(2.5, ['ok', 'ok', 'ok'])).toBeCloseTo(2.65)
    expect(nextLevel(2.5, ['travou', 'errou'])).toBeCloseTo(2.41)
    expect(nextLevel(1, ['travou'])).toBe(1)
    expect(nextLevel(5.9, ['ok', 'ok'])).toBe(5.95)
    expect(cefrOf(2.99)).toBe('A2')
    expect(cefrOf(3)).toBe('B1')
    expect(cefrIndex('b2')).toBe(4)
    expect(cefrIndex('xx')).toBeNull()
  })
  it('a fala puxa um pouco para o nível ouvido', () => {
    expect(pullLevel(2, 4)).toBeCloseTo(2.25)
    expect(pullLevel(2, null)).toBe(2)
  })
  it('nivelamento junta leitura, tradução e fala', () => {
    expect(cefrOf(placementLevel([0, 0, 0], [0, 0, 0, 0, 0, 0], 1))).toBe('A1')
    expect(cefrOf(placementLevel([2, 1, 0], [2, 2, 1, 0, 0, 0], 2))).toBe('A2')
    expect(cefrOf(placementLevel([2, 2, 2], [2, 2, 2, 2, 2, 1], 4))).toBe('B2')
    expect(placementLevel([2, 2, 2], [2, 2, 2, 2, 2, 2], 5)).toBeLessThanOrEqual(5.6)
  })
})

describe('treino e progresso', () => {
  it('o treino do dia conta com 1 rodada ou 10 min praticando', () => {
    expect(englishDone([{ kind: 'treino', items: 1, seconds: 500 }])).toBe(true)
    expect(englishDone([{ kind: 'fala', seconds: 300 }, { kind: 'ponte', seconds: 320 }])).toBe(true)
    expect(englishDone([{ kind: 'fora', seconds: 3600 }])).toBe(false)
  })
  it('maestria do inglês tem teto por dia', () => {
    expect(englishMaestria([{ kind: 'treino', items: 1 }, { kind: 'traducao', correct: 4 }, { kind: 'fala', items: 1 }])).toBe(11)
    expect(englishMaestria([{ kind: 'treino', items: 3 }, { kind: 'traducao', correct: 40 }])).toBe(40)
  })
  it('frase do banco: rápido e certo é fácil', () => {
    expect(phraseRating('ok', 5)).toBe('facil')
    expect(phraseRating('ok', 20)).toBe('ok')
    expect(phraseRating('travou', 3)).toBe('dificil')
  })
  it('horas até B2 e meses no ritmo', () => {
    expect(hoursTo(3, 4)).toBe(250)
    expect(hoursTo(4.5, 4)).toBe(0)
    expect(monthsAtPace(250, 1)).toBe(9)
    expect(monthsAtPace(250, 0)).toBeNull()
    expect(wpmOf(90, 60)).toBe(90)
  })
  it('tema da fala do nível', () => {
    expect(typeof speakTheme(3.2, 12)).toBe('string')
    expect(speakTheme(1, 0)).not.toBe(speakTheme(5, 0))
  })
})

describe('registro do dia', () => {
  it('um registro por dia soma cada tipo e o inglês de fora', () => {
    let d = addToDay(undefined, '2026-12-14', 'traducao', { seconds: 30.4, items: 1, correct: 1 })
    d = addToDay(d, '2026-12-14', 'traducao', { seconds: 20, items: 1, stuck: 1 })
    d = addToDay(d, '2026-12-14', 'fora', { seconds: 1800 }, 'serie')
    d = addToDay(d, '2026-12-14', 'fora', { seconds: 900 }, 'serie')
    expect(d.id).toBe('2026-12-14')
    expect(d.k.traducao).toEqual({ seconds: 50, items: 2, correct: 1, stuck: 1 })
    const flat = flattenDay(d)
    expect(flat).toContainEqual({ date: '2026-12-14', kind: 'fora', what: 'serie', seconds: 2700 })
    expect(flat.find((l) => l.kind === 'traducao')?.items).toBe(2)
  })
})
