import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { addDays, fromISODate, weekIdOf } from '../lib/dates'
import { EXTRA_CAP_SINCE, EXTRA_DAY_CAP, POINTS, challengePoints, deliveryPoints, questionPoints, rankFromEvents, rushPoints, seasons, simuladoPoints, weekPoints, type RankEvent, type RankState, type Season } from '../lib/rank'
import { careerMarks } from '../lib/career'
import { loadDutyDays } from './daily'
import { bossWins, loadBosses } from '../lib/boss'
import { getKV } from './kv'
import { RUSH_BOSS_KEY } from '../pages/rush/records'

const at = (date: string, minutes = 12 * 60) => fromISODate(date).getTime() + minutes * 60000

/** Monta todos os eventos de pontuação a partir do histórico (funciona em qualquer dispositivo). */
export async function loadRankEvents(now = new Date()): Promise<RankEvent[]> {
  const [blocks, reviews, challenges, cards, topics, subjects, practice, code, sql, projects, sqlProjects, exams, dutyDays, bosses, enRounds, rushBosses] = await Promise.all([
    db.blocks.toArray(),
    db.reviews.toArray(),
    db.challenges.toArray(),
    db.cards.toArray(),
    db.topics.toArray(),
    db.subjects.toArray(),
    db.practice.toArray(),
    db.code.toArray(),
    db.sql.toArray(),
    db.projects.toArray(),
    db.sqlProjects.toArray(),
    db.exams.toArray(),
    loadDutyDays(),
    loadBosses(),
    db.enDays.toArray(),
    getKV<string[]>(RUSH_BOSS_KEY, []),
  ] as const)
  const tName = new Map(topics.map((t) => [t.id, t.name]))
  const sName = new Map(subjects.map((s) => [s.id, s.name]))
  const what = (topicId?: string, subjectId?: string) => (topicId && tName.get(topicId)) || (subjectId && sName.get(subjectId)) || 'estudo'
  const events: RankEvent[] = []

  for (const b of blocks) {
    if (b.kind !== 'study' && b.kind !== 'revisao') continue
    // Revisões contam pela avaliação (abaixo), não pelo bloco
    if (b.done && b.kind === 'study') events.push({ at: at(b.date, b.end), delta: POINTS.block, label: `Bloco: ${what(b.topicId, b.subjectId)}` })
    if ((b.questions ?? 0) > 0) {
      const acc = b.correct !== undefined ? `, ${Math.round((b.correct / b.questions!) * 100)}%` : ''
      events.push({ at: at(b.date, b.end) + 1, delta: questionPoints(b.questions!, b.correct), label: `${b.questions} questões${acc}: ${what(b.topicId, b.subjectId)}` })
    }
    if (b.missed && !b.done) events.push({ at: at(b.date, b.end), delta: POINTS.missed, label: `Bloco perdido: ${what(b.topicId, b.subjectId)}` })
  }
  for (const r of reviews) for (const h of r.history) events.push({ at: at(h.date), delta: POINTS.review, label: `Revisão: ${what(r.topicId, r.subjectId)}` })
  for (const c of challenges)
    events.push({ at: c.createdAt, delta: challengePoints(c.score), label: `${c.origin === 'questoes' ? 'Questões' : 'Desafio'} (${Math.round(c.score * 100)}%): ${what(c.topicId, c.subjectId)}` })

  const extraUsed = new Map<string, number>()
  for (const p of [...practice].sort((a, b) => a.createdAt - b.createdAt)) {
    const pct = p.correct !== undefined ? `, ${Math.round((p.correct / Math.max(1, p.done)) * 100)}%` : ''
    if (p.source === 'simulado') events.push({ at: p.createdAt, delta: simuladoPoints(p.done, p.correct ?? 0), label: `Simulado: ${p.done} questões${pct}${p.subjectId ? ` · ${what(p.topicId, p.subjectId)}` : ''}` })
    else if (p.source === 'rush') events.push({ at: at(p.date, 23 * 60 + 30), delta: rushPoints(p.done, p.correct ?? 0), label: `Rush: ${p.done} questões${pct} · ${what(p.topicId, p.subjectId)}` })
    else {
      // Extras (registrados à mão): no máximo EXTRA_DAY_CAP pontos por dia (antes dava para registrar sem fim)
      let delta = questionPoints(p.done, p.correct)
      if (p.date >= EXTRA_CAP_SINCE) {
        const used = extraUsed.get(p.date) ?? 0
        delta = Math.max(0, Math.min(delta, EXTRA_DAY_CAP - used))
        extraUsed.set(p.date, used + delta)
      }
      events.push({ at: p.createdAt, delta, label: `Questões extras: ${p.done}${pct}${p.subjectId ? ` · ${what(p.topicId, p.subjectId)}` : ''}` })
    }
  }
  const perDay = new Map<string, number>()
  for (const c of cards) for (const h of c.history) perDay.set(h.date, (perDay.get(h.date) ?? 0) + 1)
  for (const [date, n] of perDay) events.push({ at: at(date, 23 * 60), delta: Math.min(n, POINTS.cardPerDay), label: `Flashcards (${n})` })

  // Semanas encerradas: bônus ou penalidade pelo plano cumprido
  const current = weekIdOf(now)
  const weeks = new Map<string, { planned: number; done: number }>()
  for (const b of blocks) {
    if ((b.kind !== 'study' && b.kind !== 'revisao') || b.weekId >= current) continue
    const w = weeks.get(b.weekId) ?? { planned: 0, done: 0 }
    w.planned++
    if (b.done) w.done++
    weeks.set(b.weekId, w)
  }
  for (const [weekId, w] of weeks) {
    const rate = w.done / w.planned
    const delta = weekPoints(rate)
    if (delta) events.push({ at: at(addDays(weekId, 7), 0), delta, label: `Semana com ${Math.round(rate * 100)}% do plano` })
  }
  // Obrigatório do dia fechado
  for (const d of dutyDays) events.push({ at: at(d, 23 * 60 + 50), delta: POINTS.duty, label: 'Obrigatório do dia fechado' })
  // Entregas de código e de banco (a nota vira pontos; Empresarial espera a nota do projeto)
  for (const track of ['codigo', 'banco'] as const)
    for (const m of careerMarks(track, code, sql, projects, sqlProjects))
      if (!m.fail && !m.pending) events.push({ at: m.at, delta: deliveryPoints(m.score), label: `Entrega de ${track === 'codigo' ? 'código' : 'banco'} (nota ${String(m.score).replace('.', ',')})` })
  for (const e of exams) if (e.passed) events.push({ at: e.at + e.seconds * 1000, delta: POINTS.promotion, label: `Promoção a ${e.next}` })
  for (const at of bossWins(bosses)) events.push({ at, delta: POINTS.boss, label: 'Chefão de domingo derrotado' })
  // Chefões do Rush: +3 cada, até 3 por dia
  const rushBossDay = new Map<string, number>()
  for (const d of rushBosses) rushBossDay.set(d, (rushBossDay.get(d) ?? 0) + 1)
  for (const [d, n] of rushBossDay) events.push({ at: at(d, 23 * 60 + 40), delta: 3 * Math.min(3, n), label: n > 1 ? `Chefões do Rush (${Math.min(3, n)})` : 'Chefão do Rush' })
  for (const d of enRounds) {
    const n = Math.min(3, (d.k?.treino?.items ?? 0) + (d.k?.aula?.items ?? 0))
    if (n > 0) events.push({ at: at(d.id, 21 * 60), delta: POINTS.english * n, label: n > 1 ? `Treino de inglês (${n} rodadas)` : 'Treino de inglês' })
  }
  return events
}

export async function loadRank(now = new Date()): Promise<RankState> {
  return rankFromEvents(await loadRankEvents(now))
}

/** Temporadas mensais (a atual e as que já fecharam, com prêmio). */
export function useSeasons(): Season[] {
  return useLiveQuery(async () => seasons(await loadRankEvents()), [], [])
}

const EMPTY: RankState = { pos: 0, points: 0, best: { pos: 0, points: 0 }, log: [] }

export function useRank(): RankState {
  return useLiveQuery(() => loadRank(), [], EMPTY)
}
