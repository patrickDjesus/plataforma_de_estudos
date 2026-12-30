import { addActivity, trackSubject } from './activity'
import { db } from './db'
import { getKV, setKV } from './kv'
import { getSettings } from './repo'
import { parseExpCode, type ExpDay } from '../lib/expediente'
import { toISODate } from '../lib/dates'

export const EXP_KEY = 'expedientes'

/** Cola o código do jogo: vira tempo de Banco no dia jogado (uma vez por código). */
export async function importExpediente(raw: string, now = new Date()): Promise<{ ok: true; day: ExpDay } | { ok: false; why: string }> {
  const r = parseExpCode(raw, toISODate(now))
  if (!r.ok) return r
  const day = r.day
  if (day.min < 1) return { ok: false, why: 'Esse dia não teve tempo jogando.' }
  const list = await getKV<ExpDay[]>(EXP_KEY, [])
  if (list.some((x) => x.id === day.id)) return { ok: false, why: 'Esse dia já foi importado.' }
  const [subjects, settings] = await Promise.all([db.subjects.toArray(), getSettings()])
  const subjectId = trackSubject(subjects, 'banco', settings.sqlSubjectId)
  const when = day.d === toISODate(now) ? now : new Date(`${day.d}T18:00:00`)
  await addActivity('banco', subjectId, day.min * 60, when, [`Expediente · ${day.en}`, ...day.c].slice(0, 8))
  await setKV<ExpDay[]>(EXP_KEY, [day, ...list].slice(0, 60))
  return { ok: true, day }
}
