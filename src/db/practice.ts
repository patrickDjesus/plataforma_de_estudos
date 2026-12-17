import { db, uid } from './db'
import type { ErrorEntry, Practice } from './types'
import { addDays, toISODate } from '../lib/dates'
import type { LastInfo, RushQ } from '../lib/rush'
import { userAnswerText } from '../lib/rush'
import { storeQ } from '../lib/errorReview'

/** Soma uma questão do Rush ao registro do dia (por matéria e tópico). */
export async function logRushAnswer(subjectId: string, topicId: string | undefined, correct: boolean, when = new Date()) {
  const date = toISODate(when)
  const id = `rush-${date}-${subjectId}-${topicId ?? 'geral'}`
  await db.transaction('rw', db.practice, async () => {
    const cur = await db.practice.get(id)
    await db.practice.put({
      id,
      date,
      source: 'rush',
      subjectId,
      topicId,
      done: (cur?.done ?? 0) + 1,
      correct: (cur?.correct ?? 0) + (correct ? 1 : 0),
      createdAt: cur?.createdAt ?? Date.now(),
    })
  })
}

/** "Na real eu acertei": corrige o registro do dia. */
export async function fixRushAnswer(subjectId: string, topicId: string | undefined, when = new Date()) {
  const id = `rush-${toISODate(when)}-${subjectId}-${topicId ?? 'geral'}`
  const cur = await db.practice.get(id)
  if (cur) await db.practice.update(id, { correct: Math.min(cur.done, (cur.correct ?? 0) + 1) })
}

/** Questões extras feitas fora do site (livro, lista, simulado…). */
export async function addExtraQuestions(p: Omit<Practice, 'id' | 'source' | 'createdAt'>) {
  const done = Math.max(0, Math.round(p.done))
  if (!done) return
  const correct = p.correct === undefined || Number.isNaN(p.correct) ? undefined : Math.min(done, Math.max(0, Math.round(p.correct)))
  await db.practice.add({ ...p, done, correct, id: uid(), source: 'extra', createdAt: Date.now() })
}

export const deleteExtraQuestions = (id: string) => db.practice.delete(id)

/** Questão errada no Rush vira entrada do caderno de erros (uma por conceito). */
export async function logRushError(q: RushQ, last: LastInfo | null) {
  const id = `rush-${q.family}`
  const today = toISODate(new Date())
  const old = await db.errors.get(id)
  if (old) {
    // Errou de novo o mesmo conceito: conta e volta para a revisão
    await db.errors.update(id, { misses: (old.misses ?? 1) + 1, ...(old.rq ? {} : { rq: storeQ(q) }), ...(old.resolved ? { resolved: false, streak: 0, due: addDays(today, 1) } : {}) })
    return
  }
  const question = q.formato === 'multipla' ? `${q.enunciado}\n${q.alternativas.map((a, i) => `${'ABCDE'[i]}) ${a}`).join('\n')}` : q.enunciado
  const e: ErrorEntry = {
    id,
    source: 'rush',
    subjectId: q.materia,
    topicId: q.topicId,
    concept: q.conceito || q.topico || undefined,
    misses: 1,
    question,
    yourAnswer: userAnswerText(q, last),
    correctAnswer: q.gabarito,
    explanation: [q.ideia && `Ideia-chave: ${q.ideia}`, q.resolucao].filter(Boolean).join('\n'),
    createdAt: Date.now(),
    due: addDays(today, 1),
    streak: 0,
    resolved: false,
    history: [],
    rq: storeQ(q),
  }
  await db.errors.add(e)
}

/** Resultado de um simulado: por matéria, para estatísticas, rank e domínio. */
export async function logSimulado(rows: { subjectId: string; topicId?: string; done: number; correct: number }[], when = new Date()) {
  const date = toISODate(when)
  const now = Date.now()
  await db.practice.bulkAdd(rows.filter((r) => r.done > 0).map((r, i) => ({ id: `sim-${now}-${i}`, date, source: 'simulado' as const, subjectId: r.subjectId, topicId: r.topicId, done: r.done, correct: r.correct, createdAt: now })))
}

/** Erro do simulado vai para o caderno de erros. */
export async function logSimuladoError(q: RushQ, choice: number | null) {
  const id = `sim-${q.id}`
  if (await db.errors.get(id)) return
  const today = toISODate(new Date())
  await db.errors.add({
    id,
    source: 'simulado',
    subjectId: q.materia,
    topicId: q.topicId,
    concept: q.conceito || q.topico || undefined,
    question: `${q.enunciado}\n${q.alternativas.map((a, i) => `${'ABCDE'[i]}) ${a}`).join('\n')}`,
    yourAnswer: choice == null ? '(em branco)' : `${'ABCDE'[choice]}) ${q.alternativas[choice]}`,
    correctAnswer: q.gabarito,
    explanation: [q.ideia && `Ideia-chave: ${q.ideia}`, q.resolucao].filter(Boolean).join('\n'),
    createdAt: Date.now(),
    due: addDays(today, 1),
    streak: 0,
    resolved: false,
    history: [],
    rq: storeQ(q),
  })
}
