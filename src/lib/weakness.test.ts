import { describe, expect, it } from 'vitest'
import { weakTopics } from './weakness'

describe('weakTopics', () => {
  it('aponta os temas com mais tropeços, ignorando os que você acerta de primeira', () => {
    const w = weakTopics([
      { topic: 'JOIN', solved: true, attempts: 3 },
      { topic: 'JOIN', solved: false, attempts: 2 },
      { topic: 'GROUP BY e HAVING', solved: true, attempts: 2 },
      { topic: 'SELECT e WHERE', solved: true, attempts: 1 },
      { topic: 'Qualquer', solved: false, attempts: 5 },
    ])
    expect(w.map((x) => x.topic)).toEqual(['JOIN', 'GROUP BY e HAVING'])
  })
})
