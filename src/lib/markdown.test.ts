import { describe, expect, it } from 'vitest'
import { markdownToHtml } from './markdown'
import { inlineDisplay } from '../components/MathText'

describe('markdownToHtml', () => {
  it('converte títulos, listas e ênfases', () => {
    expect(markdownToHtml('# Título\nTexto **forte** e *leve*.\n- a\n- b\n1. um')).toBe(
      '<h1>Título</h1><p>Texto <strong>forte</strong> e <em>leve</em>.</p><ul><li><p>a</p></li><li><p>b</p></li></ul><ol><li><p>um</p></li></ol>',
    )
  })
  it('escapa HTML', () => {
    expect(markdownToHtml('<script>x</script>')).toBe('<p>&lt;script&gt;x&lt;/script&gt;</p>')
  })
})

describe('fórmula em bloco no meio da frase', () => {
  it('vira fórmula na linha', () => {
    expect(inlineDisplay('Calcule a razão $$\\frac{P_2}{P_1}$$.')).toBe('Calcule a razão $\\displaystyle \\frac{P_2}{P_1}$.')
    expect(inlineDisplay('x \\[a+b\\] y')).toBe('x $\\displaystyle a+b$ y')
    expect(inlineDisplay('sem $x$ nada')).toBe('sem $x$ nada')
  })
})
