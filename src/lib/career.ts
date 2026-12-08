import type { CareerMark, CodeChallenge, OfficeProject, SqlChallenge, SqlProject } from '../db/types'

export type Track = 'codigo' | 'banco'
export const ROLES = ['Estagiário', 'Júnior', 'Júnior+', 'Pleno'] as const
export type Role = (typeof ROLES)[number]
/** Entregas no cargo para poder subir, e a média mínima delas. */
export const NEED = [8, 10, 12]
export const MIN_AVG = 7

export interface Career {
  role: Role
  index: number
  next?: Role
  /** Entregas que contam no cargo atual (no máximo `need`). */
  done: number
  need: number
  /** Média das últimas `need` entregas no cargo (null se nenhuma). */
  avg: number | null
  promotions: { role: Role; at: number }[]
  total: number
}

/** Refaz a carreira em ordem: só conta entrega feita no cargo da época; sobe com N entregas e média >= 7; nunca desce. */
export function computeCareer(marks: CareerMark[]): Career {
  const list = [...marks].sort((a, b) => a.at - b.at)
  let i = 0
  let cur: number[] = []
  const promotions: Career['promotions'] = []
  for (const m of list) {
    if (m.role !== ROLES[i]) continue
    cur.push(m.score)
    const need = NEED[i]
    if (need && cur.length >= need && average(cur.slice(-need)) >= MIN_AVG) {
      i++
      promotions.push({ role: ROLES[i], at: m.at })
      cur = []
    }
  }
  const need = NEED[i] ?? 0
  const last = need ? cur.slice(-need) : cur.slice(-12)
  return { role: ROLES[i], index: i, next: ROLES[i + 1], done: Math.min(cur.length, need || cur.length), need, avg: last.length ? average(last) : null, promotions, total: list.length }
}

const average = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

/** Nota da entrega: começa em 10, perde 1,5 por entrega devolvida e 1 por dica; nunca abaixo de 4. */
export const deliveryScore = (failed: number, hints: number) => Math.max(4, Math.round((10 - 1.5 * failed - hints) * 10) / 10)

export function careerMarks(track: Track, code: CodeChallenge[], sql: SqlChallenge[], projects: OfficeProject[], sqlProjects: SqlProject[]): CareerMark[] {
  const out: CareerMark[] = []
  if (track === 'codigo') {
    for (const c of code) if (c.career) out.push(c.career)
    for (const c of sql) if (c.pipeline && c.career) out.push(c.career)
    for (const p of projects) for (const t of p.tasks) if (t.career) out.push(t.career)
  } else {
    for (const c of sql) if (!c.pipeline && c.career) out.push(c.career)
    for (const p of sqlProjects) for (const t of p.tasks) if (t.career) out.push(t.career)
  }
  return out
}

/** Dificuldade de cada modo para o cargo. */
export const TREINO_LEVEL: Record<Role, string> = { Estagiário: 'Fácil', Júnior: 'Médio', 'Júnior+': 'Difícil', Pleno: 'Pleno' }
export const SQL_LEVEL: Record<Role, string> = { Estagiário: 'Fácil', Júnior: 'Médio', 'Júnior+': 'Difícil', Pleno: 'Entrevista' }
export const SQL_OFFICE_LEVEL: Record<Role, string> = { Estagiário: 'Iniciante', Júnior: 'Intermediário', 'Júnior+': 'Avançado', Pleno: 'Avançado' }
export const PIPELINE_LEVEL: Record<Role, string> = { Estagiário: 'Fácil', Júnior: 'Médio', 'Júnior+': 'Difícil', Pleno: 'Difícil' }

/** Chance de cada situação de trabalho aparecer num desafio do Treino, por cargo. */
export const SITUATIONS: Record<Role, { incompleto: number; muda: number; biblioteca: number }> = {
  Estagiário: { incompleto: 0.25, muda: 0.25, biblioteca: 0.2 },
  Júnior: { incompleto: 0.4, muda: 0.35, biblioteca: 0.35 },
  'Júnior+': { incompleto: 0.55, muda: 0.45, biblioteca: 0.45 },
  Pleno: { incompleto: 0.7, muda: 0.5, biblioteca: 0.5 },
}
