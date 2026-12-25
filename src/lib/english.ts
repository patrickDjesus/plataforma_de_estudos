/**
 * Inglês: nível (A1 → C1), conferência local das respostas, nivelamento, temas e textos para a IA.
 * Foco em produzir: você pensa em português e diz em inglês, com correção na hora.
 */
import { shuffleAlts } from './shuffleAlts'
import type { EnDay, EnError, EnLog, EnSound, ReviewRating } from '../db/types'
import { fromISODate, weekIdOf } from './dates'

/* ---------------- Nível ---------------- */

export const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export type Cefr = (typeof CEFR)[number]
/** Nível guardado como número: 1 = A1 … 5 = C1 (a parte quebrada é o progresso dentro dele). */
export const LEVEL_MIN = 1
export const LEVEL_MAX = 5.95
export const ENGLISH_KEY = 'ingles'

/** Tema das frases, falas e histórias: vida, trabalho (programação) ou os dois. */
export type Foco = 'vida' | 'misto' | 'trabalho'

export interface EnglishState {
  level: number
  placedAt?: number
  foco?: Foco
  /** Modo imersão (a partir do B1): a Mendi fala em inglês no site. */
  imersao?: boolean
}

export const clampLevel = (n: number) => Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, Math.round(n * 1000) / 1000))
export const cefrOf = (level: number): Cefr => CEFR[Math.min(5, Math.max(0, Math.floor(level) - 1))]
export const levelProgress = (level: number) => level - Math.floor(level)
export const cefrIndex = (c: string) => {
  const i = CEFR.indexOf(c.trim().toUpperCase().slice(0, 2) as Cefr)
  return i < 0 ? null : i + 1
}

export const CEFR_NAME: Record<Cefr, string> = { A1: 'Iniciante', A2: 'Básico', B1: 'Intermediário', B2: 'Independente', C1: 'Fluente', C2: 'Nativo' }
export const CEFR_COLOR: Record<Cefr, string> = { A1: '#f59e0b', A2: '#f97316', B1: '#3e63f2', B2: '#7c4dff', C1: '#10b981', C2: '#0f8a63' }

/** Força da matéria de Inglês pelo nível (A1 = 0 … C1 ≈ 89): segura a maestria do Ouro para cima. */
export const levelStrength = (level: number) => Math.round(Math.min(100, Math.max(0, ((level - 1) / 4.5) * 100)))

export type Verdict = 'ok' | 'quase' | 'errou' | 'travou'

/** O nível anda com o desempenho, como no Rush: acerto sobe, erro e travada descem. */
export const LEVEL_STEP: Record<Verdict, number> = { ok: 0.05, quase: 0.01, errou: -0.04, travou: -0.05 }
export function nextLevel(level: number, verdicts: Verdict[]): number {
  return clampLevel(verdicts.reduce((l, v) => l + LEVEL_STEP[v], level))
}
/** A fala de 1 minuto puxa o nível 10% na direção do que a Mendi ouviu. */
export const pullLevel = (level: number, heard: number | null) => (heard === null ? level : clampLevel(level + (heard + 0.5 - level) * 0.1))

/* ---------------- Conferência local ---------------- */

const CONTRACTIONS: [RegExp, string][] = [
  [/\bcan't\b/g, 'can not'],
  [/\bcannot\b/g, 'can not'],
  [/\bwon't\b/g, 'will not'],
  [/\bshan't\b/g, 'shall not'],
  [/\bain't\b/g, 'is not'],
  [/\blet's\b/g, 'let us'],
  [/\bi'm\b/g, 'i am'],
  [/n't\b/g, ' not'],
  [/'re\b/g, ' are'],
  [/'ll\b/g, ' will'],
  [/'ve\b/g, ' have'],
  [/'d\b/g, ' would'],
  [/\b(it|he|she|that|what|there|here|who|where|how)'s\b/g, '$1 is'],
  [/\bgonna\b/g, 'going to'],
  [/\bwanna\b/g, 'want to'],
  [/\bgotta\b/g, 'got to'],
  [/\bkinda\b/g, 'kind of'],
  [/\bsorta\b/g, 'sort of'],
  [/\bokay\b/g, 'ok'],
]
/** Contrações digitadas sem apóstrofo (teclado do celular): "im", "dont", "wheres". Só as que não são outra palavra. */
const NO_APOS: Record<string, string> = {
  im: 'i am', youre: 'you are', theyre: 'they are', ive: 'i have', youve: 'you have', weve: 'we have', theyve: 'they have',
  youll: 'you will', theyll: 'they will', dont: 'do not', doesnt: 'does not', didnt: 'did not', isnt: 'is not', arent: 'are not',
  wasnt: 'was not', werent: 'were not', havent: 'have not', hasnt: 'has not', hadnt: 'had not', cant: 'can not', couldnt: 'could not',
  shouldnt: 'should not', wouldnt: 'would not', wont: 'will not', mustnt: 'must not', wheres: 'where is', whats: 'what is',
  thats: 'that is', theres: 'there is', hows: 'how is', whos: 'who is', heres: 'here is', lets: 'let us', youd: 'you would', theyd: 'they would',
}
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
/** 0–100 por extenso ("21" → "twenty one"), para "at 3" bater com "at three". */
export function numWord(n: number): string {
  if (n < 20) return ONES[n]
  if (n === 100) return 'one hundred'
  return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '')
}

/** Minúsculas, contrações abertas, sem pontuação. */
export function normalizeEn(s: string): string {
  let t = s.toLowerCase().replace(/[’‘`´]/g, "'")
  for (const [re, to] of CONTRACTIONS) t = t.replace(re, to)
  return t
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/'/g, '')
    .replace(/\b\d{1,3}\b/g, (d) => (Number(d) <= 100 ? numWord(Number(d)) : d))
    .split(/\s+/)
    .map((w) => NO_APOS[w] ?? w)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Diferença de 1 letra (trocada, a mais ou a menos) em palavra de 5+ letras: erro de digitação. */
export function typoEq(a: string, b: string): boolean {
  if (a === b) return true
  if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false
  let i = 0
  let j = 0
  let diff = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++
      j++
      continue
    }
    if (++diff > 1) return false
    if (a.length > b.length) i++
    else if (b.length > a.length) j++
    else {
      i++
      j++
    }
  }
  return diff + (a.length - i) + (b.length - j) <= 1
}

/** Parecido de 0 a 1 por palavras (distância de edição entre as listas de palavras). */
export function similarity(a: string, b: string): number {
  const x = normalizeEn(a).split(' ').filter(Boolean)
  const y = normalizeEn(b).split(' ').filter(Boolean)
  if (!x.length && !y.length) return 1
  if (!x.length || !y.length) return 0
  const prev = Array.from({ length: y.length + 1 }, (_, j) => j)
  for (let i = 1; i <= x.length; i++) {
    let diag = prev[0]
    prev[0] = i
    for (let j = 1; j <= y.length; j++) {
      const tmp = prev[j]
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (x[i - 1] === y[j - 1] ? 0 : 1))
      diag = tmp
    }
  }
  return 1 - prev[y.length] / Math.max(x.length, y.length)
}

export const bestSimilarity = (answer: string, accepted: string[]) => Math.max(0, ...accepted.filter(Boolean).map((a) => similarity(answer, a)))

/** Igual (depois de normalizar; digitado aceita 1 letra trocada em palavra longa): certo sem gastar IA.
 *  Qualquer outra diferença vai para a IA: 1 palavra errada numa frase longa ("I didn't went…") é justamente o erro que importa,
 *  e outra forma certa ("Sure" no lugar de "Of course") não pode ser recusada sem ninguém olhar (v180). */
export function sameAnswer(answer: string, accepted: string, typed = false): boolean {
  const a = normalizeEn(answer).split(' ').filter(Boolean)
  const b = normalizeEn(accepted).split(' ').filter(Boolean)
  return a.length === b.length && a.every((w, i) => w === b[i] || (typed && typoEq(w, b[i])))
}
export function localCheck(answer: string, accepted: string[], typed = false): 'ok' | 'errou' | 'duvida' {
  if (!answer.trim()) return 'errou'
  if (accepted.filter(Boolean).some((a) => sameAnswer(answer, a, typed))) return 'ok'
  return 'duvida'
}
/** Resposta que não tem nada a ver com a certa (nenhuma palavra em comum, ou lixo): não é tentativa, não vira erro anotado. */
export function isJunk(answer: string, right: string): boolean {
  const a = normalizeEn(answer).split(' ').filter((w) => w.length > 1)
  if (!a.length) return true
  const b = new Set(normalizeEn(right).split(' '))
  return !a.some((w) => b.has(w))
}

/** Nota da frase do banco: rápido e certo = fácil; certo = ok; errado ou travou = difícil. */
export function phraseRating(v: Verdict, seconds: number): ReviewRating {
  if (v === 'ok') return seconds <= 8 ? 'facil' : 'ok'
  if (v === 'quase') return 'ok'
  return 'dificil'
}

export const countWords = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0)
/** Palavras por minuto; com menos de 20 s o número engana (5 s davam 242/min), então fica 0 = "–". */
export const wpmOf = (words: number, seconds: number) => (seconds >= 20 ? Math.round((words / seconds) * 60) : 0)
/** Pausa sem nenhuma palavra nova que conta como "travou" na fala. */
export const STUCK_GAP_MS = 3000

/* ---------------- Registro do dia ---------------- */

/** Um dia guardado vira uma lista por tipo (como o resto do app lê). */
export function flattenDay(d: EnDay): EnLog[] {
  const out: EnLog[] = []
  for (const [kind, st] of Object.entries(d.k ?? {})) if (st) out.push({ ...st, date: d.id, kind: kind as EnLog['kind'] })
  for (const [what, seconds] of Object.entries(d.fora ?? {})) out.push({ date: d.id, kind: 'fora', what, seconds })
  return out
}

/** Soma números de um exercício no dia. */
export function addToDay(d: EnDay | undefined, date: string, kind: EnLog['kind'], patch: Partial<Omit<EnLog, 'date' | 'kind' | 'what'>>, what?: string): EnDay {
  const day: EnDay = d ? { ...d, k: { ...d.k }, ...(d.fora ? { fora: { ...d.fora } } : {}) } : { id: date, k: {} }
  if (kind === 'fora') {
    const w = what ?? 'outro'
    day.fora = { ...day.fora, [w]: (day.fora?.[w] ?? 0) + Math.round(patch.seconds ?? 0) }
    return day
  }
  const cur = day.k[kind] ?? { seconds: 0 }
  const next = { ...cur }
  for (const key of ['seconds', 'items', 'correct', 'stuck', 'words', 'speakSeconds'] as const) {
    const v = patch[key]
    if (v !== undefined) next[key] = (cur[key] ?? 0) + Math.round(v)
  }
  day.k[kind] = next
  return day
}

/** Banco de frases: acima disso, as frases já dominadas (intervalo de 120+ dias) saem. */
export const PHRASE_CAP = 800
export const PHRASE_RETIRE_DAYS = 120

/* ---------------- Treino do dia ---------------- */

export const ENGLISH_DUTY_SINCE = '2026-12-14'
/** Rodadas de 10 minutos por dia (o "mais 10" vai até 30 min). */
export const MAX_ROUNDS = 3
/** Fala mínima para uma rodada sem nenhuma frase certa valer (v180). */
export const MIN_ROUND_WORDS = 15
export const ROUND_PHRASES = 5
export const ROUND_TRANSLATIONS = 5
/** "Só 5 min" (v164): erros que voltam (até 2) + 3 traduções + fala de 1 min. */
export const QUICK_TRANSLATIONS = 3
export const QUICK_WARMUP = 2
/** Minutos que a rodada leva de verdade, pelo que vai cair (para o cartão não prometer 10 e levar 20). */
export function roundMinutes(p: { warm: number; phrases: number; grammar: boolean; translations: number }): number {
  const m = p.warm * 0.6 + p.phrases * 0.5 + (p.grammar ? 2.5 : 0) + p.translations * 0.7 + 1.5
  return Math.max(3, Math.round(m))
}
export const TRANSLATE_SECONDS = 45
export const SPEAK_SECONDS = 60

/** O treino de inglês do dia está feito: uma rodada completa ou 10 min praticando no app. */
export function englishDone(logs: Pick<EnLog, 'kind' | 'items' | 'seconds'>[]): boolean {
  // Aula com a Mendi (v178) vale como rodada do treino
  const rounds = logs.filter((l) => l.kind === 'treino' || l.kind === 'aula').reduce((s, l) => s + (l.items ?? 0), 0)
  const practice = logs.filter((l) => l.kind !== 'fora' && l.kind !== 'treino').reduce((s, l) => s + l.seconds, 0)
  return rounds >= 1 || practice >= 600
}

/** Pontos de maestria do inglês num dia (teto 40). */
export function englishMaestria(logs: Pick<EnLog, 'kind' | 'items' | 'correct'>[]): number {
  let p = 0
  for (const l of logs) {
    if (l.kind === 'treino' || l.kind === 'aula') p += 5 * (l.items ?? 0)
    if (l.kind === 'traducao' || l.kind === 'frases') p += l.correct ?? 0
    if (l.kind === 'fala' || l.kind === 'conversa' || l.kind === 'reconto' || l.kind === 'retrato' || l.kind === 'codigo') p += 2 * (l.items ?? 0)
    if (l.kind === 'eco' || l.kind === 'sons' || l.kind === 'escuta' || l.kind === 'pedacos' || l.kind === 'erros') p += Math.ceil((l.correct ?? 0) / 2)
  }
  return Math.min(40, p)
}

/* ---------------- Horas até a fluência ---------------- */

/** Horas de estudo acumuladas (aprox.) para chegar a cada nível, a partir do zero. */
const HOURS_AT = [0, 0, 100, 300, 550, 900, 1250]
export function hoursAt(level: number): number {
  const f = Math.floor(level)
  const a = HOURS_AT[Math.min(6, f)]
  const b = HOURS_AT[Math.min(6, f + 1)]
  return a + (b - a) * (level - f)
}
/** Horas que faltam do nível atual até o alvo (4 = B2, 5 = C1). */
export const hoursTo = (level: number, target: number) => Math.max(0, Math.round(hoursAt(target) - hoursAt(level)))
/** Meses no ritmo atual (horas por dia); null se não há ritmo. */
export const monthsAtPace = (hoursLeft: number, perDay: number) => (perDay > 0.01 ? Math.ceil(hoursLeft / perDay / 30) : null)

/* ---------------- Nivelamento ---------------- */

export interface ReadingItem {
  level: number
  text: string
  questions: { q: string; options: string[]; answer: number }[]
}

export const PLACEMENT_READING: ReadingItem[] = [
  {
    level: 2,
    text: 'Maria works at a small bakery near the train station. She starts at six in the morning, so she wakes up very early. She likes her job because she meets many people, but she is always tired on Fridays. Next year she wants to open her own coffee shop.',
    questions: [
      { q: 'Why does Maria wake up early?', options: 'She starts work at six.|She lives far from the station.|She goes to the gym first.|She takes the train to school.'.split('|'), answer: 0 },
      { q: 'What does she want to do next year?', options: 'Work only on Fridays.|Move to another city.|Open her own coffee shop.|Change to a bigger bakery.'.split('|'), answer: 2 },
    ],
  },
  {
    level: 3,
    text: 'When Lucas moved to Toronto for an exchange program, he thought his English was good enough. In class, he understood almost everything. Outside, however, it was a different story: people spoke fast, used slang he had never heard, and he often froze before answering. After a month, he joined a weekly conversation club. Slowly, he stopped translating every sentence in his head and started reacting more naturally.',
    questions: [
      { q: "What was Lucas's main problem at first?", options: 'Understanding his teachers.|Speaking in real situations outside class.|Finding a place to live.|Paying for the program.'.split('|'), answer: 1 },
      { q: 'What helped him improve?', options: 'Studying grammar books at night.|Watching movies with subtitles.|Moving to a different city.|Practicing conversation every week.'.split('|'), answer: 3 },
    ],
  },
  {
    level: 4,
    text: "Remote work was once seen as a perk reserved for a lucky few. Today, many tech companies treat it as the default, arguing that it widens their talent pool and cuts office costs. Critics, however, point out that junior developers may lose out: without overhearing senior colleagues solve problems, they miss the informal mentoring that used to happen almost by accident. Some firms are now experimenting with 'anchor days', when entire teams are expected to be in the office together.",
    questions: [
      { q: 'According to critics, who loses the most with remote work?', options: 'Senior developers, who travel more.|Companies, because offices cost more.|Junior developers, who miss informal learning.|Recruiters, who find fewer candidates.'.split('|'), answer: 2 },
      { q: "What is the idea behind 'anchor days'?", options: 'Bringing whole teams to the office on set days.|Letting people never come to the office.|Closing some office buildings.|Giving junior staff extra days off.'.split('|'), answer: 0 },
    ],
  },
]

export const PLACEMENT_TRANSLATE: { level: number; pt: string; en: string }[] = [
  { level: 1, pt: 'Eu estudo programação na faculdade.', en: 'I study programming in college.' },
  { level: 2, pt: 'Ontem eu fiquei acordado até tarde terminando um trabalho.', en: 'Yesterday I stayed up late finishing an assignment.' },
  { level: 3, pt: 'Se eu tivesse mais tempo, eu viajaria para os Estados Unidos.', en: 'If I had more time, I would travel to the United States.' },
  { level: 3.5, pt: 'Faz dois anos que eu tento melhorar meu inglês.', en: "I've been trying to improve my English for two years." },
  { level: 4, pt: 'Eu deveria ter pedido ajuda antes de o prazo acabar.', en: 'I should have asked for help before the deadline.' },
  { level: 5, pt: 'Por mais que eu entenda o que as pessoas dizem, ainda travo na hora de responder.', en: "As much as I understand what people say, I still freeze up when it's my turn to answer." },
]

export const PLACEMENT_SPEAK = 'Fale sobre você: o que estuda, como é seu dia e por que quer falar inglês.'

/**
 * Junta as três partes num nível.
 * reading: acertos por texto (0–2); translate: nota por frase (0–2); speak: nível ouvido (1–5) ou null.
 */
export function placementLevel(reading: number[], translate: number[], speak: number | null): number {
  let r = 1.3
  for (let i = 0; i < PLACEMENT_READING.length; i++) {
    const ok = reading[i] ?? 0
    if (ok === 0) break
    r = PLACEMENT_READING[i].level + (ok >= 2 ? 0.5 : 0)
    if (ok < 2) break
  }
  let t = 1.2
  for (let i = 0; i < PLACEMENT_TRANSLATE.length; i++) {
    const n = translate[i] ?? 0
    if (n === 0) break
    t = PLACEMENT_TRANSLATE[i].level + (n >= 2 ? 0.6 : 0.2)
  }
  const s = speak === null ? null : speak + 0.3
  const lvl = s === null ? 0.35 * r + 0.65 * t : 0.25 * r + 0.4 * t + 0.35 * s
  return clampLevel(Math.min(5.6, lvl))
}

/* ---------------- Temas ---------------- */

/** Assuntos da sua vida para as frases da tradução relâmpago. */
export const LIFE_THEMES = ['faculdade e provas', 'programação e bugs', 'trabalho em equipe e reuniões', 'rotina do dia', 'viagem aos Estados Unidos (aeroporto, hotel, restaurante)', 'conversa com amigos', 'jogos, séries e filmes', 'planos e objetivos', 'opinião e concordar/discordar', 'pedir ajuda e explicar um problema', 'entrevista de emprego', 'compras e dinheiro']

/** Assuntos de trabalho (programação e banco de dados). */
export const WORK_THEMES = ['daily do time (o que fez ontem, o que vai fazer, o que está travando)', 'code review (sugerir mudança, pedir explicação, aceitar crítica)', 'explicar um bug e como corrigiu', 'pedir ajuda a um colega mais experiente', 'estimar prazo e negociar o que entra', 'reunião com cliente ou gerente', 'entrevista técnica', 'banco de dados e SQL (consultas, tabelas, índices)', 'deploy, testes e produção', 'documentação, mensagens e e-mails de trabalho']

/** Dois assuntos sorteados do foco. */
export function pickThemes(foco: Foco = 'misto', rand = Math.random): string[] {
  const pick = (l: string[]) => l[Math.floor(rand() * l.length) % l.length]
  if (foco === 'vida') return [pick(LIFE_THEMES), pick(LIFE_THEMES)]
  if (foco === 'trabalho') return [pick(WORK_THEMES), pick(WORK_THEMES)]
  return [pick(LIFE_THEMES), pick(WORK_THEMES)]
}

export const WORK_SPEAK_THEMES: { min: number; pt: string }[] = [
  { min: 1, pt: 'O que você estudou de programação esta semana' },
  { min: 1, pt: 'Sua rotina de estudos' },
  { min: 2, pt: 'Um desafio de código que você resolveu' },
  { min: 2, pt: 'Que tipo de programador você quer ser' },
  { min: 2, pt: 'Faça sua daily: ontem, hoje e o que te trava' },
  { min: 3, pt: 'Explique o que faz um SELECT com WHERE' },
  { min: 3, pt: 'Conte como você acha e corrige um bug' },
  { min: 3, pt: 'Por que testar o código antes de entregar' },
  { min: 4, pt: 'Explique a diferença entre Python e SQL para um cliente' },
  { min: 4, pt: 'Apresente um projeto do seu portfólio' },
  { min: 4, pt: 'Defenda uma decisão técnica que você tomou' },
  { min: 5, pt: 'Como você ensinaria um estagiário novo' },
  { min: 5, pt: 'Os riscos de subir algo para produção na sexta' },
]

export const SPEAK_THEMES: { min: number; pt: string }[] = [
  { min: 1, pt: 'Como é um dia normal seu' },
  { min: 1, pt: 'Sua comida favorita e por quê' },
  { min: 1, pt: 'O que você fez ontem' },
  { min: 1, pt: 'Seu lugar favorito na sua cidade' },
  { min: 1, pt: 'As pessoas da sua família' },
  { min: 2, pt: 'Um jogo ou uma série que você curte' },
  { min: 2, pt: 'Seu fim de semana ideal' },
  { min: 2, pt: 'Por que você escolheu seu curso' },
  { min: 2, pt: 'Uma viagem que você quer fazer' },
  { min: 2, pt: 'O que você vai fazer nas férias' },
  { min: 3, pt: 'Explique o que é uma variável para quem não programa' },
  { min: 3, pt: 'Um problema que você resolveu há pouco tempo' },
  { min: 3, pt: 'Como seria seu primeiro dia nos Estados Unidos' },
  { min: 3, pt: 'Prós e contras de estudar à noite' },
  { min: 3, pt: 'Conte uma situação engraçada que aconteceu com você' },
  { min: 4, pt: 'Defenda: trabalho remoto é melhor que presencial' },
  { min: 4, pt: 'Explique o que é um banco de dados para um cliente' },
  { min: 4, pt: 'Uma vez em que você errou e o que aprendeu' },
  { min: 4, pt: 'Apresente um projeto seu numa entrevista de emprego' },
  { min: 5, pt: 'O impacto da IA no trabalho de programador' },
  { min: 5, pt: 'Convença seu gerente a adotar uma tecnologia nova' },
  { min: 5, pt: 'O que você mudaria na educação do Brasil' },
]

/** Tema da fala pelo nível (do seu nível e um abaixo) e pelo foco, escolhido pela "semente". */
export function speakTheme(level: number, seed: number, foco: Foco = 'misto'): string {
  const f = Math.floor(level)
  const all = foco === 'vida' ? SPEAK_THEMES : foco === 'trabalho' ? WORK_SPEAK_THEMES : [...SPEAK_THEMES, ...WORK_SPEAK_THEMES]
  const pool = all.filter((t) => t.min <= f && t.min >= f - 1)
  const list = pool.length ? pool : all
  return list[Math.abs(Math.floor(seed)) % list.length].pt
}

export const daySeed = (iso: string) => [...iso].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

/* ---------------- Erros (resumo da semana) ---------------- */

/** Tipos de erro de gramática que a IA marca em cada correção. */
export const ERR_TIPOS = {
  preposicao: 'Preposição',
  tempo: 'Tempo verbal',
  artigo: 'Artigo (a, the)',
  ordem: 'Ordem das palavras',
  concordancia: 'Concordância',
  pergunta: 'Montar pergunta',
  sujeito: 'Sujeito (it, there)',
  literal: 'Ao pé da letra',
  falso: 'Falso amigo',
  vocabulario: 'Palavra errada',
  outro: 'Outros',
} as const
export type ErrTipo = keyof typeof ERR_TIPOS
const ERR_IDS = Object.keys(ERR_TIPOS).join(', ')
export const errTipo = (x: unknown): ErrTipo => {
  const k = String(x ?? '').trim().toLowerCase()
  return k in ERR_TIPOS ? (k as ErrTipo) : 'outro'
}
/** Quantos erros ficam guardados (um documento só na nuvem). */
export const ERR_CAP = 200

/** Junta erros novos no fim da lista (o mais velho sai quando passa do teto). */
export function addErrors(list: EnError[], items: EnError[], cap = ERR_CAP): EnError[] {
  const clean = items
    .filter((e) => e.t && (e.de || e.para))
    .map((e) => ({ d: e.d, t: e.t, de: e.de.slice(0, 140), para: e.para.slice(0, 140), ...(e.p ? { p: e.p.slice(0, 140) } : {}), ...(e.pt ? { pt: e.pt.slice(0, 160) } : {}) }))
  // o mesmo erro no mesmo dia entra uma vez só
  const key = (e: EnError) => `${e.d}|${normalizeEn(e.de)}|${normalizeEn(e.para)}`
  const seen = new Set(list.map(key))
  const fresh = clean.filter((e) => !seen.has(key(e)) && (seen.add(key(e)), true))
  return [...list, ...fresh].slice(-cap)
}

export interface ErrGroup {
  t: string
  /** som:ID vira true */
  sound: boolean
  label: string
  n: number
  /** Antes disso (para mostrar se melhorou) */
  before: number
  examples: EnError[]
}

/** Erros dos últimos `days` dias agrupados por tipo, mais frequentes primeiro (compara com o período anterior). */
export function groupErrors(list: EnError[], today: string, days = 7): ErrGroup[] {
  const start = shiftDay(today, -(days - 1))
  const prevStart = shiftDay(today, -(2 * days - 1))
  const map = new Map<string, ErrGroup>()
  for (const e of list) {
    if (e.d > today || e.d < prevStart) continue
    const sound = e.t.startsWith('som:')
    const id = sound ? e.t.slice(4) : e.t
    const g = map.get(e.t) ?? { t: e.t, sound, label: sound ? (SOUNDS.find((s) => s.id === id)?.label ?? id) : (ERR_TIPOS[id as ErrTipo] ?? 'Outros'), n: 0, before: 0, examples: [] }
    if (e.d >= start) {
      g.n++
      g.examples = [e, ...g.examples].slice(0, 3)
    } else g.before++
    map.set(e.t, g)
  }
  return [...map.values()].filter((g) => g.n > 0).sort((a, b) => b.n - a.n || a.label.localeCompare(b.label))
}

function shiftDay(iso: string, n: number): string {
  const d = new Date(iso + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/* ---------------- Sons que o brasileiro erra ---------------- */

export interface SoundQuiz {
  word: string
  options: string[]
  answer: number
}
export interface SoundItem {
  id: string
  /** Nome curto (vai no chip) */
  short: string
  label: string
  /** Como fazer o som, curto */
  tip: string
  /** Pares mínimos: a voz fala um dos dois e você diz qual ouviu. */
  pairs?: [string, string][]
  /** Sem par mínimo: escolha a resposta certa. */
  quiz?: SoundQuiz[]
  quizTitle?: string
  /** Para falar no microfone. */
  say: string[]
}

export const SOUNDS: SoundItem[] = [
  {
    id: 'th',
    short: 'TH',
    label: 'TH (think, this)',
    tip: 'Ponta da língua entre os dentes e sopra (think, three). Em this/the/they a língua fica no mesmo lugar, mas vibra: não é D. Nunca F, T nem S.',
    pairs: [
      ['think', 'sink'],
      ['three', 'tree'],
      ['thank', 'tank'],
      ['mouth', 'mouse'],
      ['they', 'day'],
      ['then', 'den'],
      ['thin', 'tin'],
      ['path', 'pass'],
    ],
    say: ['I think so', 'Thank you', 'three things', 'this and that', 'the other one', 'Thursday'],
  },
  {
    id: 'i',
    short: 'i × ii',
    label: 'I curto × I longo (ship, sheep)',
    tip: 'I curto é solto e rápido, quase um "ê" (ship). I longo é esticado, sorrindo (sheep).',
    pairs: [
      ['ship', 'sheep'],
      ['live', 'leave'],
      ['sit', 'seat'],
      ['fill', 'feel'],
      ['bit', 'beat'],
      ['hit', 'heat'],
      ['still', 'steal'],
      ['fit', 'feet'],
    ],
    say: ['I live here', 'Please leave it', 'Sit down', 'Feel free', "It's still early", 'a big deal'],
  },
  {
    id: 'ae',
    short: 'æ',
    label: 'A aberto (bad, bed)',
    tip: 'Abre bem a boca, entre "é" e "á": bad, man, have. Bed fica no "é".',
    pairs: [
      ['bad', 'bed'],
      ['man', 'men'],
      ['sad', 'said'],
      ['had', 'head'],
      ['pan', 'pen'],
      ['bag', 'beg'],
      ['sand', 'send'],
      ['laughed', 'left'],
    ],
    say: ["That's bad", 'a happy man', 'I had a plan', 'Can you?', 'a black bag', 'that app'],
  },
  {
    id: 'r',
    short: 'R',
    label: 'R do começo (red, right)',
    tip: 'Não é o "rr" da garganta: enrola a língua para trás sem encostar. Red não é "réd" de rato.',
    pairs: [
      ['red', 'head'],
      ['rat', 'hat'],
      ['rope', 'hope'],
      ['ride', 'hide'],
      ['rug', 'hug'],
      ['ram', 'ham'],
    ],
    say: ['really', 'right now', "I'm ready", 'Read it', 'the rest', 'Run it again'],
  },
  {
    id: 'ed',
    short: '-ed',
    label: 'O -ed do passado',
    tip: 'Quase nunca é "éd": vira T depois de som surdo (worked = uârkt), D depois de som vozeado (played = pleid) e só vira "id" depois de T ou D (wanted).',
    quizTitle: 'Como termina?',
    quiz: [
      ['worked', 0],
      ['played', 1],
      ['wanted', 2],
      ['stopped', 0],
      ['called', 1],
      ['needed', 2],
      ['watched', 0],
      ['lived', 1],
      ['decided', 2],
      ['fixed', 0],
      ['opened', 1],
      ['started', 2],
      ['asked', 0],
      ['tried', 1],
      ['tested', 2],
      ['helped', 0],
    ].map(([word, answer]) => ({ word: word as string, options: ['T', 'D', 'ID'], answer: answer as number })),
    say: ['I worked late', 'She played it', 'We wanted more', 'I fixed it', 'It started', 'They asked me'],
  },
  {
    id: 'flap',
    short: 'T→R',
    label: 'T que vira R (water, better)',
    tip: 'Entre vogais, quando a sílaba seguinte é fraca, o T americano vira um r rápido, como o de "caro" (nunca o R forte de "rato"): water = UÓrer, get it = GUÉrit. Antes de sílaba forte não muda: attack, hotel.',
    quizTitle: 'Qual é o jeito americano?',
    quiz: [
      ['water', 'UÓrer', 'UÓ-ter'],
      ['better', 'BÉrer', 'BÉ-ter'],
      ['city', 'SÍri', 'SÍ-ti'],
      ['a lot of', 'â-LÁrâv', 'â-LÓT-óf'],
      ['get it', 'GUÉrit', 'GUÉT-it'],
      ['party', 'PÁRri', 'PÁR-ti'],
      ['computer', 'câm-PIÚrer', 'câm-PIÚ-ter'],
      ['what about', 'uárâ-BÁUT', 'UÓT-a-baut'],
      ['later', 'LEIrer', 'LEI-ter'],
      ['put it on', 'purirÁN', 'PUT-it-on'],
    ].map(([word, a, b]) => ({ word, options: [a, b], answer: 0 })),
    say: ['a lot of water', 'Get it out', 'What about it?', "It's better later", 'a pretty city', 'Put it on'],
  },
  {
    id: 'final',
    short: 'big',
    label: 'Sem "i" no fim (big, job)',
    tip: 'O brasileiro põe um "i" depois da consoante do fim: big vira "bigui". Termine a palavra seca.',
    quizTitle: 'Qual é o jeito americano?',
    quiz: [
      ['big', 'BIG', 'BI-gui'],
      ['stop', 'STÁP', 'STÓ-pi'],
      ['work', 'UÂRK', 'UÂR-ki'],
      ['club', 'KLÂB', 'KLÂ-bi'],
      ['help', 'HÉLP', 'HÉL-pi'],
      ['job', 'DJÁB', 'DJÓ-bi'],
      ['laptop', 'LÉP-tap', 'LÉP-tó-pi'],
      ['hot', 'HÁT', 'HÁ-tchi'],
    ].map(([word, a, b]) => ({ word, options: [a, b], answer: 0 })),
    say: ['a big job', 'Stop it', 'I need help', 'at work', 'my laptop', 'Good luck'],
  },
]
const SOUND_IDS = SOUNDS.map((s) => s.id).join(', ')

export interface SoundStat {
  /** Tentativas */
  n: number
  ok: number
  /** Último dia treinado */
  d: string
}

/** O som que a Mendi sugere: o que mais apareceu nos seus erros (14 dias), o de menos acerto, o nunca treinado. */
export function rankSounds(stats: Record<string, SoundStat>, errors: EnError[], today: string): SoundItem[] {
  const since = shiftDay(today, -13)
  const score = (s: SoundItem) => {
    const errs = errors.filter((e) => e.t === `som:${s.id}` && e.d >= since && e.d <= today).length
    const st = stats[s.id]
    const miss = st && st.n ? 1 - st.ok / st.n : 0.8
    return errs * 3 + miss * 5 - (st?.d === today ? 4 : 0)
  }
  return SOUNDS.map((s, i) => ({ s, v: score(s), i })).sort((a, b) => b.v - a.v || a.i - b.i).map((x) => x.s)
}

/* ---------------- Repita comigo: palavra por palavra ---------------- */

const alignWords = (s: string) => normalizeEn(s).split(' ').filter(Boolean)
/** Palavras pequenas que mudam a gramática: errar uma delas reprova mesmo com o resto certo (does × did, a × an, in × on). */
const KEY_WORDS = new Set('a an the is are am was were be been do does did have has had will would can could should must not to in on at for since of with from by i you he she it we they me him her us them my your his its our their this that these those there'.split(' '))
const NUM_WORDS = new Set([...ONES, ...TENS.filter(Boolean), 'hundred'])
/** Mesma raiz com outra terminação (work × worked, go × goes): erro de gramática, não de ditado. */
const inflected = (a: string, b: string) => a !== b && a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a)) && /^(s|es|ed|d|ing|ies)$/.test((a.length > b.length ? a : b).slice(Math.min(a.length, b.length)))

export interface WordMark {
  /** A palavra como está escrita */
  t: string
  ok: boolean
  /** O que o ditado ouviu no lugar (se ouviu outra coisa) */
  heard?: string
}

/** Compara o que devia ser dito com o que o ditado ouviu, palavra por palavra. */
export function wordCheck(target: string, heard: string, typed = false): { marks: WordMark[]; score: number; pass: boolean } {
  const tokens = target.split(/\s+/).filter(Boolean)
  const sub: { w: string; tok: number }[] = []
  tokens.forEach((t, i) => alignWords(t).forEach((w) => sub.push({ w, tok: i })))
  const h = alignWords(heard)
  const n = sub.length
  const m = h.length
  // distância de edição com caminho de volta
  const D = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)))
  const eq = (a: string, b: string) => a === b || (typed && !KEY_WORDS.has(a) && !NUM_WORDS.has(a) && typoEq(a, b))
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (eq(sub[i - 1].w, h[j - 1]) ? 0 : 1))
  const okSub = new Array<boolean>(n).fill(false)
  const heardAt: string[][] = Array.from({ length: n }, () => [])
  let i = n
  let j = m
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + (eq(sub[i - 1].w, h[j - 1]) ? 0 : 1)) {
      if (eq(sub[i - 1].w, h[j - 1])) okSub[i - 1] = true
      else heardAt[i - 1].unshift(h[j - 1])
      i--
      j--
    } else if (i > 0 && D[i][j] === D[i - 1][j] + 1) i--
    else j--
  }
  const marks: WordMark[] = tokens.map((t, k) => {
    const idx = sub.map((s, x) => (s.tok === k ? x : -1)).filter((x) => x >= 0)
    const ok = idx.length > 0 && idx.every((x) => okSub[x])
    const got = idx.flatMap((x) => heardAt[x]).join(' ')
    return { t, ok, ...(!ok && got ? { heard: got } : {}) }
  })
  const hits = okSub.filter(Boolean).length
  // palavra a mais também conta (ele disse "I don't went": o "don't" sobra)
  const raw = n ? hits / Math.max(n, m) : 0
  // errou palavra-chave, número ou terminação: não passa, mesmo com 90% certo (tree × three, does × did)
  const keyMiss = sub.some((s, x) => !okSub[x] && (KEY_WORDS.has(s.w) || NUM_WORDS.has(s.w) || heardAt[x].some((h2) => inflected(s.w, h2))))
  const score = keyMiss ? Math.min(raw, ECHO_PASS - 0.01) : raw
  return { marks, score, pass: score >= ECHO_PASS }
}

/** Qual som provavelmente fez o ditado ouvir outra palavra (sem IA: pares mínimos e padrões). */
export function guessSound(target: string, heard: string): string | undefined {
  const t = target.toLowerCase().replace(/[^a-z']/g, '')
  const h = heard.toLowerCase().replace(/[^a-z' ]/g, '').trim()
  if (!t || !h || t === h) return undefined
  for (const s of SOUNDS) if (s.pairs?.some(([a, b]) => (a === t && b === h) || (b === t && a === h))) return s.id
  if (t.includes('th') && !h.includes('th')) return 'th'
  if (t.startsWith('r') && h.startsWith('h')) return 'r'
  if (t.endsWith('ed') && t.length > 4 && !h.endsWith('ed')) return 'ed'
  if (/[bdgkpt]$/.test(t) && h.startsWith(t) && /[iy]$/.test(h)) return 'final'
  return undefined
}

/** Repita comigo / sons: 85%+ das palavras = passou. */
export const ECHO_PASS = 0.85

/* ---------------- Pedaços prontos ---------------- */

export interface Chunk {
  id: string
  en: string
  pt: string
  /** Nível mínimo (1 = A1) */
  lvl: number
  work?: boolean
}

export const CHUNKS: Chunk[] = [
  { id: 'figure-out', en: 'figure out', pt: 'descobrir, entender como', lvl: 2, work: true },
  { id: 'find-out', en: 'find out', pt: 'descobrir (uma informação)', lvl: 2 },
  { id: 'look-into', en: 'look into', pt: 'investigar, dar uma olhada a fundo', lvl: 3, work: true },
  { id: 'run-into', en: 'run into (a problem)', pt: 'dar de cara com (um problema)', lvl: 3, work: true },
  { id: 'set-up', en: 'set up', pt: 'configurar, montar', lvl: 2, work: true },
  { id: 'follow-up', en: 'follow up on', pt: 'dar seguimento a', lvl: 3, work: true },
  { id: 'get-back', en: 'get back to you', pt: 'te dar um retorno', lvl: 3, work: true },
  { id: 'reach-out', en: 'reach out to', pt: 'entrar em contato com', lvl: 3, work: true },
  { id: 'catch-up', en: 'catch up', pt: 'colocar o papo em dia, alcançar', lvl: 3 },
  { id: 'sort-out', en: 'sort out', pt: 'resolver, organizar', lvl: 3, work: true },
  { id: 'come-up-with', en: 'come up with', pt: 'ter (uma ideia), bolar', lvl: 3 },
  { id: 'keep-up', en: 'keep up with', pt: 'acompanhar (o ritmo)', lvl: 3 },
  { id: 'fall-behind', en: 'fall behind', pt: 'ficar para trás, atrasar', lvl: 3, work: true },
  { id: 'wrap-up', en: 'wrap up', pt: 'finalizar, fechar', lvl: 3, work: true },
  { id: 'go-over', en: 'go over', pt: 'revisar, repassar', lvl: 3, work: true },
  { id: 'point-out', en: 'point out', pt: 'apontar, observar', lvl: 3, work: true },
  { id: 'bring-up', en: 'bring up', pt: 'tocar no assunto, levantar', lvl: 3 },
  { id: 'deal-with', en: 'deal with', pt: 'lidar com', lvl: 2 },
  { id: 'put-off', en: 'put off', pt: 'adiar', lvl: 3 },
  { id: 'show-up', en: 'show up', pt: 'aparecer, chegar', lvl: 2 },
  { id: 'end-up', en: 'end up', pt: 'acabar (fazendo)', lvl: 3 },
  { id: 'give-up', en: 'give up', pt: 'desistir', lvl: 2 },
  { id: 'take-over', en: 'take over', pt: 'assumir (o lugar, a tarefa)', lvl: 4, work: true },
  { id: 'work-out', en: 'work out', pt: 'dar certo; treinar', lvl: 2 },
  { id: 'turn-out', en: 'turn out', pt: 'acabar sendo, revelar-se', lvl: 4 },
  { id: 'roll-out', en: 'roll out', pt: 'lançar aos poucos (uma versão)', lvl: 4, work: true },
  { id: 'back-up', en: 'back up', pt: 'fazer backup; apoiar', lvl: 3, work: true },
  { id: 'carry-out', en: 'carry out', pt: 'realizar, executar', lvl: 4, work: true },
  { id: 'get-used', en: 'get used to', pt: 'se acostumar com', lvl: 3 },
  { id: 'look-forward', en: 'look forward to', pt: 'estar ansioso por (coisa boa)', lvl: 3 },
  { id: 'hang-out', en: 'hang out', pt: 'sair, passar tempo junto', lvl: 2 },
  { id: 'check-out', en: 'check out', pt: 'dar uma olhada', lvl: 2 },
  { id: 'pick-up', en: 'pick up', pt: 'pegar; aprender de ouvido, naturalmente', lvl: 2 },
  { id: 'run-out', en: 'run out of', pt: 'ficar sem, acabar', lvl: 3 },
  { id: 'make-sure', en: 'make sure', pt: 'garantir, ter certeza', lvl: 2, work: true },
  { id: 'take-a-look', en: 'take a look at', pt: 'dar uma olhada em', lvl: 2, work: true },
  { id: 'same-page', en: "be on the same page", pt: 'estar alinhado', lvl: 4, work: true },
  { id: 'heads-up', en: 'give someone a heads-up', pt: 'avisar com antecedência', lvl: 4, work: true },
  { id: 'double-check', en: 'double-check', pt: 'conferir de novo', lvl: 3, work: true },
  { id: 'make-sense', en: 'Does that make sense?', pt: 'Faz sentido?', lvl: 2, work: true },
  { id: 'follow', en: "I'm not sure I follow", pt: 'Não sei se tô acompanhando', lvl: 3, work: true },
  { id: 'clarify', en: 'Just to clarify, …', pt: 'Só para deixar claro, …', lvl: 3, work: true },
  { id: 'wondering', en: 'I was wondering if …', pt: 'Eu queria saber se … (educado)', lvl: 3 },
  { id: 'would-you-mind', en: 'Would you mind …ing?', pt: 'Você se importaria de …?', lvl: 3 },
  { id: 'no-worries', en: 'No worries', pt: 'Tranquilo, sem problema', lvl: 1 },
  { id: 'my-bad', en: 'My bad', pt: 'Foi mal', lvl: 2 },
  { id: 'running-late', en: "I'm running late", pt: 'Estou atrasado', lvl: 2 },
  { id: 'to-be-honest', en: 'To be honest, …', pt: 'Para ser sincero, …', lvl: 2 },
  { id: 'the-thing-is', en: 'The thing is, …', pt: 'O negócio é que …', lvl: 3 },
  { id: 'used-to', en: 'I used to …', pt: 'Eu costumava …', lvl: 2 },
  { id: 'worth-it', en: "It's worth it", pt: 'Vale a pena', lvl: 2 },
  { id: 'depends', en: 'It depends on …', pt: 'Depende de …', lvl: 2 },
  { id: 'as-far', en: 'As far as I know, …', pt: 'Até onde eu sei, …', lvl: 3 },
  { id: 'that-being-said', en: 'That being said, …', pt: 'Dito isso, …', lvl: 4 },
  { id: 'top-of-head', en: 'off the top of my head', pt: 'assim de cabeça', lvl: 4, work: true },
  { id: 'on-my-radar', en: "It's on my radar", pt: 'Está no meu radar', lvl: 4, work: true },
  { id: 'quick-question', en: 'Quick question: …', pt: 'Pergunta rápida: …', lvl: 2, work: true },
  { id: 'stuck-on', en: "I'm stuck on …", pt: 'Estou travado em …', lvl: 2, work: true },
  { id: 'take-care-of', en: "I'll take care of it", pt: 'Deixa comigo', lvl: 2, work: true },
  { id: 'up-to-you', en: "It's up to you", pt: 'Você que sabe', lvl: 2 },
  { id: 'no-idea', en: 'I have no idea', pt: 'Não faço ideia', lvl: 1 },
  { id: 'kind-of', en: 'kind of', pt: 'meio que, mais ou menos', lvl: 2 },
  { id: 'at-least', en: 'at least', pt: 'pelo menos', lvl: 2 },
  { id: 'by-the-way', en: 'by the way', pt: 'aliás, a propósito', lvl: 1 },
  { id: 'so-far', en: 'so far', pt: 'até agora', lvl: 2, work: true },
  { id: 'in-charge', en: 'be in charge of', pt: 'ser responsável por', lvl: 3, work: true },
  { id: 'deadline', en: 'meet the deadline', pt: 'cumprir o prazo', lvl: 3, work: true },
  { id: 'push-back', en: 'push back on', pt: 'questionar, contestar (uma ideia)', lvl: 5, work: true },
  { id: 'ballpark', en: 'a ballpark figure', pt: 'um número aproximado', lvl: 5, work: true },
  { id: 'loop-in', en: 'loop someone in', pt: 'incluir alguém na conversa', lvl: 4, work: true },
]

/** Os próximos pedaços para aprender: do seu nível (e abaixo), os não vistos primeiro, do foco. */
export function nextChunks(seen: Record<string, string>, level: number, foco: Foco = 'misto', n = 5): Chunk[] {
  const max = Math.floor(level) + 1
  const fits = CHUNKS.filter((c) => c.lvl <= max)
  const want = (c: Chunk) => (foco === 'trabalho' ? (c.work ? 0 : 1) : foco === 'vida' ? (c.work ? 1 : 0) : 0)
  // começa pelos do nível dele (antes um B2 via primeiro todos os de A1)
  const near = (c: Chunk) => Math.abs(c.lvl - Math.min(max - 1, Math.floor(level)))
  const fresh = fits.filter((c) => !seen[c.id]).sort((a, b) => want(a) - want(b) || near(a) - near(b) || a.lvl - b.lvl)
  const old = fits.filter((c) => seen[c.id]).sort((a, b) => seen[a.id].localeCompare(seen[b.id]))
  return [...fresh, ...old].slice(0, n)
}

/* ---------------- Conversa encenada ---------------- */

export type Voice = 'buttery' | 'airy' | 'glassy' | 'rounded'
export interface Scene {
  id: string
  title: string
  /** Quem a Mendi faz (para a IA) */
  role: string
  /** O que você tem que conseguir */
  goal: string
  min: number
  work?: boolean
  voice: Voice
}

export const SCENES: Scene[] = [
  { id: 'cafe', title: 'Café em Nova York', role: 'a friendly barista at a busy coffee shop in New York', goal: 'Peça um café e algo para comer', min: 1, voice: 'airy' },
  { id: 'amigo', title: 'Conhecer alguém', role: 'an American college student you just met at a party', goal: 'Converse e descubra coisas sobre a pessoa', min: 1, voice: 'glassy' },
  { id: 'restaurante', title: 'Restaurante', role: 'a waiter at a diner', goal: 'Peça a comida, tire uma dúvida do cardápio e peça a conta', min: 1, voice: 'rounded' },
  { id: 'hotel', title: 'Check-in no hotel', role: 'a hotel receptionist; there is a small problem with the reservation', goal: 'Faça o check-in e resolva o problema da reserva', min: 2, voice: 'buttery' },
  { id: 'aeroporto', title: 'Imigração', role: 'a US immigration officer at the airport, serious but polite', goal: 'Responda às perguntas da imigração', min: 2, voice: 'rounded' },
  { id: 'farmacia', title: 'Na farmácia', role: 'a pharmacist', goal: 'Explique o que está sentindo e peça um remédio', min: 2, voice: 'airy' },
  { id: 'daily', title: 'Daily do time', role: 'your team lead running the daily standup at a software company', goal: 'Conte o que fez ontem, o que vai fazer hoje e o que te trava', min: 2, work: true, voice: 'glassy' },
  { id: 'entrevista', title: 'Entrevista de emprego', role: 'a hiring manager interviewing you for a junior developer position', goal: 'Fale de você, dos seus projetos e por que quer a vaga', min: 2, work: true, voice: 'buttery' },
  { id: 'bug', title: 'Explicar um bug', role: 'a non-technical client whose sales report is showing wrong numbers', goal: 'Explique o que aconteceu, como vai corrigir e quando fica pronto', min: 3, work: true, voice: 'rounded' },
  { id: 'review', title: 'Code review', role: 'a senior developer reviewing your pull request, picky but fair', goal: 'Explique suas escolhas e discuta as sugestões', min: 3, work: true, voice: 'glassy' },
  { id: 'aumento', title: 'Pedir aumento', role: 'your manager in a one-on-one meeting', goal: 'Peça um aumento com bons argumentos', min: 4, work: true, voice: 'buttery' },
  { id: 'prazo', title: 'Cliente irritado', role: 'an annoyed client who needs the project delivered a week earlier than planned', goal: 'Negocie o prazo sem prometer o impossível e acalme o cliente', min: 4.5, work: true, voice: 'rounded' },
  { id: 'discordar', title: 'Discordar do tech lead', role: 'a confident tech lead in a meeting who wants to rewrite the whole system in a new framework', goal: 'Discorde com educação, dê argumentos e proponha outro caminho', min: 4.5, work: true, voice: 'glassy' },
  { id: 'feedback', title: 'Dar um feedback difícil', role: 'a teammate whose pull requests keep breaking the build; a bit defensive', goal: 'Dê o feedback com tato, sem culpar, e combinem uma solução', min: 5, work: true, voice: 'airy' },
  { id: 'happyhour', title: 'Happy hour com o time', role: 'an American coworker at a bar after work who loves jokes and sarcasm', goal: 'Bata papo com humor, entenda as piadas e conte uma história sua', min: 4.5, voice: 'buttery' },
]
/** Falas suas numa conversa (depois disso a cena fecha). */
export const SCENE_TURNS = 6

export const scenesFor = (level: number, foco: Foco = 'misto') =>
  SCENES.filter((s) => s.min <= Math.floor(level) + 1).sort((a, b) => (foco === 'trabalho' ? Number(!a.work) - Number(!b.work) : foco === 'vida' ? Number(!!a.work) - Number(!!b.work) : 0))

/* ---------------- Textos para a IA ---------------- */

const LEVEL_HINT: Record<Cefr, string> = {
  A1: 'frases curtas e diretas, presente simples, vocabulário do dia a dia',
  A2: 'passado simples, futuro com going to, frases do cotidiano com 1 ideia',
  B1: 'frases com 2 ideias, present perfect, condicionais simples, phrasal verbs comuns',
  B2: 'frases naturais de conversa e trabalho, modais no passado, expressões idiomáticas comuns',
  C1: 'frases longas e naturais, nuance, expressões idiomáticas, registro formal e informal',
  C2: 'linguagem nativa, nuance fina, expressões idiomáticas',
}

const ENGLISH_RULE = 'Use inglês americano natural, do jeito que um nativo falaria (contrações são bem-vindas).'

/* ---------------- Pronúncia ---------------- */

/** O que a IA devolve como "som" de uma frase. */
const SOUND_RULE = `"som" é como um americano fala essa frase DE VERDADE, em ritmo normal de conversa (não palavra por palavra):
  "fala": a frase escrita do jeito que soa, com letras do português para um brasileiro ler em voz alta. Sílaba forte em MAIÚSCULAS. Palavras que se emendam na fala ficam unidas por hífen. Mostre o t que vira r (better = BÉ-rer, get it = GUÉ-rit), letras mudas, reduções (gonna, wanna, gotta, kinda), o -ed (t, d ou id) e o som fraco das palavras pequenas (to = tâ, for = fâr, and = ân, of = âv). Ex.: "I'm going to check it out" = "aim GÂ-nâ TCHÉ-ki-RÁUT".
  "juncoes": até 3 pontos em que a fala real foge da escrita e um brasileiro erraria: {"escrito":"going to","falado":"gâ-nâ","dica":"curta, em português"}.`
const SOUND_JSON = '{"fala":"...","juncoes":[{"escrito":"...","falado":"...","dica":"..."}]}'

/** Quando ele falou pelo microfone: palavras que o ditado entendeu errado por causa da pronúncia. */
const HEARD_RULE = `Ele FALOU pelo microfone: o texto acima é o que o ditado entendeu. Se alguma palavra parece ter sido entendida errado por causa da pronúncia (ex.: o ditado escreveu "tree" e pelo contexto era "three"; "sheep" no lugar de "ship"; "work" no lugar de "walk"; "think" virou "sink"), aponte em "ouvido": até 2 {"ouviu":"tree","era":"three","dica":"como acertar o som, curta, em português","som":"th"}. "som" é um destes: ${SOUND_IDS}. Se nada indica erro de pronúncia, "ouvido": [].`

export interface Misheard {
  heard: string
  meant: string
  tip: string
  /** Qual som (SOUNDS) causou o erro. */
  sound?: string
}

const str = (x: unknown) => String(x ?? '').trim()

/** Lê o "som" da resposta da IA. */
export function parseSound(x: unknown): EnSound | undefined {
  const o = (x ?? {}) as { fala?: unknown; juncoes?: unknown }
  const say = str(o.fala)
  if (!say) return undefined
  const links = (Array.isArray(o.juncoes) ? o.juncoes : [])
    .map((j: { escrito?: unknown; falado?: unknown; dica?: unknown }) => ({ written: str(j?.escrito), spoken: str(j?.falado), tip: str(j?.dica) || undefined }))
    .filter((j) => j.written && j.spoken)
    .slice(0, 3)
  return { say: say.slice(0, 900), ...(links.length ? { links } : {}) }
}

export function parseMisheard(x: unknown): Misheard[] {
  return (Array.isArray(x) ? x : [])
    .map((m: { ouviu?: unknown; era?: unknown; dica?: unknown; som?: unknown }) => {
      const id = str(m?.som).toLowerCase()
      return { heard: str(m?.ouviu), meant: str(m?.era), tip: str(m?.dica), ...(SOUNDS.some((x) => x.id === id) ? { sound: id } : {}) }
    })
    .filter((m) => m.heard && m.meant && m.heard.toLowerCase() !== m.meant.toLowerCase())
    .slice(0, 3)
}

/** Separa a escrita da pronúncia em pedaços, marcando as sílabas fortes (MAIÚSCULAS). */
export function stressParts(say: string): { t: string; strong: boolean }[] {
  return say
    .split(/([\s-]+)/)
    .filter(Boolean)
    .map((t) => {
      const letters = t.replace(/[^\p{L}]/gu, '')
      return { t, strong: letters.length >= 2 && letters === letters.toUpperCase() && letters !== letters.toLowerCase() }
    })
}

/** Só a pronúncia de frases que ainda não têm (banco antigo, versões do "Como eu digo isso?"). */
export function soundPrompt(texts: string[]): string {
  return `Um brasileiro está aprendendo inglês americano. Mostre como estas frases soam faladas por um nativo:
${texts.map((t, i) => `${i + 1}. "${t}"`).join('\n')}
${SOUND_RULE}
Responda só JSON, na mesma ordem: {"sons":[${SOUND_JSON}]}`
}

export function translatePrompt(level: number, n: number, themes: string[], avoid: string[], work: string[] = []): string {
  const c = cefrOf(level)
  return `Você cria frases para um brasileiro treinar FALAR inglês (tradução relâmpago: ele vê a frase em português e diz em inglês).
Nível dele: ${c} (${LEVEL_HINT[c]}).
Crie ${n} frases em português do Brasil, do jeito que ele realmente falaria no dia a dia (informal, sem formalidade de livro), sobre: ${themes.join('; ')}.
Cada frase deve exigir algo útil do nível ${c}. Nada de frases de livro didático ("o livro está na mesa").
${ENGLISH_RULE}
${avoid.length ? `Não repita estas: ${avoid.slice(-30).join(' | ')}` : ''}
${workLine(work)}
Para cada frase, "som" é a pronúncia real da forma "en".
${SOUND_RULE}
Responda só JSON: {"frases":[{"pt":"frase em português","en":"a forma mais natural em inglês","alts":["outra forma correta","mais uma"],"dica":"o pedaço que costuma travar, curto (ex.: 'stay up late = ficar acordado até tarde')","som":${SOUND_JSON}}]}`
}

export function judgePrompt(pt: string, expected: string, answer: string, level: number, spoken = false): string {
  return `Um brasileiro (nível ${cefrOf(level)}) tentou dizer em inglês a frase abaixo. Corrija como um professor direto.
Português: "${pt}"
Uma forma natural: "${expected}"
O que ele disse: "${answer}"
${spoken ? '(Veio do ditado por voz: ignore maiúsculas, pontuação e pequenos erros de transcrição.)' : '(Ele DIGITOU: ignore maiúsculas, pontuação e apóstrofo faltando (im, dont); erro de digitação de 1 letra é "quase" só se mudar a palavra; erro de grafia de verdade conta.)'}
Regras:
- "ok": passa a mesma ideia e está gramaticalmente certo e natural (outra forma correta também vale).
- "quase": dá para entender, mas tem erro de gramática, palavra errada ou soa estranho.
- "errou": não passa a ideia ou está muito errado.
- "natural": a versão natural mais próxima do que ELE disse (aproveite as palavras dele quando der). ${ENGLISH_RULE}
- "pontos": no máximo 2 correções curtas em português (ex.: "depois de 'should have' vem particípio: asked"). Vazio se "ok".
- "tipo": o tipo do erro principal (vazio se "ok"), um destes: ${ERR_IDS}.
- "som": a pronúncia real da frase "natural".
${SOUND_RULE}
${spoken ? HEARD_RULE : ''}
Responda só JSON: {"veredito":"ok|quase|errou","natural":"...","pontos":["..."],"tipo":"","som":${SOUND_JSON}${spoken ? ',"ouvido":[]' : ''}}`
}

export function recallPrompt(pt: string, expected: string, answer: string, spoken = false): string {
  return `Um brasileiro está revisando uma frase em inglês. Diga se o que ele disse passa a mesma ideia de forma correta (outra forma natural também vale; ignore pontuação e erros de ditado por voz).
Português: "${pt}"
Forma guardada: "${expected}"
O que ele disse: "${answer}"
${spoken ? HEARD_RULE : ''}
"tipo": o tipo do erro (vazio se ok), um destes: ${ERR_IDS}.
"certa": se não for ok, a frase DELE consertada com o mínimo de mudanças (mantém as palavras e a ordem que ele usou quando estiverem certas; só volta à forma guardada se a dele não tiver salvação).
Responda só JSON: {"veredito":"ok|quase|errou","ponto":"1 correção curta em português, ou vazio","tipo":"","certa":""${spoken ? ',"ouvido":[]' : ''}}`
}

export function bridgePrompt(pt: string, level: number): string {
  return `Um brasileiro (nível ${cefrOf(level)}) quer dizer isto em inglês: "${pt}"
Dê 3 formas: "simples" (fácil de lembrar, do nível dele), "natural" (como um americano diria numa conversa) e "formal" (trabalho, e-mail).
${ENGLISH_RULE}
"pedacos": até 3 pedaços reutilizáveis da forma natural (expressões, phrasal verbs, estruturas) com o sentido em português.
"som": a pronúncia real da forma "natural".
${SOUND_RULE}
Responda só JSON: {"simples":"...","natural":"...","formal":"...","pedacos":[{"en":"...","pt":"..."}],"som":${SOUND_JSON}}`
}

export function speakPrompt(theme: string, transcript: string, level: number, seconds: number, typed: boolean): string {
  return `Um brasileiro (nível atual ${cefrOf(level)}) ${typed ? 'escreveu' : 'falou'} em inglês por ${Math.round(seconds)} segundos sobre: "${theme}".
${typed ? 'Texto' : 'Transcrição do ditado (pode ter erros de reconhecimento de voz; ignore pontuação)'}:
"""${transcript.slice(0, 4000)}"""
Você é a Mendi, professora direta e animada. Devolva:
- "corrigido": o mesmo conteúdo reescrito em inglês natural e correto, mantendo as ideias dele (sem inventar coisas novas). ${ENGLISH_RULE}
- "erros": até 3 erros mais importantes: {"de":"o que ele disse","para":"como fica","porque":"motivo curto em português","tipo":"um destes: ${ERR_IDS}"}.
- "frases": 3 frases úteis que fariam a fala dele soar mais natural ou que ele claramente quis dizer e não soube: {"pt":"em português","en":"em inglês","fala":"como soa, no mesmo jeito do som"}.
- "nivel": o nível CEFR que essa fala mostra (A1, A2, B1, B2 ou C1).
- "comentario": 1 frase curta em português sobre o ponto mais forte ou o que treinar.
- "som": a pronúncia real do texto "corrigido" inteiro.
${SOUND_RULE}
${typed ? '' : HEARD_RULE.replace('o texto acima', 'a transcrição')}
Responda só JSON: {"corrigido":"...","erros":[...],"frases":[...],"nivel":"B1","comentario":"...","som":${SOUND_JSON}${typed ? '' : ',"ouvido":[]'}}`
}

export function placementPrompt(items: { pt: string; answer: string }[], speech: string, typed: boolean): string {
  return `Avalie o nível de inglês de um brasileiro. Seja justo e criterioso.
Parte 1, traduções (ele viu o português e escreveu ou falou em inglês; ignore pontuação e erros de ditado):
${items.map((it, i) => `${i + 1}. PT: "${it.pt}" | Ele: "${it.answer || '(não respondeu)'}"`).join('\n')}
Para cada uma, nota 0 (não passa a ideia), 1 (passa com erros) ou 2 (correta e natural), e a forma natural.
Parte 2, ${typed ? 'texto escrito' : 'fala de 1 minuto'} sobre ele mesmo:
"""${speech.slice(0, 3000) || '(nada)'}"""
Diga o nível CEFR mostrado (A1, A2, B1, B2 ou C1) olhando vocabulário, gramática e fluidez.
${ENGLISH_RULE}
Responda só JSON: {"traducoes":[{"nota":0,"natural":"..."}],"fala":{"nivel":"A2","corrigido":"a fala reescrita em inglês natural"}}`
}

/** O que ele fez no Código e no Banco (para as frases de trabalho falarem da vida real dele). */
export function workLine(work: string[]): string {
  return work.length ? `Coisas que ele fez nos últimos dias no curso de programação (use nas frases de trabalho quando couber): ${work.slice(0, 6).join('; ')}.` : ''
}

const ERRO_JSON = '{"de":"o que ele disse","para":"como fica","porque":"motivo curto em português","tipo":"..."}'
const FRASE_JSON = '{"pt":"em português","en":"em inglês","fala":"como soa, no mesmo jeito do som"}'

/** Escuta: frases faladas que soam diferente da escrita. */
export function listenPrompt(level: number, n: number, themes: string[], work: string[] = []): string {
  const c = cefrOf(level)
  return `Crie ${n} frases em inglês americano para um brasileiro (nível ${c}: ${LEVEL_HINT[c]}) treinar OUVIR inglês falado de verdade.
Sobre: ${themes.join('; ')}. ${workLine(work)}
Frases do dia a dia, de 5 a 12 palavras, com o que mais confunde quem ouve: reduções (gonna, wanna, kinda), palavras emendadas, t que vira r, palavras pequenas fracas (to, for, of, and, can).
${ENGLISH_RULE}
"pt" é a tradução natural. "som" é a pronúncia real.
${SOUND_RULE}
Responda só JSON: {"frases":[{"en":"...","pt":"...","som":${SOUND_JSON}}]}`
}

/** Pedaços prontos: uma frase em português que pede cada pedaço. */
export function chunkPrompt(chunks: { id: string; en: string; pt: string }[], level: number, work: string[] = []): string {
  const c = cefrOf(level)
  return `Um brasileiro (nível ${c}) está aprendendo estes pedaços prontos do inglês:
${chunks.map((k) => `- ${k.id}: "${k.en}" (${k.pt})`).join('\n')}
Para cada um, crie uma frase curta em português do Brasil, do jeito que ele falaria no dia a dia (estudo, programação, vida), que em inglês natural PRECISA desse pedaço. ${workLine(work)}
${ENGLISH_RULE}
"en": a frase em inglês usando o pedaço. "alts": outras formas corretas que também usam o pedaço. "som": pronúncia real de "en".
${SOUND_RULE}
Responda só JSON, na mesma ordem: {"frases":[{"id":"...","pt":"...","en":"...","alts":["..."],"som":${SOUND_JSON}}]}`
}

/** Treino de um tipo de erro que ele anda cometendo. */
export function errorDrillPrompt(level: number, label: string, examples: { de: string; para: string }[], n: number): string {
  const c = cefrOf(level)
  return `Um brasileiro (nível ${c}: ${LEVEL_HINT[c]}) anda errando isto em inglês: ${label}.
Erros dele desta semana:
${examples.slice(0, 5).map((e) => `- disse "${e.de}" → certo: "${e.para}"`).join('\n')}
Crie ${n} frases em português do Brasil (dia a dia, estudo, programação) que obrigam a acertar exatamente esse ponto em inglês. Varie as frases.
${ENGLISH_RULE}
"dica": a regra em uma linha. "som": pronúncia real de "en".
${SOUND_RULE}
Responda só JSON: {"frases":[{"pt":"...","en":"...","alts":["..."],"dica":"...","som":${SOUND_JSON}}]}`
}

export interface Turn {
  who: 'mendi' | 'eu'
  text: string
}
const dialog = (h: Turn[]) => h.map((t) => `${t.who === 'mendi' ? 'VOCÊ (personagem)' : 'ELE'}: ${t.text}`).join('\n')

/** A próxima fala da personagem. */
export function sceneTurnPrompt(scene: Scene, level: number, history: Turn[], last: boolean): string {
  const c = cefrOf(level)
  return `Você é ${scene.role}, numa conversa falada em inglês americano com um brasileiro (nível ${c}: ${LEVEL_HINT[c]}). O objetivo dele: ${scene.goal}.
Fique no papel. Fale curto (1 ou 2 frases, como numa conversa real), no nível dele, natural, sem corrigir os erros dele (só reaproveite a forma certa na sua fala quando couber). Faça uma pergunta ou dê um gancho para ele responder.
${history.length ? `Conversa até agora:\n${dialog(history)}` : 'Comece a conversa (você fala primeiro).'}
${last ? 'Esta é sua ÚLTIMA fala: feche a cena de um jeito natural (sem pergunta) e "fim": true.' : ''}
"pt": tradução da sua fala. "dica": uma resposta curta que ELE poderia dar agora, em inglês do nível dele.
Responda só JSON: {"fala":"...","pt":"...","dica":"...","fim":false}`
}

/** Correção da conversa no fim. */
export function sceneFeedbackPrompt(scene: Scene, level: number, history: Turn[], spoken: boolean): string {
  return `Um brasileiro (nível ${cefrOf(level)}) fez uma conversa encenada em inglês. Cena: ${scene.title} (objetivo dele: ${scene.goal}).
${spoken ? 'As falas dele vieram de ditado por voz (ignore pontuação e erros de reconhecimento).' : ''}
${dialog(history)}
Você é a Mendi, professora direta e animada. Avalie SÓ as falas dele:
- "nota": 0 a 10 (comunicou? cumpriu o objetivo? gramática e naturalidade).
- "comentario": 1 frase curta em português.
- "erros": até 3 erros mais importantes: ${ERRO_JSON}. "tipo" é um destes: ${ERR_IDS}.
- "frases": 3 frases que deixariam as falas dele mais naturais nessa situação: ${FRASE_JSON}.
- "nivel": o nível CEFR que ele mostrou (A1, A2, B1, B2 ou C1).
${SOUND_RULE.split('\n')[1] ?? ''}
${spoken ? HEARD_RULE.replace('o texto acima', 'o que está nas falas dele') : ''}
Responda só JSON: {"nota":7,"comentario":"...","erros":[...],"frases":[...],"nivel":"B1"${spoken ? ',"ouvido":[]' : ''}}`
}

/** Conte de novo: a história. */
export function storyPrompt(level: number, theme: string): string {
  const c = cefrOf(level)
  return `Escreva uma história curta em inglês americano para um brasileiro (nível ${c}: ${LEVEL_HINT[c]}) ler, ouvir e depois recontar falando.
Assunto: ${theme}. Com começo, problema e final, de 70 a 120 palavras, nomes e detalhes concretos (fácil de lembrar), sem diálogos longos.
${ENGLISH_RULE}
"ideias": as 5 ideias principais, em português curto, na ordem da história.
Responda só JSON: {"titulo":"...","texto":"...","ideias":["...","...","...","...","..."]}`
}

/** Conte de novo: a correção. */
export function retellPrompt(story: string, ideas: string[], transcript: string, level: number, seconds: number, typed: boolean): string {
  return `Um brasileiro (nível ${cefrOf(level)}) leu esta história e depois ${typed ? 'escreveu' : 'recontou falando'} com as palavras dele em ${Math.round(seconds)} segundos.
História: """${story}"""
Ideias principais: ${ideas.map((x, i) => `${i + 1}. ${x}`).join(' ')}
${typed ? 'O que ele escreveu' : 'Transcrição do ditado (pode ter erros de reconhecimento; ignore pontuação)'}: """${transcript.slice(0, 3000)}"""
Você é a Mendi, professora direta e animada. Devolva:
- "ideias": para cada ideia principal, true se ele contou (com as palavras dele vale), senão false.
- "nota": 0 a 10 (ideias, gramática, fluidez; copiar a história palavra por palavra não ganha mais).
- "corrigido": o reconto DELE reescrito em inglês natural e correto, sem acrescentar ideias. ${ENGLISH_RULE}
- "erros": até 3: ${ERRO_JSON}. "tipo" é um destes: ${ERR_IDS}.
- "frases": 3 frases da história ou do reconto que valem guardar: ${FRASE_JSON}.
- "comentario": 1 frase curta em português.
${typed ? '' : HEARD_RULE.replace('o texto acima', 'a transcrição')}
${SOUND_RULE.split('\n')[1] ?? ''}
Responda só JSON: {"ideias":[true,false],"nota":7,"corrigido":"...","erros":[...],"frases":[...],"comentario":"..."${typed ? '' : ',"ouvido":[]'}}`
}

/** Assuntos das histórias. */
export const STORY_THEMES = {
  vida: ['uma viagem que deu errado no começo', 'um dia de chuva na cidade', 'um encontro inesperado num café', 'um cachorro perdido no parque', 'o primeiro dia numa cidade nova', 'uma festa surpresa', 'um jogo decisivo', 'uma receita que queimou'],
  trabalho: ['um bug que derrubou o site numa sexta', 'o primeiro dia de um estagiário numa empresa de tecnologia', 'uma entrevista de emprego por vídeo', 'um hackathon de fim de semana', 'um banco de dados apagado por engano', 'uma reunião com um cliente difícil', 'um projeto entregue em cima do prazo'],
}
export function storyTheme(foco: Foco, seed: number): string {
  const list = foco === 'vida' ? STORY_THEMES.vida : foco === 'trabalho' ? STORY_THEMES.trabalho : [...STORY_THEMES.vida, ...STORY_THEMES.trabalho]
  return list[Math.abs(Math.floor(seed)) % list.length]
}

/* ---------------- Inglês de fora ---------------- */

export const OUTSIDE = [
  { id: 'serie', label: 'Série ou filme' },
  { id: 'video', label: 'Vídeo' },
  { id: 'podcast', label: 'Podcast' },
  { id: 'jogo', label: 'Jogo' },
  { id: 'conversa', label: 'Conversa' },
  { id: 'leitura', label: 'Leitura' },
] as const
export type OutsideKind = (typeof OUTSIDE)[number]['id']


/* =====================================================================
 * v120: portas com memória, retrato do mês, palavras que você usa,
 * histórias em série, explicar código, escuta com vozes, chefão, cidade.
 * ===================================================================== */

const dayDiff = (from: string, to: string) => Math.round((fromISODate(to).getTime() - fromISODate(from).getTime()) / 86400000)

/* ---------------- Portas dos treinos (memória) ---------------- */

export type DoorId = 'jogos' | 'base' | 'fala' | 'conversa' | 'reconto' | 'eco' | 'sons' | 'escuta' | 'pedacos' | 'ponte' | 'retrato' | 'codigo' | 'aula'
/** Última vez numa porta: dia, nota de 0 a 1 e quantas vezes já fez. */
export interface DoorMark {
  d: string
  s: number
  n: number
}
/** Dias sem abrir para a porta mostrar "há N dias". */
export const DOOR_STALE = 5
export const starsOf = (s: number) => (s >= 0.85 ? 3 : s >= 0.6 ? 2 : s > 0 ? 1 : 0)
export function markDoorIn(all: Record<string, DoorMark>, id: DoorId, score: number, today: string): Record<string, DoorMark> {
  const cur = all[id]
  return { ...all, [id]: { d: today, s: Math.max(0, Math.min(1, Math.round(score * 100) / 100)), n: (cur?.n ?? 0) + 1 } }
}
/** Dias desde a última vez (null = nunca). */
export const doorAge = (m: DoorMark | undefined, today: string) => (m ? Math.max(0, dayDiff(m.d, today)) : null)

/* ---------------- Retrato do mês: você contra você de 30 dias atrás ---------------- */

/** Sempre o mesmo tema, para dar para comparar mês a mês. */
export const PORTRAIT_THEME = 'Fale sobre você: quem você é, o que estuda, como é sua rotina e o que quer para o futuro.'
export const PORTRAIT_DAYS = 28
export const PORTRAIT_CAP = 24
export interface Portrait {
  d: string
  seconds: number
  typed: boolean
  words: number
  /** Palavras diferentes. */
  unique: number
  wpm: number | null
  stuck: number
  errs: number
  level: number | null
  text: string
}
/** Dias até poder gravar o próximo (0 = já pode). */
export function portraitIn(list: Portrait[], today: string): number {
  const last = list[0]
  return last ? Math.max(0, PORTRAIT_DAYS - dayDiff(last.d, today)) : 0
}
export function makePortrait(p: { text: string; seconds: number; stuck: number; typed: boolean; errs: number; level: number | null }, today: string): Portrait {
  const words = countWords(p.text)
  return { d: today, seconds: Math.round(p.seconds), typed: p.typed, words, unique: uniqueWords(p.text), wpm: p.typed || p.seconds < 20 ? null : Math.round((words / p.seconds) * 60), stuck: p.stuck, errs: p.errs, level: p.level, text: p.text.slice(0, 1500) }
}
export interface PortraitRow {
  label: string
  now: number | null
  before: number | null
  /** true = melhorou, false = piorou, null = igual ou sem comparação. */
  better: boolean | null
}
export function comparePortraits(now: Portrait, before?: Portrait): PortraitRow[] {
  const perMin = (x: Portrait) => (x.seconds >= 20 ? Math.round((x.stuck / (x.seconds / 60)) * 10) / 10 : null)
  const row = (label: string, a: number | null, b: number | null, lower = false): PortraitRow => ({ label, now: a, before: b, better: a === null || b === null || a === b ? null : lower ? a < b : a > b })
  return [
    row('Palavras por minuto', now.wpm, before?.wpm ?? null),
    row('Palavras diferentes', now.unique, before?.unique ?? null),
    row('Travadas por minuto', perMin(now), before ? perMin(before) : null, true),
    row('Erros', now.errs, before?.errs ?? null, true),
  ]
}

/* ---------------- Palavras que você já usa ---------------- */

export const WORDS_CAP = 6000
const WORD_RE = /[a-z]+(?:'[a-z]+)?/g
export function wordsOf(text: string): string[] {
  return (text.toLowerCase().replace(/[’‘]/g, "'").match(WORD_RE) ?? []).filter((w) => w.length > 1 || w === 'i' || w === 'a')
}
export const uniqueWords = (text: string) => new Set(wordsOf(text)).size

/** Palavras básicas demais (quando repetem muito, a Mendi sugere outras). */
export interface Upgrade {
  w: string
  alt: string[]
}
export const UPGRADES: Upgrade[] = [
  { w: 'very good', alt: ['great', 'awesome', 'solid'] },
  { w: 'very bad', alt: ['terrible', 'awful'] },
  { w: 'very big', alt: ['huge', 'massive'] },
  { w: 'very small', alt: ['tiny'] },
  { w: 'very tired', alt: ['exhausted', 'beat'] },
  { w: 'very happy', alt: ['thrilled', 'stoked'] },
  { w: 'very important', alt: ['crucial', 'key'] },
  { w: 'very difficult', alt: ['really tough', 'challenging'] },
  { w: 'very easy', alt: ['super simple', 'a piece of cake'] },
  { w: 'very interesting', alt: ['fascinating'] },
  { w: 'very fast', alt: ['super quick'] },
  { w: 'very hungry', alt: ['starving'] },
  { w: 'very cold', alt: ['freezing'] },
  { w: 'very hot', alt: ['scorching (tempo)', 'spicy (comida)'] },
  { w: 'a lot of', alt: ['plenty of', 'tons of'] },
  { w: 'i think', alt: ["I'd say", 'I feel like', 'in my view'] },
  { w: 'thing', alt: ['the issue', 'the point', 'o nome certo da coisa'] },
  { w: 'nice', alt: ['cool', 'pleasant', 'great'] },
  { w: 'good', alt: ['great', 'solid', 'decent'] },
  { w: 'bad', alt: ['poor', 'rough'] },
  { w: 'problem', alt: ['issue', 'bug (no código)'] },
  { w: 'start', alt: ['kick off', 'get started'] },
  { w: 'finish', alt: ['wrap up', 'get done'] },
  { w: 'understand', alt: ['get it', 'follow', 'see what you mean'] },
]
const upgradeKey = (w: string) => `~${w}`
const countPhrase = (text: string, w: string) => {
  const hay = ` ${wordsOf(text).join(' ')} `
  let n = 0
  let i = hay.indexOf(` ${w} `)
  while (i >= 0) {
    n++
    i = hay.indexOf(` ${w} `, i + 1)
  }
  return n
}
/** Soma as palavras de uma fala dele no mapa (palavra → vezes). Devolve as novas. */
export function addWords(map: Record<string, number>, text: string): { map: Record<string, number>; fresh: string[] } {
  const out = { ...map }
  const fresh: string[] = []
  for (const w of wordsOf(text)) {
    if (!out[w]) {
      if (Object.keys(out).length >= WORDS_CAP) continue
      fresh.push(w)
    }
    out[w] = (out[w] ?? 0) + 1
  }
  for (const u of UPGRADES)
    if (u.w.includes(' ')) {
      const n = countPhrase(text, u.w)
      if (n) out[upgradeKey(u.w)] = (out[upgradeKey(u.w)] ?? 0) + n
    }
  return { map: out, fresh: [...new Set(fresh)] }
}
export const vocabSize = (map: Record<string, number>) => Object.keys(map).filter((k) => !k.startsWith('~')).length
const STOP = new Set('i a an the and or but to of in on at for with is are was were be been am it its it\'s this that these those my me you your we our they them he she his her do does did not no yes so just very really have has had will would can could i\'m don\'t there here what when where who how because about from as if then than like get got go going'.split(' '))
/** Palavras de conteúdo que você mais usa. */
export const topWords = (map: Record<string, number>, n = 8) =>
  Object.entries(map)
    .filter(([w]) => !w.startsWith('~') && !STOP.has(w) && w.length > 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
/** Palavras básicas que você repete demais, com o que usar no lugar. */
export function overused(map: Record<string, number>, min = 4): { up: Upgrade; n: number }[] {
  // "good" sozinho não conta as vezes que já entrou em "very good"
  const inPhrases = (w: string) => UPGRADES.filter((u) => u.w.includes(' ') && u.w.split(' ').includes(w)).reduce((a, u) => a + (map[upgradeKey(u.w)] ?? 0), 0)
  return UPGRADES.map((up) => ({ up, n: up.w.includes(' ') ? (map[upgradeKey(up.w)] ?? 0) : Math.max(0, (map[up.w] ?? 0) - inPhrases(up.w)) }))
    .filter((x) => x.n >= min)
    .sort((a, b) => b.n - a.n)
}

/* ---------------- Histórias em série ---------------- */

export interface SeriesDef {
  id: 'ana' | 'leo'
  title: string
  /** Personagens fixos (para a IA manter a história). */
  bible: string
}
export const SERIES: SeriesDef[] = [
  {
    id: 'ana',
    title: 'Ana na startup',
    bible: 'Ana, 24, desenvolvedora júnior brasileira recém-contratada numa startup de entregas em Austin, Texas. Colegas: Mike (tech lead calmo, viciado em café), Priya (designer sincera e engraçada) e Tom (estagiário atrapalhado, mas gente boa). Ana divide apartamento com a Jess, que trabalha num hospital.',
  },
  {
    id: 'leo',
    title: 'Leo em Chicago',
    bible: 'Leo, 22, brasileiro fazendo intercâmbio em Chicago. Mora com a família Miller (Karen, Dave e a filha Lily, de 9 anos, que corrige o inglês dele). Trabalha meio período na pizzaria do Sal e está tentando fazer amigos e se virar no frio.',
  },
]
export const seriesFor = (foco: Foco): SeriesDef => (foco === 'vida' ? SERIES[1] : SERIES[0])
export interface Chapter {
  n: number
  d: string
  titulo: string
  /** Resumo em português (vai para o próximo capítulo). */
  resumo: string
  nota?: number
}
/** Capítulo novo toda semana (segunda). */
export function chapterStatus(chs: Chapter[], today: string): { next: number; open: boolean; inDays: number } {
  const last = chs[chs.length - 1]
  const open = !last || weekIdOf(fromISODate(last.d)) < weekIdOf(fromISODate(today))
  const monday = weekIdOf(fromISODate(today))
  return { next: (last?.n ?? 0) + 1, open, inDays: open ? 0 : 7 - dayDiff(monday, today) }
}
export function chapterPrompt(series: SeriesDef, n: number, prev: Chapter[], level: number): string {
  const c = cefrOf(level)
  const before = prev.slice(-6)
  return `Você escreve uma série de histórias curtas em inglês americano para um brasileiro (nível ${c}: ${LEVEL_HINT[c]}) ler, ouvir e recontar falando. Série: "${series.title}".
Personagens fixos: ${series.bible}
${before.length ? `Capítulos anteriores (resumo):\n${before.map((ch) => `${ch.n}. ${ch.titulo}: ${ch.resumo}`).join('\n')}` : 'Este é o capítulo 1: apresente a personagem principal e a situação.'}
Escreva o CAPÍTULO ${n}: continua a história, com um problema novo e um final que dá vontade de ler o próximo. De 80 a 130 palavras, detalhes concretos, sem diálogos longos. Mantenha nomes e fatos dos capítulos anteriores.
${ENGLISH_RULE}
"ideias": as 5 ideias principais, em português curto, na ordem. "resumo": 1 frase em português com o que aconteceu (para o próximo capítulo).
Responda só JSON: {"titulo":"...","texto":"...","ideias":["...","...","...","...","..."],"resumo":"..."}`
}

/* ---------------- Explique seu código em inglês ---------------- */

export const CODE_SECONDS = 90
export function explainCodePrompt(task: { title: string; statement: string; code: string; lang: string }, transcript: string, level: number, seconds: number, typed: boolean): string {
  return `Um brasileiro (nível de inglês ${cefrOf(level)}) é estudante de programação e está treinando entrevista técnica em inglês. Ele resolveu este desafio e ${typed ? 'escreveu' : 'explicou falando'} em inglês, em ${Math.round(seconds)} segundos, o que o código faz e por quê.
Desafio: ${task.title}. ${task.statement.slice(0, 600)}
Código dele (${task.lang}):
"""${task.code.slice(0, 2500)}"""
${typed ? 'O que ele escreveu' : 'Transcrição do ditado (pode ter erros de reconhecimento; ignore pontuação)'}: """${transcript.slice(0, 3000)}"""
Você é a Mendi, professora direta e animada, que também é dev sênior. Devolva:
- "nota": 0 a 10 do INGLÊS (clareza, gramática, vocabulário técnico).
- "tecnica": 0 a 10 da EXPLICAÇÃO técnica (explicou a ideia, os passos, o porquê, complexidade ou casos de borda; não precisa citar tudo).
- "tecnico": 1 frase curta em português sobre o que faltou ou foi bem na parte técnica.
- "corrigido": a explicação DELE reescrita em inglês natural de dev, sem inventar ideias novas. ${ENGLISH_RULE}
- "erros": até 3: ${ERRO_JSON}. "tipo" é um destes: ${ERR_IDS}.
- "frases": 3 frases ou termos de dev em inglês que deixariam a explicação dele mais profissional (ex.: "it loops through the list", "edge case", "returns early"): ${FRASE_JSON}.
- "nivel": o nível CEFR mostrado (A1, A2, B1, B2 ou C1).
- "comentario": 1 frase curta em português.
${typed ? '' : HEARD_RULE.replace('o texto acima', 'a transcrição')}
${SOUND_RULE.split('\n')[1] ?? ''}
Responda só JSON: {"nota":7,"tecnica":7,"tecnico":"...","corrigido":"...","erros":[...],"frases":[...],"nivel":"B1","comentario":"..."${typed ? '' : ',"ouvido":[]'}}`
}

/* ---------------- Escuta com vozes e velocidade ---------------- */

export const LISTEN_VOICES: Voice[] = ['buttery', 'airy', 'glassy', 'rounded']
export const VOICE_NAME: Record<Voice, string> = { buttery: 'Voz 1', airy: 'Voz 2', glassy: 'Voz 3', rounded: 'Voz 4' }
/** Velocidade "nativo" (a fala real costuma ser mais rápida que a dos cursos). */
export const NATIVE_RATE = 1.2

/* ---------------- Chefão de domingo: rodada de inglês ---------------- */

export const BOSS_EN_MAX = 3
/** Questões de múltipla escolha feitas dos erros de inglês da semana. */
export function bossEnglishPrompt(errors: { de: string; para: string; t: string }[], level: number, n: number): string {
  return `Um brasileiro (nível de inglês ${cefrOf(level)}) cometeu estes erros em inglês nesta semana:
${errors.slice(0, 8).map((e) => `- disse "${e.de}" → certo: "${e.para}"`).join('\n')}
Crie ${n} questões de múltipla escolha, em português, que cobram exatamente esses pontos. Ex.: "Como se diz 'ontem eu consertei o bug'?" ou "Qual frase está certa?". 4 alternativas em inglês, só uma certa, e uma das erradas deve ser o erro que ele cometeu. Varie a posição da certa.
${ENGLISH_RULE}
"explicacao": a regra em 1 frase em português.
Responda só JSON: {"questoes":[{"enunciado":"...","alternativas":["...","...","...","..."],"correta":0,"explicacao":"..."}]}`
}
export interface BossEnQ {
  enunciado: string
  alternativas: string[]
  correta: number
  explicacao: string
}
export function parseBossEnglish(x: unknown, n: number): BossEnQ[] {
  const list = Array.isArray((x as { questoes?: unknown })?.questoes) ? (x as { questoes: unknown[] }).questoes : []
  return list
    .map((q) => {
      const o = (q ?? {}) as Record<string, unknown>
      const alts = Array.isArray(o.alternativas) ? o.alternativas.map((a) => String(a ?? '').trim()).filter(Boolean) : []
      const c = Number(o.correta)
      return { enunciado: String(o.enunciado ?? '').trim(), alternativas: alts.slice(0, 4), correta: c, explicacao: String(o.explicacao ?? '').trim() }
    })
    .filter((q) => q.enunciado && q.alternativas.length === 4 && Number.isInteger(q.correta) && q.correta >= 0 && q.correta < 4)
    .slice(0, n)
    .map((q) => {
      const r = shuffleAlts({ alternativas: q.alternativas, correta: q.correta, resolucao: q.explicacao })
      return { ...q, alternativas: r.alternativas, correta: r.correta ?? q.correta, explicacao: r.resolucao ?? q.explicacao }
    })
}

/* ---------------- Cidade que acende (faixa do topo) ---------------- */

/** Prédios: 3 + nível (A1 = 4 … C1 = 8). Janelas acesas: 1 por hora de inglês. */
export const cityTowers = (level: number) => Math.min(8, Math.max(4, 3 + Math.floor(level)))
export const cityLit = (hours: number) => Math.max(0, Math.floor(hours))

/* ---------------- Modo imersão ---------------- */

/** A partir do B1 a Mendi pode falar em inglês no site. */
export const IMMERSION_LEVEL = 3

/* ---------------- Base da gramática (to be, presente, passado…) ---------------- */

/** Um ponto de gramática básica: regra curta, exemplos e o tipo de erro que ele corrige. */
export interface GrammarPoint {
  id: string
  title: string
  rule: string
  ex: [string, string][]
  /** Tipo de erro (ERR_TIPOS) que mostra que ele precisa disso. */
  err: ErrTipo
  /** Nível em que começa a aparecer e a partir do qual só volta se ele errar. */
  min: number
  max: number
}

export const GRAMMAR: GrammarPoint[] = [
  { id: 'be', title: 'Verbo to be (presente)', rule: "I am · you/we/they are · he/she/it is. Negativa: isn't / aren't. Pergunta: o verbo vem antes (Are you…? Is it…?).", ex: [['She is tired.', 'Ela está cansada.'], ['Are you ready?', 'Você está pronto?'], ["They aren't here.", 'Eles não estão aqui.']], err: 'concordancia', min: 1, max: 3.5 },
  { id: 'be-past', title: 'To be no passado', rule: 'was com I, he, she, it · were com you, we, they. Negativa: wasn\'t / weren\'t.', ex: [['I was at home.', 'Eu estava em casa.'], ['They were late.', 'Eles estavam atrasados.'], ['Was it hard?', 'Foi difícil?']], err: 'tempo', min: 1, max: 4 },
  { id: 'pres-s', title: 'Presente com he/she/it', rule: 'Com he, she, it o verbo ganha -s: he works, she likes, it goes, he has. Com I, you, we, they não muda.', ex: [['He works from home.', 'Ele trabalha de casa.'], ['My code runs fast.', 'Meu código roda rápido.'], ['She has two dogs.', 'Ela tem dois cachorros.']], err: 'concordancia', min: 1, max: 4.5 },
  { id: 'do-does', title: 'Pergunta e negativa no presente', rule: "Do (I/you/we/they) e does (he/she/it) + verbo SEM -s. Negativa: don't / doesn't + verbo normal.", ex: [['Do you like coffee?', 'Você gosta de café?'], ["She doesn't work here.", 'Ela não trabalha aqui.'], ['Does it make sense?', 'Faz sentido?']], err: 'pergunta', min: 1, max: 4.5 },
  { id: 'past-ed', title: 'Passado regular (-ed)', rule: 'Ação terminada: verbo + -ed (worked, studied, finished, fixed). Vale igual para todas as pessoas.', ex: [['I finished the report yesterday.', 'Eu terminei o relatório ontem.'], ['We talked for an hour.', 'A gente conversou por uma hora.'], ['She fixed the bug.', 'Ela consertou o bug.']], err: 'tempo', min: 1, max: 4.5 },
  { id: 'past-irr', title: 'Passado irregular', rule: 'Os mais usados: go → went, have → had, make → made, get → got, see → saw, say → said, take → took, find → found, write → wrote.', ex: [['I went to the gym.', 'Eu fui pra academia.'], ['He got a new job.', 'Ele conseguiu um emprego novo.'], ['We had a meeting.', 'A gente teve uma reunião.']], err: 'tempo', min: 1, max: 5 },
  { id: 'did', title: 'Pergunta e negativa no passado', rule: "Did + verbo NORMAL (sem -ed). didn't went ✗ → didn't go ✓. Did you see…? ✓", ex: [['Did you see the message?', 'Você viu a mensagem?'], ["I didn't go to class.", 'Eu não fui pra aula.'], ['What did she say?', 'O que ela disse?']], err: 'tempo', min: 1, max: 5 },
  { id: 'cont', title: 'Agora mesmo (-ing)', rule: 'Acontecendo agora: am/is/are + verbo-ing. I\'m working on it. Não use para gostar/saber/querer (I know ✓, I\'m knowing ✗). Exceções com outro sentido: I\'m thinking about it (pensando), I\'m loving it (curtindo muito).', ex: [["I'm studying right now.", 'Tô estudando agora.'], ['What are you doing?', 'O que você tá fazendo?'], ["It's not working.", 'Não tá funcionando.']], err: 'tempo', min: 1, max: 4 },
  { id: 'future', title: 'Futuro (going to / will)', rule: "going to = plano já decidido (I'm going to travel) ou previsão pelo que você vê (Look at those clouds, it's going to rain). will = decisão na hora, promessa ou opinião sobre o futuro (I'll call you · I think it'll be fine).", ex: [["I'm going to study tonight.", 'Vou estudar hoje à noite.'], ["I'll send it later.", 'Eu mando depois.'], ['Is it going to rain?', 'Vai chover?']], err: 'tempo', min: 1.5, max: 5 },
  { id: 'there', title: 'There is / there are (tem, existe)', rule: '"Tem" no sentido de existir é there is (1) / there are (vários), não have. There was / there were no passado.', ex: [['There is a bug in the code.', 'Tem um bug no código.'], ['There are two problems.', 'Tem dois problemas.'], ['Is there a bathroom here?', 'Tem banheiro aqui?']], err: 'sujeito', min: 1, max: 4.5 },
  { id: 'it', title: 'Sujeito sempre presente (it)', rule: 'Em inglês a frase sempre tem sujeito: "É importante" = It\'s important. "Tá chovendo" = It\'s raining.', ex: [["It's important.", 'É importante.'], ["It's late.", 'Tá tarde.'], ["It doesn't matter.", 'Não importa.']], err: 'sujeito', min: 1, max: 4.5 },
  { id: 'have', title: 'have / has (ter)', rule: 'I/you/we/they have · he/she/it has. Pergunta: Do you have…? Does she have…? (aí volta para have).', ex: [['She has a car.', 'Ela tem um carro.'], ['Do you have time?', 'Você tem tempo?'], ["He doesn't have a laptop.", 'Ele não tem notebook.']], err: 'concordancia', min: 1, max: 4 },
  { id: 'can', title: 'can / could', rule: "can + verbo normal = consegue/pode (I can help). could = podia, ou pedido educado (Could you…?). Negativa: can't.", ex: [['Can you help me?', 'Você pode me ajudar?'], ["I can't hear you.", 'Não tô te ouvindo.'], ['Could you send me the file?', 'Você poderia me mandar o arquivo?']], err: 'outro', min: 1, max: 4 },
  { id: 'artigos', title: 'a / an / the', rule: 'a/an = um qualquer (an antes de som de vogal). the = aquele específico. Falando em geral, sem artigo: I like coffee. Profissão leva a: I\'m a developer.', ex: [["I'm a developer.", 'Sou desenvolvedor.'], ['The meeting is at 3.', 'A reunião é às 3.'], ['I love music.', 'Eu amo música.']], err: 'artigo', min: 1, max: 5 },
  { id: 'prep-tempo', title: 'in / on / at (tempo)', rule: 'at + hora (at 3 pm) · on + dia (on Monday, on May 5th) · in + mês, ano, período (in December, in 2025, in the morning). Exceções: at night, at noon, on the weekend (americano).', ex: [['The class is on Monday.', 'A aula é na segunda.'], ['I wake up at 7.', 'Eu acordo às 7.'], ['She was born in 2001.', 'Ela nasceu em 2001.']], err: 'preposicao', min: 1, max: 5 },
  { id: 'comp', title: 'Comparar (bigger, more…)', rule: 'Palavra curta: -er (bigger, faster). 2 sílabas terminando em -y: -ier (easy → easier, busy → busier). Longa: more (more important). the -est / the most para o maior. Irregulares: good → better → the best, bad → worse → the worst.', ex: [['This query is faster.', 'Essa consulta é mais rápida.'], ['Python is easier than C.', 'Python é mais fácil que C.'], ["It's the best option.", 'É a melhor opção.']], err: 'outro', min: 1.5, max: 5 },
  { id: 'perfect', title: 'Present perfect (have done)', rule: 'have/has + particípio para algo sem hora dita ou que vem até agora: I\'ve finished. Have you ever…? Com hora dita, use o passado: I finished it yesterday. No inglês americano o passado com already/yet também é normal: I already finished · Did you eat yet?', ex: [["I've already finished.", 'Já terminei.'], ['Have you ever been to the US?', 'Você já foi pros EUA?'], ["She hasn't replied yet.", 'Ela ainda não respondeu.']], err: 'tempo', min: 2.5, max: 6 },
  { id: 'for-since', title: 'for / since / ago', rule: 'for + duração (for 2 years) · since + ponto de partida (since 2020) · ago = atrás (2 years ago). "Moro aqui há 2 anos" = I\'ve lived here for 2 years.', ex: [["I've worked here for two years.", 'Trabalho aqui há dois anos.'], ["I've known him since 2019.", 'Conheço ele desde 2019.'], ['I started three months ago.', 'Comecei três meses atrás.']], err: 'preposicao', min: 2, max: 6 },
  { id: 'used-to', title: 'used to × be used to', rule: 'used to + verbo = costumava (I used to live in Recife). be/get used to + -ing = estar/ficar acostumado (I\'m used to working late).', ex: [['I used to play guitar.', 'Eu tocava violão.'], ["I'm used to waking up early.", 'Tô acostumado a acordar cedo.'], ["You'll get used to it.", 'Você vai se acostumar.']], err: 'tempo', min: 3, max: 6 },
  { id: 'gerund-inf', title: 'Verbo + -ing ou to', rule: 'Depois de enjoy, avoid, finish, mind, keep, suggest: -ing (I enjoy coding). Depois de want, need, decide, plan, hope, agree: to (I decided to quit). stop to × stop -ing mudam o sentido.', ex: [['I avoid working on weekends.', 'Evito trabalhar no fim de semana.'], ['We decided to rewrite it.', 'Decidimos reescrever.'], ['I stopped smoking.', 'Parei de fumar.']], err: 'outro', min: 3, max: 6 },
  { id: 'cond-1-2', title: 'If: real × imaginado', rule: 'Real/possível: If + presente, will (If it breaks, I\'ll fix it). Imaginado: If + passado, would (If I had time, I would learn Go). Com be no imaginado: If I were you…', ex: [["If you push it now, it'll break the build.", 'Se você subir agora, quebra o build.'], ['If I had more time, I would travel.', 'Se eu tivesse mais tempo, viajaria.'], ['If I were you, I would ask.', 'Se eu fosse você, perguntaria.']], err: 'tempo', min: 3.5, max: 6 },
  { id: 'cond-3', title: 'If no passado (should have)', rule: 'O que não aconteceu: If + had + particípio, would have + particípio (If I had tested it, I would have caught the bug). Arrependimento: should have / could have + particípio.', ex: [['If I had known, I would have told you.', 'Se eu soubesse, teria te contado.'], ['I should have tested it.', 'Eu devia ter testado.'], ['You could have asked me.', 'Você podia ter me perguntado.']], err: 'tempo', min: 4, max: 6 },
  { id: 'mixed-cond', title: 'Condicional misto', rule: 'Passado que mexe no presente: If + had + particípio, would + verbo (If I had studied CS, I would be a senior now). Presente que explica o passado: If I were…, I would have…', ex: [['If I had taken that job, I would live in Lisbon now.', 'Se eu tivesse aceitado aquele emprego, moraria em Lisboa hoje.'], ["If I weren't so shy, I would have asked.", 'Se eu não fosse tão tímido, teria perguntado.'], ['If we had fixed it last week, we would be done.', 'Se tivéssemos consertado semana passada, já teríamos terminado.']], err: 'tempo', min: 4.5, max: 6 },
  { id: 'wish', title: 'wish / if only', rule: 'Querer o presente diferente: wish + passado (I wish I had more time). Lamentar o passado: wish + had + particípio (I wish I had said no). Reclamar de alguém: wish + would (I wish he would stop).', ex: [['I wish I spoke better English.', 'Queria falar inglês melhor.'], ['I wish I had studied more.', 'Queria ter estudado mais.'], ['If only it were Friday.', 'Se pelo menos fosse sexta.']], err: 'tempo', min: 4.5, max: 6 },
  { id: 'passive', title: 'Voz passiva', rule: 'be + particípio quando quem fez não importa: The bug was fixed. It\'s being reviewed. Informal: get + particípio (It got deleted). Quem fez vai com by.', ex: [['The feature was released yesterday.', 'A funcionalidade foi lançada ontem.'], ['The code is being reviewed.', 'O código está sendo revisado.'], ['My file got deleted.', 'Meu arquivo foi apagado.']], err: 'tempo', min: 3.5, max: 6 },
  { id: 'reported', title: 'Discurso indireto', rule: 'Contar o que alguém disse: o tempo volta um passo (is → was, will → would, did → had done). He said, "I\'m tired" → He said he was tired. Pergunta vira ordem normal: She asked where I lived.', ex: [['He said he would call me.', 'Ele disse que me ligaria.'], ['She told me she had finished.', 'Ela me disse que tinha terminado.'], ['They asked if I was ready.', 'Perguntaram se eu estava pronto.']], err: 'tempo', min: 4, max: 6 },
  { id: 'modal-deduction', title: 'must / might / can\'t (dedução)', rule: 'Certeza de que sim: must (He must be tired). Talvez: might / may / could. Certeza de que não: can\'t (That can\'t be right). No passado: must have / might have / can\'t have + particípio.', ex: [['She must be in a meeting.', 'Ela deve estar numa reunião.'], ['It might be a cache issue.', 'Pode ser problema de cache.'], ["He can't have seen it.", 'Ele não pode ter visto.']], err: 'outro', min: 4, max: 6 },
  { id: 'relative', title: 'who / which / that / whose', rule: 'who = pessoa, which = coisa, that = os dois (sem vírgula). whose = de quem. Com vírgula (informação extra) não use that: My boss, who lives in Texas, …', ex: [['The guy who fixed it left.', 'O cara que consertou saiu.'], ['The API that we use is down.', 'A API que usamos caiu.'], ["That's the dev whose code broke.", 'Esse é o dev cujo código quebrou.']], err: 'outro', min: 3.5, max: 6 },
  { id: 'inversion', title: 'Inversão para dar ênfase', rule: 'Formal/forte: palavra negativa no começo e o verbo auxiliar vem antes do sujeito: Never have I seen… · Not only did it fail, but… · Rarely do we… · Had I known (= If I had known).', ex: [['Never have I seen such a mess.', 'Nunca vi uma bagunça dessas.'], ['Not only did it crash, but it lost data.', 'Não só travou como perdeu dados.'], ['Had I known, I would have stayed.', 'Se eu soubesse, teria ficado.']], err: 'ordem', min: 5, max: 6 },
]

/** Quantas frases a Base tem por rodada. */
export const GRAMMAR_ITEMS = 4

/** Como ele foi em cada ponto: id → { vezes, certas, total, último dia }. */
export type GrammarStat = { n: number; ok: number; t: number; d: string }

/**
 * Escolhe o ponto de gramática da rodada: pesa os erros dele dos últimos 14 dias do mesmo tipo,
 * o quanto errou naquele ponto, há quanto tempo não vê e um pouco de sorteio. Ponto "abaixo" do nível
 * dele (max) só volta se ele errar o tipo.
 */
export function pickGrammar(level: number, errors: { d: string; t: string }[], stats: Record<string, GrammarStat>, today: string, seed: number): GrammarPoint {
  const since = new Date(`${today}T12:00:00`).getTime() - 14 * 86_400_000
  const recent = errors.filter((e) => new Date(`${e.d}T12:00:00`).getTime() >= since)
  const errBy = (t: string) => recent.filter((e) => e.t === t).length
  let rnd = (seed * 9301 + 49297) % 233280
  const next = () => ((rnd = (rnd * 9301 + 49297) % 233280), rnd / 233280)
  const scored = GRAMMAR.filter((g) => g.min <= level + 0.5 && (level < g.max || errBy(g.err) > 0)).map((g) => {
    const s = stats[g.id]
    const days = s?.d ? Math.max(0, (new Date(`${today}T12:00:00`).getTime() - new Date(`${s.d}T12:00:00`).getTime()) / 86_400_000) : 10
    const miss = s && s.t ? 1 - s.ok / s.t : 0.5
    const score = Math.min(errBy(g.err), 6) * 1.5 + miss * 3 + Math.min(days, 10) * 0.4 - (s?.d === today ? 8 : 0) - (s ? 0 : Math.abs(g.min - (level - 0.5)) * 1.2) + next() * 2
    return { g, score }
  })
  scored.sort((a, b) => b.score - a.score)
  return scored[0]?.g ?? GRAMMAR[0]
}

export function grammarPrompt(level: number, g: GrammarPoint, n: number, themes: string[]): string {
  const c = cefrOf(level)
  return `Um brasileiro (nível ${c}: ${LEVEL_HINT[c]}) está treinando a BASE da gramática do inglês: ${g.title}.
Regra: ${g.rule}
Crie ${n} frases em português do Brasil, do dia a dia dele (${themes.join('; ')}), que OBRIGAM a usar exatamente esse ponto em inglês. Misture afirmativa, negativa e pergunta. Frases curtas (até 10 palavras), nada de livro didático.
${ENGLISH_RULE}
"dica": a regra aplicada àquela frase, em uma linha (ex.: "he → works, com -s"). "som": pronúncia real de "en".
${SOUND_RULE}
Responda só JSON: {"frases":[{"pt":"...","en":"...","alts":["..."],"dica":"...","som":${SOUND_JSON}}]}`
}

/* ---------------- Conserto relâmpago (v159) ---------------- */

/** Pedaço da correção: igual, saiu (riscado) ou entrou (verde). */
export interface DiffTok {
  w: string
  k: 'same' | 'del' | 'add'
}
const wkey = (w: string) => normalizeEn(w).replace(/\s+/g, '')
/** Diferença palavra por palavra entre o que ele disse e a frase certa (sem ligar para maiúscula e pontuação). */
export function wordDiff(from: string, to: string): DiffTok[] {
  const a = from.trim().split(/\s+/).filter(Boolean)
  const b = to.trim().split(/\s+/).filter(Boolean)
  const ka = a.map(wkey)
  const kb = b.map(wkey)
  const L = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = ka[i] === kb[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  const out: DiffTok[] = []
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && ka[i] === kb[j]) {
      out.push({ w: b[j], k: 'same' })
      i++
      j++
    } else if (j < b.length && (i >= a.length || L[i][j + 1] >= L[i + 1][j])) out.push({ w: b[j++], k: 'add' })
    else out.push({ w: a[i++], k: 'del' })
  }
  // em cada trecho trocado: riscado e logo depois o verde que entra no lugar (−work +worked −in +on)
  const res: DiffTok[] = []
  for (let k = 0; k < out.length; ) {
    if (out[k].k === 'same') {
      res.push(out[k++])
      continue
    }
    const dels: DiffTok[] = []
    const adds: DiffTok[] = []
    while (k < out.length && out[k].k !== 'same') (out[k].k === 'del' ? dels : adds).push(out[k++])
    for (let x = 0; x < Math.max(dels.length, adds.length); x++) {
      if (dels[x]) res.push(dels[x])
      if (adds[x]) res.push(adds[x])
    }
  }
  return res
}

/**
 * Consertou: tem todas as palavras da frase certa (em qualquer ordem), no máximo 1 a mais
 * e nenhuma das palavras erradas que saíram. Fora disso, quem decide é a IA (`fixPrompt`).
 */
export function fixedIt(orig: string, target: string, attempt: string): boolean {
  if (!attempt.trim()) return false
  if (normalizeEn(attempt) === normalizeEn(target)) return true
  const words = (t: string) => normalizeEn(t).split(' ').filter(Boolean)
  const left = words(attempt)
  const missing: string[] = []
  for (const w of words(target)) {
    const k = left.indexOf(w)
    if (k >= 0) left.splice(k, 1)
    else missing.push(w)
  }
  const keep = new Set(words(target))
  const dropped = new Set(wordDiff(orig, target).filter((t) => t.k === 'del').map((t) => wkey(t.w)).filter((w) => w && !keep.has(w)))
  if (missing.length || left.length > 1 || left.some((w) => dropped.has(w))) return false
  // a ordem também conta: repetir "Where you are going" não conserta o erro de ordem
  const tw = words(target)
  let k = 0
  for (const w of words(attempt)) if (k < tw.length && w === tw[k]) k++
  return k === tw.length
}
/** Vale perguntar à IA: não passou na conta local, mas está perto (outra forma certa de dizer). */
export const fixMaybe = (target: string, attempt: string) => similarity(attempt, target) >= 0.45
/** IA confere o conserto quando a conta local não basta. Resposta: {"ok": true|false}. */
export function fixPrompt(wrong: string, right: string, attempt: string, spoken = false): string {
  return `Um brasileiro aprendendo inglês americano tinha dito errado: "${wrong}". Uma forma certa é: "${right}".
Agora ele tentou consertar ${spoken ? 'falando (veio do ditado por voz: ignore pontuação e pequenos erros de transcrição)' : 'digitando (ignore pontuação e apóstrofo faltando)'}: "${attempt}".
A tentativa é inglês correto e natural com o mesmo sentido, e consertou o erro? Aceite outra ordem ou outra palavra se estiver certo; recuse se o erro original continua ou se surgiu outro erro de gramática.
Responda só JSON: {"ok": true} ou {"ok": false}`
}

/** Erros que voltam no começo do treino. */
export const WARMUP_N = 3
/** Erro já consertado no aquecimento (kv `en-consertos`): chave = frase certa normalizada. */
export type FixMark = { d: string; ok: boolean }
export const fixKey = (para: string) => normalizeEn(para)
/** Aquecimento do treino: erros dos últimos 14 dias (antes de hoje) que ele ainda não consertou de primeira. */
export function pickWarmup(errors: { d: string; t: string; de: string; para: string; p?: string }[], fixes: Record<string, FixMark>, today: string, n = 3) {
  const from = new Date(new Date(today + 'T12:00:00').getTime() - 14 * 86400000).toISOString().slice(0, 10)
  const seen = new Set<string>()
  return [...errors]
    .filter((e) => !e.t.startsWith('som:') && e.d < today && e.d >= from && e.de.trim() && e.para.trim())
    .sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0))
    .filter((e) => {
      const k = fixKey(e.para)
      if (!k || seen.has(k) || fixes[k]?.ok || fixes[k]?.d === today) return false
      seen.add(k)
      return true
    })
    .slice(0, n)
}
