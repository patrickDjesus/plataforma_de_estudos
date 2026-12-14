import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { loadDutyDays } from './daily'
import { loadRankEvents } from './rank'
import { duelNow, type Duel, type DuelInput } from '../lib/duel'
import { loadEnLogs } from './english'

export async function loadDuelInput(): Promise<DuelInput> {
  const [sessions, blocks, practice, duty, rank, en] = await Promise.all([
    db.sessions.toArray(),
    db.blocks.filter((b) => b.done && (b.kind === 'study' || b.kind === 'revisao')).toArray(),
    db.practice.toArray(),
    loadDutyDays(),
    loadRankEvents(),
    loadEnLogs(),
  ])
  return {
    sessions: sessions.map((s) => ({ at: s.startedAt, seconds: s.seconds })),
    blocks: blocks.map((b) => b.date),
    practice: practice.map((p) => ({ date: p.date, done: p.done })),
    dutyDays: duty,
    rank,
    english: en.filter((l) => l.kind !== 'treino').map((l) => ({ date: l.date, seconds: l.seconds })),
  }
}

export function useDuel(): Duel | undefined {
  return useLiveQuery(async () => duelNow(await loadDuelInput()), [])
}
