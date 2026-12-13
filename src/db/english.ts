import { useLiveQuery } from 'dexie-react-hooks'
import { db, uid } from './db'
import { getKV, setKV, useKV } from './kv'
import type { EnKind, EnLog, EnPhrase, EnSound, ReviewRating, Subject } from './types'
import { addDays, toISODate } from '../lib/dates'
import { scheduleNext } from '../lib/review'
import { ENGLISH_KEY, PHRASE_CAP, PHRASE_RETIRE_DAYS, addToDay, englishDone, flattenDay, normalizeEn, type EnglishState } from '../lib/english'

/** A matéria de Inglês (pelo nome; se não achar, a primeira de Idiomas). */
export function englishSubjectId(subjects: Subject[]): string | undefined {
  return subjects.find((s) => /ingl[eê]s|english/i.test(s.name))?.id ?? subjects.find((s) => s.areaId === 'idiomas')?.id
}

export function useEnglishSubject(): string | undefined {
  return useLiveQuery(async () => englishSubjectId(await db.subjects.toArray()), [])
}

/* ---------------- Nível ---------------- */

/** null = ainda não fez o nivelamento. */
export function useEnglishState(): EnglishState | null | undefined {
  return useKV<EnglishState | null>(ENGLISH_KEY, null)
}
export async function getEnglishState(): Promise<EnglishState | null> {
  return getKV<EnglishState | null>(ENGLISH_KEY, null)
}
export async function saveEnglishLevel(level: number, placed = false) {
  const cur = await getEnglishState()
  await setKV<EnglishState>(ENGLISH_KEY, { ...cur, level, ...(placed ? { placedAt: Date.now() } : {}) })
}

/* ---------------- Registro do dia ---------------- */

type LogPatch = Partial<Pick<EnLog, 'seconds' | 'items' | 'correct' | 'stuck' | 'words' | 'speakSeconds'>>

/** Soma no registro do dia (um registro por dia, com cada tipo dentro). */
export async function logEnglish(kind: EnKind, patch: LogPatch, what?: string, now = new Date()) {
  const date = toISODate(now)
  await db.transaction('rw', db.enDays, async () => {
    await db.enDays.put(addToDay(await db.enDays.get(date), date, kind, patch, what))
  })
}

export async function loadEnLogs(): Promise<EnLog[]> {
  return (await db.enDays.toArray()).flatMap(flattenDay)
}
export function useEnLogs(): EnLog[] {
  return useLiveQuery(loadEnLogs, [], [])
}

/** Dias em que o treino de inglês ficou feito. */
export async function loadEnglishDays(): Promise<Set<string>> {
  return new Set((await db.enDays.toArray()).filter((d) => englishDone(flattenDay(d))).map((d) => d.id))
}
export async function loadEnglishToday(now = new Date()): Promise<boolean> {
  const d = await db.enDays.get(toISODate(now))
  return d ? englishDone(flattenDay(d)) : false
}

/* ---------------- Banco de frases ---------------- */

export function usePhrases(): EnPhrase[] {
  return useLiveQuery(() => db.enPhrases.orderBy('createdAt').reverse().toArray(), [], [])
}

export async function duePhrases(limit: number, today = toISODate(new Date())): Promise<EnPhrase[]> {
  const all = await db.enPhrases.where('due').belowOrEqual(today).toArray()
  return all.sort((a, b) => a.due.localeCompare(b.due) || a.createdAt - b.createdAt).slice(0, limit)
}

/** Guarda a frase (sem repetir: se já existe, volta para amanhã). */
export async function addPhrase(p: Pick<EnPhrase, 'pt' | 'en' | 'source'> & Partial<Pick<EnPhrase, 'alts' | 'tip' | 'say'>>) {
  const en = p.en.trim()
  if (!en || !p.pt.trim()) return
  const today = toISODate(new Date())
  const key = normalizeEn(en)
  const same = (await db.enPhrases.toArray()).find((x) => normalizeEn(x.en) === key)
  if (same) {
    const patch: Partial<EnPhrase> = {}
    if (same.due > addDays(today, 1)) patch.due = addDays(today, 1)
    if (!same.say && p.say) patch.say = p.say
    if (Object.keys(patch).length) await db.enPhrases.update(same.id, patch)
    return
  }
  await db.enPhrases.add({ id: uid(), pt: p.pt.trim(), en, ...(p.alts?.length ? { alts: p.alts } : {}), ...(p.tip ? { tip: p.tip } : {}), ...(p.say ? { say: p.say } : {}), source: p.source, createdAt: Date.now(), due: addDays(today, 1), intervalDays: 1, count: 0, history: [] })
  // Banco cheio: as frases já dominadas saem (a nuvem tem limite de registros)
  const n = await db.enPhrases.count()
  if (n > PHRASE_CAP) {
    const old = (await db.enPhrases.toArray()).filter((x) => x.intervalDays >= PHRASE_RETIRE_DAYS).sort((a, b) => a.createdAt - b.createdAt)
    if (old.length) await db.enPhrases.bulkDelete(old.slice(0, n - PHRASE_CAP).map((x) => x.id))
  }
}

export async function ratePhrase(id: string, rating: ReviewRating) {
  const c = await db.enPhrases.get(id)
  if (!c) return
  const today = toISODate(new Date())
  const intervalDays = scheduleNext(c.history, rating, today)
  await db.enPhrases.update(id, { intervalDays, due: addDays(today, intervalDays), count: c.count + 1, history: [...c.history, { date: today, rating }] })
}

export const deletePhrase = (id: string) => db.enPhrases.delete(id)

/** Guarda a pronúncia de uma frase antiga do banco (pedida depois). */
export const setPhraseSound = (id: string, say: EnSound) => db.enPhrases.update(id, { say })
