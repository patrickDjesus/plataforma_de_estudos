import type { EnError } from '../db/types'
import { ERR_TIPOS, GRAMMAR, SOUNDS, normalizeEn, type GrammarStat, type SoundStat } from './english'

/* Ficha do aluno (v179): um banco só com tudo que ele acerta e erra no inglês, por ponto.
   A professora (Aula com a Mendi) monta a aula em cima disso: conserta o fraco, segura o que está
   escorregando e reforça o que já é firme num contexto novo. */

export const FICHA_KEY = 'ingles-ficha'
/** Pontos guardados (os mais antigos saem). */
export const FICHA_PTS = 160
/** Frases que ele acertou guardadas. */
export const FICHA_HITS = 80
/** Resultados recentes por ponto ('o' acerto, 'x' erro). */
const HIST = 12

export interface FichaPt {
  /** Nome que aparece para ele e para a professora. */
  l: string
  ok: number
  err: number
  /** Últimos resultados, o mais novo no fim. */
  h: string
  /** Último dia. */
  d: string
  /** Últimos exemplos de erro "disse → certo". */
  ex?: string[]
}
export interface FichaHit {
  d: string
  en: string
  pt?: string
  /** De onde veio (traducao, frases, aula…). */
  s: string
}
export interface Ficha {
  pts: Record<string, FichaPt>
  hits: FichaHit[]
}
export interface FichaMark {
  k: string
  l: string
  ok: boolean
  ex?: string
}

export const emptyFicha = (): Ficha => ({ pts: {}, hits: [] })

/* ---------------- Chaves ---------------- */

export const tipoKey = (t: string) => (t.startsWith('som:') ? t : `t:${t}`)
export function tipoLabel(t: string): string {
  if (t.startsWith('som:')) {
    const s = SOUNDS.find((x) => `som:${x.id}` === t)
    return s ? `Som ${s.short}` : 'Som'
  }
  return ERR_TIPOS[t as keyof typeof ERR_TIPOS] ?? t
}
export const grammarKey = (id: string) => `g:${id}`
/** Ponto de aula: chave pelo texto normalizado. */
export const lessonKey = (ponto: string) => `a:${normalizeEn(ponto).slice(0, 48)}`

/** Marca do erro anotado (vale para todo erro que passa por noteErrors). */
export const errorMark = (e: Pick<EnError, 't' | 'de' | 'para'>): FichaMark => ({ k: tipoKey(e.t), l: tipoLabel(e.t), ok: false, ex: `${e.de.slice(0, 70)} → ${e.para.slice(0, 70)}` })

/* ---------------- Gravar ---------------- */

export function applyMarks(f: Ficha | null | undefined, marks: FichaMark[], today: string): Ficha {
  const base = f ?? emptyFicha()
  if (!marks.length) return base
  const pts = { ...base.pts }
  for (const m of marks) {
    if (!m.k || !m.l) continue
    const cur = pts[m.k] ?? { l: m.l, ok: 0, err: 0, h: '', d: today }
    const ex = !m.ok && m.ex ? [...(cur.ex ?? []).filter((x) => x !== m.ex), m.ex].slice(-2) : cur.ex
    pts[m.k] = { l: m.l, ok: cur.ok + (m.ok ? 1 : 0), err: cur.err + (m.ok ? 0 : 1), h: (cur.h + (m.ok ? 'o' : 'x')).slice(-HIST), d: today, ...(ex?.length ? { ex } : {}) }
  }
  const keys = Object.keys(pts)
  if (keys.length > FICHA_PTS) keys.sort((a, b) => (pts[a].d < pts[b].d ? -1 : 1)).slice(0, keys.length - FICHA_PTS).forEach((k) => delete pts[k])
  return { ...base, pts }
}

export function addHits(f: Ficha | null | undefined, hits: Omit<FichaHit, 'd'>[], today: string): Ficha {
  const base = f ?? emptyFicha()
  const fresh = hits.filter((h) => h.en.trim()).map((h) => ({ d: today, en: h.en.trim().slice(0, 160), s: h.s, ...(h.pt ? { pt: h.pt.slice(0, 160) } : {}) }))
  if (!fresh.length) return base
  const seen = new Set(fresh.map((h) => normalizeEn(h.en)))
  return { ...base, hits: [...base.hits.filter((h) => !seen.has(normalizeEn(h.en))), ...fresh].slice(-FICHA_HITS) }
}

/** Primeira vez: monta a ficha com o que já existe (erros anotados, Base da gramática e Sons). */
export function seedFicha(errors: EnError[], grammar: Record<string, GrammarStat>, sounds: Record<string, SoundStat>, today: string): Ficha {
  const f = emptyFicha()
  for (const e of [...errors].sort((a, b) => (a.d < b.d ? -1 : 1))) {
    const k = tipoKey(e.t)
    const cur = f.pts[k] ?? { l: tipoLabel(e.t), ok: 0, err: 0, h: '', d: e.d }
    const ex = `${e.de.slice(0, 70)} → ${e.para.slice(0, 70)}`
    f.pts[k] = { ...cur, err: cur.err + 1, h: (cur.h + 'x').slice(-HIST), d: e.d, ex: [...(cur.ex ?? []).filter((x) => x !== ex), ex].slice(-2) }
  }
  for (const [id, s] of Object.entries(grammar)) {
    const g = GRAMMAR.find((x) => x.id === id)
    if (!g || !s.t) continue
    const bad = Math.max(0, s.t - s.ok)
    // sem a ordem real: espalha erros e acertos
    f.pts[grammarKey(id)] = { l: g.title, ok: s.ok, err: bad, h: spread(s.ok, bad), d: s.d || today }
  }
  for (const [id, s] of Object.entries(sounds)) {
    const so = SOUNDS.find((x) => x.id === id)
    if (!so || !s.n) continue
    const k = `som:${id}`
    const cur = f.pts[k]
    f.pts[k] = { l: `Som ${so.short}`, ok: s.ok, err: (cur?.err ?? 0) + Math.max(0, s.n - s.ok), h: (cur?.h ?? '') + spread(s.ok, Math.max(0, s.n - s.ok)), d: s.d > (cur?.d ?? '') ? s.d : (cur?.d ?? s.d), ...(cur?.ex ? { ex: cur.ex } : {}) }
    f.pts[k].h = f.pts[k].h.slice(-HIST)
  }
  return f
}
/** Histórico sem ordem conhecida: erros e acertos intercalados, acertos por último (o mais recente). */
function spread(ok: number, bad: number): string {
  const n = Math.min(HIST, ok + bad)
  if (!n) return ''
  const xs = Math.round((bad / (ok + bad)) * n)
  let out = ''
  for (let i = 0; i < n; i++) out += i % 2 === 0 && out.split('x').length - 1 < xs ? 'x' : 'o'
  // completa os erros que faltaram
  while (out.split('x').length - 1 < xs) out = out.replace('o', 'x')
  return out
}

/* ---------------- Ler ---------------- */

export type FichaStatus = 'fraco' | 'escorregando' | 'fixando' | 'firme' | 'novo'
export const STATUS_LABEL: Record<FichaStatus, string> = {
  fraco: 'Precisa de aula',
  escorregando: 'Escorregando',
  fixando: 'Fixando',
  firme: 'Firme',
  novo: 'Começando',
}

export function statusOf(p: FichaPt): FichaStatus {
  const n = p.ok + p.err
  const rate = n ? p.ok / n : 0
  const recent = p.h.slice(-4)
  const before = p.h.slice(0, -4)
  const recentX = (recent.match(/x/g) ?? []).length
  // 1 erro só ainda não é "precisa de aula"
  if (n < 3) return p.err >= 2 && p.err > p.ok ? 'fraco' : 'novo'
  // acertava bem e voltou a errar
  if (before.length >= 3 && (before.match(/o/g) ?? []).length / before.length >= 0.7 && recentX >= 1 && recent.endsWith('x')) return 'escorregando'
  if (rate >= 0.8 && recentX === 0 && n >= 4) return 'firme'
  if (rate < 0.5 || recentX >= 3) return 'fraco'
  return 'fixando'
}

export interface FichaRow extends FichaPt {
  k: string
  s: FichaStatus
  n: number
  rate: number
}
export function fichaRows(f: Ficha | null | undefined): FichaRow[] {
  return Object.entries(f?.pts ?? {}).map(([k, p]) => {
    const n = p.ok + p.err
    return { ...p, k, n, rate: n ? p.ok / n : 0, s: statusOf(p) }
  })
}
/** Por status, os mais importantes primeiro (mais erros / mais recentes). */
export function fichaGroups(f: Ficha | null | undefined): Record<FichaStatus, FichaRow[]> {
  const out: Record<FichaStatus, FichaRow[]> = { fraco: [], escorregando: [], fixando: [], firme: [], novo: [] }
  for (const r of fichaRows(f)) out[r.s].push(r)
  out.fraco.sort((a, b) => b.err - a.err || (a.d < b.d ? 1 : -1))
  out.escorregando.sort((a, b) => (a.d < b.d ? 1 : -1))
  out.fixando.sort((a, b) => a.rate - b.rate)
  out.firme.sort((a, b) => b.n - a.n)
  out.novo.sort((a, b) => (a.d < b.d ? 1 : -1))
  return out
}

const row = (r: FichaRow) => `${r.l} (${r.ok}/${r.n} certos${r.h ? `, recentes ${r.h.slice(-6).replace(/o/g, '✓').replace(/x/g, '✗')}` : ''})${r.ex?.length ? ` ex.: ${r.ex.map((e) => `"${e}"`).join('; ')}` : ''}`

/** O que vai para o prompt da professora. */
export function fichaPrompt(f: Ficha | null | undefined): string {
  const g = fichaGroups(f)
  const lines: string[] = []
  if (g.fraco.length) lines.push(`- PRECISA DE AULA (erra mais do que acerta):\n${g.fraco.slice(0, 6).map((r) => `  · ${row(r)}`).join('\n')}`)
  if (g.escorregando.length) lines.push(`- ESCORREGANDO (acertava e voltou a errar):\n${g.escorregando.slice(0, 5).map((r) => `  · ${row(r)}`).join('\n')}`)
  if (g.fixando.length) lines.push(`- FIXANDO (acerta às vezes):\n${g.fixando.slice(0, 5).map((r) => `  · ${row(r)}`).join('\n')}`)
  if (g.firme.length) lines.push(`- FIRME (acerta sempre): ${g.firme.slice(0, 8).map((r) => `${r.l} (${r.ok}/${r.n})`).join('; ')}`)
  const hits = (f?.hits ?? []).slice(-8)
  if (hits.length) lines.push(`- FRASES QUE ELE ACERTOU HÁ POUCO: ${hits.map((h) => `"${h.en}"`).join('; ')}`)
  if (!lines.length) return 'FICHA DO ALUNO: ainda vazia (primeiras aulas). Descubra o que ele sabe com desafios curtos.'
  return `FICHA DO ALUNO (tudo que ele acertou e errou no app, por ponto):
${lines.join('\n')}
COMO USAR A FICHA: priorize o que PRECISA DE AULA e o que está ESCORREGANDO (corrija com explicação nova, não a mesma de antes); a cada 3 ou 4 desafios, passe 1 que REFORÇA um ponto FIRME ou FIXANDO num contexto novo e um pouco mais difícil, para fixar de vez; use as frases que ele já acerta como ponte para o que é novo; não gaste a aula repetindo o que é firme.`
}
