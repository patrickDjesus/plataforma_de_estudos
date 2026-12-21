import { describe, expect, it } from 'vitest'
import { splitSqlExercise, sqlExHeader } from './sqlPlayground'

describe('Mendi do Terminal livre do Banco', () => {
  it('tira o exercício do texto', () => {
    const raw = 'Bora!\n<exercicio>{"titulo":"Caros","enunciado":"Liste os produtos acima de 10. Ordene por preço.","montagem":"CREATE TABLE IF NOT EXISTS ex_p (id INTEGER PRIMARY KEY, nome TEXT, preco REAL); INSERT OR IGNORE INTO ex_p VALUES (1,\'a\',5),(2,\'b\',20);","solucao":"SELECT nome FROM ex_p WHERE preco > 10 ORDER BY preco","dica":"WHERE"}</exercicio>'
    const r = splitSqlExercise(raw)
    expect(r.text).toBe('Bora!')
    expect(r.ex?.title).toBe('Caros')
    expect(sqlExHeader(r.ex!)).toContain('-- Ordene por preço.')
  })
  it('sem exercício ou JSON quebrado: só texto', () => {
    expect(splitSqlExercise('oi').ex).toBeUndefined()
    expect(splitSqlExercise('oi <exercicio>{quebrado</exercicio>').text).toBe('oi')
  })
})
