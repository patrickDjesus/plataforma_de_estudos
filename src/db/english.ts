import { useLiveQuery } from 'dexie-react-hooks'
import { db, uid } from './db'
import { getKV, setKV, useKV } from './kv'
import type { EnError, EnKind, EnLog, EnPhrase, EnSound, ReviewRating, Subject } from './types'
import { addDays, toISODate } from '../lib/dates'
import { scheduleNext } from '../lib/review'
import { ENGLISH_KEY, PHRASE_CAP, PHRASE_RETIRE_DAYS, addErrors, addToDay, englishDone, errTipo, flattenDay, normalizeEn, type EnglishState, type Foco, type Misheard, type SoundStat } from '../lib/english'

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
export async function saveFoco(foco: Foco) {
  const cur = await getEnglishState()
  await setKV<EnglishState>(ENGLISH_KEY, { level: cur?.level ?? 2, ...cur, foco })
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

/* ---------------- Erros da semana ---------------- */

const ERR_KEY = 'en-erros'
export function useEnErrors(): EnError[] | undefined {
  return useKV<EnError[]>(ERR_KEY, [])
}

/** Erro como vem das correções da IA (tipo pode faltar). */
export interface RawErr {
  de: string
  para: string
  porque?: string
  tipo?: unknown
}

/** Anota os erros de gramática e de som de uma correção (um documento só na nuvem). */
export async function noteErrors(errs: RawErr[], misheard: Misheard[] = [], now = new Date()) {
  const d = toISODate(now)
  const items: EnError[] = [
    ...errs.filter((e) => e.para && e.de && normalizeEn(e.de) !== normalizeEn(e.para)).map((e) => ({ d, t: errTipo(e.tipo), de: e.de, para: e.para, ...(e.porque ? { p: e.porque } : {}) })),
    ...misheard.filter((m) => m.sound).map((m) => ({ d, t: `som:${m.sound}`, de: m.heard, para: m.meant, ...(m.tip ? { p: m.tip } : {}) })),
  ]
  if (!items.length) return
  await setKV(ERR_KEY, addErrors(await getKV<EnError[]>(ERR_KEY, []), items))
}

/* ---------------- Sons e pedaços ---------------- */

const SOUND_KEY = 'en-sons'
export const useSoundStats = () => useKV<Record<string, SoundStat>>(SOUND_KEY, {})
export async function saveSoundStat(id: string, n: number, ok: number, now = new Date()) {
  const all = await getKV<Record<string, SoundStat>>(SOUND_KEY, {})
  const cur = all[id] ?? { n: 0, ok: 0, d: '' }
  await setKV(SOUND_KEY, { ...all, [id]: { n: cur.n + n, ok: cur.ok + ok, d: toISODate(now) } })
}

const CHUNK_KEY = 'en-pedacos'
/** Pedaços já vistos: id → dia. */
export const useChunksSeen = () => useKV<Record<string, string>>(CHUNK_KEY, {})
export async function markChunks(ids: string[], now = new Date()) {
  const all = await getKV<Record<string, string>>(CHUNK_KEY, {})
  const d = toISODate(now)
  await setKV(CHUNK_KEY, { ...all, ...Object.fromEntries(ids.map((id) => [id, d])) })
}

/* ---------------- O que ele fez no Código (inglês do trabalho) ---------------- */

/** Títulos e temas dos últimos desafios de código e de banco (mais novos primeiro). */
export async function recentWork(n = 6): Promise<string[]> {
  const [code, sql] = await Promise.all([db.code.orderBy('createdAt').reverse().limit(n).toArray(), db.sql.orderBy('createdAt').reverse().limit(n).toArray()])
  return [...code.map((c) => ({ at: c.createdAt, t: `código: ${c.title}${c.topic ? ` (${c.topic})` : ''}` })), ...sql.map((c) => ({ at: c.createdAt, t: `SQL: ${c.title}${c.topic ? ` (${c.topic})` : ''}` }))]
    .sort((a, b) => b.at - a.at)
    .slice(0, n)
    .map((x) => x.t.slice(0, 90))
}

/** As frases mais novas do banco (reserva do Repita comigo e da Escuta sem IA). */
export async function latestPhrases(n: number): Promise<EnPhrase[]> {
  return (await db.enPhrases.orderBy('createdAt').reverse().limit(40).toArray()).filter((p) => p.en.split(/\s+/).length <= 14).slice(0, n)
}
