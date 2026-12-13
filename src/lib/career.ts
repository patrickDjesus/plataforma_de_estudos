import type { CareerExam, CareerMark, CodeChallenge, OfficeProject, OfficeTask, SqlChallenge, SqlProject, SqlTask } from '../db/types'

export type Track = 'codigo' | 'banco'
export const ROLES = ['Estagiário', 'Júnior', 'Júnior+', 'Pleno', 'Sênior', 'Tech Lead'] as const
export type Role = (typeof ROLES)[number]
/** O que cada cargo precisa para fazer a prova de promoção (índice = cargo atual). */
export const REQS = [
  { entregas: 25, media: 8, dias: 10, temas: 5, projetos: 1 },
  { entregas: 40, media: 8.3, dias: 15, temas: 7, projetos: 2 },
  { entregas: 60, media: 8.5, dias: 25, temas: 9, projetos: 3 },
  { entregas: 80, media: 8.7, dias: 35, temas: 10, projetos: 4 },
  { entregas: 100, media: 9, dias: 45, temas: 11, projetos: 5 },
]
/** Média das últimas N entregas no cargo (as reprovadas por ver a solução entram com 0). */
export const AVG_WINDOW = 20
/** Prova de promoção: tempo e espera depois de reprovar. */
export const EXAM_MIN = 60
export const EXAM_COOLDOWN_DAYS = 3

export interface Req {
  id: 'entregas' | 'media' | 'dias' | 'temas' | 'projetos'
  label: string
  have: number
  need: number
  ok: boolean
}

export interface Career {
  role: Role
  index: number
  next?: Role
  reqs: Req[]
  /** Todos os requisitos batidos: libera a prova. */
  ready: boolean
  /** Reprovou na prova: só pode tentar de novo depois disso. */
  retryAt: number | null
  avg: number | null
  promotions: { role: Role; at: number }[]
  exams: CareerExam[]
  total: number
  /** Temas já entregues no cargo atual. */
  topicsDone: string[]
  /** Entregas do cargo atual esperando a nota final do projeto. */
  pending: number
}

type Ev = { at: number; t: 'mark'; m: CareerMark } | { at: number; t: 'projeto'; role: string } | { at: number; t: 'exame'; e: CareerExam }

const dayKey = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

/** Refaz a carreira em ordem: só conta o que foi feito no cargo da época; sobe só passando na prova com tudo batido; nunca desce. */
export function computeCareer(marks: CareerMark[], projects: { role: string; at: number }[] = [], exams: CareerExam[] = [], now = Date.now()): Career {
  const evs: Ev[] = [...marks.map((m) => ({ at: m.at, t: 'mark' as const, m })), ...projects.map((p) => ({ at: p.at, t: 'projeto' as const, role: p.role })), ...exams.map((e) => ({ at: e.at, t: 'exame' as const, e }))].sort((a, b) => a.at - b.at)
  let i = 0
  let scores: number[] = []
  let count = 0
  let days = new Set<string>()
  let topics = new Set<string>()
  let projs = 0
  let pending = 0
  let lastFail: number | null = null
  const promotions: Career['promotions'] = []
  const reqsNow = (): Req[] => {
    const r = REQS[i]
    if (!r) return []
    const last = scores.slice(-AVG_WINDOW)
    const avg = last.length ? last.reduce((a, b) => a + b, 0) / last.length : 0
    return [
      { id: 'entregas', label: 'Entregas', have: count, need: r.entregas, ok: count >= r.entregas },
      { id: 'media', label: `Média (últimas ${AVG_WINDOW})`, have: Math.round(avg * 10) / 10, need: r.media, ok: last.length >= Math.min(AVG_WINDOW, r.entregas) && avg >= r.media },
      { id: 'dias', label: 'Dias diferentes', have: days.size, need: r.dias, ok: days.size >= r.dias },
      { id: 'temas', label: 'Temas diferentes', have: topics.size, need: r.temas, ok: topics.size >= r.temas },
      { id: 'projetos', label: 'Projetos entregues', have: projs, need: r.projetos, ok: projs >= r.projetos },
    ]
  }
  for (const ev of evs) {
    if (ev.t === 'mark') {
      if (ev.m.role !== ROLES[i]) continue
      if (!ev.m.pending) scores.push(ev.m.fail ? 0 : ev.m.score)
      else pending++
      if (!ev.m.fail) {
        count++
        days.add(dayKey(ev.m.at))
        if (ev.m.topic && ev.m.topic !== 'Qualquer') topics.add(ev.m.topic)
      }
    } else if (ev.t === 'projeto') {
      if (ev.role === ROLES[i]) projs++
    } else if (ev.e.role === ROLES[i] && ROLES[i + 1]) {
      const met = reqsNow().every((r) => r.ok)
      if (ev.e.passed && met) {
        i++
        promotions.push({ role: ROLES[i], at: ev.at })
        scores = []
        count = 0
        days = new Set()
        topics = new Set()
        projs = 0
        pending = 0
        lastFail = null
      } else if (!ev.e.passed) lastFail = ev.at
    }
  }
  const reqs = reqsNow()
  const last = scores.slice(-AVG_WINDOW)
  const retryAt = lastFail !== null && now < lastFail + EXAM_COOLDOWN_DAYS * 86_400_000 ? lastFail + EXAM_COOLDOWN_DAYS * 86_400_000 : null
  return {
    role: ROLES[i],
    index: i,
    next: ROLES[i + 1],
    reqs,
    ready: !!ROLES[i + 1] && reqs.every((r) => r.ok),
    retryAt,
    avg: last.length ? last.reduce((a, b) => a + b, 0) / last.length : null,
    promotions,
    exams: exams.filter((e) => e.role === ROLES[i]),
    total: marks.length,
    topicsDone: [...topics],
    pending,
  }
}

/** Nota da entrega: começa em 10, perde 2 por entrega devolvida, 1,5 por dica e 1 se passou do dobro da estimativa; mínimo 2. */
export const deliveryScore = (failed: number, hints: number, overtime = false) => Math.max(2, Math.round((10 - 2 * failed - 1.5 * hints - (overtime ? 1 : 0)) * 10) / 10)

/** Tema de cada tipo de tarefa do Empresarial (conta para "temas diferentes"). */
export const OFFICE_TOPIC: Record<OfficeTask['kind'], string> = {
  nova: 'Funcionalidade nova',
  bug: 'Corrigir bug',
  melhoria: 'Melhoria',
  refatorar: 'Refatorar',
  testes: 'Escrever testes',
  otimizar: 'Otimizar',
  revisao: 'Revisar código',
}
export const SQL_OFFICE_TOPIC: Record<SqlTask['kind'], string> = {
  relatorio: 'Relatórios',
  correcao: 'Corrigir dados',
  estrutura: 'Estrutura das tabelas',
  incidente: 'Incidentes',
}

/** A partir daqui o Empresarial de banco também tem avaliação final do projeto. */
export const SQL_GRADE_SINCE = new Date(2026, 11, 13).getTime()

/**
 * Marcas de carreira de uma trilha. No Empresarial de código a nota que vale é a da avaliação final do projeto
 * (a mesma que aparece para ele; no banco também): cada tarefa entra na média com o menor entre a nota da entrega e a do projeto,
 * e só depois que o projeto é avaliado. As tarefas do Empresarial ganham o tema pelo tipo do pedido.
 */
export function careerMarks(track: Track, code: CodeChallenge[], sql: SqlChallenge[], projects: OfficeProject[], sqlProjects: SqlProject[]): CareerMark[] {
  const out: CareerMark[] = []
  if (track === 'codigo') {
    for (const c of code) if (c.career) out.push(c.career)
    for (const c of sql) if (c.pipeline && c.career) out.push(c.career)
    for (const p of projects)
      for (const t of p.tasks) {
        if (!t.career) continue
        const graded = !!p.finishedAt && typeof p.grade === 'number'
        out.push({
          ...t.career,
          topic: t.career.topic ?? OFFICE_TOPIC[t.kind],
          ...(graded ? { score: Math.min(t.career.score, p.grade!) } : { pending: true }),
        })
      }
  } else {
    for (const c of sql) if (!c.pipeline && c.career) out.push(c.career)
    for (const p of sqlProjects)
      for (const t of p.tasks) {
        if (!t.career) continue
        // Projetos fechados antes da avaliação final existir valem a nota da entrega
        const legacy = !!p.finishedAt && p.finishedAt < SQL_GRADE_SINCE && typeof p.grade !== 'number'
        const graded = !!p.finishedAt && typeof p.grade === 'number'
        out.push({
          ...t.career,
          topic: t.career.topic ?? SQL_OFFICE_TOPIC[t.kind],
          ...(legacy ? {} : graded ? { score: Math.min(t.career.score, p.grade!) } : { pending: true }),
        })
      }
  }
  return out
}

/** Projetos do Empresarial terminados (contam no cargo em que foram feitos). */
export function careerProjects(track: Track, projects: OfficeProject[], sqlProjects: SqlProject[]) {
  const list = track === 'codigo' ? projects : sqlProjects
  return list.filter((p) => p.finishedAt && (ROLES as readonly string[]).includes(p.level)).map((p) => ({ role: p.level, at: p.finishedAt! }))
}

/** Dificuldade de cada modo para o cargo. */
export const TREINO_LEVEL: Record<Role, string> = { Estagiário: 'Fácil', Júnior: 'Médio', 'Júnior+': 'Difícil', Pleno: 'Pleno', Sênior: 'Sênior', 'Tech Lead': 'Tech Lead' }
export const SQL_LEVEL: Record<Role, string> = { Estagiário: 'Fácil', Júnior: 'Médio', 'Júnior+': 'Difícil', Pleno: 'Entrevista', Sênior: 'Sênior', 'Tech Lead': 'Tech Lead' }
export const PIPELINE_LEVEL: Record<Role, string> = { Estagiário: 'Fácil', Júnior: 'Médio', 'Júnior+': 'Difícil', Pleno: 'Difícil', Sênior: 'Sênior', 'Tech Lead': 'Sênior' }

/** Chance de cada situação de trabalho aparecer num desafio do Treino, por cargo. */
export const SITUATIONS: Record<Role, { incompleto: number; muda: number; biblioteca: number }> = {
  Estagiário: { incompleto: 0.25, muda: 0.25, biblioteca: 0.2 },
  Júnior: { incompleto: 0.4, muda: 0.35, biblioteca: 0.35 },
  'Júnior+': { incompleto: 0.55, muda: 0.45, biblioteca: 0.45 },
  Pleno: { incompleto: 0.7, muda: 0.5, biblioteca: 0.5 },
  Sênior: { incompleto: 0.8, muda: 0.55, biblioteca: 0.55 },
  'Tech Lead': { incompleto: 0.85, muda: 0.6, biblioteca: 0.6 },
}
