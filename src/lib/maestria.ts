/**
 * Maestria por matéria: Bronze → Prata → Ouro → Diamante → Esmeralda → Mestre.
 * Sobe com pontos de estudo da matéria (marcar o bloco dá pouco; acertar, revisar e lembrar dá mais)
 * e, do Ouro para cima, também precisa de força média nos tópicos (conhecimento de verdade).
 * A prova de nivelamento põe a matéria direto num nível (até Esmeralda) e nunca baixa.
 */
import { deliveryPoints } from './rank'

export const MAESTRIA = [
  { id: 'bronze', name: 'Bronze', min: 0, gate: 0, color: '#c07a3f', light: '#f6e3d2' },
  { id: 'prata', name: 'Prata', min: 100, gate: 0, color: '#8f9bb0', light: '#e9edf3' },
  { id: 'ouro', name: 'Ouro', min: 250, gate: 25, color: '#dfa11f', light: '#fbefcd' },
  { id: 'diamante', name: 'Diamante', min: 500, gate: 45, color: '#3fa9ec', light: '#dcf0fc' },
  { id: 'esmeralda', name: 'Esmeralda', min: 900, gate: 60, color: '#18b277', light: '#d5f4e7' },
  { id: 'mestre', name: 'Mestre', min: 1500, gate: 75, color: '#9b4dff', light: '#efe3ff' },
] as const
export type MaestriaTier = (typeof MAESTRIA)[number]['id']
/** Até onde a prova de nivelamento pode colocar (Mestre só com estudo). */
export const PLACEMENT_MAX = 4
export const PLACEMENT_WAIT_DAYS = 7
export const MAESTRIA_KEY = 'nivelamento'

export const GAIN = {
  block: 3,
  halfHour: 1,
  halfHourCapDay: 6,
  correct: 1,
  correctCapDay: 40,
  review: { facil: 5, ok: 4, dificil: 1 },
  card: 1,
  cardCapDay: 10,
  errorFixed: 3,
  dayClosed: 5,
} as const

export type GainKind = 'bloco' | 'tempo' | 'acertos' | 'revisao' | 'cartoes' | 'lembrar' | 'erros' | 'dia' | 'entregas' | 'desafios' | 'ingles'
export const GAIN_LABEL: Record<GainKind, string> = {
  bloco: 'Blocos marcados',
  tempo: 'Tempo de estudo',
  acertos: 'Questões certas',
  revisao: 'Revisões',
  cartoes: 'Flashcards',
  lembrar: 'Lembrar (de memória)',
  erros: 'Erros resolvidos',
  dia: 'Dias fechados',
  entregas: 'Entregas de código/banco',
  desafios: 'Desafios',
  ingles: 'Treino de inglês',
}

type R = 'dificil' | 'ok' | 'facil'
export interface MaestriaInput {
  blocks: { subjectId?: string; date: string; done: boolean; kind: string; missed?: boolean; questions?: number; correct?: number }[]
  sessions: { subjectId?: string; startedAt: number; seconds: number }[]
  practice: { subjectId?: string; date: string; done: number; correct?: number }[]
  reviews: { subjectId: string; history: { date: string; rating: R }[] }[]
  cards: { subjectId: string; history: { date: string; rating: R }[] }[]
  recalls: { subjectId: string; at: number; score: number }[]
  errors: { subjectId?: string; resolved: boolean; history: { date: string; ok: boolean }[] }[]
  challenges: { subjectId?: string; createdAt: number; score: number }[]
  deliveries: { subjectId: string; at: number; score: number }[]
  /** Pontos do treino de inglês por dia (já com o teto). */
  english?: { subjectId: string; date: string; pts: number }[]
}

export interface Gain {
  subjectId: string
  date: string
  kind: GainKind
  pts: number
}

const iso = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Todos os ganhos datados, já com os tetos por dia aplicados. */
export function maestriaGains(input: MaestriaInput, today = iso(Date.now())): Gain[] {
  const raw = new Map<string, Gain>()
  const add = (subjectId: string | undefined, date: string, kind: GainKind, pts: number) => {
    if (!subjectId || pts <= 0) return
    const k = `${subjectId}|${date}|${kind}`
    const g = raw.get(k)
    if (g) g.pts += pts
    else raw.set(k, { subjectId, date, kind, pts })
  }
  const dayBlocks = new Map<string, { all: number; done: number }>()
  for (const b of input.blocks) {
    if (b.kind !== 'study' || !b.subjectId) continue
    if (b.done) add(b.subjectId, b.date, 'bloco', GAIN.block)
    if ((b.questions ?? 0) > 0) add(b.subjectId, b.date, 'acertos', b.correct !== undefined ? b.correct * GAIN.correct : (b.questions! * GAIN.correct) / 2)
    const k = `${b.subjectId}|${b.date}`
    const d = dayBlocks.get(k) ?? { all: 0, done: 0 }
    d.all++
    if (b.done) d.done++
    dayBlocks.set(k, d)
  }
  for (const [k, d] of dayBlocks) {
    const [sid, date] = k.split('|')
    if (d.all > 0 && d.done === d.all && date <= today) add(sid, date, 'dia', GAIN.dayClosed)
  }
  for (const s of input.sessions) add(s.subjectId, iso(s.startedAt), 'tempo', (s.seconds / 1800) * GAIN.halfHour)
  for (const p of input.practice) add(p.subjectId, p.date, 'acertos', p.correct !== undefined ? p.correct * GAIN.correct : (p.done * GAIN.correct) / 2)
  for (const r of input.reviews) for (const h of r.history) add(r.subjectId, h.date, 'revisao', GAIN.review[h.rating])
  for (const c of input.cards) for (const h of c.history) if (h.rating !== 'dificil') add(c.subjectId, h.date, 'cartoes', GAIN.card)
  for (const r of input.recalls) add(r.subjectId, iso(r.at), 'lembrar', Math.round(r.score / 2))
  for (const e of input.errors) if (e.resolved && e.history.length) add(e.subjectId, e.history[e.history.length - 1].date, 'erros', GAIN.errorFixed)
  for (const c of input.challenges) add(c.subjectId, iso(c.createdAt), 'desafios', Math.round(c.score * 8))
  for (const d of input.deliveries) add(d.subjectId, iso(d.at), 'entregas', deliveryPoints(d.score))
  for (const e of input.english ?? []) add(e.subjectId, e.date, 'ingles', e.pts)
  const cap: Partial<Record<GainKind, number>> = { tempo: GAIN.halfHourCapDay, acertos: GAIN.correctCapDay, cartoes: GAIN.cardCapDay }
  return [...raw.values()].map((g) => ({ ...g, pts: Math.floor(Math.min(g.pts, cap[g.kind] ?? Infinity)) })).filter((g) => g.pts > 0)
}

export interface Placement {
  /** Índice em MAESTRIA (0 = Bronze). */
  tier: number
  at: number
  /** Acertos por nível da prova. */
  score: number[]
  /** Última vez que fez a prova (conta a espera de 7 dias). */
  lastTry?: number
}

export interface MaestriaState {
  tier: number
  /** Pontos que contam (já com o piso da prova). */
  points: number
  byKind: Partial<Record<GainKind, number>>
  /** Força média dos tópicos (0–100), ou null sem tópicos. */
  strength: number | null
  /** Nível que a prova deu agora (já limitado pela força). */
  placed: number
  /** Nível que a prova deu (sem olhar a força; o resto libera quando a força subir). */
  proved: number
  /** Nível que os pontos dariam sem olhar a força. */
  byPoints: number
  /** Travado pela força: os pontos já dariam um nível acima. */
  heldByStrength: boolean
  /** Próximo nível (null no Mestre). */
  next: { tier: number; needPts: number; needStrength: number } | null
  /** 0–1 até o próximo nível pelos pontos. */
  progress: number
}

export const tierByPoints = (pts: number) => {
  let t = 0
  MAESTRIA.forEach((m, i) => {
    if (pts >= m.min) t = i
  })
  return t
}
const tierByStrength = (s: number | null) => {
  if (s === null) return MAESTRIA.length - 1
  let t = 0
  MAESTRIA.forEach((m, i) => {
    if (s >= m.gate) t = i
  })
  return t
}

/** Até onde a prova de nivelamento vale com essa força média (1 nível acima do que a força deixa). */
export const placementCap = (strength: number | null) => Math.max(1, tierByStrength(strength) + 1)

/** Nível de uma matéria a partir dos ganhos, da força média e da prova de nivelamento. */
export function maestriaOf(gains: Gain[], strength: number | null, placement?: Placement): MaestriaState {
  const byKind: Partial<Record<GainKind, number>> = {}
  let earned = 0
  for (const g of gains) {
    earned += g.pts
    byKind[g.kind] = (byKind[g.kind] ?? 0) + g.pts
  }
  // A prova vale no máximo 1 nível acima do que a força média deixa (Esmeralda com força 16 não vale).
  const proved = placement ? Math.min(PLACEMENT_MAX, placement.tier) : 0
  const placed = Math.min(proved, placementCap(strength))
  let points = earned
  if (placement && proved > 0) {
    const since = iso(placement.at)
    const after = gains.filter((g) => g.date >= since).reduce((a, g) => a + g.pts, 0)
    points = Math.max(earned, MAESTRIA[proved].min + after)
  }
  const byPoints = tierByPoints(points)
  const earnedTier = Math.min(byPoints, tierByStrength(strength))
  const tier = Math.max(placed, earnedTier)
  const nextIdx = tier + 1 < MAESTRIA.length ? tier + 1 : null
  const next = nextIdx === null ? null : { tier: nextIdx, needPts: Math.max(0, MAESTRIA[nextIdx].min - points), needStrength: strength === null ? 0 : Math.max(0, MAESTRIA[nextIdx].gate - strength) }
  const lo = MAESTRIA[tier].min
  const progress = nextIdx === null ? 1 : Math.max(0, Math.min(1, (points - lo) / (MAESTRIA[nextIdx].min - lo)))
  return { tier, points, byKind, strength, placed, proved, byPoints, heldByStrength: byPoints > tier, next, progress }
}

/** Força média da matéria: tópicos nunca estudados contam 0. */
export function subjectStrength(values: (number | undefined)[]): number | null {
  if (!values.length) return null
  return Math.round(values.reduce<number>((a, v) => a + (v ?? 0), 0) / values.length)
}

/**
 * Prova de nivelamento: 4 degraus (Prata, Ouro, Diamante, Esmeralda); para no primeiro que falhar.
 * Prata e Ouro: 2 de 3. Diamante e Esmeralda: 3 de 4 (2 de 3 com 5 alternativas podia ser sorte).
 */
export const PLACEMENT_LEVELS = [
  { tier: 1, difficulty: 3, n: 3, pass: 2 },
  { tier: 2, difficulty: 5, n: 3, pass: 2 },
  { tier: 3, difficulty: 7, n: 4, pass: 3 },
  { tier: 4, difficulty: 9, n: 4, pass: 3 },
] as const
export const PLACEMENT_TOTAL = PLACEMENT_LEVELS.reduce((a, l) => a + l.n, 0)

export function placementTier(score: number[]): number {
  let t = 0
  for (let i = 0; i < PLACEMENT_LEVELS.length; i++) {
    if ((score[i] ?? 0) >= PLACEMENT_LEVELS[i].pass) t = PLACEMENT_LEVELS[i].tier
    else break
  }
  return t
}

/** Dias até poder refazer a prova (0 = pode agora). */
export function placementWait(p: Placement | undefined, now = Date.now()): number {
  if (!p) return 0
  const left = (p.lastTry ?? p.at) + PLACEMENT_WAIT_DAYS * 86400000 - now
  return left > 0 ? Math.ceil(left / 86400000) : 0
}
