import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { computeMastery, type Mastery } from '../lib/mastery'
import { computeMemory, type Memory } from '../lib/memory'

export interface MasteryMap {
  topics: Map<string, Mastery>
  /** Média dos tópicos com dados, por matéria. */
  subjects: Map<string, number>
}

/** Calcula o domínio de todos os tópicos a partir do banco. */
export async function loadMastery(now = Date.now()): Promise<MasteryMap> {
  const [topics, challenges, practiceBlocks, practiceLog, reviews, cards, sessions, errors] = await Promise.all([
    db.topics.toArray(),
    db.challenges.toArray(),
    db.blocks.filter((b) => !!b.topicId && (b.questions ?? 0) > 0 && b.correct !== undefined).toArray(),
    db.practice.filter((p) => !!p.topicId && p.done > 0 && p.correct !== undefined).toArray(),
    db.reviews.toArray(),
    db.cards.toArray(),
    db.sessions.toArray(),
    db.errors.filter((e) => !e.resolved).toArray(),
  ])
  const by = <T extends { topicId?: string }>(list: T[]) => {
    const m = new Map<string, T[]>()
    for (const x of list) {
      if (!x.topicId) continue
      const arr = m.get(x.topicId)
      if (arr) arr.push(x)
      else m.set(x.topicId, [x])
    }
    return m
  }
  const ch = by(challenges)
  const cd = by(cards)
  const ss = by(sessions)
  const er = by(errors)
  const pr = new Map<string, { value: number; at: number }[]>()
  for (const b of practiceBlocks) {
    const list = pr.get(b.topicId!) ?? []
    list.push({ value: b.correct! / b.questions!, at: new Date(b.date + 'T00:00:00').getTime() + b.end * 60000 })
    pr.set(b.topicId!, list)
  }
  for (const p of practiceLog) {
    const list = pr.get(p.topicId!) ?? []
    list.push({ value: p.correct! / p.done, at: new Date(p.date + 'T12:00:00').getTime() })
    pr.set(p.topicId!, list)
  }
  const rv = new Map(reviews.map((r) => [r.topicId, r]))
  const out = new Map<string, Mastery>()
  const sums = new Map<string, { s: number; n: number }>()
  for (const t of topics) {
    const m = computeMastery({ topic: t, challenges: ch.get(t.id) ?? [], practice: pr.get(t.id), reviews: rv.get(t.id), cards: cd.get(t.id) ?? [], sessions: ss.get(t.id) ?? [], openErrors: (er.get(t.id) ?? []).length, now })
    if (!m) continue
    out.set(t.id, m)
    const acc = sums.get(t.subjectId) ?? { s: 0, n: 0 }
    sums.set(t.subjectId, { s: acc.s + m.value, n: acc.n + 1 })
  }
  return { topics: out, subjects: new Map([...sums.entries()].map(([k, v]) => [k, Math.round(v.s / v.n)])) }
}

export function useMastery(): MasteryMap {
  return useLiveQuery(() => loadMastery(), [], { topics: new Map(), subjects: new Map() })
}

/** Últimos contatos com cada tópico: conclusão, estudo, revisão, nota, questões, desafios e flashcards. */
export async function loadMemory(now = Date.now()): Promise<Map<string, Memory>> {
  const [topics, notes, sessions, reviews, challenges, cards, blocks, practice] = await Promise.all([
    db.topics.toArray(),
    db.notes.toArray(),
    db.sessions.toArray(),
    db.reviews.toArray(),
    db.challenges.toArray(),
    db.cards.toArray(),
    db.blocks.filter((b) => !!b.topicId && b.done).toArray(),
    db.practice.filter((p) => !!p.topicId && p.done > 0).toArray(),
  ])
  const touches = new Map<string, number[]>()
  const add = (id: string | undefined, at: number | undefined) => {
    if (!id || !at) return
    const list = touches.get(id)
    if (list) list.push(at)
    else touches.set(id, [at])
  }
  const noon = (iso: string) => new Date(iso + 'T12:00:00').getTime()
  for (const t of topics) add(t.id, t.doneAt)
  for (const n of notes) if (n.content.replace(/<[^>]+>/g, '').trim()) add(n.topicId, n.updatedAt)
  for (const s of sessions) if (s.seconds >= 60) add(s.topicId, s.startedAt + s.seconds * 1000)
  for (const r of reviews) for (const h of r.history) add(r.topicId, noon(h.date))
  for (const c of challenges) add(c.topicId, c.createdAt)
  for (const c of cards) for (const h of c.history) add(c.topicId, noon(h.date))
  for (const b of blocks) add(b.topicId, new Date(b.date + 'T00:00:00').getTime() + b.end * 60000)
  for (const p of practice) add(p.topicId, noon(p.date))
  const out = new Map<string, Memory>()
  for (const [id, list] of touches) {
    const m = computeMemory(list, now)
    if (m) out.set(id, m)
  }
  return out
}

export function useMemory(): Map<string, Memory> {
  return useLiveQuery(() => loadMemory(), [], new Map())
}
