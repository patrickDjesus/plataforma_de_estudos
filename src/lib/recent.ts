import { shuffleAlts } from './shuffleAlts'
import type { CodeChallenge, Note, OfficeProject, SqlChallenge, SqlProject } from '../db/types'
import { MIN_WORDS, noteText, wordCount } from './recall'

/** Algo que você fez no site (nota, código, consulta) e que volta na Recuperação para revisar. */
export type RecentKind = 'nota' | 'codigo' | 'sql' | 'empresa-sql' | 'empresa-codigo'
export interface RecentItem {
  id: string
  kind: RecentKind
  title: string
  at: number
  subjectId?: string
  topicId?: string
  /** Texto que a Mendi usa para perguntar (o que você escreveu de verdade). */
  material: string
}

export const RECENT_KIND: Record<RecentKind, string> = {
  nota: 'Nota',
  codigo: 'Código',
  sql: 'SQL',
  'empresa-sql': 'SQL · Empresarial',
  'empresa-codigo': 'Código · Empresarial',
}

/** Agenda de cada item: última revisão, próxima em `gap` dias; `fim` = firme, não volta mais. */
export interface RecentMark {
  at: number
  gap: number
  score: number
  n: number
  fim?: boolean
}
export type RecentMarks = Record<string, RecentMark>
export const RECENT_KEY = 'revisar-feito'
export const RECENT_DAYS = 7
export const RECENT_SESSION = 4
const DAY = 86_400_000
const MAX_MATERIAL = 1400

const cut = (s: string, n = MAX_MATERIAL) => (s.length > n ? `${s.slice(0, n)}\n…` : s)
const dayStart = (t: number) => {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export interface RecentData {
  notes: Note[]
  code: CodeChallenge[]
  sql: SqlChallenge[]
  sqlProjects: SqlProject[]
  projects: OfficeProject[]
  codeSubjectId?: string
  sqlSubjectId?: string
}

/** Tudo que você fez nos últimos 7 dias, sem contar hoje (o de hoje ainda está fresco). */
export function collectRecent(d: RecentData, now: number, days = RECENT_DAYS): RecentItem[] {
  const today = dayStart(now)
  const from = today - days * DAY
  const inWin = (t?: number) => !!t && t >= from && t < today
  const out: RecentItem[] = []
  for (const n of d.notes) {
    const txt = noteText(n.content)
    if (inWin(n.updatedAt) && wordCount(txt) >= MIN_WORDS)
      out.push({ id: `nota:${n.id}`, kind: 'nota', title: n.title || 'Nota', at: n.updatedAt, subjectId: n.subjectId, topicId: n.topicId, material: cut(txt) })
  }
  for (const c of d.code) {
    if (!c.solved || !inWin(c.solvedAt)) continue
    out.push({
      id: `codigo:${c.id}`,
      kind: 'codigo',
      title: c.title,
      at: c.solvedAt!,
      subjectId: d.codeSubjectId,
      material: cut(`Linguagem: ${c.lang}\nPedido: ${c.statement}\n\nCódigo que ele escreveu:\n${c.code}`),
    })
  }
  for (const s of d.sql) {
    if (!s.solved || !inWin(s.solvedAt)) continue
    out.push({
      id: `sql:${s.id}`,
      kind: 'sql',
      title: s.title,
      at: s.solvedAt!,
      subjectId: d.sqlSubjectId,
      material: cut(
        s.pipeline
          ? `Pipeline (SQL extrai, Python transforma). Pedido: ${s.statement}\n\nSELECT de extração:\n${s.pipeline.extract}\n\nPython que ele escreveu:\n${s.code}`
          : `Pedido: ${s.statement}\n\nTabelas (setup):\n${cut(s.setup, 500)}\n\nSQL que ele escreveu:\n${s.code}`,
      ),
    })
  }
  for (const p of d.sqlProjects)
    for (const t of p.tasks) {
      if (!t.done || !inWin(t.doneAt)) continue
      out.push({
        id: `empresa-sql:${p.id}:${t.id}`,
        kind: 'empresa-sql',
        title: t.title,
        at: t.doneAt!,
        subjectId: d.sqlSubjectId,
        material: cut(`Empresa: ${p.company}. Pedido do gerente: ${t.message}\n\nSQL que ele entregou:\n${t.code || t.solution}`),
      })
    }
  for (const p of d.projects)
    for (const t of p.tasks) {
      const at = t.done ? (t.log ?? []).filter((l) => l.t === 'revisao' && l.ok).at(-1)?.at : undefined
      if (!inWin(at)) continue
      out.push({
        id: `empresa-codigo:${p.id}:${t.id}`,
        kind: 'empresa-codigo',
        title: t.title,
        at: at!,
        subjectId: d.codeSubjectId,
        material: cut(`Empresa: ${p.company} (${p.fileName}, ${p.lang}). Pedido: ${t.message}\n\nArquivo dele hoje:\n${p.code}`),
      })
    }
  return out
}

/** Volta para revisar? Nunca revisado: sim. Revisado: quando passa o intervalo, até ficar firme. */
export function recentDue(m: RecentMark | undefined, now: number): boolean {
  if (!m) return true
  if (m.fim) return false
  return now - m.at >= m.gap * DAY - DAY / 4
}

/** Próxima agenda pela nota (0–10): mal = amanhã, médio = 3 dias, bem = 7 dias; bem 2× seguidas = firme. */
export function nextMark(prev: RecentMark | undefined, score: number, now: number): RecentMark {
  const gap = score >= 8 ? 7 : score >= 5 ? 3 : 1
  const fim = score >= 8 && (prev?.score ?? 0) >= 8
  return { at: now, gap, score, n: (prev?.n ?? 0) + 1, fim }
}

/**
 * Fila de hoje: do que você fez na semana (e o que ficou mal revisado, mesmo mais antigo).
 * Ontem vem primeiro, depois o que você errou, depois o mais recente.
 */
export function recentQueue(all: RecentItem[], marks: RecentMarks, now: number, older: RecentItem[] = []): RecentItem[] {
  const ids = new Set(all.map((i) => i.id))
  const pool = [...all, ...older.filter((i) => !ids.has(i.id) && marks[i.id] && !marks[i.id].fim)]
  const yesterday = dayStart(now) - DAY
  return pool
    .filter((i) => recentDue(marks[i.id], now))
    .sort((a, b) => {
      const ya = a.at >= yesterday ? 0 : 1
      const yb = b.at >= yesterday ? 0 : 1
      if (ya !== yb) return ya - yb
      const sa = marks[a.id]?.score ?? 11
      const sb = marks[b.id]?.score ?? 11
      if (sa !== sb) return sa - sb
      return b.at - a.at
    })
}

export interface RecentQ {
  item: string
  q: string
  code?: string
  opcoes: string[]
  certa: number
  porque: string
}

export function recentPrompt(items: RecentItem[]): string {
  const blocks = items.map((i) => `### ID ${i.id} (${RECENT_KIND[i.kind]}: ${i.title})\n${i.material}`).join('\n\n')
  return `Você é a Mendi, tutora. O aluno fez estas coisas nos últimos dias no site de estudos. Crie uma revisão que faz ele relembrar o que APRENDEU fazendo essas coisas (os comandos, o raciocínio, as ideias), partindo do que ELE MESMO fez.
Para CADA item, crie 2 perguntas de múltipla escolha (4 opções, só 1 certa), em português do Brasil:
- Código/SQL: use o código DELE para revisar o RACIOCÍNIO e os COMANDOS que ele usou. Tipos bons: "complete a lacuna" com ____ no lugar de um COMANDO ou CLÁUSULA (WHERE, JOIN … ON, GROUP BY, HAVING, ORDER BY, a função, a condição do if, o laço); "o que esse trecho retorna" (mostre no "code" ou no enunciado TODOS os dados de entrada necessários e calcule com cuidado); "por que ele precisou de X aqui"; "o que mudaria se trocasse X por Y". Coloque o trecho em "code" quando a pergunta depende dele. Nunca mostre a resposta dentro do trecho.
- PROIBIDO perguntar dados decorados do exercício: ids, valores, preços, quantidades, datas, nomes de clientes/produtos, nomes de tabelas ou colunas inventados, números de linha. Lacuna nunca fica no lugar de um valor literal (número, texto entre aspas, data). Teste: alguém que entendeu o conceito, mas NÃO lembra os dados do exercício, tem que conseguir responder só olhando a pergunta.
- Nota: pergunte as ideias principais que ele escreveu (definição, causa, exemplo, fórmula), como lembraria numa prova.
Opções erradas plausíveis (erros que um estudante cometeria), do mesmo tamanho da certa. "porque": 1 frase curta.
Itens:

${blocks}

Responda só JSON: {"perguntas":[{"item":"ID exato","q":"...","code":"trecho ou vazio","opcoes":["...","...","...","..."],"certa":0,"porque":"..."}]}`
}

/**
 * Lacuna que esconde dado decorado do exercício (id, preço, quantidade, data): ninguém lembra isso.
 * Pega lacuna dentro de VALUES, entre aspas ou depois de = / IN, e resposta certa que é quase só número.
 */
export function asksMemorizedData(code: string, q: string, answer: string): boolean {
  const text = `${q}\n${code}`
  if (!text.includes('____')) return false
  if (/VALUES\s*\([^)]*____/i.test(code) || /'[^'\n]*____[^'\n]*'/.test(text)) return true
  if (/(=|<>|!=|<|>|\bIN\s*\(|\bLIMIT)\s*____/i.test(code)) {
    const t = answer.replace(/\(.*?\)/g, '').replace(/\s+/g, '')
    if (t && /^[\d.,;e'"\-/:]+$/i.test(t)) return true
  }
  const plain = answer.replace(/\(.*?\)/g, '').replace(/\s+/g, '')
  const digits = (plain.match(/\d/g) || []).length
  return plain.length > 0 && digits / plain.length >= 0.5
}

/** Confere a resposta da IA: só fica pergunta com 4 opções, certa válida e item conhecido. */
export function parseRecentQs(raw: unknown, items: RecentItem[]): RecentQ[] {
  const ids = new Set(items.map((i) => i.id))
  const list = (raw as { perguntas?: unknown })?.perguntas
  if (!Array.isArray(list)) return []
  const out: RecentQ[] = []
  for (const x of list) {
    const o = x as Record<string, unknown>
    const opcoes = Array.isArray(o.opcoes) ? o.opcoes.map((v) => String(v ?? '').trim()) : []
    const certa = Number(o.certa)
    const item = String(o.item ?? '')
    const q = String(o.q ?? '').trim()
    if (!ids.has(item) || !q || opcoes.length < 2 || opcoes.some((v) => !v) || !Number.isInteger(certa) || certa < 0 || certa >= opcoes.length) continue
    const code = String(o.code ?? '').trim()
    if (asksMemorizedData(code, q, opcoes[certa])) continue
    const mix = shuffleAlts({ alternativas: opcoes.slice(0, 5), correta: certa, resolucao: String(o.porque ?? '').trim() })
    out.push({ item, q, code: code || undefined, opcoes: mix.alternativas, certa: mix.correta ?? certa, porque: mix.resolucao ?? '' })
  }
  // mantém a ordem dos itens (as 2 do mesmo item juntas)
  return items.flatMap((i) => out.filter((q) => q.item === i.id).slice(0, 3))
}

/** Nota do item (0–10) pelas perguntas dele. */
export function itemScore(qs: RecentQ[], answers: Record<number, number>, item: string): number | null {
  const idx = qs.map((q, i) => (q.item === item ? i : -1)).filter((i) => i >= 0)
  if (!idx.length) return null
  const ok = idx.filter((i) => answers[i] === qs[i].certa).length
  return Math.round((ok / idx.length) * 10)
}

/**
 * A alternativa é código (vai em fonte de código)? Antes bastava um "(" ou "=" e frase comum
 * ("Usar a média (soma = total)") saía em fonte de código.
 */
export function looksLikeCode(o: string): boolean {
  const t = o.trim()
  const words = t.split(/\s+/).filter((w) => /^[a-zà-ú]{3,}[,.;:]?$/i.test(w) && !/^(select|from|where|join|group|order|having|limit|return|def|for|while|print|and|not)$/i.test(w.replace(/[,.;:]$/, '')))
  if (words.length >= 5 || /[ãõçáéíóúâê]/i.test(t.replace(/'[^']*'|"[^"]*"/g, ''))) return false
  return /^\s*(SELECT|WITH|INSERT|UPDATE|DELETE|CREATE)\b/.test(t) || /\b(def|return|print|len|range)\b/.test(t) || /[{};]|==|!=|<=|>=|=>|\w\[|\w\(\)|^\w+\s*=\s*\S/.test(t) || /^[\w.]+\([^)]*\)$/.test(t)
}
