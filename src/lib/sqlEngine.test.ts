import { describe, expect, it } from 'vitest'
import { checkSql, freshDb, runScript, schemaOf } from './sqlEngine'

const setup = `CREATE TABLE alunos (id INTEGER PRIMARY KEY, nome TEXT, nota REAL, turma TEXT);
INSERT INTO alunos VALUES (1,'Ana',8.5,'A'),(2,'Bruno',6,'B'),(3,'Caio',9,'A');`

describe('sqlEngine', () => {
  it('roda comandos como terminal', async () => {
    const db = await freshDb(setup)
    const out = runScript(db, "SELECT nome FROM alunos WHERE turma='A'; UPDATE alunos SET nota = 7 WHERE id = 2;")
    expect(out[0]).toMatchObject({ kind: 'rows', columns: ['nome'] })
    expect(out[1]).toMatchObject({ kind: 'ok', changes: 1 })
    expect(schemaOf(db)[0]).toMatchObject({ name: 'alunos', count: 3 })
  })
  it('erro em português', async () => {
    const db = await freshDb(setup)
    const out = runScript(db, 'SELECT * FROM aluno')
    expect(out.at(-1)).toMatchObject({ kind: 'error', message: expect.stringContaining('não existe') })
  })
  it('consulta: aceita ordem diferente quando não pede ORDER BY e nomes de coluna diferentes', async () => {
    const ch = { kind: 'consulta' as const, setup, solution: "SELECT nome FROM alunos WHERE turma = 'A'" }
    expect((await checkSql(ch, "SELECT nome AS n FROM alunos WHERE turma='A' ORDER BY nome DESC")).ok).toBe(true)
    expect((await checkSql(ch, 'SELECT nome FROM alunos')).ok).toBe(false)
  })
  it('consulta com ORDER BY cobra a ordem', async () => {
    const ch = { kind: 'consulta' as const, setup, solution: 'SELECT nome FROM alunos ORDER BY nota DESC' }
    const v = await checkSql(ch, 'SELECT nome FROM alunos ORDER BY nota')
    expect(v.ok).toBe(false)
    expect(v.reason).toContain('ordem')
  })
  it('alteração confere o banco depois', async () => {
    const ch = { kind: 'alteracao' as const, setup, solution: "INSERT INTO alunos (nome, nota, turma) VALUES ('Duda', 7, 'B')", check: 'SELECT nome, nota, turma FROM alunos' }
    expect((await checkSql(ch, "INSERT INTO alunos (nome, turma, nota) VALUES ('Duda','B',7);")).ok).toBe(true)
    expect((await checkSql(ch, "INSERT INTO alunos (nome, nota, turma) VALUES ('Duda', 8, 'B')")).ok).toBe(false)
  })
})
