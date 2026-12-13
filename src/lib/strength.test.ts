import { describe, expect, it } from 'vitest'
import { strengthLabel, topicStrength } from './strength'

describe('força do tópico', () => {
  it('junta domínio e memória', () => {
    expect(topicStrength(100, 1)).toBe(100)
    expect(topicStrength(100, 0)).toBe(50)
    expect(topicStrength(60, 1)).toBe(60)
    expect(topicStrength(undefined, undefined)).toBeUndefined()
    expect(topicStrength(undefined, 1)).toBe(50)
  })
  it('rótulos', () => {
    expect(strengthLabel(85)).toBe('Forte')
    expect(strengthLabel(30)).toBe('Muito fraco')
  })
})
