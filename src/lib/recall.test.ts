import { describe, expect, it } from 'vitest'
import { localRecallScore, noteText, recallDue, recallQueue, wordCount } from './recall'
import type { Note } from '../db/types'

const note = (id: string, content: string, extra: Partial<Note> = {}): Note => ({ id, title: id, subjectId: 's', content, updatedAt: 0, ...extra })
const long = '<p>' + 'mitocondria produz energia celular através da respiração aeróbica '.repeat(3) + '</p>'

describe('lembrar do caderno', () => {
  it('tira o HTML', () => {
    expect(noteText('<h2>Célula</h2><p>A <b>mitocôndria</b> &amp; o núcleo</p>')).toBe('Célula\nA mitocôndria & o núcleo')
    expect(wordCount('a b  c\nd')).toBe(4)
  })
  it('nota vazia não entra; nunca lembrada vem primeiro', () => {
    const now = 100 * 86_400_000
    const q = recallQueue([note('vazia', '<p>oi</p>'), note('feita', long, { recalls: [{ at: 0, score: 3 }] }), note('nova', long)], now)
    expect(q.map((n) => n.id)).toEqual(['nova', 'feita'])
  })
  it('nota boa só volta depois de 7 dias', () => {
    const n = note('a', long, { recalls: [{ at: 0, score: 9 }] })
    expect(recallDue(n, 6 * 86_400_000)).toBe(false)
    expect(recallDue(n, 7 * 86_400_000)).toBe(true)
  })
  it('nota sem IA conta palavras importantes', () => {
    const t = noteText(long)
    expect(localRecallScore(t, '')).toBe(0)
    expect(localRecallScore(t, 'a mitocondria produz energia na respiracao aerobica celular')).toBeGreaterThan(8)
  })
})
