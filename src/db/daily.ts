import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { loadQuestionStats } from '../components/QuestionStats'
import { computeDuty, type Duty } from '../lib/dailyDuty'
import { toISODate } from '../lib/dates'

/** Lê do banco o que conta para o obrigatório do dia. */
export async function loadDuty(now = new Date()): Promise<Duty> {
  const since = new Date(now).setHours(0, 0, 0, 0)
  const [code, projects, sql, stats] = await Promise.all([
    db.code.filter((c) => (c.solvedAt ?? 0) >= since).toArray(),
    db.projects.toArray(),
    db.sql.filter((c) => (c.solvedAt ?? 0) >= since).toArray(),
    loadQuestionStats(now),
  ])
  // Tarefa do modo Empresarial aprovada hoje também vale como missão de código
  const office = projects.flatMap((p) => p.tasks.flatMap((t) => (t.log ?? []).filter((l) => l.t === 'revisao' && l.ok).map((l) => l.at)))
  return computeDuty({ codeAt: [...code.map((c) => c.solvedAt!), ...office], sqlAt: sql.map((c) => c.solvedAt!), questionsToday: stats.byDay.get(toISODate(now)) ?? 0 }, now)
}

export function useDuty(): Duty | undefined {
  return useLiveQuery(() => loadDuty(), [])
}
