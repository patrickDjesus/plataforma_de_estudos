import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js'
// O .wasm vai embutido no app.js (o Artifact é um arquivo só e não baixa nada de fora)
import wasmData from 'sql.js/dist/sql-wasm.wasm?inline'

/*
 * Banco de dados de verdade no navegador: SQLite compilado para WebAssembly (sql.js).
 * Cada desafio cria o banco do zero a partir do SQL de montagem.
 */

let engine: Promise<SqlJsStatic> | null = null

function wasmBytes(): Uint8Array {
  const b64 = wasmData.slice(wasmData.indexOf(',') + 1)
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

export function loadSql(): Promise<SqlJsStatic> {
  engine ??= initSqlJs({ wasmBinary: wasmBytes() as unknown as ArrayBuffer }).catch((e) => {
    engine = null
    throw e
  })
  return engine
}

export type Cell = string | number | null | Uint8Array
export type StepOut =
  | { sql: string; kind: 'rows'; columns: string[]; rows: Cell[][]; ms?: number }
  | { sql: string; kind: 'ok'; changes: number; ms?: number }
  | { sql: string; kind: 'error'; message: string }

/** Cria um banco novo e roda o SQL de montagem. */
export async function freshDb(setup: string): Promise<Database> {
  const SQL = await loadSql()
  const db = new SQL.Database()
  db.exec('PRAGMA foreign_keys = ON;')
  if (setup.trim()) db.exec(setup)
  return db
}

/** Roda comando por comando, como num terminal; para no primeiro erro. */
export function runScript(db: Database, script: string): StepOut[] {
  const out: StepOut[] = []
  try {
    for (const stmt of db.iterateStatements(script)) {
      const sql = stmt.getSQL().trim()
      const t0 = performance.now()
      try {
        const columns = stmt.getColumnNames()
        if (columns.length) {
          const rows: Cell[][] = []
          while (stmt.step()) rows.push(stmt.get() as Cell[])
          out.push({ sql, kind: 'rows', columns, rows, ms: performance.now() - t0 })
        } else {
          stmt.step()
          out.push({ sql, kind: 'ok', changes: db.getRowsModified(), ms: performance.now() - t0 })
        }
      } finally {
        stmt.free()
      }
    }
  } catch (e) {
    out.push({ sql: '', kind: 'error', message: translateError(String((e as Error)?.message ?? e)) })
  }
  return out
}

/** Mensagens do SQLite em português simples (as mais comuns). */
export function translateError(m: string): string {
  const rules: [RegExp, (x: RegExpExecArray) => string][] = [
    [/no such table: (\S+)/i, (x) => `A tabela "${x[1]}" não existe. Confira o nome na lista de tabelas.`],
    [/no such column: (\S+)/i, (x) => `A coluna "${x[1]}" não existe. Confira o nome (e de qual tabela ela é).`],
    [/near "([^"]*)": syntax error/i, (x) => `Erro de escrita perto de "${x[1]}". Veja vírgulas, parênteses e palavras-chave.`],
    [/incomplete input/i, () => 'O comando terminou no meio. Faltou fechar algo (parêntese, aspas) ou completar a frase.'],
    [/ambiguous column name: (\S+)/i, (x) => `"${x[1]}" existe em mais de uma tabela. Diga de qual: tabela.${x[1]}.`],
    [/UNIQUE constraint failed: (\S+)/i, (x) => `Valor repetido em ${x[1]}, que não aceita repetição.`],
    [/NOT NULL constraint failed: (\S+)/i, (x) => `${x[1]} não pode ficar vazio (NULL).`],
    [/FOREIGN KEY constraint failed/i, () => 'Chave estrangeira inválida: o valor não existe na tabela ligada.'],
    [/table (\S+) already exists/i, (x) => `A tabela ${x[1]} já existe.`],
    [/misuse of aggregate/i, () => 'Função de agregação (COUNT, SUM...) usada no lugar errado. Para filtrar grupos, use HAVING.'],
  ]
  for (const [re, f] of rules) {
    const x = re.exec(m)
    if (x) return f(x)
  }
  return m
}

const norm = (v: Cell) => {
  if (v === null) return null
  if (typeof v === 'number') return Math.round(v * 1e6) / 1e6
  if (v instanceof Uint8Array) return `<${v.length} bytes>`
  // números guardados como texto contam igual
  const n = Number(v)
  return v.trim() !== '' && Number.isFinite(n) ? Math.round(n * 1e6) / 1e6 : v.trim()
}

/** Compara dois resultados: mesmas linhas e mesma quantidade de colunas (o nome das colunas não importa). */
export function sameRows(a: Cell[][], b: Cell[][], ordered: boolean): boolean {
  if (a.length !== b.length) return false
  const A = a.map((r) => JSON.stringify(r.map(norm)))
  const B = b.map((r) => JSON.stringify(r.map(norm)))
  if (!ordered) {
    A.sort()
    B.sort()
  }
  return A.every((x, i) => x === B[i])
}

export interface Verdict {
  ok: boolean
  /** Por que não passou, em português simples. */
  reason?: string
  /** Errou o formato (colunas, número × lista, erro de SQL), não o conteúdo. */
  shape?: boolean
  got?: { columns: string[]; rows: Cell[][] }
  expected?: { columns: string[]; rows: Cell[][] }
}

const lastRows = (out: StepOut[]) => [...out].reverse().find((o) => o.kind === 'rows') as Extract<StepOut, { kind: 'rows' }> | undefined

/** Confere a resposta num banco novo, comparando com a solução. */
export async function checkSql(ch: { kind: 'consulta' | 'alteracao'; setup: string; solution: string; check?: string }, code: string, onDb?: Database, ran?: StepOut[]): Promise<Verdict> {
  // Banco de produção: roda no banco de verdade dele (o que ele estragou continua estragado)
  const mine = onDb ?? (await freshDb(ch.setup))
  const ref = await freshDb(ch.setup)
  try {
    const outMine = ran ?? runScript(mine, code)
    const err = outMine.find((o) => o.kind === 'error')
    if (err && err.kind === 'error') return { ok: false, shape: true, reason: err.message }
    const outRef = runScript(ref, ch.solution)
    if (ch.kind === 'consulta') {
      const g = lastRows(outMine)
      const e = lastRows(outRef)
      if (!e) return { ok: false, reason: 'Este desafio veio sem resposta de referência. Gere outro.' }
      if (!g) return { ok: false, shape: true, reason: 'Nenhum SELECT devolveu resultado. A resposta é o último SELECT do seu código.', expected: e }
      const ordered = /order\s+by/i.test(ch.solution)
      if (g.columns.length !== e.columns.length) return { ok: false, shape: true, reason: `Seu resultado tem ${g.columns.length} coluna(s), mas o pedido tem ${e.columns.length}.`, got: g, expected: e }
      if (g.rows.length !== e.rows.length) {
        // "Quantos…?" respondido com a lista: diz o que fazer, não só o número de linhas
        if (e.rows.length === 1 && e.columns.length === 1 && g.rows.length > 1)
          return { ok: false, shape: true, reason: `A resposta é um número só, mas você listou ${g.rows.length} linhas. Conte com COUNT(...) em vez de listar.`, got: g, expected: e }
        return { ok: false, reason: `Seu resultado tem ${g.rows.length} linha(s), mas deveria ter ${e.rows.length}.`, got: g, expected: e }
      }
      if (sameRows(g.rows, e.rows, ordered)) return { ok: true, got: g, expected: e }
      if (ordered && sameRows(g.rows, e.rows, false)) return { ok: false, reason: 'As linhas estão certas, mas fora da ordem pedida.', got: g, expected: e }
      return { ok: false, reason: 'O resultado não bate com o esperado. Compare as linhas.', got: g, expected: e }
    }
    const q = ch.check?.trim()
    if (!q) return { ok: false, reason: 'Este desafio veio sem conferência. Gere outro.' }
    const g = lastRows(runScript(mine, q))
    const e = lastRows(runScript(ref, q))
    if (!e) return { ok: false, reason: 'A conferência deste desafio falhou. Gere outro.' }
    if (!g) return { ok: false, reason: 'O banco não ficou como pedido (a conferência deu erro: talvez a tabela ou coluna não exista).', expected: e }
    if (sameRows(g.rows, e.rows, /order\s+by/i.test(q)) && g.columns.length === e.columns.length) return { ok: true, got: g, expected: e }
    return { ok: false, reason: 'O banco não ficou como pedido. Compare o que está nele com o esperado.', got: g, expected: e }
  } finally {
    if (!onDb) mine.close()
    ref.close()
  }
}

/** Formato da resposta certa (colunas e nº de linhas), sem mostrar os valores. */
export async function answerShape(setup: string, solution: string): Promise<{ columns: string[]; rows: number } | null> {
  const db = await freshDb(setup)
  try {
    const r = lastRows(runScript(db, solution))
    return r ? { columns: r.columns, rows: r.rows.length } : null
  } finally {
    db.close()
  }
}

/** "1 número só" / "1 linha: a, b" / "uma lista com as colunas: a, b". */
export const shapeText = (s: { columns: string[]; rows: number }) =>
  s.columns.length === 1 && s.rows === 1 ? 'um número (ou valor) só, 1 linha' : s.rows === 1 ? `1 linha com ${s.columns.length} colunas` : `uma lista com ${s.columns.length} coluna${s.columns.length === 1 ? '' : 's'}`

/** Tabelas e colunas do banco (para a lista lateral e o autocompletar). */
export function schemaOf(db: Database): { name: string; columns: { name: string; type: string; pk: boolean }[]; count: number }[] {
  const t = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")[0]
  if (!t) return []
  return t.values.map(([name]) => {
    const n = String(name)
    const cols = db.exec(`PRAGMA table_info("${n.replace(/"/g, '""')}")`)[0]
    const count = db.exec(`SELECT COUNT(*) FROM "${n.replace(/"/g, '""')}"`)[0]?.values[0][0]
    return { name: n, columns: (cols?.values ?? []).map((c) => ({ name: String(c[1]), type: String(c[2] || ''), pk: Number(c[5]) > 0 })), count: Number(count ?? 0) }
  })
}
