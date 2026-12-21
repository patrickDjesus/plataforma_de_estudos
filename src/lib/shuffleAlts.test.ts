import { describe, expect, it } from 'vitest'
import { relabel, shuffleAlts } from './shuffleAlts'

const q = () => ({
  alternativas: ['certa', 'b', 'c', 'd', 'e'],
  correta: 0,
  erros: ['', 'eb', 'ec', 'ed', 'ee'],
  gabarito: 'A) certa',
  resolucao: '1. Por isso a letra A.\n2. A alternativa B extrapola.',
})

describe('shuffleAlts', () => {
  it('mantém a certa e os erros juntos e troca as letras citadas', () => {
    for (let s = 0; s < 30; s++) {
      const r = shuffleAlts(q())
      expect(r.alternativas[r.correta!]).toBe('certa')
      expect(r.erros![r.correta!]).toBe('')
      r.alternativas.forEach((a, i) => a !== 'certa' && expect(r.erros![i]).toBe('e' + a))
      expect(r.gabarito).toBe(`${'ABCDE'[r.correta!]}) certa`)
      expect(r.resolucao).toContain(`letra ${'ABCDE'[r.correta!]}.`)
      expect(r.resolucao).toContain(`alternativa ${'ABCDE'[r.alternativas.indexOf('b')]} extrapola`)
    }
  })
  it('espalha a certa pelas 5 letras', () => {
    const seen = new Set<number>()
    for (let s = 0; s < 200; s++) seen.add(shuffleAlts(q()).correta!)
    expect(seen.size).toBe(5)
  })
  it('não embaralha quando a alternativa depende da posição', () => {
    const x = { ...q(), alternativas: ['a', 'b', 'c', 'd', 'Todas as anteriores'] }
    expect(shuffleAlts(x)).toBe(x)
  })
  it('relabel não mexe em palavras', () => {
    expect(relabel('A água ferve. Ele: Alternativa C.', [2, 0, 1, 3, 4])).toBe('A água ferve. Ele: Alternativa B.')
  })
})
