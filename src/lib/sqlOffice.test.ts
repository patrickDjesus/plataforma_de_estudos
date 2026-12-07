import { describe, expect, it } from 'vitest'
import { stateBefore } from './sqlOffice'
import { checkSql } from './sqlEngine'
import type { SqlTask } from '../db/types'

const t = (over: Partial<SqlTask>): SqlTask => ({ id: 'x', title: '', kind: 'relatorio', message: '', answer: 'consulta', solution: '', code: '', done: false, attempts: 0, log: [], ...over })

describe('stateBefore', () => {
  it('acumula mudanças e alterações dos pedidos anteriores', async () => {
    const p = {
      setup: "CREATE TABLE p (id INTEGER PRIMARY KEY, nome TEXT, preco REAL); INSERT INTO p VALUES (1,'pão',1),(2,'bolo',10)",
      tasks: [
        t({ answer: 'alteracao', solution: 'UPDATE p SET preco = preco * 2', check: 'SELECT * FROM p ORDER BY id' }),
        t({ patch: "CREATE TABLE v (pid INTEGER, qtd INTEGER); INSERT INTO v VALUES (1,3),(2,1)", solution: 'SELECT nome, SUM(qtd * preco) FROM p JOIN v ON v.pid = p.id GROUP BY nome' }),
      ],
    }
    const s1 = stateBefore(p, 1)
    expect(s1).toContain('UPDATE p SET preco')
    expect(s1).toContain('CREATE TABLE v')
    // pão: 3 × 2 = 6; bolo: 1 × 20 = 20
    const v = await checkSql({ kind: 'consulta', setup: s1, solution: p.tasks[1].solution }, "SELECT p.nome, SUM(v.qtd*p.preco) total FROM v JOIN p ON p.id=v.pid GROUP BY p.nome")
    expect(v.ok).toBe(true)
    expect(v.expected?.rows).toContainEqual(['bolo', 20])
  })
})
