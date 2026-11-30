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
