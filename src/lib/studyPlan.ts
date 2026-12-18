import type { Block, Session } from '../db/types'
import { toISODate } from './dates'

/*
 * Estudo do plano × estudo extra. Só conta na meta do dia o tempo da matéria que tem bloco de
 * estudo (ou revisão) naquele dia no calendário; o resto é estudo extra: fica registrado e aparece
 * no calendário, mas não enche a meta.
 */

/** Matérias que têm bloco de estudo ou revisão no dia. */
export function plannedSubjects(blocks: Pick<Block, 'date' | 'kind' | 'subjectId'>[], day: string): Set<string> {
  return new Set(blocks.filter((b) => b.date === day && (b.kind === 'study' || b.kind === 'revisao') && b.subjectId).map((b) => b.subjectId!))
}

/** A sessão conta no plano? Cronômetro de bloco sempre conta; sem matéria (Recuperação geral) também. */
export const inPlan = (s: Pick<Session, 'blockId' | 'subjectId'>, planned: Set<string>) => !!s.blockId || !s.subjectId || planned.has(s.subjectId)

export interface ExtraStudy {
  day: string
  subjectId: string
  seconds: number
  sources: string[]
  topics: string[]
}

/** Divide as sessões do dia: segundos do plano, segundos extras e o extra por matéria. */
export function splitStudy(sessions: Pick<Session, 'blockId' | 'subjectId' | 'seconds' | 'startedAt' | 'source' | 'topics'>[], blocks: Pick<Block, 'date' | 'kind' | 'subjectId'>[]) {
  let plan = 0
  let extra = 0
  const extras = new Map<string, ExtraStudy>()
  const plannedByDay = new Map<string, Set<string>>()
  for (const s of sessions) {
    const day = toISODate(new Date(s.startedAt))
    let planned = plannedByDay.get(day)
    if (!planned) plannedByDay.set(day, (planned = plannedSubjects(blocks, day)))
    if (inPlan(s, planned)) {
      plan += s.seconds
      continue
    }
    extra += s.seconds
    const k = `${day}|${s.subjectId}`
    const e = extras.get(k) ?? { day, subjectId: s.subjectId!, seconds: 0, sources: [], topics: [] }
    e.seconds += s.seconds
    if (s.source && !e.sources.includes(s.source)) e.sources.push(s.source)
    for (const t of s.topics ?? []) if (!e.topics.includes(t)) e.topics.push(t)
    extras.set(k, e)
  }
  return { plan, extra, extras: [...extras.values()].sort((a, b) => b.seconds - a.seconds) }
}

type ProgSession = Pick<Session, 'blockId' | 'subjectId' | 'seconds' | 'startedAt'>
type ProgBlock = Pick<Block, 'id' | 'date' | 'kind' | 'subjectId' | 'done' | 'start' | 'end'>

/**
 * Quanto da meta do dia já foi feito (segundos). É a mesma conta na pílula do topo e no calendário:
 * por matéria do plano vale o maior entre o tempo cronometrado e os blocos marcados como feitos
 * (marcar o bloco = estudou ele inteiro, mesmo fora do site). Tempo sem matéria soma por fora.
 */
export function planProgress(sessions: ProgSession[], blocks: ProgBlock[], day: string, live?: { subjectId?: string; seconds: number }) {
  const planned = plannedSubjects(blocks, day)
  const byId = new Map(blocks.map((b) => [b.id, b]))
  const real = new Map<string, number>()
  let loose = 0
  const add = (subject: string | undefined, sec: number) => {
    if (!subject) loose += sec
    else real.set(subject, (real.get(subject) ?? 0) + sec)
  }
  for (const s of sessions) {
    if (toISODate(new Date(s.startedAt)) !== day || !inPlan(s, planned)) continue
    add(s.subjectId ?? (s.blockId ? byId.get(s.blockId)?.subjectId : undefined), s.seconds)
  }
  if (live && live.seconds > 0 && (!live.subjectId || planned.has(live.subjectId))) add(live.subjectId, live.seconds)
  const marked = new Map<string, number>()
  for (const b of blocks) {
    if (b.date !== day || !b.done || !(b.kind === 'study' || b.kind === 'revisao')) continue
    const k = b.subjectId ?? ''
    marked.set(k, (marked.get(k) ?? 0) + (b.end - b.start) * 60)
  }
  let total = loose - Math.min(loose, marked.get('') ?? 0) + (marked.get('') ?? 0)
  for (const k of new Set([...real.keys(), ...marked.keys()])) if (k) total += Math.max(real.get(k) ?? 0, marked.get(k) ?? 0)
  return total
}
