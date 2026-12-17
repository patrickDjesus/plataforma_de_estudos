import { describe, expect, it } from 'vitest'
import { exHeader, keepPassing, pgPrompt, showVal, splitExercise } from './playground'

const RAW = `Bora praticar laço!
<exercicio>{"titulo":"Soma dos pares","enunciado":"Recebe uma lista e devolve a soma dos números pares.","funcao":"soma_pares","testes":[{"args":[[1,2,3,4]],"esperado":6},{"args":[[]],"esperado":0},{"args":[[5]],"esperado":0}],"dica":"Use %","solucao":"def soma_pares(l):\\n    return sum(x for x in l if x % 2 == 0)"}</exercicio>`

describe('terminal livre', () => {
  it('separa o exercício do texto', () => {
    const { text, ex } = splitExercise(RAW)
    expect(text).toBe('Bora praticar laço!')
    expect(ex?.fn).toBe('soma_pares')
    expect(ex?.tests).toHaveLength(3)
    expect(ex?.tests[0]).toEqual({ args: [[1, 2, 3, 4]], expected: 6 })
    expect(ex?.solution).toContain('def soma_pares')
  })
  it('sem bloco ou bloco quebrado vira só texto', () => {
    expect(splitExercise('Oi').ex).toBeUndefined()
    expect(splitExercise('Oi <exercicio>{quebrado</exercicio>').text).toBe('Oi')
    expect(splitExercise('<exercicio>{"funcao":"x y","testes":[{"args":[1],"esperado":1}]}</exercicio>').ex).toBeUndefined()
  })
  it('tira testes em que a solução da Mendi errou', () => {
    const ex = splitExercise(RAW).ex!
    const k = keepPassing(ex, [{ ok: true }, { ok: false }, { ok: true }])
    expect(k.tests).toHaveLength(2)
    expect(k.checked).toBe(true)
    expect(keepPassing(ex, [{ ok: true }, { ok: false }, { ok: false }]).checked).toBe(false)
    expect(keepPassing(ex, null).checked).toBe(false)
  })
  it('mostra valores do jeito do Python', () => {
    expect(showVal([true, null], 'python')).toBe('[True,None]')
    expect(showVal([true, null], 'javascript')).toBe('[true,null]')
  })
  it('cabeçalho do exercício é comentário', () => {
    const h = exHeader(splitExercise(RAW).ex!, 'python')
    expect(h.split('\n').filter(Boolean).every((l) => l.startsWith('#'))).toBe(true)
    expect(h).toContain('soma_pares([1,2,3,4]) → 6')
  })
  it('prompt leva código, saída e conversa', () => {
    const p = pgPrompt({ lang: 'python', role: 'Júnior', code: 'print(1)', output: '1', history: [{ role: 'user', text: 'oi' }], ask: 'me ensina for' })
    expect(p).toContain('  1| print(1)')
    expect(p).toContain('Última saída')
    expect(p).toContain('Aluno: oi')
    expect(p).toContain('<exercicio>')
  })
})
