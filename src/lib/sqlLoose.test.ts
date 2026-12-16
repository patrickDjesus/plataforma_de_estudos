import { describe, expect, it } from 'vitest'
import initSqlJs from 'sql.js'
import { looseSetup } from './sqlOffice'

const BAD = `CREATE TABLE clientes (id INTEGER PRIMARY KEY, nome TEXT NOT NULL);
CREATE TABLE pedidos (id INTEGER PRIMARY KEY, id_cli INTEGER REFERENCES clientes(id) ON DELETE CASCADE, valor REAL,
  FOREIGN KEY (id_cli) REFERENCES clientes (id));
INSERT INTO clientes VALUES (1, 'Ana'), (2, 'Bia');
INSERT INTO clientes VALUES (2, 'Bia de novo');
INSERT INTO pedidos VALUES (1, 1, 10), (2, 99, 5);`

describe('looseSetup', () => {
  it('abre montagem com chave repetida e órfã', async () => {
    const SQL = await initSqlJs()
    const strict = new SQL.Database()
    strict.exec('PRAGMA foreign_keys = ON;')
    expect(() => strict.exec(BAD)).toThrow()
    const db = new SQL.Database()
    db.exec('PRAGMA foreign_keys = ON;')
    db.exec(looseSetup(BAD))
    expect(db.exec('SELECT COUNT(*) FROM clientes')[0].values[0][0]).toBe(2)
    expect(db.exec('SELECT COUNT(*) FROM pedidos')[0].values[0][0]).toBe(2)
  })
})
