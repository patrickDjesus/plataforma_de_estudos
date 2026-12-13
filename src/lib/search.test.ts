import { describe, expect, it } from 'vitest'
import { fold, search, type SearchDoc } from './search'

const docs: SearchDoc[] = [
  { kind: 'topico', id: '1', title: 'Equações do 2º grau', sub: 'Matemática', to: '/' },
  { kind: 'nota', id: '2', title: 'Revolução Francesa', body: 'A queda da Bastilha em 1789 marcou o início.', to: '/' },
  { kind: 'erro', id: '3', title: 'Qual a fórmula de Bhaskara?', to: '/' },
  { kind: 'materia', id: '4', title: 'Matemática', to: '/' },
]

describe('busca geral', () => {
  it('ignora acento e maiúscula', () => {
    expect(fold('Equações')).toBe('equacoes')
    expect(search(docs, 'equacoes')[0].id).toBe('1')
  })
  it('acha no texto da nota e mostra o trecho', () => {
    const [h] = search(docs, 'bastilha')
    expect(h.id).toBe('2')
    expect(h.snippet).toContain('Bastilha')
  })
  it('título pesa mais que texto e todas as palavras precisam aparecer', () => {
    expect(search(docs, 'mat')[0].id).toBe('4')
    expect(search(docs, 'bastilha xyz')).toHaveLength(0)
  })
})
