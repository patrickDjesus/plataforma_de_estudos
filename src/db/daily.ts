import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { loadQuestionStats } from '../components/QuestionStats'
import { DUTY_QUESTIONS, computeDuty, type Duty } from '../lib/dailyDuty'
import { toISODate } from '../lib/dates'

/** Lê do banco o que conta para o obrigatório do dia. */
export async function loadDuty(now = new Date()): Promise<Duty> {
  const since = new Date(now).setHours(0, 0, 0, 0)
  const [code, projects, sql, sqlProjects, stats] = await Promise.all([
    db.code.filter((c) => (c.solvedAt ?? 0) >= since).toArray(),
    db.projects.toArray(),
    db.sql.filter((c) => (c.solvedAt ?? 0) >= since).toArray(),
    db.sqlProjects.toArray(),
    loadQuestionStats(now),
  ])
  const sqlOffice = sqlProjects.flatMap((p) => p.tasks.filter((t) => t.doneAt).map((t) => t.doneAt!))
  // Tarefa do modo Empresarial aprovada hoje também vale como missão de código
  const office = projects.flatMap((p) => p.tasks.flatMap((t) => (t.log ?? []).filter((l) => l.t === 'revisao' && l.ok).map((l) => l.at)))
  return computeDuty({ codeAt: [...code.map((c) => c.solvedAt!), ...office], sqlAt: [...sql.map((c) => c.solvedAt!), ...sqlOffice], questionsToday: stats.byDay.get(toISODate(now)) ?? 0 }, now)
}

export function useDuty(): Duty | undefined {
  return useLiveQuery(() => loadDuty(), [])
}

/** Dias (YYYY-MM-DD) em que o obrigatório fechou: código, banco e 10 questões no mesmo dia. */
export async function loadDutyDays(): Promise<Set<string>> {
  const [code, projects, sql, sqlProjects, stats] = await Promise.all([db.code.filter((c) => !!c.solvedAt).toArray(), db.projects.toArray(), db.sql.filter((c) => !!c.solvedAt).toArray(), db.sqlProjects.toArray(), loadQuestionStats()])
  const day = (ms: number) => toISODate(new Date(ms))
  const codeDays = new Set([...code.map((c) => day(c.solvedAt!)), ...projects.flatMap((p) => p.tasks.flatMap((t) => (t.log ?? []).filter((l) => l.t === 'revisao' && l.ok).map((l) => day(l.at))))])
  const sqlDays = new Set([...sql.map((c) => day(c.solvedAt!)), ...sqlProjects.flatMap((p) => p.tasks.filter((t) => t.doneAt).map((t) => day(t.doneAt!)))])
  return new Set([...codeDays].filter((d) => sqlDays.has(d) && (stats.byDay.get(d) ?? 0) >= DUTY_QUESTIONS))
}

export function useDutyDays(): Set<string> {
  return useLiveQuery(() => loadDutyDays(), [], new Set<string>())
}
