import { describe, expect, it } from 'vitest'
import { inPlan, plannedSubjects, splitStudy } from './studyPlan'
import { mergeTopics } from '../db/activity'

const day = '2026-12-14'
const at = new Date(`${day}T10:00:00`).getTime()
const blocks = [
  { date: day, kind: 'study' as const, subjectId: 'eng' },
  { date: day, kind: 'revisao' as const, subjectId: 'calc' },
  { date: '2026-12-15', kind: 'study' as const, subjectId: 'port' },
  { date: day, kind: 'compromisso' as const, subjectId: 'port' },
]

describe('estudo do plano × extra', () => {
  it('só matérias com bloco de estudo ou revisão no dia contam', () => {
    expect([...plannedSubjects(blocks, day)].sort()).toEqual(['calc', 'eng'])
    const p = plannedSubjects(blocks, day)
    expect(inPlan({ subjectId: 'eng' }, p)).toBe(true)
    expect(inPlan({ subjectId: 'port' }, p)).toBe(false)
    expect(inPlan({ subjectId: 'port', blockId: 'b1' }, p)).toBe(true)
    expect(inPlan({}, p)).toBe(true)
  })
  it('separa o tempo e junta o extra por matéria com fontes e assuntos', () => {
    const r = splitStudy(
      [
        { subjectId: 'eng', seconds: 600, startedAt: at, source: 'rush' },
        { subjectId: 'port', seconds: 3240, startedAt: at, source: 'rush', topics: ['Crase', 'Regência'] },
        { subjectId: 'port', seconds: 60, startedAt: at + 1000, source: 'simulado', topics: ['Crase'] },
        { seconds: 300, startedAt: at, source: 'recuperacao' },
      ],
      blocks,
    )
    expect(r.plan).toBe(900)
    expect(r.extra).toBe(3300)
    expect(r.extras).toEqual([{ day, subjectId: 'port', seconds: 3300, sources: ['rush', 'simulado'], topics: ['Crase', 'Regência'] }])
  })
  it('assuntos da sessão: sem repetir, os mais recentes no fim, no máximo 8', () => {
    expect(mergeTopics(['a', 'b'], ['a', ' c '])).toEqual(['b', 'a', 'c'])
    expect(mergeTopics([], 'abcdefghij'.split(''))).toHaveLength(8)
  })
})
