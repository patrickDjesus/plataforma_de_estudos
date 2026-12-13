import type { AreaId, Block, Flashcard, Note, Review, Session, Subject } from '../db/types'
import { addDays, toISODate } from './dates'
import { linkedTitles } from './wikilink'

export interface StatsInput {
  sessions: Session[]
  blocks: Block[]
  reviews: Review[]
  notes: Note[]
  subjects: Subject[]
  cards?: Flashcard[]
  extra?: Partial<ExtraStats>
}

/** Números das outras partes do site (Rush, código, banco, carreira, obrigatório). */
export interface ExtraStats {
  rushQuestions: number
  rushPerfect: number
  questionsTotal: number
  simuladoBest: number
  codeSolved: number
  sqlSolved: number
  projectsDone: number
  promotions: number
  /** Cargo mais alto (0 = Estagiário) entre código e banco. */
  bestRole: number
  dutyDays: number
  dutyBestRun: number
  errorsResolved: number
}

const NO_EXTRA: ExtraStats = { rushQuestions: 0, rushPerfect: 0, questionsTotal: 0, simuladoBest: 0, codeSolved: 0, sqlSolved: 0, projectsDone: 0, promotions: 0, bestRole: 0, dutyDays: 0, dutyBestRun: 0, errorsResolved: 0 }

export interface Stats extends ExtraStats {
  totalSeconds: number
  secondsByArea: Record<AreaId, number>
  doneBlocks: number
  reviewsDone: number
  cardsDone: number
  longestSession: number
  longestStreak: number
  notesCount: number
  citations: number
  earlyBird: boolean
  nightOwl: boolean
  perfectWeeks: number
}

export function computeStats({ sessions, blocks, reviews, notes, subjects, cards = [], extra = {} }: StatsInput): Stats {
  const areaOf = new Map(subjects.map((s) => [s.id, s.areaId]))
  const secondsByArea = { faculdade: 0, ensino: 0, idiomas: 0 } as Record<AreaId, number>
  for (const s of sessions) {
    const a = s.subjectId ? areaOf.get(s.subjectId) : undefined
    if (a) secondsByArea[a] += s.seconds
  }
  const done = blocks.filter((b) => b.done && (b.kind === 'study' || b.kind === 'revisao'))

  // Maior sequência de dias
  const days = [...new Set([...sessions.map((s) => toISODate(new Date(s.startedAt))), ...done.map((b) => b.date), ...reviews.flatMap((r) => r.history.map((h) => h.date))])].sort()
  let longestStreak = 0
  let run = 0
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && addDays(days[i - 1], 1) === days[i] ? run + 1 : 1
    longestStreak = Math.max(longestStreak, run)
  }

  // Semanas com plano 100% cumprido (pelo menos 5 blocos)
  const byWeek = new Map<string, Block[]>()
  for (const b of blocks) if (b.kind === 'study' || b.kind === 'revisao') byWeek.set(b.weekId, [...(byWeek.get(b.weekId) ?? []), b])
  const perfectWeeks = [...byWeek.values()].filter((list) => list.length >= 5 && list.every((b) => b.done)).length

  const titles = new Set(notes.map((n) => n.title.trim().toLowerCase()))
  const citations = notes.reduce((acc, n) => acc + linkedTitles(n.content).filter((t) => titles.has(t.trim().toLowerCase())).length, 0)

  return {
    ...NO_EXTRA,
    ...extra,
    totalSeconds: sessions.reduce((a, s) => a + s.seconds, 0),
    secondsByArea,
    doneBlocks: done.length,
    reviewsDone: reviews.reduce((a, r) => a + r.history.length, 0),
    cardsDone: cards.reduce((a, c) => a + c.history.length, 0),
    longestSession: Math.max(0, ...sessions.map((s) => s.seconds)),
    longestStreak,
    notesCount: notes.filter((n) => n.content.replace(/<[^>]+>/g, '').trim().length >= 20).length,
    citations,
    earlyBird: sessions.some((s) => new Date(s.startedAt).getHours() < 8 && s.seconds >= 15 * 60),
    nightOwl: sessions.some((s) => new Date(s.startedAt).getHours() >= 22 && s.seconds >= 15 * 60),
    perfectWeeks,
  }
}

export type AchievementIcon = 'footprints' | 'timer' | 'flame' | 'calendar' | 'mountain' | 'graduation' | 'languages' | 'brain' | 'link' | 'pen' | 'sunrise' | 'moon' | 'trophy' | 'zap' | 'code' | 'database' | 'briefcase' | 'check' | 'target' | 'wrench'

export interface Achievement {
  id: string
  title: string
  description: string
  icon: AchievementIcon
  color: string
  value: number
  target: number
  unlocked: boolean
}

const H = 3600

export function achievements(s: Stats): Achievement[] {
  const list: Omit<Achievement, 'unlocked'>[] = [
    { id: 'primeiro-passo', title: 'Primeiro passo', description: 'Conclua seu primeiro bloco de estudo.', icon: 'footprints', color: '#3e63f2', value: s.doneBlocks, target: 1 },
    { id: 'foco-capivara', title: 'Foco de coruja', description: 'Faça uma sessão de 50 minutos sem parar.', icon: 'timer', color: '#8b5cf6', value: Math.floor(s.longestSession / 60), target: 50 },
    { id: 'pegando-ritmo', title: 'Pegando o ritmo', description: 'Estude 3 dias seguidos.', icon: 'flame', color: '#f97316', value: s.longestStreak, target: 3 },
    { id: 'semana-de-ferro', title: 'Semana de ferro', description: 'Estude 7 dias seguidos.', icon: 'flame', color: '#ef4444', value: s.longestStreak, target: 7 },
    { id: 'plano-cumprido', title: 'Plano cumprido', description: 'Feche uma semana com 100% dos blocos feitos.', icon: 'calendar', color: '#10b981', value: s.perfectWeeks, target: 1 },
    { id: 'maratonista', title: 'Maratonista', description: 'Some 10 horas de estudo.', icon: 'mountain', color: '#0ea5e9', value: Math.floor(s.totalSeconds / H), target: 10 },
    { id: 'universitario', title: 'Universitário de verdade', description: 'Some 100 horas de Faculdade.', icon: 'graduation', color: '#3e63f2', value: Math.floor(s.secondsByArea.faculdade / H), target: 100 },
    { id: 'poliglota', title: 'Poliglota', description: 'Some 5 horas de Idiomas.', icon: 'languages', color: '#10b981', value: Math.floor(s.secondsByArea.idiomas / H), target: 5 },
    { id: 'memoria-capivara', title: 'Memória de coruja', description: 'Registre 10 revisões.', icon: 'brain', color: '#ec4899', value: s.reviewsDone, target: 10 },
    { id: 'cartografo', title: 'Cartógrafo', description: 'Crie 10 ligações [[…]] entre notas.', icon: 'link', color: '#f59e0b', value: s.citations, target: 10 },
    { id: 'escritor', title: 'Escritor', description: 'Escreva em 20 notas do caderno.', icon: 'pen', color: '#14b8a6', value: s.notesCount, target: 20 },
    { id: 'madrugador', title: 'Madrugador', description: 'Estude 15 min antes das 8h.', icon: 'sunrise', color: '#f59e0b', value: s.earlyBird ? 1 : 0, target: 1 },
    { id: 'coruja', title: 'Coruja', description: 'Estude 15 min depois das 22h.', icon: 'moon', color: '#6366f1', value: s.nightOwl ? 1 : 0, target: 1 },
    { id: 'rush-50', title: 'Aquecendo', description: 'Responda 50 questões no Rush.', icon: 'zap', color: '#f59e0b', value: s.rushQuestions, target: 50 },
    { id: 'rush-gabarito', title: 'Gabaritou', description: 'Acerte todas numa leva de 10+ do Rush.', icon: 'zap', color: '#eab308', value: s.rushPerfect, target: 1 },
    { id: 'mil-questoes', title: 'Mil questões', description: 'Some 1000 questões respondidas.', icon: 'target', color: '#ef4444', value: s.questionsTotal, target: 1000 },
    { id: 'simulado-70', title: 'Pronto pra prova', description: 'Faça 70%+ num Simulado de 10+ questões.', icon: 'target', color: '#0ea5e9', value: s.simuladoBest >= 70 ? 1 : 0, target: 1 },
    { id: 'codigo-1', title: 'Hello, world', description: 'Resolva um desafio de código sem ver a solução.', icon: 'code', color: '#22c55e', value: s.codeSolved, target: 1 },
    { id: 'codigo-50', title: 'Programador', description: 'Resolva 50 desafios de código.', icon: 'code', color: '#16a34a', value: s.codeSolved, target: 50 },
    { id: 'banco-1', title: 'Primeira consulta', description: 'Resolva um desafio de banco sem ver a solução.', icon: 'database', color: '#06b6d4', value: s.sqlSolved, target: 1 },
    { id: 'banco-50', title: 'Dono do banco', description: 'Resolva 50 desafios de banco.', icon: 'database', color: '#0891b2', value: s.sqlSolved, target: 50 },
    { id: 'projeto-1', title: 'Projeto entregue', description: 'Termine um projeto do Empresarial.', icon: 'briefcase', color: '#8b5cf6', value: s.projectsDone, target: 1 },
    { id: 'promovido', title: 'Promovido', description: 'Passe numa prova de promoção.', icon: 'briefcase', color: '#7c3aed', value: s.promotions, target: 1 },
    { id: 'pleno', title: 'Pleno', description: 'Chegue a Pleno no código ou no banco.', icon: 'trophy', color: '#c026d3', value: s.bestRole, target: 3 },
    { id: 'tech-lead', title: 'Tech Lead', description: 'Chegue a Tech Lead no código ou no banco.', icon: 'trophy', color: '#b45309', value: s.bestRole, target: 5 },
    { id: 'dia-fechado', title: 'Dia fechado', description: 'Feche o obrigatório do dia.', icon: 'check', color: '#10b981', value: s.dutyDays, target: 1 },
    { id: 'semana-obrigatoria', title: 'Semana sem falhar', description: 'Feche o obrigatório 6 dias seguidos.', icon: 'check', color: '#059669', value: s.dutyBestRun, target: 6 },
    { id: 'mes-obrigatorio', title: 'Disciplina', description: 'Feche o obrigatório 25 dias seguidos.', icon: 'flame', color: '#dc2626', value: s.dutyBestRun, target: 25 },
    { id: 'caca-erros', title: 'Caçador de erros', description: 'Resolva 20 erros do caderno.', icon: 'wrench', color: '#64748b', value: s.errorsResolved, target: 20 },
  ]
  return list.map((a) => ({ ...a, value: Math.min(a.value, a.target), unlocked: a.value >= a.target }))
}
