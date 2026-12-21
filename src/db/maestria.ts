import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { getKV, setKV } from './kv'
import { loadMastery, loadMemory } from './mastery'
import { trackSubject } from './activity'
import { careerMarks } from '../lib/career'
import { topicStrength } from '../lib/strength'
import { englishMaestria, levelStrength } from '../lib/english'
import { englishSubjectId, getEnglishState, loadEnLogs } from './english'
import { MAESTRIA_KEY, maestriaGains, maestriaOf, subjectStrength, type MaestriaState, type Placement } from '../lib/maestria'

export type Placements = Record<string, Placement>

/** Nível de maestria de cada matéria (id → estado). */
export async function loadMaestria(now = Date.now()): Promise<Map<string, MaestriaState>> {
  const [subjects, topics, blocks, sessions, practice, reviews, cards, notes, errors, challenges, code, sql, projects, sqlProjects, settings, mastery, memory, placements, explained, enLogs, enState] = await Promise.all([
    db.subjects.toArray(),
    db.topics.toArray(),
    db.blocks.toArray(),
    db.sessions.toArray(),
    db.practice.toArray(),
    db.reviews.toArray(),
    db.cards.toArray(),
    db.notes.filter((n) => !!n.recalls?.length).toArray(),
    db.errors.toArray(),
    db.challenges.toArray(),
    db.code.toArray(),
    db.sql.toArray(),
    db.projects.toArray(),
    db.sqlProjects.toArray(),
    db.settings.get('main'),
    loadMastery(now),
    loadMemory(now),
    getKV<Placements>(MAESTRIA_KEY, {}),
    getKV<{ subjectId: string; at: number; score: number; noted?: boolean }[]>('explicacoes', []),
    loadEnLogs(),
    getEnglishState(),
  ] as const)
  const subjOfTopic = new Map(topics.map((t) => [t.id, t.subjectId]))
  const sid = (subjectId?: string, topicId?: string) => subjectId ?? (topicId ? subjOfTopic.get(topicId) : undefined)
  const codeSub = trackSubject(subjects, 'codigo', settings?.codeSubjectId)
  const sqlSub = trackSubject(subjects, 'banco', settings?.sqlSubjectId)
  const deliveries: { subjectId: string; at: number; score: number }[] = []
  for (const [track, subjectId] of [
    ['codigo', codeSub],
    ['banco', sqlSub],
  ] as const) {
    if (!subjectId) continue
    for (const m of careerMarks(track, code, sql, projects, sqlProjects)) if (!m.fail && !m.pending) deliveries.push({ subjectId, at: m.at, score: m.score })
  }
  // Inglês: o treino vale pontos (teto por dia) e o nível conta como força
  const enSub = englishSubjectId(subjects)
  const enByDay = new Map<string, typeof enLogs>()
  for (const l of enLogs) enByDay.set(l.date, [...(enByDay.get(l.date) ?? []), l])
  const english = enSub ? [...enByDay].map(([date, ls]) => ({ subjectId: enSub, date, pts: englishMaestria(ls) })) : []
  const gains = maestriaGains({
    blocks: blocks.map((b) => ({ ...b, subjectId: sid(b.subjectId, b.topicId) })),
    sessions: sessions.map((s) => ({ ...s, subjectId: sid(s.subjectId, s.topicId) })),
    practice: practice.map((p) => ({ ...p, subjectId: sid(p.subjectId, p.topicId) })),
    reviews,
    cards,
    recalls: [...notes.flatMap((n) => (n.recalls ?? []).map((r) => ({ subjectId: n.subjectId, at: r.at, score: r.score }))), ...explained.filter((e) => !e.noted)],
    errors: errors.map((e) => ({ ...e, subjectId: sid(e.subjectId, e.topicId) })),
    challenges: challenges.map((c) => ({ subjectId: sid(c.subjectId, c.topicId), createdAt: c.createdAt, score: c.score })),
    deliveries,
    english,
  })
  const bySub = new Map<string, typeof gains>()
  for (const g of gains) {
    const list = bySub.get(g.subjectId)
    if (list) list.push(g)
    else bySub.set(g.subjectId, [g])
  }
  const out = new Map<string, MaestriaState>()
  for (const s of subjects) {
    const ts = topics.filter((t) => t.subjectId === s.id)
    let strength = subjectStrength(ts.map((t) => topicStrength(mastery.topics.get(t.id)?.value, memory.get(t.id)?.value)))
    if (s.id === enSub && enState) strength = Math.max(strength ?? 0, levelStrength(enState.level))
    out.set(s.id, maestriaOf(bySub.get(s.id) ?? [], strength, placements[s.id]))
  }
  return out
}

export function useMaestria(): Map<string, MaestriaState> | undefined {
  return useLiveQuery(() => loadMaestria(), [])
}

export function usePlacements(): Placements {
  return useLiveQuery(() => getKV<Placements>(MAESTRIA_KEY, {}), [], {})
}

/** Guarda a prova. Só muda o nível se a prova der mais do que a matéria já tem (assim os pontos nunca caem). */
export async function savePlacement(subjectId: string, tier: number, score: number[], currentTier: number, now = Date.now()) {
  const all = await getKV<Placements>(MAESTRIA_KEY, {})
  const cur = all[subjectId]
  // guarda o nível que a prova deu (o que a força ainda não deixa fica guardado para depois)
  all[subjectId] = tier > Math.max(currentTier, cur?.tier ?? 0) ? { tier, at: now, score, lastTry: now } : cur ? { ...cur, score, lastTry: now } : { tier: 0, at: now, score, lastTry: now }
  await setKV(MAESTRIA_KEY, all)
}
