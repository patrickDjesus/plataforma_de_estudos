import { useEffect, useMemo, useRef, useState } from 'react'
import { ide } from './ideButton'
import { useNoPeek } from './NotePeek'
import { useLiveQuery } from 'dexie-react-hooks'
import { CheckCircle2, Eye, Lightbulb, Loader2, Play, ShieldCheck, Trash2, Trophy, Workflow, XCircle } from 'lucide-react'
import { db, uid } from '../db/db'
import { setKV, useKV } from '../db/kv'
import type { CodeChallenge, SqlChallenge } from '../db/types'
import { AIError, getAI } from '../lib/ai'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { checkSql, freshDb, loadSql, runScript, type Cell, type Verdict } from '../lib/sqlEngine'
import { PY_NOTE, runPython } from '../lib/pyRun'
import { askConfirm } from './confirm'
import { Capybara } from './Capybara'
import { CodeEditor, IdeWindow } from './CodeEditor'
import { useCareer } from './CareerCard'
import { PIPELINE_LEVEL, ROLES, SQL_LEVEL, TREINO_LEVEL, deliveryScore, type Role } from '../lib/career'
import { Countdown, FnChip, blankStart, challengePrompt, runCode, type RunResult } from './CodeLab'
import { ResultGrid, SchemaPanel, TerminalLog, sqlChallengePrompt, useLiveDb } from './SqlLab'

/* ======================= Pipeline (Python + SQL) ======================= */

const pipelinePrompt = (level: string, avoid: string[]) => `Você cria um desafio de PIPELINE DE DADOS (o dia a dia de Engenharia de Dados) para um estudante.
Fluxo: um SELECT (SQLite) extrai linhas do banco; o aluno escreve em Python a função transformar(linhas), que recebe uma lista de dicionários (uma por linha, com os nomes das colunas) e devolve uma NOVA lista de dicionários já transformada; o resultado seria carregado numa tabela de destino.
${PY_NOTE}
Nível: ${level}. ${avoid.length ? `Não repita: ${avoid.slice(0, 10).join('; ')}.` : ''}
Regras:
- Cenário realista (vendas de loja online, corridas de app, notas de alunos, logs de acesso, estoque...). "montagem": CREATE TABLE + INSERT com 12 a 30 linhas e dados um pouco sujos (espaços, caixa diferente, NULL, duplicado, número em texto).
- "extracao": um SELECT simples que traz as linhas cruas (sem fazer a transformação no SQL).
- A transformação é de verdade: limpar (strip, lower/title), converter tipos, descartar inválidos, deduplicar, calcular colunas novas, agrupar e somar, ou classificar em faixas. Fácil: 1 ou 2 passos. Médio: 3 passos. Difícil: 4+ passos, com agrupamento. Sênior: 5+ passos, com deduplicação mantendo o mais recente, junção de duas extrações e linhas rejeitadas devolvidas à parte.
- "enunciado": como uma tarefa do time de dados, pedindo para criar a função transformar(linhas) e dizendo exatamente as chaves de cada dicionário de saída e as regras (e se a ordem importa).
- "solucao": código Python completo e simples com def transformar(linhas): ... return resultado.
- "codigoInicial": vazio. O aluno escreve a função inteira sozinho; o enunciado diz que ela se chama transformar(linhas).
- "dica": uma pista.
Responda SOMENTE com JSON: {"titulo":"","enunciado":"","montagem":"","extracao":"SELECT ...","solucao":"def transformar(linhas):\\n    ...","codigoInicial":"","dica":"","ordemImporta":false}`

type Row = Record<string, Cell>

/** Linhas do SELECT de extração, como lista de dicionários. */
async function extractRows(setup: string, extract: string): Promise<Row[]> {
  const d = await freshDb(setup)
  try {
    const out = runScript(d, extract)
    const err = out.find((o) => o.kind === 'error')
    if (err && err.kind === 'error') throw new Error(err.message)
    const last = [...out].reverse().find((o) => o.kind === 'rows')
    if (!last || last.kind !== 'rows') return []
    return last.rows.map((r) => Object.fromEntries(last.columns.map((c, i) => [c, r[i]])))
  } finally {
    d.close()
  }
}

const normRow = (r: unknown) =>
  JSON.stringify(
    r && typeof r === 'object'
      ? Object.fromEntries(
          Object.entries(r as Record<string, unknown>)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : typeof v === 'string' ? v.trim() : v]),
        )
      : r,
  )

/** Compara a saída do aluno com a esperada (mesmas linhas; ordem só se o desafio pedir). */
export function samePipelineOutput(got: unknown, expected: unknown, ordered: boolean): { ok: boolean; reason?: string } {
  if (!Array.isArray(got)) return { ok: false, reason: 'transformar precisa devolver uma lista de dicionários.' }
  const e = expected as unknown[]
  if (got.length !== e.length) return { ok: false, reason: `Sua saída tem ${got.length} linha(s), mas deveria ter ${e.length}.` }
  const G = got.map(normRow)
  const E = e.map(normRow)
  if (!ordered) {
    G.sort()
    E.sort()
  }
  if (G.every((x, i) => x === E[i])) return { ok: true }
  const keysG = Object.keys((got[0] as object) ?? {}).sort().join(', ')
  const keysE = Object.keys((e[0] as object) ?? {}).sort().join(', ')
  if (keysG !== keysE) return { ok: false, reason: `As chaves não batem. Você devolveu: ${keysG || '(nada)'}. Esperado: ${keysE}.` }
  return { ok: false, reason: 'Os valores não batem com o esperado. Compare as duas tabelas.' }
}

const asTable = (rows: unknown): { columns: string[]; rows: Cell[][] } | null => {
  if (!Array.isArray(rows) || !rows.length || typeof rows[0] !== 'object') return null
  const columns = [...new Set(rows.flatMap((r) => Object.keys(r as object)))]
  return { columns, rows: rows.map((r) => columns.map((c) => ((r as Record<string, unknown>)[c] ?? null) as Cell)) }
}

export function Pipeline() {
  const list = useLiveQuery(() => db.sql.filter((c) => !!c.pipeline).toArray(), [], [])
  const career = useCareer('codigo')
  const role = career?.role ?? 'Estagiário'
  const [cur, setCur] = useState<SqlChallenge | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const sorted = [...list].sort((a, b) => b.createdAt - a.createdAt)

  const create = async () => {
    setLoading(true)
    setError('')
    try {
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'O Claude não está disponível aqui. Abra o Mendonça pelo claude.ai.')
      await loadSql()
      for (let attempt = 0; attempt < 3; attempt++) {
        const o = await ai.json<{ titulo?: string; enunciado?: string; montagem?: string; extracao?: string; solucao?: string; codigoInicial?: string; dica?: string; ordemImporta?: boolean }>(pipelinePrompt(PIPELINE_LEVEL[role], list.map((x) => x.title)), {
          tier: attempt ? 'complex' : 'quick',
          fresh: true,
        })
        if (!o?.titulo || !o.montagem || !o.extracao || !o.solucao) continue
        // Confere de verdade: extrai do banco e roda a solução em Python
        const rows = await extractRows(String(o.montagem), String(o.extracao)).catch(() => null)
        if (!rows?.length) continue
        const r = await runPython(String(o.solucao), undefined, undefined, rows)
        if (r.error || !Array.isArray(r.value) || !r.value.length) continue
        const c: SqlChallenge = {
          id: uid(),
          createdAt: Date.now(),
          level: role,
          topic: 'Pipeline',
          title: String(o.titulo),
          statement: String(o.enunciado ?? ''),
          kind: o.ordemImporta ? 'alteracao' : 'consulta',
          setup: String(o.montagem),
          solution: String(o.extracao),
          pipeline: { extract: String(o.extracao), py: String(o.solucao) },
          hint: o.dica ? String(o.dica) : undefined,
          code: blankStart('python', 'a função transformar(linhas)'),
          solved: false,
          attempts: 0,
        }
        await db.sql.add(c)
        setCur(c)
        playSfx('pop')
        return
      }
      throw new Error()
    } catch (e) {
      setError(e instanceof AIError ? e.message : 'Não consegui montar um pipeline que funcione agora. Tente de novo.')
    } finally {
      setLoading(false)
    }
  }

  if (cur) return <PipelineView key={cur.id} initial={cur} onBack={() => setCur(null)} />

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1fr_300px]">
      <div>
        <div className="mb-4 flex items-center gap-3">
          <Capybara pose="focado" size={64} />
          <div>
            <h2 className="text-xl font-bold">Pipeline de dados</h2>
            <p className="text-sm text-muted">Extrai do banco com SQL, transforma em Python, carrega no destino. O dia a dia de Engenharia de Dados.</p>
          </div>
        </div>
        <span className="mb-5 inline-block rounded-full bg-[#e6fbfa] px-2.5 py-0.5 text-xs font-bold text-[#0e8fa3]">{role}</span>
        {error && <p className="mb-3 text-sm font-semibold text-rose-600">{error}</p>}
        <button
          onClick={create}
          disabled={loading || !career}
          className="act-btn inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 font-display text-base font-bold text-white disabled:opacity-70"
          style={{ background: 'linear-gradient(145deg, #3fd6d0, #0e8fa3)', boxShadow: '0 12px 22px -12px #0e8fa3' }}
        >
          {loading ? <Loader2 size={18} className="animate-spin" /> : <Workflow size={18} />}
          {loading ? 'Montando o pipeline…' : 'Gerar pipeline'}
        </button>
      </div>
      <History title="Seus pipelines" items={sorted.map((c) => ({ id: c.id, title: c.title, sub: c.level, ok: c.solved }))} onOpen={(id) => setCur(sorted.find((x) => x.id === id) ?? null)} onDelete={(id) => db.sql.delete(id)} />
    </div>
  )
}

function PipelineView({ initial, onBack }: { initial: SqlChallenge; onBack: () => void }) {
  const [cur, setCur] = useState(initial)
  const [code, setCode] = useState(initial.code)
  const codeRef = useRef(code)
  codeRef.current = code
  const [rows, setRows] = useState<Row[] | null>(null)
  const [expected, setExpected] = useState<unknown[] | null>(null)
  const [run, setRun] = useState<{ value?: unknown; logs: string[]; error?: string } | null>(null)
  const [verdict, setVerdict] = useState<{ ok: boolean; reason?: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState(false)
  const [sol, setSol] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const p = cur.pipeline!

  useEffect(() => {
    void (async () => {
      const r = await extractRows(cur.setup, p.extract)
      setRows(r)
      const e = await runPython(p.py, undefined, undefined, r)
      setExpected(Array.isArray(e.value) ? e.value : [])
    })()
  }, [cur.setup, p.extract, p.py])
  useEffect(() => {
    const t = window.setTimeout(() => void db.sql.update(cur.id, { code }), 600)
    return () => window.clearTimeout(t)
  }, [code, cur.id])

  const runNow = async () => {
    if (!rows) return
    setBusy(true)
    const r = await runPython(codeRef.current, undefined, undefined, rows)
    setRun(r)
    setBusy(false)
    return r
  }
  const conferir = async () => {
    const r = await runNow()
    if (!r || !expected) return
    if (r.error) {
      setVerdict({ ok: false, reason: r.error })
      return
    }
    const v = samePipelineOutput(r.value, expected, cur.kind === 'alteracao')
    setVerdict(v)
    const first = v.ok && !cur.solved
    const fails = cur.attempts // conferências erradas antes desta
    const mark = first && !cur.sawSolution && (ROLES as readonly string[]).includes(cur.level) ? { career: { role: cur.level, score: deliveryScore(fails, cur.usedHints ?? 0), at: Date.now(), topic: 'Pipeline' } } : {}
    const patch: Partial<SqlChallenge> = { attempts: cur.attempts + 1, ...(first ? { solved: true, solvedAt: Date.now(), ...mark } : {}) }
    setCur({ ...cur, ...patch })
    void db.sql.update(cur.id, patch)
    if (v.ok) {
      playSfx('ok')
      const [x, y] = centerOf(box.current)
      confetti(x, y, 70, ['#3fd6d0', '#ffd34d', '#ffffff', '#0e8fa3'])
    } else playSfx('bad')
  }

  const inT = rows ? asTable(rows.slice(0, 12)) : null
  const outT = run?.value !== undefined ? asTable(run.value) : null
  const expT = expected ? asTable(expected) : null

  return (
    <div ref={box} className="space-y-4">
      <button onClick={onBack} className="text-xs font-bold text-muted hover:text-ink">
        ← Pipelines
      </button>
      <IdeWindow
        file="pipeline.py"
        peekHint={`${cur.title ?? ''} ${cur.statement}`}
        goal={<p className="whitespace-pre-wrap">{cur.statement}</p>}
        actions={
          <>
            {cur.hint && (
              <button
                onClick={() => {
                  setHint((v) => !v)
                  if (!cur.solved && !cur.usedHints) {
                    setCur({ ...cur, usedHints: 1 })
                    void db.sql.update(cur.id, { usedHints: 1 })
                  }
                }}
                {...ide('hint')}
              >
                <Lightbulb size={13} /> Dica
              </button>
            )}
            <button
              onClick={async () => {
                if (sol) return setSol(false)
                const counts = !cur.solved && !cur.sawSolution && (ROLES as readonly string[]).includes(cur.level)
                const msg = counts ? 'Ver a solução? Entra como nota 0 na sua média de promoção.' : 'Ver a solução?'
                if (await askConfirm(msg, false, { title: 'Ver solução', yes: 'Ver mesmo assim', no: 'Vou tentar' })) {
                  setSol(true)
                  if (!cur.solved && !cur.sawSolution) {
                    const patch: Partial<SqlChallenge> = { sawSolution: true, ...(counts ? { career: { role: cur.level, score: 0, at: Date.now(), topic: 'Pipeline', fail: true } } : {}) }
                    setCur({ ...cur, ...patch })
                    void db.sql.update(cur.id, patch)
                  }
                }
              }}
              {...ide('ghost')}
            >
              <Eye size={13} /> Solução
            </button>
            <button onClick={runNow} disabled={busy || !rows} {...ide('run')}>
              {busy ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} fill="currentColor" />} Rodar
            </button>
            <button onClick={conferir} disabled={busy || !expected} {...ide('teal')}>
              <ShieldCheck size={13} /> Conferir
            </button>
          </>
        }
      >
        <div className="grid lg:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)]">
          <div className="thin-scroll max-h-[560px] space-y-4 overflow-y-auto border-b border-white/5 p-5 text-[#c9cede] lg:border-r lg:border-b-0">
            <div>
              <div className="mb-2 flex flex-wrap gap-2">
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-bold text-[#8a93a8]">{cur.level}</span>
                {cur.solved && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#3fd6d0]/15 px-2 py-0.5 text-[11px] font-bold text-[#7ff0ea]">
                    <CheckCircle2 size={11} /> resolvido
                  </span>
                )}
              </div>
              <h2 className="font-display text-xl font-bold text-white">{cur.title}</h2>
              <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap">{cur.statement}</p>
            </div>
            {hint && cur.hint && <div className="rounded-xl border border-[#ffd34d]/30 bg-[#ffd34d]/10 px-3.5 py-2.5 text-sm text-[#ffe08a]">{cur.hint}</div>}
            {sol && <pre className="overflow-x-auto rounded-xl bg-black/30 px-3.5 py-3 font-mono text-[12.5px] whitespace-pre-wrap text-[#e6e9f2]">{p.py}</pre>}
            <div>
              <div className="mb-1.5 text-[10.5px] font-bold tracking-wider text-[#596071] uppercase">1. Extração (SQL)</div>
              <pre className="mb-2 overflow-x-auto rounded-lg bg-black/30 px-3 py-2 font-mono text-[12px] whitespace-pre-wrap text-[#7cc4ff]">{p.extract}</pre>
              <div className="mb-1.5 text-[10.5px] font-bold tracking-wider text-[#596071] uppercase">Linhas que chegam em transformar(linhas) {rows ? `· ${rows.length}` : ''}</div>
              {inT ? <ResultGrid columns={inT.columns} rows={inT.rows} max={12} /> : <p className="text-xs text-[#596071]">Carregando…</p>}
            </div>
          </div>
          <CodeEditor value={code} onChange={setCode} lang="python" bare onRun={() => void runNow()} onSubmit={() => !busy && expected && conferir()} />
        </div>
        <div className="space-y-2 border-t border-white/5 bg-[#121419] px-4 py-3 font-mono text-[12.5px]">
          <div className="text-[10.5px] font-bold tracking-wider text-[#596071] uppercase">3. Carga (o que sua função devolveu)</div>
          {!run && <p className="text-[#596071]">Aperte Rodar para ver a saída.</p>}
          {run?.error && <p className="rounded-lg bg-rose-500/10 px-2.5 py-1.5 text-rose-300">{run.error}</p>}
          {outT && <ResultGrid columns={outT.columns} rows={outT.rows} max={30} />}
          {run && !run.error && !outT && <p className="text-[#8a93a8]">(lista vazia ou não é lista de dicionários)</p>}
          {run?.logs.length ? <pre className="max-h-28 overflow-auto text-[#8a93a8]">{run.logs.join('\n')}</pre> : null}
        </div>
      </IdeWindow>
      {verdict && (
        <div className={`capi-pop flex items-start gap-4 rounded-[20px] border-2 bg-white p-5 ${verdict.ok ? 'border-[#9ff0ea]' : 'border-[#ffe08a]'}`}>
          <Capybara pose={verdict.ok ? 'comemorando' : 'pensando'} size={72} />
          <div className="min-w-0 flex-1">
            <div className={`font-display text-lg font-bold ${verdict.ok ? 'text-[#0e8fa3]' : 'text-[#b7791f]'}`}>{verdict.ok ? 'Pipeline certinho!' : 'Ainda não'}</div>
            {!verdict.ok && <p className="text-sm text-slate-700">{verdict.reason}</p>}
            {!verdict.ok && expT && (
              <div className="mt-3 rounded-xl bg-[#16181d] p-2.5">
                <div className="mb-1.5 text-[10.5px] font-bold tracking-wider text-[#8a93a8] uppercase">O esperado · {expected?.length} linhas</div>
                <ResultGrid columns={expT.columns} rows={expT.rows} max={10} />
              </div>
            )}
            {verdict.ok && (
              <button onClick={onBack} className="mt-3 rounded-xl bg-[#0e8fa3] px-4 py-2 text-sm font-bold text-white">
                Próximo pipeline
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function History({ title, items, onOpen, onDelete }: { title: string; items: { id: string; title: string; sub: string; ok: boolean }[]; onOpen: (id: string) => void; onDelete: (id: string) => void }) {
  return (
    <div className="overflow-hidden rounded-[20px] bg-[#16181d] text-[#e6e9f2]">
      <div className="border-b border-white/5 bg-[#1d2027] px-4 py-3 text-xs font-bold tracking-wider text-[#8a93a8] uppercase">{title}</div>
      {items.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-[#8a93a8]">Nenhum ainda.</p>
      ) : (
        <div className="thin-scroll max-h-[440px] overflow-y-auto py-1.5">
          {items.map((h) => (
            <div key={h.id} className="group flex items-center gap-2.5 px-3 py-1.5 hover:bg-white/5">
              {h.ok ? <CheckCircle2 size={15} className="shrink-0 text-[#3fd6d0]" /> : <span className="h-[15px] w-[15px] shrink-0 rounded-full border-2 border-[#596071]" />}
              <button onClick={() => onOpen(h.id)} className="min-w-0 flex-1 text-left">
                <div className="truncate text-[12.5px] font-semibold">{h.title}</div>
                <div className="text-[10.5px] text-[#8a93a8]">{h.sub}</div>
              </button>
              <button onClick={async () => (await askConfirm('Apagar?')) && onDelete(h.id)} className="rounded p-1 text-[#596071] opacity-0 transition group-hover:opacity-100 hover:text-rose-400" title="Apagar">
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ======================= Entrevista simulada ======================= */

type Q = { kind: 'code'; c: CodeChallenge } | { kind: 'sql'; c: SqlChallenge }
type Mock = { at: number; solved: number; total: number; seconds: number; grade: number; mode?: InterviewMode }
type InterviewMode = 'misto' | 'banco' | 'codigo'
/** O que cai em cada tipo de entrevista. */
const INTERVIEW_PLAN: Record<InterviewMode, { name: string; items: string[] }> = {
  misto: { name: 'Misturada', items: ['Algoritmo em Python (nível entrevista)', 'Consulta SQL de entrevista de dados', 'Manipular dados em Python (tabela como lista de dicionários)'] },
  banco: { name: 'Só banco', items: ['SQL: top N por grupo ou ranking (funções de janela)', 'SQL: várias tabelas, JOIN e subconsulta', 'SQL: datas, retenção ou crescimento mês a mês'] },
  codigo: { name: 'Só código', items: ['Algoritmo em Python (nível entrevista)', 'Textos e dicionários em Python', 'Manipular dados em Python (tabela como lista de dicionários)'] },
}
/** A entrevista segue o cargo (v163): até o Júnior+ o nível é o do Treino, com temas do cargo; do Pleno para cima, entrevista de verdade. */
const BEGIN = ['Estagiário', 'Júnior', 'Júnior+']
function interviewPlan(mode: InterviewMode, codeRole: string, sqlRole: string): { title: string; items: string[]; make: () => Promise<CodeChallenge | SqlChallenge | null>[] } {
  const cEasy = BEGIN.includes(codeRole)
  const sEasy = BEGIN.includes(sqlRole)
  const cLv = cEasy ? TREINO_LEVEL[codeRole as Role] : 'Entrevista'
  const sLv = sEasy ? SQL_LEVEL[sqlRole as Role] : 'Entrevista'
  const sqlTopics = sqlRole === 'Estagiário' ? ['WHERE e ORDER BY', 'COUNT, SUM e AVG', 'GROUP BY'] : sEasy ? ['GROUP BY e HAVING', 'JOIN', 'Subconsultas'] : ['Funções de janela', 'Subconsultas', 'Datas']
  const codeTopics = codeRole === 'Estagiário' ? ['Condições e laços', 'Listas', 'Textos'] : cEasy ? ['Listas', 'Dicionários', 'Dados (tabelas)'] : ['Algoritmos', 'Dicionários', 'Dados (tabelas)']
  const cl = (k: number) => (cEasy ? cLv : k === 0 ? 'Entrevista' : 'Difícil')
  const title = codeRole === 'Estagiário' && sqlRole === 'Estagiário' ? 'Entrevista de estágio' : cEasy || sEasy ? `Entrevista de ${cEasy ? codeRole : sqlRole}` : ''
  if (mode === 'banco')
    return { title: sEasy ? `Entrevista de ${sqlRole}` : '', items: sEasy ? sqlTopics.map((t) => `SQL: ${t}`) : INTERVIEW_PLAN.banco.items, make: () => sqlTopics.map((t) => makeSql(sLv, t)) }
  if (mode === 'codigo')
    return { title: cEasy ? `Entrevista de ${codeRole}` : '', items: cEasy ? codeTopics.map((t) => `Python: ${t}`) : INTERVIEW_PLAN.codigo.items, make: () => codeTopics.map((t, k) => makeCode(cl(k), t)) }
  return {
    title,
    items: cEasy || sEasy ? [`Python: ${codeTopics[0]}`, `SQL: ${sqlTopics[sEasy ? 1 : 0]}`, `Python: ${codeTopics[2]}`] : INTERVIEW_PLAN.misto.items,
    make: () => [makeCode(cl(0), codeTopics[0]), sEasy ? makeSql(sLv, sqlTopics[1]) : makeSql(), makeCode(cl(2), codeTopics[2])],
  }
}
const MOCK_KEY = 'mendonca-entrevistas'
const INTERVIEW_MIN = 45

const readMocks = (): Mock[] => {
  try {
    return JSON.parse(localStorage.getItem(MOCK_KEY) ?? '[]') as Mock[]
  } catch {
    return []
  }
}

/** Nota da entrevista: o quanto resolveu, com bônus por terminar antes do tempo. */
export function interviewGrade(solved: number, total: number, seconds: number, limitMin = INTERVIEW_MIN) {
  if (!total) return 0
  const base = (solved / total) * 9
  const spare = Math.max(0, 1 - seconds / (limitMin * 60))
  return Math.round(Math.min(10, base + (solved === total ? spare * 1 : 0)) * 10) / 10
}

export async function makeCode(level: string, topic: string): Promise<CodeChallenge | null> {
  const ai = await getAI()
  if (!ai) return null
  for (let a = 0; a < 2; a++) {
    const o = await ai.json<{ titulo?: string; enunciado?: string; funcao?: string; exemplos?: { entrada?: string; saida?: string }[]; dica?: string; codigoInicial?: string; solucao?: string; testes?: { args?: unknown[]; esperado?: unknown }[]; testesOcultos?: { args?: unknown[]; esperado?: unknown }[] }>(challengePrompt('python', level, topic, []), {
      tier: 'complex',
      fresh: true,
    })
    if (!o?.titulo || !o.funcao || !o.solucao) continue
    const tests = (o.testes ?? []).filter((t) => Array.isArray(t?.args)).map((t) => ({ args: t.args!, expected: t.esperado }))
    const hidden = (o.testesOcultos ?? []).filter((t) => Array.isArray(t?.args)).map((t) => ({ args: t.args!, expected: t.esperado }))
    const r = await runCode('python', String(o.solucao), String(o.funcao), [...tests, ...hidden])
    if (r.error || !tests.length || !r.results.every((x) => x.ok)) continue
    return {
      id: uid(),
      createdAt: Date.now(),
      lang: 'python',
      level,
      topic,
      title: String(o.titulo),
      statement: String(o.enunciado ?? ''),
      examples: (o.exemplos ?? []).filter((e) => e?.entrada).map((e) => ({ input: String(e.entrada), output: String(e.saida ?? '') })),
      hint: o.dica ? String(o.dica) : undefined,
      solution: String(o.solucao),
      fn: String(o.funcao),
      tests,
      hidden,
      code: blankStart('python'),
      solved: false,
      attempts: 0,
    }
  }
  return null
}

export async function makeSql(level = 'Entrevista', topic = 'Qualquer'): Promise<SqlChallenge | null> {
  const ai = await getAI()
  if (!ai) return null
  await loadSql()
  for (let a = 0; a < 2; a++) {
    const o = await ai.json<{ titulo?: string; enunciado?: string; tipo?: string; montagem?: string; solucao?: string; conferencia?: string; dicas?: string[]; codigoInicial?: string }>(sqlChallengePrompt(level, topic, []), { tier: 'complex', fresh: true })
    if (!o?.titulo || !o.montagem || !o.solucao) continue
    const c: SqlChallenge = {
      id: uid(),
      createdAt: Date.now(),
      level,
      topic: level === 'Entrevista' ? 'Entrevista' : topic,
      title: String(o.titulo),
      statement: String(o.enunciado ?? ''),
      kind: o.tipo === 'alteracao' ? 'alteracao' : 'consulta',
      setup: String(o.montagem),
      solution: String(o.solucao),
      check: o.conferencia ? String(o.conferencia) : undefined,
      code: String(o.codigoInicial || '-- '),
      solved: false,
      attempts: 0,
    }
    const v = await checkSql(c, c.solution).catch(() => ({ ok: false }) as Verdict)
    if (v.ok) return c
  }
  return null
}

export function MockInterview() {
  const [qs, setQs] = useState<Q[] | null>(null)
  const [step, setStep] = useState(0)
  const [done, setDone] = useState<boolean[]>([])
  const [startedAt, setStartedAt] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Mock | null>(null)
  const [mode, setMode] = useState<InterviewMode>('misto')
  useNoPeek(!!qs && !result)
  // Histórico das entrevistas: sincronizado entre aparelhos (antes ficava só neste navegador)
  const mocks = useKV<Mock[]>('entrevistas', readMocks()) ?? []
  const box = useRef<HTMLDivElement>(null)
  const codeRole = useCareer('codigo')?.role ?? 'Estagiário'
  const sqlRole = useCareer('banco')?.role ?? 'Estagiário'
  const plan = interviewPlan(mode, codeRole, sqlRole)

  const start = async () => {
    setLoading(true)
    setError('')
    setResult(null)
    try {
      if (!(await getAI())) throw new AIError('unavailable', 'O Claude não está disponível aqui. Abra o Mendonça pelo claude.ai.')
      const made: (Q | null)[] = await Promise.all(
        plan.make().map((p) => (p as Promise<CodeChallenge | SqlChallenge | null>).then((c) => (!c ? null : 'fn' in c ? ({ kind: 'code', c } as Q) : ({ kind: 'sql', c } as Q)))),
      )
      if (made.some((x) => !x)) throw new Error()
      const list = made as Q[]
      const code = list.filter((x) => x.kind === 'code').map((x) => x.c as CodeChallenge)
      const sql = list.filter((x) => x.kind === 'sql').map((x) => x.c as SqlChallenge)
      if (code.length) await db.code.bulkAdd(code)
      if (sql.length) await db.sql.bulkAdd(sql)
      setQs(list)
      setDone([false, false, false])
      setStep(0)
      setStartedAt(Date.now())
    } catch (e) {
      setError(e instanceof AIError ? e.message : 'Não consegui montar a entrevista agora. Tente de novo.')
    } finally {
      setLoading(false)
    }
  }

  const finish = (d = done) => {
    if (!qs) return
    const seconds = Math.round((Date.now() - startedAt) / 1000)
    const solved = d.filter(Boolean).length
    const m: Mock = { at: Date.now(), solved, total: qs.length, seconds, grade: interviewGrade(solved, qs.length, seconds), mode }
    void setKV('entrevistas', [m, ...mocks].slice(0, 20))
    setResult(m)
    setQs(null)
    if (solved === qs.length) {
      playSfx('ok')
      const [x, y] = centerOf(box.current)
      confetti(x, y, 120, ['#5b7cff', '#ffd34d', '#ffffff', '#2fcf9b'])
    }
  }

  const solvedNow = (i: number) => {
    const d = done.map((x, k) => (k === i ? true : x))
    setDone(d)
    playSfx('ok')
    if (d.every(Boolean)) finish(d)
    else window.setTimeout(() => setStep(d.findIndex((x) => !x)), 900)
  }

  if (qs) {
    const q = qs[step]
    return (
      <div ref={box} className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 rounded-[20px] bg-[#121826] px-4 py-3 text-white">
          <span className="font-display text-lg font-bold">Entrevista</span>
          <div className="flex gap-1.5">
            {qs.map((x, i) => (
              <button key={i} onClick={() => setStep(i)} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${i === step ? 'bg-white text-ink' : done[i] ? 'bg-[#2fcf9b]/25 text-[#7ef0b5]' : 'bg-white/10 text-white/80'}`}>
                {done[i] && <CheckCircle2 size={12} />}
                {i + 1}. {x.kind === 'sql' ? 'SQL' : x.c.topic === 'Algoritmos' ? 'Algoritmo' : x.c.topic === 'Dicionários' ? 'Textos' : 'Dados'}
              </button>
            ))}
          </div>
          <span className="ml-auto">
            <Countdown startedAt={startedAt} minutes={INTERVIEW_MIN} />
          </span>
          <button
            onClick={async () => {
              if (await askConfirm('Encerrar a entrevista agora? Conta o que você já resolveu.', false)) finish()
            }}
            className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold hover:bg-white/20"
          >
            Encerrar
          </button>
        </div>
        {q.kind === 'code' ? <InterviewCode key={q.c.id} c={q.c} solved={done[step]} onSolved={() => solvedNow(step)} /> : <InterviewSql key={q.c.id} c={q.c} solved={done[step]} onSolved={() => solvedNow(step)} />}
      </div>
    )
  }

  return (
    <div ref={box} className="grid items-start gap-5 xl:grid-cols-[1fr_320px]">
      <div>
        <div className="mb-4 flex items-center gap-3">
          <Capybara pose="focado" size={70} />
          <div>
            <h2 className="text-xl font-bold">Entrevista simulada</h2>
            <p className="text-sm text-muted">Como um processo seletivo em dados: 3 desafios, {INTERVIEW_MIN} minutos, nota no final.</p>
          </div>
        </div>
        <div className="mb-3 inline-flex rounded-2xl bg-[#eef0f4] p-1" role="tablist">
          {(Object.keys(INTERVIEW_PLAN) as InterviewMode[]).map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} disabled={loading} className={`rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${mode === m ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>
              {INTERVIEW_PLAN[m].name}
            </button>
          ))}
        </div>
        <ol className="mb-6 space-y-2 text-sm">
          {plan.title && <li className="text-xs font-bold tracking-wider text-[#3e63f2] uppercase">{plan.title} · segue o seu cargo</li>}
          {plan.items.map((t, i) => (
            <li key={t} className="flex items-center gap-3 rounded-xl border border-line bg-white px-3 py-2">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-[#121826] text-xs font-extrabold text-white">{i + 1}</span>
              {t}
            </li>
          ))}
        </ol>
        {result && (
          <div className="capi-pop mb-5 flex items-center gap-4 rounded-[20px] border-2 border-[#c9d4ff] bg-white p-4">
            <span className="grid h-16 w-16 place-items-center rounded-2xl bg-[#121826] font-display text-2xl font-extrabold text-white">{result.grade.toString().replace('.', ',')}</span>
            <div>
              <div className="font-display text-lg font-bold">
                {result.solved}/{result.total} resolvidos em {Math.floor(result.seconds / 60)} min
              </div>
              <p className="text-sm text-muted">{result.solved === result.total ? 'Passou! Os 3 resolvidos.' : result.solved ? 'Quase. Os que ficaram estão nos seus desafios para tentar de novo.' : 'Essa foi pesada. Os desafios ficaram salvos para você treinar.'}</p>
            </div>
          </div>
        )}
        {error && <p className="mb-3 text-sm font-semibold text-rose-600">{error}</p>}
        <button onClick={start} disabled={loading} className="act-btn inline-flex items-center gap-2 rounded-2xl bg-[#121826] px-6 py-3.5 font-display text-base font-bold text-white disabled:opacity-70">
          {loading ? <Loader2 size={18} className="animate-spin" /> : <Trophy size={18} />}
          {loading ? 'Preparando as perguntas…' : 'Começar entrevista'}
        </button>
        {loading && <p className="mt-2 text-xs text-muted">A Mendi monta os 3 desafios e confere cada solução rodando de verdade. Leva uns segundos.</p>}
      </div>
      <div className="rounded-[20px] border border-line bg-white p-4">
        <div className="mb-2 text-xs font-bold tracking-wider text-muted uppercase">Suas entrevistas</div>
        {mocks.length === 0 ? (
          <p className="text-sm text-muted">Nenhuma ainda.</p>
        ) : (
          <div className="space-y-1.5">
            {mocks.map((m) => (
              <div key={m.at} className="flex items-center gap-3 text-sm">
                <b className="w-9 font-display tabular-nums">{m.grade.toString().replace('.', ',')}</b>
                <span className="flex-1 text-muted">
                  {m.solved}/{m.total} · {Math.floor(m.seconds / 60)} min{m.mode && m.mode !== 'misto' ? ` · ${INTERVIEW_PLAN[m.mode].name.toLowerCase()}` : ''}
                </span>
                <span className="text-[11px] text-muted">{new Date(m.at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export function InterviewCode({ c, solved, onSolved }: { c: CodeChallenge; solved: boolean; onSolved: () => void }) {
  const [code, setCode] = useState(c.code)
  const [run, setRun] = useState<(RunResult & { hiddenFail: number }) | null>(null)
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    const vis = c.tests ?? []
    const r = await runCode('python', code, c.fn, [...vis, ...(c.hidden ?? [])])
    setRun({ ...r, results: r.results.slice(0, vis.length), hiddenFail: r.error ? 0 : r.results.slice(vis.length).filter((x) => !x.ok).length })
    setBusy(false)
    await db.code.update(c.id, { code, attempts: ((await db.code.get(c.id))?.attempts ?? 0) + 1 })
    if (!r.error && r.results.length && r.results.every((x) => x.ok) && !solved) {
      await db.code.update(c.id, { solved: true, solvedAt: Date.now(), code })
      onSolved()
    }
  }
  return (
    <IdeWindow
      file={`${c.fn ?? 'solucao'}.py`}
      actions={
        <button onClick={go} disabled={busy || solved} {...ide('ok')}>
          {busy ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} fill="currentColor" />} {solved ? 'Resolvido' : 'Rodar testes'}
        </button>
      }
    >
      <div className="grid lg:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)]">
        <div className="thin-scroll max-h-[520px] overflow-y-auto border-b border-white/5 p-5 text-[#c9cede] lg:border-r lg:border-b-0">
          <h2 className="font-display text-xl font-bold text-white">{c.title}</h2>
          <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap">{c.statement}</p>
          <FnChip fn={c.fn} />
          {c.examples.map((e, i) => (
            <div key={i} className="mt-2 rounded-lg bg-black/30 px-3 py-2 font-mono text-[12.5px]">
              {e.input} <span className="text-[#596071]">→</span> <span className="text-[#7ef0b5]">{e.output}</span>
            </div>
          ))}
        </div>
        <CodeEditor value={code} onChange={setCode} lang="python" bare onRun={() => void go()} />
      </div>
      {run && (
        <div className="border-t border-white/5 px-5 py-3 font-mono text-[12.5px]">
          {run.error && <p className="text-rose-300">{run.error}</p>}
          {run.results.map((r, i) => (
            <div key={i} className="flex items-start gap-2 text-[#c9cede]">
              {r.ok ? <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#2fcf9b]" /> : <XCircle size={14} className="mt-0.5 shrink-0 text-rose-400" />}
              <span className="min-w-0 break-all">
                {r.label} → <b className={r.ok ? 'text-[#7ef0b5]' : 'text-rose-300'}>{r.got}</b>
                {!r.ok && <span className="text-[#596071]"> (esperado {r.expected})</span>}
              </span>
            </div>
          ))}
          {run.hiddenFail > 0 && (
            <div className="mt-1 flex items-center gap-2 text-rose-300">
              <XCircle size={14} className="shrink-0 text-rose-400" /> {run.hiddenFail} {run.hiddenFail === 1 ? 'teste escondido falhou' : 'testes escondidos falharam'}
            </div>
          )}
          {run.logs.length > 0 && <pre className="mt-2 max-h-28 overflow-auto text-[#8a93a8]">{run.logs.join('\n')}</pre>}
        </div>
      )}
    </IdeWindow>
  )
}

export function InterviewSql({ c, solved, onSolved }: { c: SqlChallenge; solved: boolean; onSolved: () => void }) {
  const [code, setCode] = useState(c.code)
  const codeRef = useRef(code)
  codeRef.current = code
  const live = useLiveDb(() => freshDb(c.setup), c.id)
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const sqlSchema = useMemo(() => Object.fromEntries(live.schema.map((t) => [t.name, t.columns.map((x) => x.name)])), [live.schema])
  const check = async () => {
    const v = await checkSql(c, codeRef.current)
    setVerdict(v)
    if (v.ok && !solved) {
      await db.sql.update(c.id, { solved: true, solvedAt: Date.now(), code: codeRef.current })
      onSolved()
    }
  }
  return (
    <div className="space-y-3">
      <IdeWindow
        file="entrevista.sql"
        actions={
          <>
            <button onClick={() => live.run(codeRef.current)} {...ide('run')}>
              <Play size={13} fill="currentColor" /> Rodar
            </button>
            <button onClick={check} disabled={solved} {...ide('send')}>
              <ShieldCheck size={13} /> {solved ? 'Resolvido' : 'Conferir'}
            </button>
          </>
        }
      >
        <div className="grid lg:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)]">
          <div className="thin-scroll max-h-[520px] space-y-4 overflow-y-auto border-b border-white/5 p-5 text-[#c9cede] lg:border-r lg:border-b-0">
            <div>
              <h2 className="font-display text-xl font-bold text-white">{c.title}</h2>
              <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap">{c.statement}</p>
            </div>
            <SchemaPanel schema={live.schema} onPeek={(t) => live.run(`SELECT * FROM ${t} LIMIT 50;`)} />
          </div>
          <CodeEditor value={code} onChange={setCode} lang="sql" bare onRun={() => live.run(codeRef.current)} onSubmit={() => void check()} schema={sqlSchema} />
        </div>
        <TerminalLog log={live.log} onClear={() => live.setLog([])} />
      </IdeWindow>
      {verdict && !verdict.ok && <p className="rounded-xl bg-[#fff4e5] px-4 py-2.5 text-sm font-semibold text-[#7a4a00]">{verdict.reason}</p>}
    </div>
  )
}
