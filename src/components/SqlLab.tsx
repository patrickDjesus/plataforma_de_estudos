import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SqlMendi } from './SqlMendi'
import { logCodeError, sqlConcept } from '../db/codeErrors'
import { ConceptCard } from './ConceptCard'
import { CONCEPT_ROLES, conceptRule, parseConcept, seenConcepts } from '../lib/newConcept'
import { ide } from './ideButton'
import { useLiveQuery } from 'dexie-react-hooks'
import { Briefcase, CheckCircle2, ChevronDown, Database as DbIcon, Eye, KeyRound, Lightbulb, Loader2, MessageCircleQuestion, Play, RotateCcw, ShieldCheck, Sparkles, Table2, Terminal, Trash2, XCircle } from 'lucide-react'
import type { Database } from 'sql.js'
import { db, uid } from '../db/db'
import type { SqlChallenge } from '../db/types'
import { AIError, getAI } from '../lib/ai'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { showMascot } from '../lib/mascotBus'
import { checkSql, freshDb, loadSql, runScript, schemaOf, type Cell, type StepOut, type Verdict } from '../lib/sqlEngine'
import { askConfirm } from './confirm'
import { Capybara } from './Capybara'
import { CodeEditor, IdeWindow } from './CodeEditor'
import { Fx } from './Fx'
import { Countdown, RichText, TimeLimitPicker, WeakChips } from './CodeLab'
import { CareerCard, useCareer } from './CareerCard'
import { ROLES, SQL_LEVEL, deliveryScore, type Role } from '../lib/career'
import { SqlOffice } from './SqlOffice'
import { SqlHub, type HubDoor } from './SqlHub'
import { SqlTurno } from './SqlTurno'
import { SqlCaso } from './SqlCaso'
import { SqlAudit } from './SqlAudit'
import { BackToHub } from './SqlArcadeKit'

const TOPIC_GROUPS: { label: string; items: string[] }[] = [
  { label: 'Básico', items: ['Qualquer', 'SELECT e WHERE', 'ORDER BY e LIMIT', 'COUNT, SUM e AVG', 'GROUP BY e HAVING', 'JOIN', 'Subconsultas', 'INSERT, UPDATE e DELETE'] },
  { label: 'Avançado', items: ['Funções de janela', 'CTE (WITH)', 'CASE WHEN', 'Datas'] },
  { label: 'Engenharia de dados', items: ['Limpeza de dados', 'Qualidade de dados', 'Carga incremental', 'Modelo estrela', 'Modelagem (criar tabelas)', 'Índices e desempenho', 'Explorar banco desconhecido'] },
]
const TOPICS = TOPIC_GROUPS.flatMap((g) => g.items)
/** O que cada tema cobra (vai para a IA). */
const TOPIC_RULES: Record<string, string> = {
  'Funções de janela': 'ROW_NUMBER, RANK, DENSE_RANK, SUM/AVG OVER (PARTITION BY ... ORDER BY ...), LAG/LEAD. Ex.: "top 3 de cada categoria", "total acumulado por mês", "diferença para o mês anterior".',
  'CTE (WITH)': 'consulta em etapas com WITH (uma ou mais CTEs), inclusive WITH RECURSIVE quando fizer sentido (hierarquia, calendário).',
  'CASE WHEN': 'classificar linhas em faixas, contagem condicional (SUM(CASE WHEN ...)), pivotar colunas.',
  Datas: "datas em texto 'AAAA-MM-DD' com date(), strftime('%Y-%m', ...), julianday() para diferença de dias, 'últimos 30 dias', agrupar por mês/semana.",
  'Limpeza de dados': 'dados sujos de propósito: nomes com espaços e caixa diferente (TRIM, LOWER), duplicados, valores vazios vs NULL, números guardados como texto (CAST). Ele limpa com UPDATE/DELETE ou devolve a versão limpa num SELECT.',
  'Qualidade de dados': 'achar problemas: pedidos sem cliente (LEFT JOIN ... IS NULL), chaves duplicadas, valores fora da faixa, datas no futuro. A resposta é um relatório dos registros com problema.',
  'Carga incremental': 'existe uma tabela de staging com dados novos e alterados: inserir só os novos (INSERT ... SELECT ... WHERE NOT EXISTS) e/ou atualizar os que mudaram, sem duplicar. Pode usar INSERT ... ON CONFLICT DO UPDATE (upsert).',
  'Modelo estrela': 'tabela de fatos (vendas) e dimensões (produto, cliente, data/calendário): consultas analíticas que juntam fatos e dimensões e agregam por atributos das dimensões.',
  'Modelagem (criar tabelas)': 'tipo "alteracao": a mensagem descreve o negócio e os dados chegam numa tabela bruta (staging). Ele cria as tabelas normalizadas com os NOMES EXATOS de tabelas e colunas que o enunciado define (com PRIMARY KEY e FOREIGN KEY) e carrega os dados da staging. A conferência é um SELECT de relatório com JOIN nas tabelas novas.',
  'Índices e desempenho': 'a montagem gera uma tabela GRANDE com WITH RECURSIVE (20 mil a 50 mil linhas, nada de INSERT linha a linha). Tipo "alteracao": ele cria o índice certo para uma consulta lenta. O enunciado diz o NOME exato do índice e a consulta lenta. A conferência é: EXPLAIN QUERY PLAN <a consulta lenta> (assim só passa se o plano usar o índice).',
  'Explorar banco desconhecido': 'banco com 4 a 6 tabelas e nomes de colunas pouco óbvios, SEM explicar a estrutura no enunciado. Só a pergunta de negócio ("quem foi o cliente que mais gastou em março?"). Ele precisa explorar as tabelas sozinho.',
}
const BRAND = { from: '#38bdf8', to: '#0b5cad', ink: '#0b5cad', soft: '#e8f4ff', line: '#a9d6ff' }
const SANDBOX_KEY = 'mendonca-sql-livre'
const SANDBOX_CODE_KEY = 'mendonca-sql-livre-codigo'

/* ---------------- Prompts ---------------- */

export const sqlChallengePrompt = (level: string, topic: string, avoid: string[]) => `Você cria desafios de BANCO DE DADOS (SQL) para um estudante de Engenharia de Dados que quer ficar bom de verdade e passar em entrevista de vaga de dados.
O banco é SQLite 3.4x (aceita funções de janela, CTE, WITH RECURSIVE, upsert; sem SHOW, AUTO_INCREMENT, NOW(), ILIKE; datas como texto 'AAAA-MM-DD').
Nível: ${level}. Tema: ${topic === 'Qualquer' ? 'qualquer um adequado ao nível' : `${topic}: ${TOPIC_RULES[topic] ?? ''}`}.
Níveis: "Fácil" = uma tabela, filtro e ordem. "Médio" = GROUP BY, JOIN de 2 tabelas, subconsulta simples. "Difícil" = 3+ tabelas, funções de janela, CTE, CASE, datas, armadilhas com NULL e empate. "Entrevista" = pergunta típica de entrevista de analista/engenheiro de dados (top N por grupo, retenção, sessões, segundo maior, crescimento mês a mês), enunciado curto e direto. "Sênior" = problema real de engenharia de dados: deduplicar mantendo o mais recente, carga incremental com upsert, sessões e lacunas (gaps and islands), várias CTEs encadeadas e muitos dados gerados. "Tech Lead" = o mesmo nível do Sênior, com enunciado curto de diretor e uma armadilha nos dados que muda a resposta.
${avoid.length ? `Não repita estes desafios: ${avoid.slice(0, 15).join('; ')}.` : ''}
Regras:
- Um cenário realista e simples (loja, escola, clínica, streaming, delivery, biblioteca, time de futebol...), com 1 a 4 tabelas bem nomeadas em português, sem acento, snake_case.
- "montagem": CREATE TABLE com chaves primárias (e estrangeiras quando houver relação) e dados variados que deixem o desafio interessante (inclua casos que pegam quem erra: NULL, empate, valor no limite, duplicado). Fácil/Médio: 10 a 30 linhas por tabela com INSERT. Difícil/Entrevista/Sênior/Tech Lead: centenas de linhas geradas com WITH RECURSIVE + INSERT ... SELECT (use abs(random()) % N ou expressões com o contador para variar), mais algumas linhas escritas à mão com os casos especiais.
- "tipo": "consulta" quando a resposta é um SELECT; "alteracao" quando ele precisa mudar o banco (INSERT, UPDATE, DELETE, CREATE TABLE, ALTER TABLE).
- "solucao": o SQL certo. Para "consulta", termina com o SELECT da resposta. Se a ordem importa, peça a ordem no enunciado e use ORDER BY.
- "conferencia": só para "alteracao": um SELECT que mostra se o banco ficou certo (com ORDER BY). Para "consulta", deixe "".
- "enunciado": 2 a 4 frases dizendo exatamente o que trazer (quais colunas, em que ordem) ou o que mudar. Fale como um colega de trabalho pedindo algo.
- "dicas": exatamente 3 dicas, da mais leve para a mais forte: 1) a direção (o que pensar), 2) qual cláusula ou função usar, 3) metade da consulta pronta (o começo), sem entregar o fim.
- "codigoInicial": só um comentário SQL curto (-- ...) para ele começar.
Responda SOMENTE com JSON:
{"titulo":"curto","enunciado":"","tipo":"consulta","montagem":"","solucao":"","conferencia":"","dicas":["","",""],"codigoInicial":"-- "}`

const alternativesPrompt = (c: SqlChallenge) => `Desafio de SQL (SQLite): "${c.title}". ${c.statement}
Banco:
${c.setup.slice(0, 2500)}
Uma solução certa: ${c.solution}
Escreva 2 OUTRAS soluções certas, com técnicas diferentes entre si e da original (ex.: JOIN vs subconsulta, CTE vs subconsulta, janela vs GROUP BY), que devolvam exatamente o mesmo resultado no SQLite.
Responda SOMENTE com JSON: {"alternativas":[{"tecnica":"nome curto, ex.: Com CTE","sql":""}]}`

const explainPrompt = (c: SqlChallenge, code: string, v: Verdict) => `Você é a Mendi, tutora de banco de dados, paciente e direta. O aluno está aprendendo SQL (SQLite).
Desafio: "${c.title}". ${c.statement}
Banco:
${c.setup.slice(0, 2500)}
Resposta certa (NÃO mostre ao aluno): ${c.solution}
O que o aluno escreveu:
${code}
Resultado da conferência: ${v.ok ? 'certo' : v.reason}
${v.ok ? 'Elogie em 1 frase e dê 1 dica para escrever a consulta de um jeito ainda melhor.' : 'Explique em até 4 frases curtas onde está o erro e o que ele precisa pensar para corrigir. Não escreva a consulta pronta. Pode citar UMA palavra-chave ou cláusula que ele precisa usar.'}
Responda em texto simples, sem títulos. Use \`crase\` para nomes de tabela, coluna e comandos.`

/* ---------------- Peças ---------------- */

const fmtMs = (ms: number) => (ms < 1 ? 'menos de 1 ms' : ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1).replace('.', ',')} s`)

const fmtCell = (v: Cell) => (v === null ? 'NULL' : v instanceof Uint8Array ? `<${v.length} bytes>` : String(v))

/** Tabela de resultado no estilo terminal. */
export function ResultGrid({ columns, rows, max: start = 100 }: { columns: string[]; rows: Cell[][]; max?: number }) {
  // dá para ver tudo: "Mostrar mais" abre de 200 em 200 (antes parava nas 100 primeiras)
  const [max, setMax] = useState(start)
  return (
    <div className={`thin-scroll ${max > start ? 'max-h-[420px]' : 'max-h-[260px]'} overflow-auto rounded-lg border border-white/10`}>
      <table className="w-full border-collapse text-left font-mono text-[12px]">
        <thead className="sticky top-0 bg-[#232733]">
          <tr>
            {columns.map((c, i) => (
              <th key={i} className="border-b border-white/10 px-2.5 py-1.5 font-bold whitespace-nowrap text-[#7cc4ff]">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, max).map((r, i) => (
            <tr key={i} className="odd:bg-white/[.02] hover:bg-white/5">
              {r.map((v, j) => (
                <td key={j} className={`border-b border-white/5 px-2.5 py-1 whitespace-nowrap ${v === null ? 'text-[#596071] italic' : typeof v === 'number' ? 'text-[#ffd34d]' : 'text-[#e6e9f2]'}`}>
                  {fmtCell(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > max && (
        <div className="sticky left-0 flex flex-wrap items-center gap-2 px-2.5 py-1.5 font-mono text-[11px] text-[#8a93a8]">
          Mostrando {max} de {rows.length} linhas
          <button onClick={() => setMax((m) => m + 200)} className="rounded-md bg-white/10 px-2 py-0.5 font-bold text-white hover:bg-white/20">
            Mostrar mais 200
          </button>
          <button onClick={() => setMax(rows.length)} className="rounded-md bg-white/10 px-2 py-0.5 font-bold text-white hover:bg-white/20">
            Todas
          </button>
        </div>
      )}
    </div>
  )
}

type LogEntry = { id: number; out: StepOut[] }

/** Saída do terminal: cada execução empilha o que cada comando devolveu. */
export function TerminalLog({ log, onClear, fill = false }: { log: LogEntry[]; onClear: () => void; fill?: boolean }) {
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [log])
  return (
    <div className={`border-t border-white/5 bg-[#121419] ${fill ? 'flex min-h-0 flex-1 flex-col' : ''}`}>
      <div className="flex items-center gap-2 px-4 pt-2.5 pb-1">
        <Terminal size={13} className="text-[#596071]" />
        <span className="text-[10.5px] font-bold tracking-wider text-[#596071] uppercase">Terminal</span>
        {log.length > 0 && (
          <button onClick={onClear} className="ml-auto text-[11px] font-bold text-[#596071] hover:text-white">
            Limpar
          </button>
        )}
      </div>
      <div className={`thin-scroll space-y-3 overflow-y-auto px-4 pb-4 font-mono text-[12.5px] ${fill ? 'min-h-0 flex-1' : 'max-h-[380px] min-h-[110px]'}`}>
        {log.length === 0 && <p className="pt-1 text-[#596071]">Escreva um comando e aperte Shift+Enter (ou Rodar).</p>}
        {log.map((e) =>
          e.out.map((o, i) => (
            <div key={`${e.id}-${i}`} className="space-y-1.5">
              {o.sql && (
                <div className="flex gap-2 text-[#8a93a8]">
                  <span className="shrink-0 text-[#38bdf8]">sqlite&gt;</span>
                  <span className="line-clamp-3 break-all whitespace-pre-wrap">{o.sql}</span>
                </div>
              )}
              {o.kind === 'rows' ? (
                o.rows.length ? (
                  <>
                    <ResultGrid columns={o.columns} rows={o.rows} />
                    <div className="text-[11px] text-[#596071]">
                      {o.rows.length} linha{o.rows.length === 1 ? '' : 's'}
                      {o.ms !== undefined ? ` · ${fmtMs(o.ms)}` : ''}
                    </div>
                  </>
                ) : (
                  <div className="text-[#8a93a8]">(nenhuma linha)</div>
                )
              ) : o.kind === 'ok' ? (
                <div className="text-[#7ef0b5]">✓ ok{o.changes ? ` · ${o.changes} linha${o.changes === 1 ? '' : 's'} alterada${o.changes === 1 ? '' : 's'}` : ''}{o.ms !== undefined && o.ms >= 1 ? <span className="text-[#596071]"> · {fmtMs(o.ms)}</span> : null}</div>
              ) : (
                <div className="flex gap-2 rounded-lg bg-rose-500/10 px-2.5 py-1.5 text-rose-300">
                  <XCircle size={14} className="mt-0.5 shrink-0" />
                  {o.message}
                </div>
              )}
            </div>
          )),
        )}
        <div ref={end} />
      </div>
    </div>
  )
}

type Schema = ReturnType<typeof schemaOf>

/** Lista das tabelas do banco: colunas, chave e um botão para espiar os dados. */
export function SchemaPanel({ schema, onPeek }: { schema: Schema; onPeek: (table: string) => void }) {
  const [open, setOpen] = useState<Set<string>>(new Set())
  if (!schema.length) return <p className="text-[12.5px] text-[#8a93a8]">Banco vazio. Crie uma tabela com CREATE TABLE.</p>
  return (
    <div className="space-y-1.5">
      {schema.map((t) => {
        const on = !open.has(t.name)
        return (
          <div key={t.name} className="overflow-hidden rounded-xl border border-white/10 bg-white/[.03]">
            <div className="flex items-center gap-2 px-2.5 py-1.5">
              <button onClick={() => setOpen((s) => (s.has(t.name) ? new Set([...s].filter((x) => x !== t.name)) : new Set([...s, t.name])))} className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
                <ChevronDown size={13} className={`shrink-0 text-[#596071] transition ${on ? '' : '-rotate-90'}`} />
                <Table2 size={13} className="shrink-0 text-[#38bdf8]" />
                <span className="truncate font-mono text-[12.5px] font-bold text-white">{t.name}</span>
                <span className="text-[10.5px] text-[#596071]">{t.count}</span>
              </button>
              <button onClick={() => onPeek(t.name)} className="rounded-md px-1.5 py-0.5 text-[10.5px] font-bold text-[#7cc4ff] hover:bg-white/10" title={`SELECT * FROM ${t.name}`}>
                ver
              </button>
            </div>
            {on && (
              <div className="border-t border-white/5 px-2.5 py-1.5">
                {t.columns.map((c) => (
                  <div key={c.name} className="flex items-center gap-1.5 py-0.5 font-mono text-[11.5px]">
                    {c.pk ? <KeyRound size={11} className="shrink-0 text-[#ffd34d]" /> : <span className="w-[11px] shrink-0" />}
                    <span className="text-[#e6e9f2]">{c.name}</span>
                    <span className="ml-auto text-[10.5px] text-[#596071] uppercase">{c.type}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** Banco aberto em memória + terminal (usado no desafio e no terminal livre). */
export function useLiveDb(makeDb: () => Promise<Database>, key: string) {
  const ref = useRef<Database | null>(null)
  const [schema, setSchema] = useState<Schema>([])
  const [log, setLog] = useState<LogEntry[]>([])
  const [ready, setReady] = useState(false)
  const [err, setErr] = useState('')
  const make = useRef(makeDb)
  make.current = makeDb

  const reset = useCallback(async () => {
    setReady(false)
    try {
      ref.current?.close()
      ref.current = await make.current()
      setSchema(schemaOf(ref.current))
      setErr('')
    } catch (e) {
      setErr(`Não consegui montar o banco: ${String((e as Error)?.message ?? e)}`)
    }
    setReady(true)
  }, [])

  useEffect(() => {
    void reset()
    return () => {
      ref.current?.close()
      ref.current = null
    }
  }, [key, reset])

  const run = (sql: string) => {
    if (!ref.current || !sql.trim()) return null
    const out = runScript(ref.current, sql)
    setLog((l) => [...l, { id: Date.now() + Math.random(), out }].slice(-30))
    setSchema(schemaOf(ref.current))
    return out
  }
  return { db: ref, schema, log, setLog, run, reset, ready, err }
}

/* ---------------- Tela principal ---------------- */

export function SqlLab() {
  // Motor de SQL carregado antes do primeiro Rodar
  useEffect(() => void loadSql().catch(() => {}), [])
  const [door, setDoor] = useState<HubDoor | null>(null)
  return (
    <div key={door ?? 'hub'} className="home-panel">
      {!door && <SqlHub onPick={setDoor} />}
      {door === 'treino' && <SqlTreino onBack={() => setDoor(null)} />}
      {door === 'turno' && <SqlTurno onBack={() => setDoor(null)} />}
      {door === 'caso' && <SqlCaso onBack={() => setDoor(null)} />}
      {door === 'auditoria' && <SqlAudit onBack={() => setDoor(null)} />}
    </div>
  )
}

/** Treino: Desafios, Empresarial e Terminal livre (conta para o cargo). */
function SqlTreino({ onBack }: { onBack: () => void }) {
  const [view, setViewState] = useState<'desafios' | 'empresa' | 'livre'>(() => {
    try {
      const v = localStorage.getItem('mendonca-sql-aba')
      return v === 'empresa' || v === 'livre' ? v : 'desafios'
    } catch {
      return 'desafios'
    }
  })
  const setView = (v: typeof view) => {
    setViewState(v)
    try {
      localStorage.setItem('mendonca-sql-aba', v)
    } catch {
      /* ok */
    }
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <BackToHub onBack={onBack} />
        <h2 className="font-display text-2xl font-extrabold text-[#c2321f]">Treino</h2>
      </div>
      <CareerCard track="banco" color="#0b5cad" themes={TOPIC_GROUPS.flatMap((g) => g.items)} onGo={(w) => setView(w === 'empresa' ? 'empresa' : 'desafios')} />
      <div className="flex rounded-2xl bg-[#f1f3f8] p-1" role="tablist" style={{ width: 'fit-content' }}>
        {(
          [
            ['desafios', 'Desafios', <Sparkles key="s" size={15} />],
            ['empresa', 'Empresarial', <Briefcase key="e" size={15} />],
            ['livre', 'Terminal livre', <Terminal key="t" size={15} />],
          ] as const
        ).map(([id, label, icon]) => (
          <button
            key={id}
            role="tab"
            aria-selected={view === id}
            onClick={() => setView(id)}
            className={`flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${view === id ? 'bg-white shadow-[0_4px_10px_-6px_rgba(16,24,40,.4)]' : 'text-muted hover:text-ink'}`}
            style={view === id ? { color: BRAND.ink } : undefined}
          >
            {icon}
            {label}
          </button>
        ))}
      </div>
      <div key={view} className="home-panel">
        {view === 'desafios' ? <Challenges /> : view === 'empresa' ? <SqlOffice /> : <Sandbox />}
      </div>
    </div>
  )
}

/* ---------------- Desafios ---------------- */

/** Monta um desafio de banco (a própria solução tem que passar na conferência). */
async function buildSql(level: string, topic: string): Promise<SqlChallenge | null> {
  const ai = await getAI()
  if (!ai) throw new AIError('unavailable', 'O Claude não está disponível aqui. Abra o Mendonça pelo claude.ai.')
  await loadSql()
  const titles = (await db.sql.toArray()).map((h) => h.title)
  // A IA às vezes erra o SQL de montagem: confere rodando de verdade e tenta de novo uma vez
  for (let attempt = 0; attempt < 2; attempt++) {
    const o = await ai.json<{ titulo?: string; enunciado?: string; tipo?: string; montagem?: string; solucao?: string; conferencia?: string; dica?: string; dicas?: string[]; codigoInicial?: string; conceito?: unknown }>(
      sqlChallengePrompt(SQL_LEVEL[level as Role] ?? SQL_LEVEL.Estagiário, topic, titles) + (CONCEPT_ROLES.includes(level) ? conceptRule('sql', seenConcepts('sql')) : ''),
      { tier: attempt ? 'complex' : 'quick', fresh: true },
    )
    if (!o?.titulo || !o.enunciado || !o.montagem || !o.solucao) continue
    const c: SqlChallenge = {
      id: uid(),
      createdAt: Date.now(),
      level,
      topic,
      title: String(o.titulo),
      statement: String(o.enunciado),
      kind: o.tipo === 'alteracao' ? 'alteracao' : 'consulta',
      setup: String(o.montagem),
      solution: String(o.solucao),
      check: o.conferencia ? String(o.conferencia) : undefined,
      hint: o.dicas?.[0] ? String(o.dicas[0]) : o.dica ? String(o.dica) : undefined,
      hints: Array.isArray(o.dicas) ? o.dicas.map(String).filter(Boolean).slice(0, 3) : undefined,
      newConcept: CONCEPT_ROLES.includes(level) ? parseConcept(o.conceito) : undefined,
      code: String(o.codigoInicial || '-- Escreva seu SQL aqui\n'),
      solved: false,
      attempts: 0,
    }
    const v = await checkSql(c, c.solution).catch(() => ({ ok: false }) as Verdict)
    if (v.ok) return c
  }
  return null
}

/** Próximo desafio de banco já montado em segundo plano. */
const prefetched = new Map<string, Promise<SqlChallenge | null>>()
export function prefetchSql(level: string, topic: string) {
  const k = `${level}|${topic}`
  if (prefetched.has(k)) return
  const p = buildSql(level, topic).catch(() => null)
  prefetched.set(k, p)
  void p.then((c) => !c && prefetched.delete(k))
}
async function takeSql(level: string, topic: string) {
  const k = `${level}|${topic}`
  const p = prefetched.get(k)
  prefetched.delete(k)
  const ready = p ? await p : null
  return ready ? { ...ready, id: uid(), createdAt: Date.now() } : buildSql(level, topic)
}

function Challenges() {
  const history = useLiveQuery(() => db.sql.orderBy('createdAt').reverse().toArray(), [], [])
  const career = useCareer('banco')
  const level = career?.role ?? 'Estagiário'
  const [topic, setTopic] = useState(TOPICS[0])
  const [cur, setCur] = useState<SqlChallenge | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [limit, onLimit] = useState(0)
  const solved = history.filter((h) => h.solved).length

  const create = async () => {
    setLoading(true)
    setError('')
    try {
      const c = await takeSql(level, topic)
      if (!c) throw new Error()
      await db.sql.add(c)
      setCur(c)
      playSfx('pop')
    } catch (e) {
      setError(e instanceof AIError ? e.message : 'Não consegui montar um desafio que funcione agora. Tente de novo.')
    } finally {
      setLoading(false)
    }
  }

  if (cur) return <ChallengeView key={cur.id} initial={cur} limit={limit} onBack={() => setCur(null)} />

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1fr_300px]">
      <div className="rounded-[22px] border border-line bg-white p-5">
        <div className="mb-4 flex items-center gap-3">
          <Capybara pose="focado" size={64} />
          <div>
            <h2 className="text-xl font-bold">Novo desafio de banco</h2>
            <p className="text-sm text-muted">A Mendi monta um banco de verdade e te pede uma consulta. Você resolve no terminal.</p>
          </div>
        </div>

        <WeakChips list={history} onPick={setTopic} color={BRAND.ink} />
        <span className="mb-5 inline-block rounded-full bg-[#e8f4ff] px-2.5 py-0.5 text-xs font-bold text-[#0b5cad]">{level}</span>

        <div className="mb-2 text-xs font-bold tracking-wider text-muted uppercase">Tempo</div>
        <TimeLimitPicker value={limit} onChange={onLimit} color={BRAND.ink} soft={BRAND.soft} />

        <div className="mb-2 text-xs font-bold tracking-wider text-muted uppercase">Tema</div>
        <div className="mb-6 space-y-3">
          {TOPIC_GROUPS.map((g) => (
            <div key={g.label}>
              <div className="mb-1.5 text-[11px] font-semibold text-muted">{g.label}</div>
              <div className="flex flex-wrap gap-2">
                {g.items.map((t) => {
                  const on = topic === t
                  return (
                    <button key={t} onClick={() => setTopic(t)} className="rounded-xl border-2 px-3 py-1.5 font-mono text-[12.5px] font-bold transition" style={{ borderColor: on ? BRAND.ink : '#e6e8ee', background: on ? BRAND.soft : '#fff', color: on ? BRAND.ink : '#475569' }}>
                      {t}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        {error && <p className="mb-3 text-sm font-semibold text-rose-600">{error}</p>}
        <button
          onClick={create}
          disabled={loading || !career}
          className="act-btn inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 font-display text-base font-bold text-white disabled:opacity-70"
          style={{ background: `linear-gradient(145deg, ${BRAND.from}, ${BRAND.to})`, boxShadow: `0 12px 22px -12px ${BRAND.to}` }}
        >
          {loading ? <Loader2 size={18} className="animate-spin" /> : <DbIcon size={18} />}
          {loading ? 'Montando o banco…' : 'Gerar desafio'}
        </button>
      </div>

      <div className="overflow-hidden rounded-[20px] bg-[#16181d] text-[#e6e9f2]">
        <div className="flex items-center justify-between border-b border-white/5 bg-[#1d2027] px-4 py-3">
          <span className="text-xs font-bold tracking-wider text-[#8a93a8] uppercase">Seus desafios</span>
          {history.length > 0 && (
            <span className="rounded-full bg-[#38bdf8]/15 px-2 py-0.5 text-[11px] font-bold text-[#7cc4ff]">
              {solved}/{history.length}
            </span>
          )}
        </div>
        {history.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-[#8a93a8]">Nenhum ainda.</p>
        ) : (
          <div className="thin-scroll max-h-[440px] overflow-y-auto py-1.5">
            {history.map((h) => (
              <div key={h.id} className="group flex items-center gap-2.5 px-3 py-1.5 hover:bg-white/5">
                {h.solved ? <CheckCircle2 size={15} className="shrink-0 text-[#38bdf8]" /> : <span className="h-[15px] w-[15px] shrink-0 rounded-full border-2 border-[#596071]" />}
                <button onClick={() => setCur(h)} className="min-w-0 flex-1 text-left">
                  <div className="truncate text-[12.5px] font-semibold">{h.title}</div>
                  <div className="text-[10.5px] text-[#8a93a8]">
                    {h.level} · {h.topic}
                  </div>
                </button>
                <button onClick={async () => (await askConfirm('Apagar este desafio?')) && db.sql.delete(h.id)} className="rounded p-1 text-[#596071] opacity-0 transition group-hover:opacity-100 hover:text-rose-400" title="Apagar">
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function ChallengeView({ initial, onBack, limit = 0 }: { initial: SqlChallenge; onBack: () => void; limit?: number }) {
  const [cur, setCur] = useState(initial)
  const [code, setCode] = useState(initial.code)
  const live = useLiveDb(() => freshDb(cur.setup), cur.id)
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [busy, setBusy] = useState<'' | 'conferir' | 'explicar'>('')
  const [talk, setTalk] = useState('')
  const [hintLevel, setHintLevel] = useState(0)
  const [showSolution, setShowSolution] = useState(false)
  const [startedAt] = useState(() => Date.now())
  const [altBusy, setAltBusy] = useState(false)
  const hints = cur.hints?.length ? cur.hints : cur.hint ? [cur.hint] : []
  const box = useRef<HTMLDivElement>(null)
  const codeRef = useRef(code)
  codeRef.current = code

  const persist = (patch: Partial<SqlChallenge>) => {
    setCur((c) => ({ ...c, ...patch }))
    void db.sql.update(cur.id, patch)
  }
  // Salva o que ele escreveu (sem pressa)
  useEffect(() => {
    const t = window.setTimeout(() => void db.sql.update(cur.id, { code }), 600)
    return () => window.clearTimeout(t)
  }, [code, cur.id])

  const runNow = () => live.run(codeRef.current)

  const conferir = async () => {
    setBusy('conferir')
    setTalk('')
    try {
      const v = await checkSql(cur, codeRef.current)
      setVerdict(v)
      const first = v.ok && !cur.solved
      const mark = first && !cur.sawSolution && (ROLES as readonly string[]).includes(cur.level) ? { career: { role: cur.level, score: deliveryScore(cur.level === ROLES[0] ? Math.max(0, cur.attempts - 1) : cur.attempts, cur.usedHints ?? 0), at: Date.now(), topic: cur.topic } } : {}
      persist({ attempts: cur.attempts + 1, ...(first ? { solved: true, solvedAt: Date.now(), ...mark } : {}) })
      if (first && !cur.pipeline && cur.topic) prefetchSql(cur.level, cur.topic)
      if (v.ok) {
        playSfx('ok')
        const [x, y] = centerOf(box.current)
        confetti(x, y, 70, ['#38bdf8', '#ffd34d', '#ffffff', '#0b5cad'])
        if (!cur.solved) showMascot({ pose: 'comemorando', title: 'Consulta certinha!', text: 'O banco respondeu exatamente o que foi pedido.', autoHideMs: 5000 })
      } else {
        playSfx('bad')
        void logCodeError({ track: 'banco', challengeId: cur.id, title: cur.title, statement: cur.statement, code: codeRef.current, solution: cur.solution, why: v.reason ?? '', concept: sqlConcept(v.reason, cur.topic) }).catch(() => undefined)
      }
    } finally {
      setBusy('')
    }
  }

  /** Outros jeitos certos: a IA sugere, o banco confere, e só aparece o que dá o mesmo resultado. */
  const alternatives = async () => {
    setAltBusy(true)
    try {
      const ai = await getAI()
      if (!ai) throw new Error()
      const o = await ai.json<{ alternativas?: { tecnica?: string; sql?: string }[] }>(alternativesPrompt(cur), { fresh: true })
      const ok: { label: string; sql: string }[] = [{ label: 'A solução da Mendi', sql: cur.solution }]
      for (const a of o?.alternativas ?? []) {
        if (!a?.sql) continue
        const v = await checkSql(cur, String(a.sql)).catch(() => ({ ok: false }) as Verdict)
        if (v.ok) ok.push({ label: String(a.tecnica ?? 'Outro jeito'), sql: String(a.sql) })
      }
      persist({ alternatives: ok })
    } catch {
      persist({ alternatives: [{ label: 'A solução da Mendi', sql: cur.solution }] })
    } finally {
      setAltBusy(false)
    }
  }

  const explicar = async () => {
    if (!verdict) return
    setBusy('explicar')
    try {
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'O Claude não está disponível aqui.')
      const t = await ai.text(explainPrompt(cur, codeRef.current, verdict), { fresh: true })
      setTalk(t.trim())
      persist({ feedback: t.trim() })
    } catch (e) {
      setTalk(e instanceof AIError ? e.message : 'Não consegui falar com a Mendi agora.')
    } finally {
      setBusy('')
    }
  }

  const sqlSchema = useMemo(() => Object.fromEntries(live.schema.map((t) => [t.name, t.columns.map((c) => c.name)])), [live.schema])

  return (
    <div ref={box} className="space-y-4">
      <button onClick={onBack} className="text-xs font-bold text-muted hover:text-ink">
        ← Desafios
      </button>
      <IdeWindow
        peekHint={`${cur.topic} ${cur.title}`}
        file={`${cur.title.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 32) || 'desafio'}.sql`}
        goal={
          <>
            <div className="mb-1 font-bold text-white">{cur.title}</div>
            <p className="whitespace-pre-wrap">{cur.statement}</p>
          </>
        }
        actions={
          <>
            {limit > 0 && <Countdown startedAt={startedAt} minutes={limit} stopped={cur.solved} />}
            {hints.length > 0 && hintLevel < hints.length && (
              <button
                onClick={() => {
                  setHintLevel((v) => v + 1)
                  if (!cur.solved && hintLevel + 1 > (cur.usedHints ?? 0)) persist({ usedHints: hintLevel + 1 })
                }}
                {...ide('hint')} title="Cada clique mostra uma dica mais forte">
                <Lightbulb size={13} /> Dica {hints.length > 1 ? `${hintLevel + 1}/${hints.length}` : ''}
                {!cur.solved && hintLevel + 1 > (cur.usedHints ?? 0) && <span className="opacity-70">−1,5</span>}
              </button>
            )}
            <button
              onClick={async () => {
                if (showSolution) return setShowSolution(false)
                const counts = !cur.solved && !cur.sawSolution && (ROLES as readonly string[]).includes(cur.level)
                const msg = counts ? 'Ver a solução? Entra como nota 0 na sua média de promoção.' : 'Ver a solução?'
                if (await askConfirm(msg, false, { title: 'Ver solução', yes: 'Ver mesmo assim', no: 'Vou tentar' })) {
                  setShowSolution(true)
                  if (!cur.solved && !cur.sawSolution) persist({ sawSolution: true, ...(counts ? { career: { role: cur.level, score: 0, at: Date.now(), topic: cur.topic, fail: true } } : {}) })
                }
              }}
              {...ide('ghost')}
            >
              <Eye size={13} /> Solução
            </button>
            <button
              onClick={async () => {
                if (await askConfirm('Voltar o banco para como ele começou? O que você alterou nele some (seu código fica).', false)) {
                  await live.reset()
                  live.setLog([])
                }
              }}
              {...ide('ghost')}
              title="Recriar o banco do zero"
            >
              <RotateCcw size={13} /> Resetar banco
            </button>
            <button onClick={runNow} disabled={!live.ready} {...ide('run')} title="Shift+Enter">
              <Play size={13} fill="currentColor" /> Rodar
            </button>
            <button onClick={conferir} disabled={!!busy || !code.trim()} {...ide('send')}>
              {busy === 'conferir' ? <Loader2 size={13} className="animate-spin" /> : <ShieldCheck size={13} />} Conferir
            </button>
          </>
        }
      >
        <div className="grid lg:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)]">
          <div className="thin-scroll max-h-[520px] space-y-4 overflow-y-auto border-b border-white/5 p-5 text-[#c9cede] lg:border-r lg:border-b-0">
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-bold text-[#8a93a8]">{cur.level}</span>
                <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#8a93a8]">{cur.kind === 'consulta' ? 'consulta' : 'alterar o banco'}</span>
                {cur.solved && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#38bdf8]/15 px-2 py-0.5 text-[11px] font-bold text-[#7cc4ff]">
                    <CheckCircle2 size={11} /> resolvido
                  </span>
                )}
              </div>
              <h2 className="font-display text-xl font-bold text-white">{cur.title}</h2>
              <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap">{cur.statement}</p>
              {cur.kind === 'consulta' && <p className="mt-2 text-[12px] text-[#8a93a8]">A resposta é o último SELECT do seu código.</p>}
            </div>
            {cur.newConcept && <ConceptCard concept={cur.newConcept} area="sql" dark />}
            {hints.slice(0, hintLevel).map((h, i) => (
              <div key={i} className="capi-pop rounded-xl border border-[#ffd34d]/30 bg-[#ffd34d]/10 px-3.5 py-2.5 text-sm whitespace-pre-wrap text-[#ffe08a]">
                <Fx name="bulb" /> <b>Dica {i + 1}:</b> {h}
              </div>
            ))}
            {showSolution && <pre className="capi-pop thin-scroll overflow-x-auto rounded-xl bg-black/30 px-3.5 py-3 font-mono text-[12.5px] leading-[1.55] whitespace-pre-wrap text-[#e6e9f2]">{cur.solution}</pre>}
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-[10.5px] font-bold tracking-wider text-[#596071] uppercase">
                <DbIcon size={12} /> Tabelas
              </div>
              {live.err ? <p className="text-sm text-rose-300">{live.err}</p> : <SchemaPanel schema={live.schema} onPeek={(t) => live.run(`SELECT * FROM ${t} LIMIT 50;`)} />}
            </div>
          </div>
          <div className="flex min-w-0 flex-col">
            <CodeEditor value={code} onChange={setCode} lang="sql" bare onRun={runNow} onSubmit={() => !busy && code.trim() && conferir()} schema={sqlSchema} />
          </div>
        </div>
        <TerminalLog log={live.log} onClear={() => live.setLog([])} />
      </IdeWindow>

      {verdict && (
        <div className={`capi-pop flex items-start gap-4 rounded-[20px] border-2 bg-white p-5 ${verdict.ok ? 'border-[#a9d6ff]' : 'border-[#ffe08a]'}`}>
          <Capybara pose={verdict.ok ? 'comemorando' : 'pensando'} size={78} />
          <div className="min-w-0 flex-1">
            <div className={`font-display text-lg font-bold ${verdict.ok ? 'text-[#0b5cad]' : 'text-[#b7791f]'}`}>{verdict.ok ? 'Certo!' : 'Ainda não'}</div>
            {verdict.ok && (
              <p className="mt-0.5 text-sm text-slate-700">
                {cur.career ? `Nota ${String(cur.career.score).replace('.', ',')} para a promoção.` : cur.sawSolution && (ROLES as readonly string[]).includes(cur.level) ? 'Nota 0 na promoção (você viu a solução).' : ''}
              </p>
            )}
            {!verdict.ok && <p className="mt-0.5 text-sm text-slate-700">{verdict.reason}</p>}
            {!verdict.ok && verdict.expected && (
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {(
                  [
                    ['O seu', verdict.got],
                    ['O esperado', verdict.expected],
                  ] as const
                ).map(([label, r]) => (
                  <div key={label} className="min-w-0 rounded-xl bg-[#16181d] p-2.5">
                    <div className="mb-1.5 text-[10.5px] font-bold tracking-wider text-[#8a93a8] uppercase">
                      {label}
                      {r ? ` · ${r.rows.length} linha${r.rows.length === 1 ? '' : 's'}` : ''}
                    </div>
                    {r ? <ResultGrid columns={r.columns} rows={r.rows} max={12} /> : <p className="font-mono text-[12px] text-[#596071]">(nada)</p>}
                  </div>
                ))}
              </div>
            )}
            {talk && (
              <div className="capi-pop mt-3 rounded-xl bg-[#f6f8fb] px-3.5 py-2.5 text-sm text-slate-700">
                <RichText text={talk} />
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {!talk && (
                <button onClick={explicar} disabled={!!busy} className="act-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-display text-sm font-bold text-white disabled:opacity-60" style={{ background: 'linear-gradient(145deg,#7cc4ff,#0b5cad)', boxShadow: '0 10px 18px -10px #0b5cad' }}>
                  {busy === 'explicar' ? <Loader2 size={15} className="animate-spin" /> : <MessageCircleQuestion size={15} />}
                  {verdict.ok ? 'Dá pra melhorar?' : 'Me explica o erro'}
                </button>
              )}
              {verdict.ok && !cur.alternatives?.length && (
                <button onClick={alternatives} disabled={altBusy} className="act-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-display text-sm font-bold text-white disabled:opacity-60" style={{ background: 'linear-gradient(145deg,#c4a8ff,#7b4dff)', boxShadow: '0 10px 18px -10px #7b4dff' }}>
                  {altBusy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />} Outros jeitos de resolver
                </button>
              )}
              {verdict.ok && (
                <button onClick={onBack} className="act-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-sm font-bold text-white" style={{ background: 'linear-gradient(145deg,#4ade80,#059669)', boxShadow: '0 10px 18px -10px #059669' }}>
                  Próximo desafio
                </button>
              )}
            </div>
            {verdict.ok && cur.alternatives && cur.alternatives.length > 0 && (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {cur.alternatives.map((a, i) => (
                  <div key={i} className="min-w-0 rounded-xl bg-[#16181d] p-3">
                    <div className="mb-1.5 text-[11px] font-bold tracking-wider text-[#7cc4ff] uppercase">{a.label}</div>
                    <pre className="thin-scroll overflow-x-auto font-mono text-[12px] leading-relaxed whitespace-pre-wrap text-[#e6e9f2]">{a.sql}</pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------------- Terminal livre ---------------- */

const readSandbox = (): Uint8Array | null => {
  try {
    const b64 = localStorage.getItem(SANDBOX_KEY)
    if (!b64) return null
    const bin = atob(b64)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  } catch {
    return null
  }
}
const writeSandbox = (bytes: Uint8Array | null) => {
  try {
    if (!bytes) return localStorage.removeItem(SANDBOX_KEY)
    let s = ''
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    localStorage.setItem(SANDBOX_KEY, btoa(s))
  } catch {
    /* sem espaço ou bloqueado: o banco fica só nesta sessão */
  }
}
const SANDBOX_START = `-- Seu banco, do seu jeito. Shift+Enter roda.
CREATE TABLE IF NOT EXISTS clientes (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL,
  cidade TEXT
);

INSERT INTO clientes (nome, cidade) VALUES ('Ana', 'Curitiba'), ('Bruno', 'Recife');

SELECT * FROM clientes;
`

function Sandbox() {
  const [code, setCode] = useState(() => {
    try {
      return localStorage.getItem(SANDBOX_CODE_KEY) ?? SANDBOX_START
    } catch {
      return SANDBOX_START
    }
  })
  const live = useLiveDb(async () => {
    const SQL = await loadSql()
    const saved = readSandbox()
    return saved ? new SQL.Database(saved) : new SQL.Database()
  }, 'livre')
  const codeRef = useRef(code)
  codeRef.current = code
  useEffect(() => {
    try {
      localStorage.setItem(SANDBOX_CODE_KEY, code)
    } catch {
      /* ignora */
    }
  }, [code])

  const run = (sql: string) => {
    live.run(sql)
    if (live.db.current) writeSandbox(live.db.current.export())
  }
  const sqlSchema = useMemo(() => Object.fromEntries(live.schema.map((t) => [t.name, t.columns.map((c) => c.name)])), [live.schema])
  const schemaText = live.schema.map((t) => `${t.name}(${t.columns.map((c) => c.name).join(', ')})`).join('\n')
  const lastOut = (live.log[live.log.length - 1]?.out ?? [])
    .map((o) => (o.kind === 'error' ? `Erro: ${o.message}` : o.kind === 'ok' ? `${o.changes} linha(s) alterada(s)` : `${o.columns.join(' | ')}\n${o.rows.slice(0, 10).map((r) => r.join(' | ')).join('\n')}${o.rows.length > 10 ? `\n… ${o.rows.length} linhas` : ''}`))
    .join('\n\n')

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
    <IdeWindow
      file="meu_banco.db"
      actions={
        <>
          <button
            onClick={async () => {
              if (!(await askConfirm('Apagar o banco inteiro do terminal livre? Todas as tabelas somem.'))) return
              writeSandbox(null)
              await live.reset()
              live.setLog([])
            }}
            {...ide('ghost')}
          >
            <Trash2 size={13} /> Apagar banco
          </button>
          <button onClick={() => run(codeRef.current)} disabled={!live.ready} {...ide('send')} title="Shift+Enter">
            <Play size={13} fill="currentColor" /> Rodar
          </button>
        </>
      }
    >
      <div className="grid lg:grid-cols-[260px_minmax(0,1fr)]">
        <div className="thin-scroll max-h-[520px] overflow-y-auto border-b border-white/5 p-4 lg:border-r lg:border-b-0">
          <div className="mb-2 flex items-center gap-1.5 text-[10.5px] font-bold tracking-wider text-[#596071] uppercase">
            <DbIcon size={12} /> Tabelas
          </div>
          <SchemaPanel schema={live.schema} onPeek={(t) => run(`SELECT * FROM ${t} LIMIT 50;`)} />
          <p className="mt-4 text-[11.5px] leading-relaxed text-[#596071]">O banco fica salvo neste navegador. Tudo o que o SQLite aceita funciona aqui.</p>
        </div>
        <CodeEditor value={code} onChange={setCode} lang="sql" bare onRun={() => run(codeRef.current)} schema={sqlSchema} />
      </div>
      <TerminalLog log={live.log} onClear={() => live.setLog([])} />
    </IdeWindow>
    <SqlMendi code={code} output={lastOut} schema={schemaText} onPaste={(s) => setCode((c) => `${c.replace(/\s*$/, '')}\n${s.replace(/^\n/, '')}`)} />
    </div>
  )
}
