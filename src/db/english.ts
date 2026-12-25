import { useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, uid } from './db'
import { getKV, setKV, useKV } from './kv'
import type { EnError, EnKind, EnLog, EnPhrase, EnSound, ReviewRating, Subject } from './types'
import { addDays, toISODate } from '../lib/dates'
import { scheduleNext } from '../lib/review'
import { FICHA_KEY, addHits, applyMarks, errorMark, seedFicha, type Ficha, type FichaHit, type FichaMark } from '../lib/ficha'
import { ENGLISH_KEY, PHRASE_CAP, PHRASE_RETIRE_DAYS, PORTRAIT_CAP, addErrors, addToDay, addWords, wordsOf, englishDone, errTipo, fixKey, flattenDay, markDoorIn, normalizeEn, isJunk, SOUNDS, type Chapter, type DoorId, type DoorMark, type EnglishState, type FixMark, type Foco, type GrammarStat, type Misheard, type Portrait, type SoundStat } from '../lib/english'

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
export async function saveImersao(on: boolean) {
  const cur = await getEnglishState()
  await setKV<EnglishState>(ENGLISH_KEY, { level: cur?.level ?? 2, ...cur, imersao: on })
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
  /** O que ele queria dizer (português), mostrado quando o erro volta. */
  pt?: string
}

/** Anota os erros de gramática e de som de uma correção (um documento só na nuvem). */
export async function noteErrors(errs: RawErr[], misheard: Misheard[] = [], now = new Date(), opts: { ficha?: boolean } = {}) {
  const d = toISODate(now)
  const items: EnError[] = [
    // resposta sem nada a ver com a certa (lixo, "não sei") não é erro de inglês: não volta para consertar
    ...errs.filter((e) => e.para && e.de && normalizeEn(e.de) !== normalizeEn(e.para) && !isJunk(e.de, e.para)).map((e) => ({ d, t: errTipo(e.tipo), de: e.de, para: e.para, ...(e.porque ? { p: e.porque } : {}), ...(e.pt ? { pt: e.pt.slice(0, 160) } : {}) })),
    ...misheard.filter((m) => m.sound).map((m) => ({ d, t: `som:${m.sound}`, de: m.heard, para: m.meant, ...(m.tip ? { p: m.tip } : {}) })),
  ]
  if (!items.length) return
  if (opts.ficha !== false) await markFicha(items.map(errorMark), now)
  await setKV(ERR_KEY, addErrors(await getKV<EnError[]>(ERR_KEY, []), items))
}

/* ---------------- Ficha do aluno (v179): acertos e erros por ponto ---------------- */

/** Ficha ao vivo; na primeira vez monta com o que já existe. */
export function useFicha(): Ficha | null | undefined {
  const f = useKV<Ficha | null>(FICHA_KEY, null)
  useEffect(() => {
    if (f === null) void loadFicha()
  }, [f])
  return f
}
/** Lê a ficha; na primeira vez monta com os erros, a Base da gramática e os Sons que já existem. */
export async function loadFicha(now = new Date()): Promise<Ficha> {
  const cur = await getKV<Ficha | null>(FICHA_KEY, null)
  if (cur) return cur
  const seed = seedFicha(await getKV<EnError[]>(ERR_KEY, []), await getKV<Record<string, GrammarStat>>(GRAMMAR_KEY, {}), await getKV<Record<string, SoundStat>>(SOUND_KEY, {}), toISODate(now))
  await setKV(FICHA_KEY, seed)
  return seed
}
// uma gravação de cada vez (várias marcas chegam juntas)
let fichaQ: Promise<unknown> = Promise.resolve()
function fichaWrite(fn: (f: Ficha) => Ficha, now: Date): Promise<void> {
  const run = fichaQ.then(async () => {
    const f = await loadFicha(now)
    const next = fn(f)
    if (next !== f) await setKV(FICHA_KEY, next)
  })
  fichaQ = run.catch(() => undefined)
  return run
}
export const markFicha = (marks: FichaMark[], now = new Date()) => fichaWrite((f) => applyMarks(f, marks, toISODate(now)), now)
export const fichaHits = (hits: Omit<FichaHit, 'd'>[], now = new Date()) => fichaWrite((f) => addHits(f, hits, toISODate(now)), now)

/* ---------------- Aquecimento: erros que voltam (v159) ---------------- */

const FIX_KEY = 'en-consertos'
export const useFixMarks = () => useKV<Record<string, FixMark>>(FIX_KEY, {})
/** Guarda se ele consertou o erro de primeira (ok) ou não (volta outro dia). Teto de 300 chaves. */
export async function saveFix(para: string, ok: boolean, now = new Date()) {
  const all = await getKV<Record<string, FixMark>>(FIX_KEY, {})
  const k = fixKey(para)
  if (!k) return
  const next = { ...all, [k]: { d: toISODate(now), ok } }
  const keys = Object.keys(next)
  if (keys.length > 300) keys.sort((a, b) => (next[a].d < next[b].d ? -1 : 1)).slice(0, keys.length - 300).forEach((x) => delete next[x])
  await setKV(FIX_KEY, next)
}

/* ---------------- Sons e pedaços ---------------- */

const SOUND_KEY = 'en-sons'
export const useSoundStats = () => useKV<Record<string, SoundStat>>(SOUND_KEY, {})
export async function saveSoundStat(id: string, n: number, ok: number, now = new Date(), seq?: boolean[]) {
  const all = await getKV<Record<string, SoundStat>>(SOUND_KEY, {})
  const cur = all[id] ?? { n: 0, ok: 0, d: '' }
  const label = `Som ${SOUNDS.find((x) => x.id === id)?.short ?? id}`
  // na ordem em que aconteceu (o "recentes" da professora tem que ser o fim de verdade)
  const order = seq ?? [...Array.from({ length: ok }, () => true), ...Array.from({ length: Math.max(0, n - ok) }, () => false)]
  await markFicha(order.map((x) => ({ k: `som:${id}`, l: label, ok: x })), now)
  await setKV(SOUND_KEY, { ...all, [id]: { n: cur.n + n, ok: cur.ok + ok, d: toISODate(now) } })
}

const GRAMMAR_KEY = 'en-gramatica'
/** Base da gramática: como ele foi em cada ponto (`GRAMMAR` em lib/english.ts). */
export const useGrammarStats = () => useKV<Record<string, GrammarStat>>(GRAMMAR_KEY, {})
export async function saveGrammarStat(id: string, total: number, ok: number, now = new Date()) {
  const all = await getKV<Record<string, GrammarStat>>(GRAMMAR_KEY, {})
  const cur = all[id] ?? { n: 0, ok: 0, t: 0, d: '' }
  await setKV(GRAMMAR_KEY, { ...all, [id]: { n: cur.n + 1, ok: cur.ok + ok, t: cur.t + total, d: toISODate(now) } })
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

/* ---------------- Portas com memória ---------------- */

const DOOR_KEY = 'en-portas'
export const useDoors = () => useKV<Record<string, DoorMark>>(DOOR_KEY, {})
/** Guarda a última vez e a nota (0 a 1) de um treino. */
export async function markDoor(id: DoorId, score: number, now = new Date()) {
  await setKV(DOOR_KEY, markDoorIn(await getKV<Record<string, DoorMark>>(DOOR_KEY, {}), id, score, toISODate(now)))
}

/* ---------------- Retrato do mês ---------------- */

const PORTRAIT_KEY = 'en-retratos'
export const usePortraits = () => useKV<Portrait[]>(PORTRAIT_KEY, [])
export async function savePortrait(p: Portrait) {
  const list = await getKV<Portrait[]>(PORTRAIT_KEY, [])
  await setKV(PORTRAIT_KEY, [p, ...list.filter((x) => x.d !== p.d)].slice(0, PORTRAIT_CAP))
}

/* ---------------- Palavras que você já usa ---------------- */

const WORDS_KEY = 'en-palavras'
export const useWords = () => useKV<Record<string, number>>(WORDS_KEY, {})
/** Soma as palavras de uma fala dele (não da correção). Devolve quantas são novas. */
export async function noteWords(text: string, corrected?: string): Promise<string[]> {
  if (!text.trim()) return []
  // com a versão corrigida, só entram palavras que existem nela (erro de digitação não vira "palavra nova")
  const keep = corrected?.trim() ? new Set(wordsOf(corrected)) : null
  const clean = keep ? wordsOf(text).filter((w) => keep.has(w)).join(' ') : text
  const r = addWords(await getKV<Record<string, number>>(WORDS_KEY, {}), clean)
  await setKV(WORDS_KEY, r.map)
  return r.fresh
}

/* ---------------- Histórias em série ---------------- */

const SERIES_KEY = 'en-serie'
export const useSeries = () => useKV<Record<string, Chapter[]>>(SERIES_KEY, {})
export async function saveChapter(seriesId: string, ch: Chapter) {
  const all = await getKV<Record<string, Chapter[]>>(SERIES_KEY, {})
  const list = (all[seriesId] ?? []).filter((x) => x.n !== ch.n)
  await setKV(SERIES_KEY, { ...all, [seriesId]: [...list, ch].sort((a, b) => a.n - b.n).slice(-30) })
}

/* ---------------- Códigos resolvidos (para explicar em inglês) ---------------- */

export interface SolvedTask {
  id: string
  kind: 'code' | 'sql'
  title: string
  statement: string
  code: string
  lang: string
  at: number
}
export async function solvedTasks(n = 12): Promise<SolvedTask[]> {
  const [code, sql] = await Promise.all([db.code.filter((c) => c.solved && !!c.code.trim()).toArray(), db.sql.filter((c) => c.solved && !!c.code.trim()).toArray()])
  return [
    ...code.map((c) => ({ id: c.id, kind: 'code' as const, title: c.title, statement: c.statement, code: c.code, lang: c.lang === 'javascript' ? 'JavaScript' : 'Python', at: c.solvedAt ?? c.createdAt })),
    ...sql.map((c) => ({ id: c.id, kind: 'sql' as const, title: c.title, statement: c.statement, code: c.code, lang: 'SQL', at: c.solvedAt ?? c.createdAt })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, n)
}
export function useSolvedTasks(): SolvedTask[] | undefined {
  return useLiveQuery(() => solvedTasks(), [])
}

/* ---------------- Para o chefão e o duelo ---------------- */

/** Erros de gramática (não de som) dos últimos 7 dias. */
export async function weekEnglishErrors(now = new Date()): Promise<EnError[]> {
  const from = addDays(toISODate(now), -6)
  return (await getKV<EnError[]>(ERR_KEY, [])).filter((e) => e.d >= from && !e.t.startsWith('som:'))
}
