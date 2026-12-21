import { db } from './db'
import { getSettings } from './repo'
import { trackSubject } from './activity'
import { addDays, toISODate } from '../lib/dates'

/**
 * Erro de Código ou Banco vai para o Caderno de erros (v163): uma entrada por desafio,
 * com o conceito do que deu errado (ex.: "return", "ORDER BY") para a aba "Por conceito".
 */
export async function logCodeError(o: { track: 'codigo' | 'banco'; challengeId: string; title: string; statement: string; code: string; solution: string; why: string; concept?: string }) {
  const id = `${o.track}-${o.challengeId}`
  const old = await db.errors.get(id)
  const today = toISODate(new Date())
  if (old) {
    await db.errors.update(id, { misses: (old.misses ?? 1) + 1, yourAnswer: o.code.slice(0, 1500), explanation: o.why, due: addDays(today, 1), streak: 0, resolved: false })
    return
  }
  const [subjects, settings] = await Promise.all([db.subjects.toArray(), getSettings()])
  await db.errors.add({
    id,
    source: o.track,
    subjectId: trackSubject(subjects, o.track, o.track === 'codigo' ? settings.codeSubjectId : settings.sqlSubjectId),
    concept: o.concept,
    question: `${o.title}\n${o.statement}`.slice(0, 2000),
    yourAnswer: o.code.slice(0, 1500),
    correctAnswer: o.solution.slice(0, 1500),
    explanation: o.why,
    misses: 1,
    createdAt: Date.now(),
    due: addDays(today, 1),
    streak: 0,
    resolved: false,
    history: [],
  })
}

/** Conceito do erro de código: print no lugar de return é o clássico; senão o tema do desafio. */
export function codeConcept(hint: string | undefined, got: string | undefined, topic: string): string {
  if (hint && /return/.test(hint)) return 'return'
  if (got && /^Erro: .*NameError/.test(got)) return 'Nomes de variáveis'
  if (got && /IndexError/.test(got)) return 'Índices de lista'
  return topic
}

/** Conceito do erro de SQL pela explicação da conferência. */
export function sqlConcept(reason: string | undefined, topic: string): string {
  const r = (reason ?? '').toLowerCase()
  if (/ordem/.test(r)) return 'ORDER BY'
  if (/coluna/.test(r)) return 'Colunas do SELECT'
  if (/não existe|erro de escrita/.test(r)) return 'Escrita do SQL'
  return topic
}
