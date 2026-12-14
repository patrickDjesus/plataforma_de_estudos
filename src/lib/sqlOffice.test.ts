import { describe, expect, it } from 'vitest'
import { planProject, sqlTopicOf, stateBefore } from './sqlOffice'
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

describe('sqlTopicOf', () => {
  it('acha o comando principal do SQL', () => {
    expect(sqlTopicOf('SELECT nome FROM p WHERE preco > 5')).toBe('SELECT e WHERE')
    expect(sqlTopicOf('SELECT nome FROM p ORDER BY preco DESC LIMIT 3')).toBe('ORDER BY e LIMIT')
    expect(sqlTopicOf('SELECT COUNT(*) FROM p')).toBe('COUNT, SUM e AVG')
    expect(sqlTopicOf('SELECT c.nome, SUM(v.qtd) FROM v JOIN c ON c.id = v.cid GROUP BY c.nome')).toBe('GROUP BY e HAVING')
    expect(sqlTopicOf('SELECT c.nome, v.qtd FROM v JOIN c ON c.id = v.cid')).toBe('JOIN')
    expect(sqlTopicOf("UPDATE p SET preco = 3 WHERE id = 2")).toBe('INSERT, UPDATE e DELETE')
    expect(sqlTopicOf("SELECT nome FROM p WHERE nome LIKE '%join%' -- GROUP BY")).toBe('SELECT e WHERE')
    expect(sqlTopicOf('SELECT nome, RANK() OVER (ORDER BY preco) FROM p')).toBe('Funções de janela')
    expect(sqlTopicOf('WITH t AS (SELECT 1) SELECT * FROM t')).toBe('CTE (WITH)')
    expect(sqlTopicOf('UPDATE p SET preco = 1', 'incidente')).toBe('Incidentes')
  })
})

describe('planProject', () => {
  const seq = (xs: number[]) => {
    let i = 0
    return () => xs[i++ % xs.length]
  }
  it('sorteia focos diferentes, respeita o limite de alterações e o obrigatório', () => {
    for (let k = 0; k < 30; k++) {
      const p = planProject('Estagiário')
      expect(p).toHaveLength(4)
      expect(new Set(p.map((x) => x.id)).size).toBe(4)
      expect(p.filter((x) => x.tipo !== 'relatorio').length).toBeLessThanOrEqual(1)
    }
    const pl = planProject('Pleno')
    expect(pl).toHaveLength(7)
    expect(pl[pl.length - 1].id).toBe('incidente')
  })
  it('evita os focos recentes', () => {
    const recent = ['where', 'agg', 'group', 'join', 'top', 'like']
    const p = planProject('Estagiário', recent, seq([0.1, 0.5, 0.9, 0.3, 0.7]))
    expect(p.filter((x) => recent.includes(x.id)).length).toBeLessThanOrEqual(1)
  })
  it('o roteiro não sai sempre igual', () => {
    const keys = new Set(Array.from({ length: 20 }, () => planProject('Estagiário').map((x) => x.id).join()))
    expect(keys.size).toBeGreaterThan(10)
  })
})
