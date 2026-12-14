import { describe, expect, it } from 'vitest'
import { REQS, SQL_GRADE_SINCE, careerMarks, computeCareer, deliveryScore } from './career'
import type { CareerExam, CareerMark, OfficeProject, SqlProject } from '../db/types'

const DAY = 86_400_000
const T0 = new Date(2026, 0, 5, 10).getTime()
const TOPICS = ['Listas', 'Textos', 'Dicionários', 'Recursão', 'Algoritmos', 'Ordenar e buscar', 'Dados (tabelas)', 'Classes e objetos', 'Erros (try/except)', 'Pipeline', 'Debug: ache o erro']

/** n entregas no cargo, espalhadas em `days` dias e `topics` temas. */
const marks = (role: string, n: number, score = 9, days = 30, topics = 10, from = T0): CareerMark[] =>
  Array.from({ length: n }, (_, i) => ({ role, score, at: from + (i % days) * DAY + i * 1000, topic: TOPICS[i % topics] }))
const exam = (role: string, next: string, at: number, passed: boolean): CareerExam => ({ id: String(at), track: 'codigo', role, next, at, solved: passed ? 3 : 1, total: 3, seconds: 600, passed })
const proj = (role: string, n: number, at = T0) => Array.from({ length: n }, (_, i) => ({ role, at: at + i }))

describe('carreira', () => {
  it('começa como Estagiário com tudo por fazer', () => {
    const c = computeCareer([])
    expect(c.role).toBe('Estagiário')
    expect(c.next).toBe('Júnior')
    expect(c.ready).toBe(false)
    expect(c.reqs.map((r) => r.need)).toEqual([REQS[0].entregas, REQS[0].media, REQS[0].dias, REQS[0].temas, REQS[0].projetos])
  })

  it('8 entregas boas não bastam mais', () => {
    const c = computeCareer(marks('Estagiário', 8), proj('Estagiário', 1), [exam('Estagiário', 'Júnior', T0 + 60 * DAY, true)])
    expect(c.role).toBe('Estagiário')
    expect(c.ready).toBe(false)
  })

  it('com tudo batido libera a prova, mas só sobe passando nela', () => {
    const m = marks('Estagiário', 25)
    const ready = computeCareer(m, proj('Estagiário', 1))
    expect(ready.ready).toBe(true)
    expect(ready.role).toBe('Estagiário')
    const up = computeCareer(m, proj('Estagiário', 1), [exam('Estagiário', 'Júnior', T0 + 60 * DAY, true)])
    expect(up.role).toBe('Júnior')
    expect(up.promotions).toHaveLength(1)
    expect(up.reqs[0].have).toBe(0)
  })

  it('poucos dias, poucos temas ou sem projeto travam', () => {
    expect(computeCareer(marks('Estagiário', 25, 9, 3), proj('Estagiário', 1)).ready).toBe(false)
    expect(computeCareer(marks('Estagiário', 25, 9, 30, 2), proj('Estagiário', 1)).ready).toBe(false)
    expect(computeCareer(marks('Estagiário', 25), []).ready).toBe(false)
  })

  it('média abaixo da exigida trava, e ver a solução entra como zero', () => {
    expect(computeCareer(marks('Estagiário', 25, 7.5), proj('Estagiário', 1)).ready).toBe(false)
    const zeros: CareerMark[] = [0, 1, 2].map((i) => ({ role: 'Estagiário', score: 0, at: T0 + 40 * DAY + i, fail: true }))
    const c = computeCareer([...marks('Estagiário', 25), ...zeros], proj('Estagiário', 1))
    expect(c.reqs.find((r) => r.id === 'media')!.ok).toBe(false)
    expect(c.reqs[0].have).toBe(25)
  })

  it('reprovar na prova dá 3 dias de espera', () => {
    const failAt = T0 + 60 * DAY
    const c = computeCareer(marks('Estagiário', 25), proj('Estagiário', 1), [exam('Estagiário', 'Júnior', failAt, false)], failAt + DAY)
    expect(c.role).toBe('Estagiário')
    expect(c.retryAt).toBe(failAt + 3 * DAY)
    expect(computeCareer(marks('Estagiário', 25), proj('Estagiário', 1), [exam('Estagiário', 'Júnior', failAt, false)], failAt + 4 * DAY).retryAt).toBeNull()
  })

  it('prova passada antes de bater os requisitos não vale', () => {
    const c = computeCareer(marks('Estagiário', 25), proj('Estagiário', 1), [exam('Estagiário', 'Júnior', T0 - DAY, true)])
    expect(c.role).toBe('Estagiário')
  })

  it('chega a Tech Lead e para', () => {
    let at = T0
    const all: CareerMark[] = []
    const ps: { role: string; at: number }[] = []
    const ex: CareerExam[] = []
    ;(['Estagiário', 'Júnior', 'Júnior+', 'Pleno', 'Sênior'] as const).forEach((role, i) => {
      all.push(...marks(role, REQS[i].entregas, 9.5, 50, 12, at))
      ps.push(...proj(role, REQS[i].projetos, at))
      at += 60 * DAY
      ex.push(exam(role, ['Júnior', 'Júnior+', 'Pleno', 'Sênior', 'Tech Lead'][i], at, true))
      at += DAY
    })
    const c = computeCareer(all, ps, ex)
    expect(c.role).toBe('Tech Lead')
    expect(c.next).toBeUndefined()
    expect(c.ready).toBe(false)
  })

  it('nota da entrega é mais dura', () => {
    expect(deliveryScore(0, 0)).toBe(10)
    expect(deliveryScore(1, 0)).toBe(8)
    expect(deliveryScore(1, 1)).toBe(6.5)
    expect(deliveryScore(0, 0, true)).toBe(9)
    expect(deliveryScore(9, 9)).toBe(2)
  })

  it('Empresarial: média usa a nota do projeto e só depois da avaliação; tipo do pedido conta como tema', () => {
    const task = (kind: string, at: number) => ({ id: String(at), kind, done: true, attempts: 1, career: { role: 'Estagiário', score: 10, at } })
    const proj = (grade: number | undefined, at: number) =>
      ({ id: String(at), level: 'Estagiário', tasks: [task('nova', at), task('bug', at + 1), task('testes', at + 2)], ...(grade === undefined ? {} : { finishedAt: at + 3, grade }) }) as unknown as OfficeProject
    const ms = careerMarks('codigo', [], [], [proj(6, T0), proj(undefined, T0 + DAY)], [])
    expect(ms.filter((m) => !m.pending).map((m) => m.score)).toEqual([6, 6, 6])
    const c = computeCareer(ms)
    expect(c.avg).toBe(6)
    expect(c.reqs.find((r) => r.id === 'entregas')!.have).toBe(6)
    expect(c.reqs.find((r) => r.id === 'temas')!.have).toBe(3)
    // No banco o tema vem do comando principal do SQL do pedido, não do tipo
    const sqt = (solution: string, at: number) => ({ kind: 'relatorio', solution, career: { role: 'Estagiário', score: 8, at } })
    const sq = careerMarks('banco', [], [], [], [{ level: 'Estagiário', tasks: [sqt('SELECT COUNT(*) FROM p', T0), sqt('SELECT a FROM p JOIN q ON q.id = p.qid', T0 + 1), sqt('SELECT a FROM p WHERE b > 1', T0 + 2), sqt('SELECT SUM(x) FROM p', T0 + 3)] } as unknown as SqlProject])
    expect(computeCareer(sq).reqs.find((r) => r.id === 'temas')!.have).toBe(3)
  })

  it('Empresarial de banco: nota final vira teto; projeto antigo sem nota vale a entrega', () => {
    const NEW = SQL_GRADE_SINCE + DAY
    const tasks = (at: number) => [{ kind: 'relatorio', career: { role: 'Estagiário', score: 9, at } }]
    const p = (finishedAt: number | undefined, grade?: number) => ({ level: 'Estagiário', tasks: tasks(finishedAt ?? NEW), finishedAt, grade }) as unknown as SqlProject
    expect(careerMarks('banco', [], [], [], [p(NEW, 7)])[0].score).toBe(7)
    expect(careerMarks('banco', [], [], [], [p(NEW)])[0].pending).toBe(true)
    expect(careerMarks('banco', [], [], [], [p(undefined)])[0].pending).toBe(true)
    const old = careerMarks('banco', [], [], [], [p(SQL_GRADE_SINCE - DAY)])[0]
    expect(old.pending).toBeUndefined()
    expect(old.score).toBe(9)
  })
})
