import type { AreaId, AreaPercents, Availability, Block, Subject, TimeWindow, Topic } from '../db/types'
import { daysUntil, weekDates } from './dates'

export interface PlannerSettings {
  blockMinutes: number
  minBlockMinutes: number
  breakMinutes: number
  maxSameSubjectInRow: number
  reviewMinutes?: number
  maxReviewShare?: number
}

export interface PlanReview {
  topicId: string
  subjectId: string
  due: string
}

export interface PlanInput {
  weekId: string
  availability: Availability
  percents: AreaPercents
  subjects: Subject[] // já sem as pausadas
  topics: Topic[]
  /** Blocos que permanecem (manuais, concluídos, eventos): ocupam horário. */
  busy: (Pick<Block, 'date' | 'start' | 'end'> & Partial<Pick<Block, 'kind' | 'done' | 'missed' | 'topicId' | 'subjectId' | 'studiedSeconds' | 'from'>>)[]
  settings: PlannerSettings
  /** Planeja só a partir deste momento (para check-in no meio da semana). */
  now: Date
  /** Revisões vencidas ou que vencem nesta semana. */
  reviews?: PlanReview[]
  /** Minutos perdidos por matéria, que ganham prioridade no replanejamento. */
  carryOver?: Record<string, number>
  /** Domínio (0–100) por tópico; tópicos sem dados ficam de fora. */
  mastery?: Record<string, number>
  /** Marcar um tópico em cada bloco de estudo. Padrão: não (o bloco é só da matéria; você escolhe o conteúdo). */
  topicsInBlocks?: boolean
  /** Domínio médio por matéria. */
  subjectMastery?: Record<string, number>
  /**
   * Modo flexível: em vez de janelas de horário, minutos de estudo por dia (seg..dom).
   * Os blocos saem em sequência, sem hora marcada; o horário guardado é só uma ordem.
   */
  dailyMinutes?: number[]
}

/** Início fictício dos blocos do modo flexível (só serve para ordenar). */
export const FLEX_DAY_START = 6 * 60

/** Matérias com domínio baixo ganham até +60% de tempo. */
export function masteryBoost(avg: number | undefined) {
  return avg === undefined ? 1 : 1 + Math.max(0, (60 - avg) / 100)
}

/**
 * Ordem dos tópicos de uma matéria: primeiro os fracos que você já estudou (do mais fraco),
 * depois os pendentes na ordem da lista. Tópicos concluídos voltam se ficaram muito fracos (< 40).
 */
export function orderTopics(topics: Topic[], mastery: Record<string, number> = {}): Topic[] {
  const has = (t: Topic) => mastery[t.id] !== undefined
  const candidates = topics.filter((t) => !t.done || (has(t) && mastery[t.id] < 40))
  const weak = candidates.filter((t) => has(t) && mastery[t.id] < 50).sort((a, b) => mastery[a.id] - mastery[b.id])
  const rest = candidates.filter((t) => !weak.includes(t)).sort((a, b) => a.order - b.order)
  return [...weak, ...rest]
}

/**
 * Rodízio da semana: o replanejamento roda várias vezes (a cada bloco perdido, a cada visita),
 * e sem isso o primeiro tópico pendente voltava toda vez. Na fila ficam primeiro os tópicos
 * que ainda não apareceram nesta semana, depois os que foram marcados e perdidos, e por
 * último os já estudados ou ainda agendados nesta semana.
 */
export function rotateForWeek(ordered: Topic[], busy: PlanInput['busy']): Topic[] {
  const covered = new Set<string>()
  const missed = new Set<string>()
  for (const b of busy) {
    if (!b.topicId || (b.kind && b.kind !== 'study')) continue
    if (b.done || (b.studiedSeconds ?? 0) > 0 || !b.missed) covered.add(b.topicId)
    else missed.add(b.topicId)
  }
  const fresh = ordered.filter((t) => !covered.has(t.id) && !missed.has(t.id))
  const retry = ordered.filter((t) => missed.has(t.id) && !covered.has(t.id))
  const seen = ordered.filter((t) => covered.has(t.id))
  return [...fresh, ...retry, ...seen]
}

export interface Slot {
  date: string
  start: number
  end: number
}

export type PlannedBlock = Omit<Block, 'id'>

/** Subtrai intervalos ocupados de uma janela. */
export function subtract(win: TimeWindow, busy: TimeWindow[]): TimeWindow[] {
  let parts: TimeWindow[] = [win]
  for (const b of busy) {
    const next: TimeWindow[] = []
    for (const p of parts) {
      if (b.end <= p.start || b.start >= p.end) {
        next.push(p)
        continue
      }
      if (b.start > p.start) next.push({ start: p.start, end: b.start })
      if (b.end < p.end) next.push({ start: b.end, end: p.end })
    }
    parts = next
  }
  return parts
}

/**
 * Bloco que ele arrastou para outro dia leva o tempo junto: o dia de origem perde esses minutos
 * (senão o plano enchia o buraco com outro bloco) e o de destino ganha (o resto do dia continua igual).
 */
export function movedMinutes(busy: PlanInput['busy']): Map<string, number> {
  const out = new Map<string, number>()
  for (const b of busy) {
    if (!b.from || b.from === b.date || (b.missed && !b.done)) continue
    if (b.kind !== undefined && b.kind !== 'study' && b.kind !== 'revisao') continue
    const len = b.end - b.start
    out.set(b.from, (out.get(b.from) ?? 0) - len)
    out.set(b.date, (out.get(b.date) ?? 0) + len)
  }
  return out
}

/** Corta do fim do dia os horários que sobram depois que ele tirou um bloco de lá. */
function trimMoved(slots: Slot[], moved: Map<string, number>): Slot[] {
  const out = [...slots]
  for (const [date, delta] of moved) {
    let cut = -delta
    for (let i = out.length - 1; i >= 0 && cut > 0; i--) {
      const s = out[i]
      if (s.date !== date) continue
      const len = s.end - s.start
      if (len <= cut) {
        out.splice(i, 1)
        cut -= len
      } else {
        out[i] = { ...s, end: s.end - cut }
        cut = 0
      }
    }
  }
  return out
}

/** Corta as janelas livres da semana em horários de estudo. */
export function buildSlots(input: PlanInput): Slot[] {
  if (input.dailyMinutes) return buildFlexSlots(input, input.dailyMinutes)
  return trimMoved(buildFixedSlots(input), movedMinutes(input.busy))
}

function buildFixedSlots(input: PlanInput): Slot[] {
  const { availability, busy, settings, now, weekId } = input
  const dates = weekDates(weekId)
  const todayIso = dates.find((d) => daysUntil(d, now) === 0)
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const slots: Slot[] = []

  dates.forEach((date, i) => {
    if (daysUntil(date, now) < 0) return
    const dayBusy = busy.filter((b) => b.date === date).map((b) => ({ start: b.start, end: b.end }))
    if (date === todayIso) dayBusy.push({ start: 0, end: nowMin })
    const windows = [...(availability[i] ?? [])].sort((a, b) => a.start - b.start)
    for (const w of windows) {
      for (const free of subtract(w, dayBusy)) {
        let s = free.start
        while (s + settings.minBlockMinutes <= free.end) {
          const len = Math.min(settings.blockMinutes, free.end - s)
          slots.push({ date, start: s, end: s + len })
          s += len + settings.breakMinutes
        }
      }
    }
  })
  return slots
}

/**
 * Modo flexível: cada dia tem um orçamento de minutos. O que já ficou no dia (feito, iniciado,
 * manual) desconta do orçamento; o resto vira blocos em sequência, sem pausa entre eles.
 * Hoje conta inteiro (você estuda na hora que quiser).
 */
function buildFlexSlots(input: PlanInput, daily: number[]): Slot[] {
  const { busy, settings, now, weekId } = input
  const moved = movedMinutes(busy)
  const slots: Slot[] = []
  weekDates(weekId).forEach((date, i) => {
    if (daysUntil(date, now) < 0) return
    const kept = busy.filter((b) => b.date === date && (b.kind === undefined || b.kind === 'study' || b.kind === 'revisao') && !(b.missed && !b.done))
    let left = Math.max(0, (daily[i] ?? 0) + (moved.get(date) ?? 0) - kept.reduce((a, b) => a + (b.end - b.start), 0))
    let s = Math.max(FLEX_DAY_START, ...kept.map((b) => b.end))
    while (left >= settings.minBlockMinutes && s + settings.minBlockMinutes <= 24 * 60) {
      // não deixa sobrar um pedacinho menor que o bloco mínimo: junta no último
      let len = Math.min(settings.blockMinutes, left)
      if (left - len > 0 && left - len < settings.minBlockMinutes) len = left
      len = Math.min(len, 24 * 60 - s)
      slots.push({ date, start: s, end: s + len })
      s += len
      left -= len
    }
  })
  return slots
}

/** Peso efetivo: peso × obrigatória × urgência do prazo. */
export function effectiveWeight(s: Subject, now: Date): number {
  let w = Math.max(1, Math.min(5, s.weight))
  if (s.mandatory) w *= 2
  if (s.deadline) {
    const d = daysUntil(s.deadline, now)
    if (d >= 0 && d <= 14) w *= 1 + ((14 - d) / 14) * 2 // até 3× na véspera
  }
  return w
}

/** Minutos-alvo de cada matéria na semana. */
export function subjectTargets(input: PlanInput, totalMinutes: number): Map<string, number> {
  const { subjects, percents, now } = input
  const areas = (Object.keys(percents) as AreaId[]).filter((a) => subjects.some((s) => s.areaId === a))
  const pctSum = areas.reduce((acc, a) => acc + percents[a], 0)
  const targets = new Map<string, number>()
  if (pctSum <= 0) return targets
  for (const area of areas) {
    const areaMin = (totalMinutes * percents[area]) / pctSum // áreas vazias redistribuem
    const list = subjects.filter((s) => s.areaId === area)
    const w = (s: Subject) => effectiveWeight(s, now) * masteryBoost(input.subjectMastery?.[s.id])
    const wSum = list.reduce((acc, s) => acc + w(s), 0)
    for (const s of list) targets.set(s.id, (areaMin * w(s)) / wSum)
  }
  return targets
}

/**
 * Conteúdo perdido ganha prioridade, mas só dentro da própria área: a matéria atrasada
 * puxa tempo das outras matérias da mesma área, sem roubar das outras áreas.
 * (Antes o atraso somava por cima e uma área com muito atraso engolia a semana inteira.)
 */
export function applyCarryOver(targets: Map<string, number>, input: Pick<PlanInput, 'subjects' | 'carryOver'>) {
  const carry = input.carryOver ?? {}
  const areas = new Set(input.subjects.filter((s) => targets.has(s.id)).map((s) => s.areaId))
  for (const area of areas) {
    const ids = input.subjects.filter((s) => s.areaId === area && targets.has(s.id)).map((s) => s.id)
    const budget = ids.reduce((a, id) => a + targets.get(id)!, 0)
    const boosted = ids.map((id) => targets.get(id)! + (carry[id] ?? 0))
    const sum = boosted.reduce((a, b) => a + b, 0)
    if (sum <= 0) continue
    ids.forEach((id, i) => targets.set(id, (boosted[i] * budget) / sum))
  }
}

/**
 * Encaixa as revisões no início dos horários livres, a partir da data de vencimento,
 * gastando no máximo `maxReviewShare` da semana. Devolve os blocos de revisão
 * e os horários que sobraram para estudo.
 */
export function placeReviews(input: PlanInput, slots: Slot[]): { reviewBlocks: PlannedBlock[]; rest: Slot[] } {
  const reviews = [...(input.reviews ?? [])].sort((a, b) => a.due.localeCompare(b.due))
  const len = input.settings.reviewMinutes ?? 20
  const total = slots.reduce((acc, s) => acc + (s.end - s.start), 0)
  let budget = total * (input.settings.maxReviewShare ?? 0.2)
  const cursor = slots.map((s) => s.start)
  const reviewBlocks: PlannedBlock[] = []
  for (const r of reviews) {
    if (budget < len) break
    const i = slots.findIndex((s, k) => s.date >= r.due && s.end - cursor[k] >= len)
    const j = i >= 0 ? i : slots.findIndex((s, k) => r.due < s.date && s.end - cursor[k] >= len)
    const k = i >= 0 ? i : j
    if (k < 0) continue
    reviewBlocks.push({
      weekId: input.weekId,
      date: slots[k].date,
      start: cursor[k],
      end: cursor[k] + len,
      kind: 'revisao',
      subjectId: r.subjectId,
      topicId: r.topicId,
      done: false,
      studiedSeconds: 0,
      auto: true,
    })
    cursor[k] += len
    budget -= len
  }
  const rest = slots
    .map((s, k) => ({ ...s, start: cursor[k] }))
    .filter((s) => s.end - s.start >= input.settings.minBlockMinutes)
  return { reviewBlocks, rest }
}

export function planWeek(input: PlanInput): PlannedBlock[] {
  const { reviewBlocks, rest: slots } = placeReviews(input, buildSlots(input))
  // Estudo que já está na semana (feito, iniciado, fixo à mão) conta na cota da matéria:
  // sem isso, cada replanejamento dava a semana inteira de novo e a matéria do bloco fixo ganhava tempo a mais.
  const ids = new Set(input.subjects.map((s) => s.id))
  const kept = new Map<string, number>()
  for (const b of input.busy)
    if (b.kind === 'study' && b.subjectId && ids.has(b.subjectId) && !(b.missed && !b.done)) kept.set(b.subjectId, (kept.get(b.subjectId) ?? 0) + (b.end - b.start))
  const keptSum = [...kept.values()].reduce((a, b) => a + b, 0)
  const total = slots.reduce((acc, s) => acc + (s.end - s.start), 0) + keptSum
  const targets = subjectTargets(input, total)
  if (targets.size === 0) return reviewBlocks
  applyCarryOver(targets, input)

  const assigned = new Map<string, number>([...targets.keys()].map((k) => [k, kept.get(k) ?? 0]))
  const topicsBySubject = new Map<string, Topic[]>()
  for (const s of input.subjects) {
    topicsBySubject.set(
      s.id,
      rotateForWeek(
        orderTopics(
          input.topics.filter((t) => t.subjectId === s.id),
          input.mastery,
        ),
        input.busy,
      ),
    )
  }
  const topicCursor = new Map<string, number>()
  const result: PlannedBlock[] = []
  const max = input.settings.maxSameSubjectInRow

  slots.forEach((slot, idx) => {
    // Quantas vezes seguidas (mesmo dia) a matéria já apareceu antes deste horário
    const runOf = (subjectId: string) => {
      let n = 0
      for (let j = idx - 1; j >= 0; j--) {
        const prev = result[j]
        if (!prev || prev.date !== slot.date || prev.subjectId !== subjectId) break
        n++
      }
      return n
    }
    const ranked = [...targets.keys()]
      .map((id) => ({ id, deficit: targets.get(id)! - assigned.get(id)! }))
      .sort((a, b) => b.deficit - a.deficit)
    const pick = ranked.find((r) => runOf(r.id) < max) ?? ranked[0]

    const len = slot.end - slot.start
    assigned.set(pick.id, assigned.get(pick.id)! + len)
    const topics = topicsBySubject.get(pick.id) ?? []
    const c = topicCursor.get(pick.id) ?? 0
    topicCursor.set(pick.id, c + 1)
    const subject = input.subjects.find((s) => s.id === pick.id)!

    result.push({
      weekId: input.weekId,
      date: slot.date,
      start: slot.start,
      end: slot.end,
      kind: 'study',
      subjectId: subject.id,
      topicId: input.topicsInBlocks && topics.length ? topics[c % topics.length].id : undefined,
      done: false,
      studiedSeconds: 0,
      auto: true,
    })
  })
  return [...reviewBlocks, ...result]
}
