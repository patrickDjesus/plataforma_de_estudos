/**
 * Duelo contra você da semana passada: a semana atual até agora contra o mesmo trecho da semana anterior.
 * Semana fechada com 3 ou mais vitórias, e mais vitórias que derrotas, paga um prêmio na Carteira na segunda.
 */
export const DUEL_METRICS = [
  { id: 'min', label: 'Minutos de estudo' },
  { id: 'blocos', label: 'Blocos feitos' },
  { id: 'questoes', label: 'Questões' },
  { id: 'obrigatorio', label: 'Obrigatório fechado' },
  { id: 'rank', label: 'Pontos de rank' },
  { id: 'ingles', label: 'Minutos de inglês' },
] as const
export type DuelMetric = (typeof DUEL_METRICS)[number]['id']
export type DuelStats = Record<DuelMetric, number>

export interface DuelInput {
  sessions: { at: number; seconds: number }[]
  /** Dias (AAAA-MM-DD) de cada bloco feito. */
  blocks: string[]
  practice: { date: string; done: number }[]
  dutyDays: Iterable<string>
  rank: { at: number; delta: number }[]
  /** Segundos de inglês por dia (treinos e inglês de fora). */
  english?: { date: string; seconds: number }[]
}

export const DUEL_PRIZE = 80
export const DUEL_WIN = 3
/** Semanas que valem prêmio (a partir da segunda 07/12/2026). */
export const DUEL_SINCE = new Date(2026, 11, 7).getTime()

/** Segunda 00:00 da semana do instante. */
export function weekStart(ms: number): number {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
}
/** Meia-noite do dia: o que foi feito hoje já conta, a qualquer hora. */
const dayMs = (iso: string) => new Date(iso + 'T00:00:00').getTime()
const addWeeks = (ms: number, n: number) => {
  const d = new Date(ms)
  d.setDate(d.getDate() + 7 * n)
  return d.getTime()
}

export function statsBetween(input: DuelInput, from: number, to: number): DuelStats {
  const inR = (ms: number) => ms >= from && ms < to
  return {
    min: Math.round(input.sessions.filter((s) => inR(s.at)).reduce((a, s) => a + s.seconds, 0) / 60),
    blocos: input.blocks.filter((d) => inR(dayMs(d))).length,
    questoes: input.practice.filter((p) => inR(dayMs(p.date))).reduce((a, p) => a + p.done, 0),
    obrigatorio: [...input.dutyDays].filter((d) => inR(dayMs(d))).length,
    rank: input.rank.filter((e) => inR(e.at)).reduce((a, e) => a + e.delta, 0),
    ingles: Math.round((input.english ?? []).filter((e) => inR(dayMs(e.date))).reduce((a, e) => a + e.seconds, 0) / 60),
  }
}

export interface Duel {
  me: DuelStats
  past: DuelStats
  wins: number
  losses: number
}

/** Com 6 números, 3 a 3 não paga: precisa de 3+ vitórias e mais vitórias que derrotas. */
export const duelWon = (wins: number, losses: number) => wins >= DUEL_WIN && wins > losses

const score = (me: DuelStats, past: DuelStats) => {
  let wins = 0
  let losses = 0
  for (const { id } of DUEL_METRICS) {
    if (me[id] > past[id]) wins++
    else if (me[id] < past[id]) losses++
  }
  return { wins, losses }
}

/** Desde esta semana o rival é a média das 3 semanas anteriores (folgar uma semana não deixa a seguinte fácil). */
export const DUEL_AVG_SINCE = new Date(2026, 11, 21).getTime()
export const DUEL_AVG_WEEKS = 3

/** O rival: o mesmo trecho (`len` ms desde a segunda) da semana passada ou a média das 3 anteriores. */
export function rivalStats(input: DuelInput, start: number, len: number): DuelStats {
  if (start < DUEL_AVG_SINCE) {
    const prev = addWeeks(start, -1)
    return statsBetween(input, prev, prev + len)
  }
  const weeks = Array.from({ length: DUEL_AVG_WEEKS }, (_, k) => {
    const w = addWeeks(start, -(k + 1))
    return statsBetween(input, w, w + len)
  })
  const out = {} as DuelStats
  for (const { id } of DUEL_METRICS) out[id] = Math.round(weeks.reduce((a, w) => a + w[id], 0) / weeks.length)
  return out
}

/** Esta semana até agora contra o mesmo trecho (dia e hora) do rival. */
export function duelNow(input: DuelInput, now = Date.now()): Duel {
  const start = weekStart(now)
  const me = statsBetween(input, start, now + 1)
  const past = rivalStats(input, start, now + 1 - start)
  return { me, past, ...score(me, past) }
}

/** Prêmios das semanas fechadas que você venceu (pagos na segunda seguinte). */
export function duelPrizes(input: DuelInput, now = Date.now(), since = DUEL_SINCE): { at: number; amount: number }[] {
  const out: { at: number; amount: number }[] = []
  const cur = weekStart(now)
  for (let w = weekStart(since); w < cur; w = addWeeks(w, 1)) {
    const end = addWeeks(w, 1)
    const { wins, losses } = score(statsBetween(input, w, end), rivalStats(input, w, end - w))
    if (duelWon(wins, losses)) out.push({ at: end, amount: DUEL_PRIZE })
  }
  return out
}
