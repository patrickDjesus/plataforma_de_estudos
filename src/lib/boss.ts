import { getKV, setKV } from '../db/kv'

/**
 * Chefão de domingo: 10 questões do que você estudou na semana, contra o relógio e com 3 vidas.
 * Acerto tira vida do chefão (resposta rápida bate mais forte); 3 erros e você perde.
 * Vencer paga prêmio na Carteira (uma vez por semana) e dá pontos de rank.
 */
export const BOSS_QUESTIONS = 10
export const BOSS_HP = 100
export const BOSS_HIT = 14
export const BOSS_FAST_BONUS = 4
export const BOSS_FAST_MS = 25_000
export const BOSS_LIVES = 3
export const BOSS_TRIES = 3
export const BOSS_PRIZE = 400
/** Vitórias antes disso pagaram o prêmio antigo (R$ 150). */
export const BOSS_PRIZE_SINCE = new Date(2026, 11, 21).getTime()
export const BOSS_PRIZE_OLD = 150
export const BOSS_KEY = 'chefoes'

export interface BossRun {
  /** Segunda da semana (AAAA-MM-DD). */
  week: string
  at: number
  won: boolean
  correct: number
  total: number
  /** Vida que sobrou no chefão (0 = derrotado). */
  hp: number
}

export const isSunday = (d = new Date()) => d.getDay() === 0

/** Dano de um acerto. */
export const hitOf = (ms: number) => BOSS_HIT + (ms <= BOSS_FAST_MS ? BOSS_FAST_BONUS : 0)

export const loadBosses = () => getKV<BossRun[]>(BOSS_KEY, [])
/** Grava a luta. Com `replaceAt`, troca a tentativa que nasceu perdida no começo da luta (recarregar não devolve a tentativa). */
export async function saveBoss(run: BossRun, replaceAt?: number) {
  const list = await loadBosses()
  const rest = replaceAt ? list.filter((r) => r.at !== replaceAt) : list
  await setKV(BOSS_KEY, [run, ...rest].slice(0, 40))
}

/** Prêmio: a primeira vitória de cada semana. */
export function bossPrizes(runs: BossRun[]): { at: number; amount: number }[] {
  const seen = new Set<string>()
  return [...runs]
    .sort((a, b) => a.at - b.at)
    .filter((r) => r.won && !seen.has(r.week) && seen.add(r.week))
    .map((r) => ({ at: r.at, amount: r.at >= BOSS_PRIZE_SINCE ? BOSS_PRIZE : BOSS_PRIZE_OLD }))
}

/** Vitórias que contam para o rank (uma por semana). */
export const bossWins = (runs: BossRun[]) => bossPrizes(runs).map((p) => p.at)
