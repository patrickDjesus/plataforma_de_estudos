import { getKV, setKV, useKV } from '../../db/kv'
import { toISODate } from '../../lib/dates'

/** Recorde de pontos do Rush (o "Novo Rush" zera os pontos, o recorde fica). */
export const RUSH_RECORD_KEY = 'rush-recorde'
export interface RushRecord {
  best: number
  at: number
}
const NONE: RushRecord = { best: 0, at: 0 }
export const useRushRecord = () => useKV<RushRecord>(RUSH_RECORD_KEY, NONE) ?? NONE

let pending = 0
/** Guarda o recorde quando os pontos deste Rush passam dele. */
export async function noteRushScore(score: number) {
  if (score <= pending) return
  const cur = await getKV<RushRecord>(RUSH_RECORD_KEY, { best: 0, at: 0 })
  if (score <= cur.best) return
  pending = score
  await setKV(RUSH_RECORD_KEY, { best: score, at: Date.now() })
}

/** Chefões do Rush vencidos (um dia por vitória): rendem rank, até 3 por dia. */
export const RUSH_BOSS_KEY = 'rush-chefes'
export async function noteRushBoss(now = new Date()) {
  const list = await getKV<string[]>(RUSH_BOSS_KEY, [])
  await setKV(RUSH_BOSS_KEY, [...list, toISODate(now)].slice(-400))
}
