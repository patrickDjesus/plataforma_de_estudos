import { toISODate } from './dates'

/** Obrigatório de todo dia: 1 desafio de código, 1 de banco de dados, 10 questões e (desde ENGLISH_DUTY_SINCE) o treino de inglês. */
export const DUTY_QUESTIONS = 10

export interface Duty {
  code: boolean
  sql: boolean
  questions: number
  /** Treino de inglês feito (undefined = dia de antes de o inglês entrar no obrigatório). */
  english?: boolean
  /** Todos feitos. */
  done: boolean
  /** Quantos já foram. */
  count: number
  /** Quantas missões o dia tem (3 ou 4). */
  total: number
}

export function computeDuty(input: { codeAt: number[]; sqlAt: number[]; questionsToday: number; english?: boolean }, now = new Date()): Duty {
  const today = toISODate(now)
  const isToday = (ms: number) => toISODate(new Date(ms)) === today
  const code = input.codeAt.some(isToday)
  const sql = input.sqlAt.some(isToday)
  const q = input.questionsToday >= DUTY_QUESTIONS
  const total = input.english === undefined ? 3 : 4
  const count = Number(code) + Number(sql) + Number(q) + Number(!!input.english)
  return { code, sql, questions: input.questionsToday, ...(input.english === undefined ? {} : { english: input.english }), done: count === total, count, total }
}

/** Dia leve (v164): 1 por semana (seg–sáb), de graça, o treino de inglês sozinho segura a sequência. */
export const LIGHT_SINCE = '2026-12-21'
export function lightDays(duty: Set<string>, english: Set<string>, today: string): Set<string> {
  const out = new Set<string>()
  const used = new Set<string>()
  for (const d of [...english].sort()) {
    if (d < LIGHT_SINCE || d > today || duty.has(d)) continue
    const dt = new Date(d + 'T12:00:00')
    if (dt.getDay() === 0) continue
    dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7))
    const wk = toISODate(dt)
    if (used.has(wk)) continue
    used.add(wk)
    out.add(d)
  }
  return out
}
/** Já usou o dia leve nesta semana (antes de hoje)? */
export function lightUsedThisWeek(light: Set<string>, today: string): boolean {
  const dt = new Date(today + 'T12:00:00')
  dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7))
  const mon = toISODate(dt)
  return [...light].some((d) => d >= mon && d < today)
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

/** Maior sequência de dias fechando o obrigatório (domingo e folga não quebram). */
export function longestDutyRun(days: Set<string>, folgas: Set<string> = new Set()): number {
  const list = [...days].sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const d of list) {
    let ok = !!prev
    if (prev) {
      // entre um dia e o outro só pode haver domingo ou folga
      const gap = new Date(prev + 'T12:00:00')
      for (let g = 0; g < 400; g++) {
        gap.setDate(gap.getDate() + 1)
        const iso = toISODate(gap)
        if (iso >= d) break
        if (gap.getDay() !== 0 && !folgas.has(iso)) {
          ok = false
          break
        }
      }
    }
    run = ok ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}
