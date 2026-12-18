import type { Database } from 'sql.js'
import { AIError, getAI } from './ai'
import { freshDb, loadSql, runScript } from './sqlEngine'
import { looseSetup } from './sqlOffice'
import { uid } from '../db/db'
import { auditPrompt, casoPrompt, turnoPrompt, type ArcLevel, type AuditData, type CasoData, type TurnoCompany, type TurnoPedido } from './sqlArcade'

async function needAI() {
  const ai = await getAI()
  if (!ai) throw new AIError('unavailable', 'O Claude não está disponível aqui. Abra o Mendonça pelo claude.ai.')
  await loadSql()
  return ai
}

/** Abre a montagem; se dado sujo quebrar chave, abre solta. Devolve a montagem que abriu. */
async function openSetup(setup: string): Promise<{ db: Database; setup: string } | null> {
  for (const s of [setup, looseSetup(setup)]) {
    try {
      return { db: await freshDb(s), setup: s }
    } catch {
      /* tenta a próxima */
    }
  }
  return null
}

/** O SELECT roda e devolve pelo menos uma linha. */
function answers(db: Database, sql: string): boolean {
  if (!sql.trim()) return false
  const out = runScript(db, sql)
  if (out.some((o) => o.kind === 'error')) return false
  const last = [...out].reverse().find((o) => o.kind === 'rows')
  return !!last && last.kind === 'rows' && last.rows.length > 0
}

type RawPedido = { cliente?: string; titulo?: string; mensagem?: string; solucao?: string; peso?: number; dica?: string }

/** Empresa nova (company = null) ou mais uma onda de pedidos na mesma empresa. */
export async function buildTurno(level: ArcLevel, wave: number, company: TurnoCompany | null, avoid: string[]): Promise<{ company: TurnoCompany; pedidos: TurnoPedido[] }> {
  const ai = await needAI()
  let why = 'a resposta veio incompleta'
  for (let attempt = 0; attempt < 3; attempt++) {
    const o = await ai.json<{ empresa?: string; setor?: string; montagem?: string; pedidos?: RawPedido[] }>(turnoPrompt(level, wave, company, avoid), { tier: attempt ? 'complex' : 'default', fresh: true })
    const base: TurnoCompany | null = company ?? (o?.empresa && o.montagem ? { empresa: String(o.empresa), setor: String(o.setor ?? ''), montagem: String(o.montagem) } : null)
    if (!base || !Array.isArray(o?.pedidos)) continue
    const opened = await openSetup(base.montagem)
    if (!opened) {
      why = 'o banco da empresa não abriu'
      continue
    }
    try {
      const pedidos = o.pedidos
        .filter((p) => p?.mensagem && p.solucao && answers(opened.db, String(p.solucao)))
        .map(
          (p): TurnoPedido => ({
            id: uid(),
            cliente: String(p.cliente || 'Gerente'),
            titulo: String(p.titulo || 'Pedido'),
            mensagem: String(p.mensagem),
            solucao: String(p.solucao),
            peso: (p.peso === 3 ? 3 : p.peso === 2 ? 2 : 1) as 1 | 2 | 3,
            dica: String(p.dica || ''),
          }),
        )
      if (pedidos.length >= 3) return { company: { ...base, montagem: opened.setup }, pedidos }
      why = `só ${pedidos.length} pedidos rodaram`
    } finally {
      opened.db.close()
    }
  }
  throw new AIError('bad', `Não consegui montar o turno (${why}). Tente de novo.`)
}

export async function buildCaso(level: ArcLevel, avoid: string[]): Promise<CasoData> {
  const ai = await needAI()
  let why = 'a resposta veio incompleta'
  for (let attempt = 0; attempt < 3; attempt++) {
    const o = await ai.json<Partial<Omit<CasoData, 'id' | 'level'>>>(casoPrompt(level, avoid), { tier: 'complex', fresh: true })
    if (!o?.montagem || !Array.isArray(o.pistas) || !Array.isArray(o.suspeitos) || !o.culpado) continue
    const sus = o.suspeitos.filter((s) => s?.nome).map((s) => ({ nome: String(s.nome), cargo: String(s.cargo ?? ''), perfil: String(s.perfil ?? '') }))
    if (!sus.some((s) => s.nome === o.culpado)) {
      why = 'o culpado não estava entre os suspeitos'
      continue
    }
    const opened = await openSetup(String(o.montagem))
    if (!opened) {
      why = 'o banco do caso não abriu'
      continue
    }
    try {
      const pistas = o.pistas
        .filter((p) => p?.pergunta && p.solucao && answers(opened.db, String(p.solucao)))
        .map((p) => ({ pergunta: String(p.pergunta), solucao: String(p.solucao), achado: String(p.achado ?? ''), dica: String(p.dica ?? '') }))
      if (pistas.length >= 3)
        return {
          id: uid(),
          level,
          titulo: String(o.titulo || 'Caso sem nome'),
          setor: String(o.setor ?? ''),
          resumo: String(o.resumo ?? ''),
          suspeitos: sus,
          culpado: String(o.culpado),
          montagem: opened.setup,
          pistas,
          conclusao: String(o.conclusao ?? ''),
        }
      why = `só ${pistas.length} pistas rodaram`
    } finally {
      opened.db.close()
    }
  }
  throw new AIError('bad', `Não consegui montar o caso (${why}). Tente de novo.`)
}

export async function buildAudit(level: ArcLevel, week: string): Promise<AuditData> {
  const ai = await needAI()
  let why = 'a resposta veio incompleta'
  for (let attempt = 0; attempt < 3; attempt++) {
    const o = await ai.json<{ empresa?: string; resumo?: string; montagem?: string; perguntas?: { pergunta?: string; solucao?: string }[] }>(auditPrompt(level), { tier: 'complex', fresh: true })
    if (!o?.montagem || !Array.isArray(o.perguntas)) continue
    const opened = await openSetup(String(o.montagem))
    if (!opened) {
      why = 'o banco da auditoria não abriu'
      continue
    }
    try {
      // Dados aleatórios: congela o banco gerado (a resposta tem que ser a mesma para ele e para a conferência)
      const frozen = dumpDb(opened.db)
      const db2 = await freshDb(frozen)
      try {
        const perguntas = o.perguntas.filter((q) => q?.pergunta && q.solucao && answers(db2, String(q.solucao))).map((q) => ({ pergunta: String(q.pergunta), solucao: String(q.solucao) }))
        if (perguntas.length >= 4) return { id: uid(), week, level, empresa: String(o.empresa || 'Empresa'), resumo: String(o.resumo ?? ''), montagem: frozen, perguntas: perguntas.slice(0, 5) }
        why = `só ${perguntas.length} perguntas rodaram`
      } finally {
        db2.close()
      }
    } finally {
      opened.db.close()
    }
  }
  throw new AIError('bad', `Não consegui montar a auditoria (${why}). Tente de novo.`)
}

const q = (v: unknown) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : v instanceof Uint8Array ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`)

/** Banco inteiro como SQL (tabelas + linhas), sem chaves estrangeiras: assim o random() vira dado fixo. */
export function dumpDb(db: Database): string {
  const t = db.exec("SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid")[0]
  if (!t) return ''
  const out: string[] = []
  for (const [name, sql] of t.values) {
    out.push(`${looseSetup(String(sql)).replace(/;?\s*$/, '')};`)
    const rows = db.exec(`SELECT * FROM "${String(name)}"`)[0]
    if (!rows) continue
    for (let i = 0; i < rows.values.length; i += 200) {
      const chunk = rows.values.slice(i, i + 200).map((r) => `(${r.map(q).join(',')})`)
      out.push(`INSERT INTO "${String(name)}" VALUES ${chunk.join(',')};`)
    }
  }
  return out.join('\n')
}
