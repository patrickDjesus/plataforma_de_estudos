import { describe, expect, it } from 'vitest'
import type { CodeChallenge, Note, SqlChallenge } from '../db/types'
import { collectRecent, itemScore, nextMark, parseRecentQs, recentQueue, type RecentMarks } from './recent'

const NOW = new Date('2026-12-15T15:00:00').getTime()
const DAY = 86_400_000
const words = 'a fotossíntese transforma luz em energia química usando clorofila água e gás carbônico liberando oxigênio no processo todo'
const note = (id: string, at: number): Note => ({ id, title: id, subjectId: 's', content: `<p>${words}</p>`, updatedAt: at })
const code = (id: string, at?: number): CodeChallenge => ({ id, createdAt: 0, lang: 'python', level: 'x', title: id, statement: 'some', examples: [], code: 'def f(): pass', solved: !!at, attempts: 1, solvedAt: at }) as CodeChallenge
const sql = (id: string, at: number): SqlChallenge => ({ id, createdAt: 0, level: 'x', topic: 'JOIN', title: id, statement: 'x', kind: 'consulta', setup: '', solution: '', code: 'SELECT 1', solved: true, solvedAt: at, attempts: 1 })
const data = (o: Partial<Parameters<typeof collectRecent>[0]>) => ({ notes: [], code: [], sql: [], sqlProjects: [], projects: [], ...o })

describe('collectRecent', () => {
  it('pega só o da semana, sem hoje', () => {
    const d = data({ notes: [note('hoje', NOW - 1000), note('ontem', NOW - DAY), note('velha', NOW - 10 * DAY)], code: [code('c', NOW - 2 * DAY), code('aberto')], sql: [sql('q', NOW - 3 * DAY)] })
    expect(collectRecent(d, NOW).map((i) => i.title).sort()).toEqual(['c', 'ontem', 'q'])
  })
})

describe('recentQueue', () => {
  const d = data({ notes: [note('ontem', NOW - DAY), note('semana', NOW - 4 * DAY)], code: [code('c', NOW - 3 * DAY)] })
  it('ontem primeiro', () => {
    expect(recentQueue(collectRecent(d, NOW), {}, NOW)[0].title).toBe('ontem')
  })
  it('revisado bem some até o intervalo; firme não volta', () => {
    const marks: RecentMarks = { 'nota:ontem': nextMark(undefined, 10, NOW - DAY / 2) }
    expect(recentQueue(collectRecent(d, NOW), marks, NOW).map((i) => i.title)).not.toContain('ontem')
    const m2 = nextMark(marks['nota:ontem'], 9, NOW)
    expect(m2.fim).toBe(true)
  })
  it('mal revisado volta mesmo depois da semana', () => {
    const old = data({ code: [code('antigo', NOW - 12 * DAY)] })
    const marks: RecentMarks = { 'codigo:antigo': nextMark(undefined, 2, NOW - 2 * DAY) }
    expect(recentQueue(collectRecent(old, NOW), marks, NOW, collectRecent(old, NOW, 60)).map((i) => i.title)).toEqual(['antigo'])
  })
})

describe('parseRecentQs / itemScore', () => {
  const items = collectRecent(data({ code: [code('c', NOW - DAY)] }), NOW)
  it('descarta pergunta quebrada e dá nota', () => {
    const qs = parseRecentQs(
      { perguntas: [{ item: 'codigo:c', q: 'Complete', opcoes: ['a', 'b', 'c', 'd'], certa: 1 }, { item: 'codigo:c', q: 'x', opcoes: ['a', 'b'], certa: 5 }, { item: 'outro', q: 'y', opcoes: ['a', 'b'], certa: 0 }, { item: 'codigo:c', q: 'Retorna?', opcoes: ['1', '2', '3', '4'], certa: 0 }] },
      items,
    )
    expect(qs).toHaveLength(2)
    expect(itemScore(qs, { 0: qs[0].certa, 1: (qs[1].certa + 1) % 4 }, 'codigo:c')).toBe(5)
  })
})

describe('looksLikeCode', () => {
  it('só código vai em fonte de código', async () => {
    const { looksLikeCode } = await import('./recent')
    expect(looksLikeCode('SELECT nome FROM clientes')).toBe(true)
    expect(looksLikeCode('total = soma(lista)')).toBe(true)
    expect(looksLikeCode('len(itens)')).toBe(true)
    expect(looksLikeCode('Usar a média (soma dividida pelo total)')).toBe(false)
    expect(looksLikeCode('Porque o valor = 0 não entra na conta final')).toBe(false)
    expect(looksLikeCode('A função (ou método) está errada')).toBe(false)
  })
})
