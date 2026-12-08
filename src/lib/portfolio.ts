import type { OfficeProject, SqlProject } from '../db/types'
import { KIND_LABEL } from './sqlOffice'

/*
 * Portfólio: os projetos do modo Empresarial (código e banco) viram "cases" para mostrar.
 * Cada case gera um README em Markdown, pronto para colar no GitHub ou no LinkedIn.
 */

export type Case =
  | { type: 'codigo'; id: string; at: number; done: boolean; project: OfficeProject }
  | { type: 'banco'; id: string; at: number; done: boolean; project: SqlProject }

const LANG_LABEL = { python: 'Python', javascript: 'JavaScript' } as const
export const OFFICE_KIND = { nova: 'Funcionalidade nova', bug: 'Correção de bug', melhoria: 'Melhoria', refatorar: 'Refatoração', testes: 'Testes', otimizar: 'Otimização', revisao: 'Revisão de código' } as const
const date = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })

export function buildCases(code: OfficeProject[], sql: SqlProject[]): Case[] {
  return [
    ...code.map((p) => ({ type: 'codigo' as const, id: p.id, at: p.finishedAt ?? p.createdAt, done: !!p.finishedAt, project: p })),
    ...sql.map((p) => ({ type: 'banco' as const, id: p.id, at: p.finishedAt ?? p.createdAt, done: !!p.finishedAt, project: p })),
  ].sort((a, b) => Number(b.done) - Number(a.done) || b.at - a.at)
}

export const caseTitle = (c: Case) => c.project.company
export const caseLang = (c: Case) => (c.type === 'banco' ? 'SQL' : LANG_LABEL[c.project.lang])
export const caseTasks = (c: Case) => c.project.tasks.length
export const caseDone = (c: Case) => c.project.tasks.filter((t) => t.done).length

/** Nome de arquivo seguro a partir do nome da empresa. */
export const slugOf = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'projeto'

/** README do case em Markdown. */
export function caseReadme(c: Case): string {
  const L: string[] = []
  if (c.type === 'codigo') {
    const p = c.project
    const fence = p.lang === 'python' ? 'python' : 'javascript'
    L.push(`# ${p.company}: ${p.product}`, '')
    if (p.pitch) L.push(`> ${p.pitch}`, '')
    L.push(`**Linguagem:** ${LANG_LABEL[p.lang]} · **Nível:** ${p.level}${p.sector ? ` · **Setor:** ${p.sector}` : ''}`)
    L.push(`**Pedidos de:** ${p.manager.name} (${p.manager.role})${p.finishedAt ? ` · **Entregue em:** ${date(p.finishedAt)}` : ''}`, '')
    L.push('## O que foi pedido', '')
    p.tasks.forEach((t, i) => {
      L.push(`### ${i + 1}. ${t.title} (${OFFICE_KIND[t.kind]})${t.done ? ' ✅' : ''}`, '', t.message.trim(), '')
      if (t.criteria?.length) L.push(...t.criteria.map((x) => `- ${x}`), '')
    })
    L.push('## Solução final', '', `\`${p.fileName}\``, '', '```' + fence, p.code.trim(), '```', '')
    if (p.finishedAt) {
      L.push('## Avaliação', '', `**Nota:** ${p.grade ?? '-'}/10`, '')
      if (p.scores) L.push(`Clareza ${p.scores.clareza} · Casos de borda ${p.scores.bordas} · Organização ${p.scores.organizacao} · Entregas ${p.scores.testes}`, '')
      if (p.verdict) L.push(p.verdict, '')
      if (p.tips?.length) L.push(...p.tips.map((x) => `- ${x}`), '')
    }
  } else {
    const p = c.project
    L.push(`# ${p.company}: banco de dados`, '')
    if (p.pitch) L.push(`> ${p.pitch}`, '')
    L.push(`**Linguagem:** SQL (SQLite) · **Nível:** ${p.level}${p.sector ? ` · **Setor:** ${p.sector}` : ''}`)
    L.push(`**Pedidos de:** ${p.manager.name} (${p.manager.role})${p.finishedAt ? ` · **Entregue em:** ${date(p.finishedAt)}` : ''}`, '')
    L.push('## Pedidos e soluções', '')
    p.tasks.forEach((t, i) => {
      L.push(`### ${i + 1}. ${t.title} (${KIND_LABEL[t.kind]})${t.done ? ' ✅' : ''}`, '', t.message.trim(), '')
      if (t.done && t.code.trim()) L.push('```sql', t.code.trim(), '```', '')
    })
    L.push('## Banco usado', '', '```sql', p.setup.trim(), '```', '')
  }
  L.push('---', '_Projeto feito no treino Empresarial do Mendonça._')
  return L.join('\n')
}
