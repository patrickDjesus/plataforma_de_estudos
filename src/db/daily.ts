import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import type { CodeChallenge, SqlChallenge } from './types'
import { loadQuestionStats } from '../components/QuestionStats'
import { DUTY_QUESTIONS, computeDuty, lightDays, type Duty } from '../lib/dailyDuty'
import { toISODate } from '../lib/dates'
import { ENGLISH_DUTY_SINCE } from '../lib/english'
import { loadEnglishDays, loadEnglishToday } from './english'

/**
 * O que vale como missão: desafio resolvido sem ter visto a solução.
 * Pipeline (SELECT + Python) é trilha de código, então conta como missão de código.
 */
export function dutySolves(code: CodeChallenge[], sql: SqlChallenge[]) {
  const ok = (c: { solvedAt?: number; sawSolution?: boolean }) => !!c.solvedAt && !c.sawSolution
  return {
    codeAt: [...code.filter(ok), ...sql.filter((c) => c.pipeline && ok(c))].map((c) => c.solvedAt!),
    sqlAt: sql.filter((c) => !c.pipeline && ok(c)).map((c) => c.solvedAt!),
  }
}

/** Lê do banco o que conta para o obrigatório do dia. */
export async function loadDuty(now = new Date()): Promise<Duty> {
  const since = new Date(now).setHours(0, 0, 0, 0)
  const [code, projects, sql, sqlProjects, stats, english] = await Promise.all([
    db.code.filter((c) => (c.solvedAt ?? 0) >= since).toArray(),
    db.projects.toArray(),
    db.sql.filter((c) => (c.solvedAt ?? 0) >= since).toArray(),
    db.sqlProjects.toArray(),
    loadQuestionStats(now),
    loadEnglishToday(now),
  ])
  const sqlOffice = sqlProjects.flatMap((p) => p.tasks.filter((t) => t.doneAt).map((t) => t.doneAt!))
  // Tarefa do modo Empresarial aprovada hoje também vale como missão de código
  const office = projects.flatMap((p) => p.tasks.flatMap((t) => (t.log ?? []).filter((l) => l.t === 'revisao' && l.ok).map((l) => l.at)))
  const { codeAt, sqlAt } = dutySolves(code, sql)
  const today = toISODate(now)
  return computeDuty({ codeAt: [...codeAt, ...office], sqlAt: [...sqlAt, ...sqlOffice], questionsToday: stats.dutyByDay.get(today) ?? 0, ...(today >= ENGLISH_DUTY_SINCE ? { english } : {}) }, now)
}

export function useDuty(): Duty | undefined {
  return useLiveQuery(() => loadDuty(), [])
}

/** Dias (YYYY-MM-DD) em que o obrigatório fechou: código, banco e 10 questões no mesmo dia (e o inglês, desde ENGLISH_DUTY_SINCE). */
export async function loadDutyDays(): Promise<Set<string>> {
  const [code, projects, sql, sqlProjects, stats, englishDays] = await Promise.all([db.code.filter((c) => !!c.solvedAt).toArray(), db.projects.toArray(), db.sql.filter((c) => !!c.solvedAt).toArray(), db.sqlProjects.toArray(), loadQuestionStats(), loadEnglishDays()])
  const day = (ms: number) => toISODate(new Date(ms))
  const solves = dutySolves(code, sql)
  const codeDays = new Set([...solves.codeAt.map(day), ...projects.flatMap((p) => p.tasks.flatMap((t) => (t.log ?? []).filter((l) => l.t === 'revisao' && l.ok).map((l) => day(l.at))))])
  const sqlDays = new Set([...solves.sqlAt.map(day), ...sqlProjects.flatMap((p) => p.tasks.filter((t) => t.doneAt).map((t) => day(t.doneAt!)))])
  return new Set([...codeDays].filter((d) => sqlDays.has(d) && (stats.dutyByDay.get(d) ?? 0) >= DUTY_QUESTIONS && (d < ENGLISH_DUTY_SINCE || englishDays.has(d))))
}

/** Folgas que não quebram a sequência: as compradas na loja e o dia leve da semana. */
export async function loadStreakFolgas(today = toISODate(new Date())): Promise<{ folgas: Set<string>; light: Set<string> }> {
  const [duty, english, wallet] = await Promise.all([loadDutyDays(), loadEnglishDays(), db.wallet.toArray()])
  const light = lightDays(duty, english, today)
  const bought = wallet.filter((e) => e.item === 'folga' && e.day).map((e) => e.day!)
  return { folgas: new Set([...bought, ...light]), light }
}
export function useStreakFolgas(): { folgas: Set<string>; light: Set<string> } {
  return useLiveQuery(() => loadStreakFolgas(), [], { folgas: new Set<string>(), light: new Set<string>() })
}

export function useDutyDays(): Set<string> {
  return useLiveQuery(() => loadDutyDays(), [], new Set<string>())
}
