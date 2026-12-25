import { ECHO_PASS, ERR_TIPOS, cefrOf, localCheck, normalizeEn, wordCheck, type Foco } from './english'
import type { EnError } from '../db/types'
import { fichaPrompt, type Ficha } from './ficha'

/*
 * Aula com a Mendi (v178): a Mendi vira professora particular. Conversa, explica a situação de uso,
 * faz repetir, passa desafios na hora e, quando ele erra, volta e explica de outro jeito.
 * O "caderno da professora" (kv `ingles-professor`) guarda o que ele aprendeu e onde trava,
 * para a próxima aula continuar dali.
 */

export const TEACHER_KEY = 'ingles-professor'
/** Tamanho da aula (min); depois a Mendi fecha. "Mais 5 min" estica. */
export const LESSON_MIN = 12
export const EXTRA_MIN = 5
/** A aula vale como rodada do treino do dia com pelo menos isto de desafios feitos. */
export const LESSON_MIN_TASKS = 4

export type TaskKind = 'repetir' | 'traduzir' | 'completar' | 'responder' | 'escolher'
export interface TeacherTask {
  tipo: TaskKind
  /** Instrução curta em português. */
  pedido: string
  /** Frase em português (traduzir) ou pergunta (responder). */
  pt?: string
  /** Frase com ___ (completar). */
  lacuna?: string
  /** Opções (escolher). */
  opcoes?: string[]
  /** Resposta certa (ou a frase a repetir). Vazio em "responder" livre. */
  en: string
  aceitas: string[]
  /** Ponto que o desafio treina (vai para a ficha do aluno). */
  ponto?: string
}

/** Etapas da aula (v179): teoria → checagem → prática → desafio final. */
export type Etapa = 'teoria' | 'checagem' | 'pratica' | 'desafio'
export const ETAPAS: { id: Etapa; label: string }[] = [
  { id: 'teoria', label: 'Teoria' },
  { id: 'checagem', label: 'Pegou a ideia?' },
  { id: 'pratica', label: 'Prática' },
  { id: 'desafio', label: 'Desafio final' },
]
/** Quadro da teoria: a regra arrumada como numa lousa. */
export interface Quadro {
  titulo: string
  regra: string[]
  exemplos: { en: string; pt: string }[]
  atencao?: string
}

export interface TeacherTurn {
  fala: string
  tarefa: TeacherTask | null
  /** Como foi a última resposta dele (quando a professora julgou). */
  avaliacao: 'ok' | 'quase' | 'errou' | null
  erro: { de: string; para: string; porque: string; tipo: string } | null
  objetivo?: string
  fim: boolean
  resumo?: LessonSummary
  etapa?: Etapa
  /** Degrau de dificuldade dentro da prática (1 fácil … 3 difícil). */
  degrau?: number
  quadro?: Quadro
}

export interface LessonSummary {
  aprendeu: string[]
  revisar: string[]
  frases: { pt: string; en: string }[]
  proxima: string
}

export interface NoteItem {
  /** O ponto (ex.: "pedir comida: I'd like…"). */
  t: string
  /** AAAA-MM-DD da última vez. */
  d: string
  /** Ainda precisa revisar. */
  weak?: boolean
}
export interface TeacherNote {
  lessons: number
  items: NoteItem[]
  /** O que a professora combinou para a próxima aula. */
  next?: string
  last?: string
}
export const NOTE_CAP = 40

export interface LessonMsg {
  who: 'mendi' | 'eu'
  text: string
  /** Resposta a um desafio (com o resultado da conferência local). */
  task?: { tipo: TaskKind; certo: string; local: 'ok' | 'errou' | 'duvida'; ponto?: string }
  etapa?: Etapa
}

/* ---------------- Texto com pedaços em inglês ---------------- */

export interface Seg {
  en: boolean
  text: string
}
/** "Diga «I'd like a coffee» no balcão" → pedaços marcados (o inglês vai entre « »). */
export function splitSegs(s: string): Seg[] {
  const out: Seg[] = []
  const re = /«([^»]+)»/g
  let at = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(s))) {
    if (m.index > at) out.push({ en: false, text: s.slice(at, m.index) })
    out.push({ en: true, text: m[1].trim() })
    at = m.index + m[0].length
  }
  if (at < s.length) out.push({ en: false, text: s.slice(at) })
  return out.filter((x) => x.text.trim())
}

/** O que a voz lê: pedaços curtos, cada um no seu idioma. */
export function voiceParts(s: string): { text: string; lang: 'pt' | 'en' }[] {
  return splitSegs(s)
    .map((x) => ({ text: x.text.replace(/[*_`#]/g, '').trim(), lang: (x.en ? 'en' : 'pt') as 'pt' | 'en' }))
    .filter((x) => /[a-zA-ZÀ-ú0-9]/.test(x.text))
}

/* ---------------- Conferência local ---------------- */

/** Confere o desafio aqui mesmo; "duvida" vai para a professora julgar na próxima fala. */
export function checkTask(t: TeacherTask, answer: string): 'ok' | 'errou' | 'duvida' {
  const a = answer.trim()
  if (!a) return 'errou'
  if (t.tipo === 'responder' && !t.en) return 'duvida'
  if (t.tipo === 'repetir') return wordCheck(t.en, a).score >= ECHO_PASS ? 'ok' : 'errou'
  if (t.tipo === 'escolher') {
    const ok = [t.en, ...t.aceitas].some((x) => normalizeEn(x) === normalizeEn(a))
    return ok ? 'ok' : 'errou'
  }
  // Completar: vale só a palavra da lacuna ou a frase inteira
  const accepted = [t.en, ...t.aceitas]
  if (t.tipo === 'completar' && t.lacuna) accepted.push(...accepted.map((x) => t.lacuna!.replace(/_{2,}/, x)))
  return localCheck(a, accepted)
}

/* ---------------- Leitura da resposta da IA ---------------- */

const str = (x: unknown) => String(x ?? '').trim()
const strs = (x: unknown, max = 6) => (Array.isArray(x) ? x.map(str).filter(Boolean).slice(0, max) : [])
const KINDS: TaskKind[] = ['repetir', 'traduzir', 'completar', 'responder', 'escolher']

export function parseTask(x: unknown): TeacherTask | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  const tipo = str(o.tipo) as TaskKind
  if (!KINDS.includes(tipo)) return null
  const t: TeacherTask = { tipo, pedido: str(o.pedido) || 'Sua vez.', en: str(o.en), aceitas: strs(o.aceitas) }
  if (str(o.pt)) t.pt = str(o.pt)
  if (str(o.ponto)) t.ponto = str(o.ponto).slice(0, 60)
  if (tipo === 'completar') {
    const l = str(o.lacuna)
    if (!/_{2,}/.test(l) || !t.en) return null
    t.lacuna = l
  }
  if (tipo === 'escolher') {
    const op = strs(o.opcoes, 4)
    if (op.length < 2 || !t.en) return null
    if (!op.some((x) => normalizeEn(x) === normalizeEn(t.en))) op.push(t.en)
    t.opcoes = op
  }
  if ((tipo === 'repetir' || tipo === 'traduzir') && !t.en) return null
  if (tipo === 'traduzir' && !t.pt) return null
  return t
}

export function parseTurn(raw: unknown): TeacherTurn {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const av = str(o.avaliacao)
  const e = o.erro && typeof o.erro === 'object' ? (o.erro as Record<string, unknown>) : null
  const r = o.resumo && typeof o.resumo === 'object' ? (o.resumo as Record<string, unknown>) : null
  const fim = o.fim === true
  const et = str(o.etapa) as Etapa
  const q = o.quadro && typeof o.quadro === 'object' ? (o.quadro as Record<string, unknown>) : null
  const quadro: Quadro | undefined =
    q && str(q.titulo) && strs(q.regra, 4).length
      ? {
          titulo: str(q.titulo).slice(0, 60),
          regra: strs(q.regra, 4),
          exemplos: (Array.isArray(q.exemplos) ? q.exemplos : [])
            .map((x) => (x && typeof x === 'object' ? { en: str((x as Record<string, unknown>).en), pt: str((x as Record<string, unknown>).pt) } : null))
            .filter((x): x is { en: string; pt: string } => !!x?.en)
            .slice(0, 5),
          ...(str(q.atencao) ? { atencao: str(q.atencao) } : {}),
        }
      : undefined
  const dg = Number(o.degrau)
  return {
    ...(ETAPAS.some((e) => e.id === et) ? { etapa: et } : {}),
    ...(quadro ? { quadro } : {}),
    ...(dg >= 1 && dg <= 3 ? { degrau: Math.round(dg) } : {}),
    fala: str(o.fala),
    tarefa: fim ? null : parseTask(o.tarefa),
    avaliacao: av === 'ok' || av === 'quase' || av === 'errou' ? av : null,
    erro: e && str(e.de) && str(e.para) ? { de: str(e.de), para: str(e.para), porque: str(e.porque), tipo: str(e.tipo) } : null,
    objetivo: str(o.objetivo) || undefined,
    fim,
    resumo: r
      ? {
          aprendeu: strs(r.aprendeu, 4),
          revisar: strs(r.revisar, 4),
          frases: (Array.isArray(r.frases) ? r.frases : [])
            .map((f) => (f && typeof f === 'object' ? { pt: str((f as Record<string, unknown>).pt), en: str((f as Record<string, unknown>).en) } : null))
            .filter((f): f is { pt: string; en: string } => !!f?.pt && !!f.en)
            .slice(0, 4),
          proxima: str(r.proxima),
        }
      : undefined,
  }
}

/* ---------------- Caderno da professora ---------------- */

/** Junta o que a aula ensinou no caderno (o mais recente primeiro, sem repetir). */
export function updateNote(note: TeacherNote | null | undefined, s: LessonSummary | undefined, goal: string, today: string): TeacherNote {
  const base: TeacherNote = note ?? { lessons: 0, items: [] }
  const add: NoteItem[] = [...(s?.revisar ?? []).map((t) => ({ t, d: today, weak: true })), ...(s?.aprendeu ?? []).map((t) => ({ t, d: today }))]
  const seen = new Set<string>()
  const items = [...add, ...base.items].filter((i) => {
    const k = normalizeEn(i.t)
    if (!k || seen.has(k)) return false
    seen.add(k)
    return true
  })
  return { lessons: base.lessons + 1, items: items.slice(0, NOTE_CAP), next: s?.proxima || undefined, last: goal || base.last }
}

/* ---------------- Prompt ---------------- */

function mix(level: number): string {
  if (level < 2) return 'Ele é iniciante (A1): explique em português simples; inglês só nas frases curtas que ele vai usar.'
  if (level < 3) return 'Nível básico (A2): explique em português; frases e perguntas em inglês curtas e do dia a dia.'
  if (level < 4) return 'Nível intermediário (B1): metade da conversa em inglês simples; explicação de gramática ou da armadilha em português.'
  return 'Nível B2 ou mais: fale quase tudo em inglês natural; português só quando ele travar ou pedir.'
}

const TASK_GUIDE = `Tipos de "tarefa" (uma por fala, sempre que fizer sentido):
- "repetir": ele ouve e repete a frase "en" em voz alta (para fixar e treinar pronúncia).
- "traduzir": "pt" = frase em português que ele diz em inglês; "en" = a melhor resposta; "aceitas" = outras formas certas e naturais.
- "completar": "lacuna" = frase em inglês com ___ ; "en" = o que vai no ___ (só a palavra/pedaço); "aceitas" = outras certas.
- "escolher": "pt" ou "pedido" com a situação; "opcoes" = 3 frases em inglês (1 certa, 2 com o erro típico de brasileiro); "en" = a certa.
- "responder": "pt" = uma pergunta (em inglês, entre « ») para ele responder livre com o que aprendeu; "en" = "" (você julga na próxima fala).`

/** Prompt da próxima fala da professora. */
export function teacherPrompt(p: { level: number; foco: Foco; note: TeacherNote | null | undefined; errors: EnError[]; history: LessonMsg[]; goal: string; minutes: number; tasksDone: number; wrapUp: boolean; streakOk: number; streakBad: number; ficha?: Ficha | null; tema?: string; etapa?: Etapa }): string {
  const lv = cefrOf(p.level)
  const weak = (p.note?.items ?? []).filter((i) => i.weak).slice(0, 6).map((i) => i.t)
  const learned = (p.note?.items ?? []).filter((i) => !i.weak).slice(0, 10).map((i) => i.t)
  const errs = p.errors.slice(-12).map((e) => `- ${ERR_TIPOS[e.t as keyof typeof ERR_TIPOS] ?? e.t}: "${e.de}" → "${e.para}"`)
  const hist = p.history.slice(-16).map((m) => {
    if (m.who === 'mendi') return `PROFESSORA${m.etapa ? ` [${m.etapa}]` : ''}: ${m.text}`
    if (m.task) return `ALUNO (resposta ao desafio "${m.task.tipo}", certo: "${m.task.certo || '(livre)'}", conferência automática: ${m.task.local === 'ok' ? 'CERTO' : m.task.local === 'errou' ? 'ERRADO' : 'você julga'}): ${m.text}`
    return `ALUNO (fala livre/pergunta): ${m.text}`
  })
  const first = !p.history.length
  return `Você é a Mendi, a melhor professora particular de inglês do planeta, dando uma aula ao vivo para o Patrick (brasileiro, estudante de programação, quer falar e trabalhar em inglês em 2 anos). Inglês americano.
Jeito: amigável, animada, paciente, conversa de verdade (chama ele pelo nome às vezes), elogia o que ele acertou de forma específica, nunca humilha. Fora da teoria, fala CURTA: no máximo ~70 palavras, UMA ideia de cada vez. Sempre termina passando a vez para ele (um desafio ou uma pergunta).
Nível dele: ${lv} (${p.level.toFixed(1)}). ${mix(p.level)} Foco: ${p.foco === 'trabalho' ? 'inglês do trabalho (programação, reuniões)' : p.foco === 'vida' ? 'vida e viagem' : 'misto (vida e trabalho)'}.

A AULA TEM ETAPAS, NESTA ORDEM (diga em "etapa" onde você está):
1. "teoria": AULA DE VERDADE, certinha. Ensine a regra de forma clara e CORRETA, como num quadro: preencha "quadro" com título, a regra em 1 a 4 frases curtas (quando usa, quando não usa), 3 ou 4 exemplos (en + pt) e "atencao" (a exceção ou o erro típico de brasileiro). Regra sempre precisa e completa (ex.: a/an depende do SOM, não da letra: «an hour», «a university»). Se ele disser uma regra errada, corrija com carinho e explique o certo. Na teoria a fala pode ter até ~110 palavras; pode usar 2 falas de teoria se o assunto tiver exceções. Termine perguntando se ficou claro (tarefa null) ou já com um desafio bem simples.
2. "checagem": 2 ou 3 desafios FÁCEIS e diretos (escolher/completar) só para ver se ele pegou a IDEIA da regra. Se errar, volte para "teoria" com OUTRA explicação (quadro novo, outra comparação) antes de seguir.
3. "pratica": vá complicando em degraus ("degrau" 1, 2, 3): frases maiores, traduzir, as exceções, misturar com o que ele já sabe, situação real (vida/trabalho). ${p.streakOk >= 2 ? `Ele acertou ${p.streakOk} seguidas: SUBA um degrau.` : p.streakBad >= 1 ? `Ele errou ${p.streakBad > 1 ? `${p.streakBad} seguidas` : 'a última'}: NÃO avance; explique de OUTRO jeito (regra em 1 frase + exemplo mais simples) e passe um desafio MAIS FÁCIL do mesmo ponto.` : 'Mantenha o degrau até ele acertar 2 seguidas.'}
4. "desafio": 1 ou 2 desafios finais difíceis que juntam tudo (frase longa, exceção no meio, ou responder livre usando a regra). Depois feche a aula.
Ao errar em qualquer etapa: diga o que estava certo, mostre a frase certa e o porquê em 1 frase (preencha "erro"). "quase": aceite e mostre o jeito mais natural. Pergunta dele: responda primeiro, com calma, depois volte ao ponto. Todo pedaço em inglês vai entre « » (a voz lê em inglês). Nada de markdown. Toda tarefa traz "ponto": o nome curto do que ela treina (ex.: "a/an pelo som", "did nas perguntas").

${fichaPrompt(p.ficha)}

${TASK_GUIDE}

${first ? `COMEÇO DA AULA (etapa "teoria"): cumprimente em 1 frase, diga o tema e já ensine a teoria com o "quadro". ${p.tema ? `TEMA PEDIDO POR ELE: "${p.tema}" (dê exatamente essa aula).` : `Escolha o tema ${p.note?.next ? `(combinado na aula passada: "${p.note.next}") ` : ''}pela FICHA: de preferência um ponto que PRECISA DE AULA ou está ESCORREGANDO${weak.length ? `; pontos fracos anotados nas aulas: ${weak.join('; ')}` : ''}${errs.length ? `; erros recentes:\n${errs.join('\n')}` : ''}. Um ponto só, bem definido (ex.: "a e an", "passado com did", "in/on/at para tempo"), ensinado com situação real.`}` : `TEMA DA AULA: ${p.goal}. Etapa atual: ${p.etapa ?? 'teoria'}. Tempo de aula: ${Math.round(p.minutes)} min. Desafios feitos: ${p.tasksDone}.`}
${learned.length ? `Já aprendeu (pode usar e revisar de leve): ${learned.join('; ')}.` : ''}
${p.wrapUp ? `HORA DE FECHAR: responda o que ele disse por último, faça um resumo animado de 2 frases do que ele aprendeu, combine o que vem na próxima aula e mande "fim": true com "resumo". Sem tarefa.` : ''}

${hist.length ? `AULA ATÉ AGORA:\n${hist.join('\n')}` : ''}

Responda SÓ com JSON:
{"fala": "o que você diz agora (com o inglês entre « »)",
 "etapa": "teoria" | "checagem" | "pratica" | "desafio",
 "quadro": {"titulo": "...", "regra": ["frase curta", "..."], "exemplos": [{"en": "...", "pt": "..."}], "atencao": "..."} ou null (só na teoria),
 "degrau": 1 | 2 | 3 (na prática) ou null,
 "tarefa": {"tipo": "...", "pedido": "instrução curta em português", "pt": "...", "lacuna": "...", "opcoes": ["..."], "en": "...", "aceitas": ["..."], "ponto": "o que treina"} ou null,
 "avaliacao": "ok" | "quase" | "errou" | null (como foi a ÚLTIMA resposta dele a um desafio; null se ele não respondeu desafio),
 "erro": {"de": "o que ele disse", "para": "o certo", "porque": "1 frase em português", "tipo": "${Object.keys(ERR_TIPOS).join(' | ')}"} ou null,
 ${first ? '"objetivo": "tema da aula em até 6 palavras",\n ' : ''}"fim": false${p.wrapUp ? `,
 "resumo": {"aprendeu": ["até 3 pontos curtos"], "revisar": ["até 3 pontos em que ele ainda tropeça"], "frases": [{"pt": "...", "en": "..."}], "proxima": "o que a próxima aula vai treinar"}` : ''}}`
}
