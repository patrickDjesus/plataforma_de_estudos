import { describe, expect, it } from 'vitest'
import { AIError, noteText, withRetry } from './ai'

describe('noteText', () => {
  it('converte o HTML do editor em texto com quebras de linha', () => {
    expect(noteText('<h1>Leis de Newton</h1><p>1ª lei: <strong>inércia</strong></p><ul><li>A</li><li>B</li></ul>')).toBe('Leis de Newton\n1ª lei: inércia\nA\nB')
  })
  it('limita o tamanho', () => {
    expect(noteText('<p>' + 'a'.repeat(50) + '</p>', 10)).toBe('aaaaaaaaaa\n[…]')
  })
  it('decodifica entidades', () => {
    expect(noteText('<p>a &amp; b &lt; c</p>')).toBe('a & b < c')
  })
})

describe('withRetry', () => {
  it('tenta de novo em erro passageiro', async () => {
    let n = 0
    const r = await withRetry(async () => {
      if (++n < 3) throw new AIError('upstream_error', 'x')
      return 'ok'
    }, undefined, [1, 1])
    expect(r).toBe('ok')
    expect(n).toBe(3)
  })
  it('não repete erro de permissão', async () => {
    let n = 0
    await expect(
      withRetry(async () => {
        n++
        throw new AIError('not_granted', 'x')
      }, undefined, [1, 1]),
    ).rejects.toThrow()
    expect(n).toBe(1)
  })
})
