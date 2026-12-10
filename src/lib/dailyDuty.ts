import { toISODate } from './dates'

/** Obrigatório de todo dia: 1 desafio de código, 1 de banco de dados e 10 questões. */
export const DUTY_QUESTIONS = 10

export interface Duty {
  code: boolean
  sql: boolean
  questions: number
  /** Os três feitos. */
  done: boolean
  /** Quantos dos três já foram. */
  count: number
}

export function computeDuty(input: { codeAt: number[]; sqlAt: number[]; questionsToday: number }, now = new Date()): Duty {
  const today = toISODate(now)
  const isToday = (ms: number) => toISODate(new Date(ms)) === today
  const code = input.codeAt.some(isToday)
  const sql = input.sqlAt.some(isToday)
  const q = input.questionsToday >= DUTY_QUESTIONS
  const count = Number(code) + Number(sql) + Number(q)
  return { code, sql, questions: input.questionsToday, done: count === 3, count }
}

/** Dias seguidos fechando o obrigatório, até hoje (ou ontem, se hoje ainda não fechou). Domingo é folga. */
export function dutyStreak(days: Set<string>, today: string, folgas: Set<string> = new Set()): number {
  const prev = (iso: string) => {
    const d = new Date(iso + 'T12:00:00')
    d.setDate(d.getDate() - 1)
    return toISODate(d)
  }
  const sunday = (iso: string) => new Date(iso + 'T12:00:00').getDay() === 0
  let d = days.has(today) ? today : prev(today)
  let n = 0
  for (let guard = 0; guard < 400; guard++) {
    if (days.has(d)) n++
    else if (!sunday(d) && !folgas.has(d)) break
    d = prev(d)
  }
  return n
}
