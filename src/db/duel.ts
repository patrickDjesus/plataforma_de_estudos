import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { loadDutyDays } from './daily'
import { loadRankEvents } from './rank'
import { duelNow, type Duel, type DuelInput } from '../lib/duel'

export async function loadDuelInput(): Promise<DuelInput> {
  const [sessions, blocks, practice, duty, rank] = await Promise.all([
    db.sessions.toArray(),
    db.blocks.filter((b) => b.done && (b.kind === 'study' || b.kind === 'revisao')).toArray(),
    db.practice.toArray(),
    loadDutyDays(),
    loadRankEvents(),
  ])
  return {
    sessions: sessions.map((s) => ({ at: s.startedAt, seconds: s.seconds })),
    blocks: blocks.map((b) => b.date),
    practice: practice.map((p) => ({ date: p.date, done: p.done })),
    dutyDays: duty,
    rank,
  }
}

export function useDuel(): Duel | undefined {
  return useLiveQuery(async () => duelNow(await loadDuelInput()), [])
}
