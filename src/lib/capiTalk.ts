import type { CapiPose } from '../components/Capybara'
import { showMascot, type MascotMessage } from './mascotBus'

export interface CapiBlock {
  id: string
  label: string
  start: number
  end: number
  /** Sem hora marcada (modo de horas por dia): minutos de estudo que ainda faltam hoje. */
  flexLeft?: number
}

export interface CapiContext {
  name: string
  now: Date
  hasSubjects: boolean
  hasWeek: boolean
  /** Próximo bloco de estudo de hoje ainda não feito. */
  nextToday?: CapiBlock
  /** Blocos de hoje que já passaram sem serem feitos nem iniciados. */
  missedToday: CapiBlock[]
  notesCount: number
  /** Revisões vencidas até hoje (nomes dos tópicos). */
  reviewsDue: string[]
  streak: number
  /** Números de verdade: minutos e questões de ontem, minutos desta semana e da passada até o mesmo dia. */
  numbers?: { yMin: number; yQ: number; yAcc: number | null; weekMin: number; lastWeekMin: number }
  timerRunning: boolean
  /** Modo imersão do Inglês (B1+): a Mendi fala em inglês, com botão para ver em português. */
  immersion?: boolean
  startBlock: (id: string) => void
  markDone: (id: string) => void
}

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const nowMin = (d: Date) => d.getHours() * 60 + d.getMinutes()

export const CAPI_FACTS = [
  'Sabia que a coruja-buraqueira mora em buracos no chão? Eu cavo fundo, igual quando você estuda um assunto até o fim.',
  'Corujas giram a cabeça até 270 graus. Eu uso isso pra olhar todas as matérias da semana ao mesmo tempo.',
  'Diferente das outras corujas, a buraqueira fica acordada de dia também. Estudo bom é o que cabe na sua rotina, não só de madrugada.',
  'Os olhos da coruja não se mexem dentro da cabeça, por isso ela vira o rosto inteiro. Foco é isso: olhar de frente pro que importa.',
  'Corujas voam quase sem fazer barulho. Estudar em silêncio, sem notificação, rende muito mais.',
  'A buraqueira faz "ninho" perto da família. Estudar com alguém e explicar em voz alta ajuda demais a fixar.',
]

export const CAPI_TIPS = [
  'Dica: comece pelo bloco mais difícil enquanto a cabeça está descansada.',
  'Dica: depois de estudar, tente explicar o tópico com suas palavras no caderno. Se travar, é ali que precisa revisar.',
  'Dica: dormir bem é quando a memória se consolida. Virar a noite costuma sair caro.',
  'Dica: alternar matérias no mesmo dia ajuda o cérebro a separar e fixar os assuntos.',
  'Dica: use [[ligações]] no caderno para conectar ideias de matérias diferentes.',
  'Dica: beba água e levante um pouco entre os blocos. Seu foco agradece.',
]

const hm = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}` : `${min} min`)

/** Uma frase com os números reais (ontem e semana contra a passada). */
export function numbersLine(n: CapiContext['numbers']): string {
  if (!n) return ''
  const parts: string[] = []
  if (n.yMin >= 5 || n.yQ > 0) {
    const what = [n.yMin >= 5 && `${hm(n.yMin)} de estudo`, n.yQ > 0 && `${n.yQ} ${n.yQ === 1 ? 'questão' : 'questões'}${n.yAcc !== null ? ` (${n.yAcc}% de acerto)` : ''}`].filter(Boolean).join(' e ')
    parts.push(`Ontem: ${what}.`)
  }
  if (n.lastWeekMin >= 30 && n.weekMin > 0) {
    const diff = Math.round(((n.weekMin - n.lastWeekMin) / n.lastWeekMin) * 100)
    if (diff >= 10) parts.push(`A semana está ${diff}% acima da passada.`)
    else if (diff <= -10) parts.push(`A semana está ${-diff}% abaixo da passada até aqui.`)
  }
  return parts.length ? ` ${parts.join(' ')}` : ''
}

/** Mensagem de boas-vindas ao abrir o site. */
export function capiWelcome(ctx: CapiContext): MascotMessage {
  const m = capiWelcomeBase(ctx)
  const line = numbersLine(ctx.numbers)
  const pt = line && ctx.hasWeek && m.text ? { ...m, text: `${m.text}${line}` } : m
  if (!ctx.immersion) return pt
  const en = capiWelcomeEn(ctx)
  const enLine = numbersLineEn(ctx.numbers)
  return withPt(enLine && ctx.hasWeek ? { ...en, text: `${en.text}${enLine}` } : en, pt)
}

/* ---------------- Modo imersão: a Mendi em inglês ---------------- */

/** Mensagem em inglês com um botão "PT" que mostra a mesma coisa em português. */
export function withPt(en: MascotMessage, pt: MascotMessage): MascotMessage {
  return { ...en, actions: [...(en.actions ?? []), { label: 'PT', run: () => showMascot({ ...pt, autoHideMs: undefined }) }] }
}

const hmEn = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}min` : ''}` : `${min} min`)

export function numbersLineEn(n: CapiContext['numbers']): string {
  if (!n) return ''
  const parts: string[] = []
  if (n.yMin >= 5 || n.yQ > 0) {
    const what = [n.yMin >= 5 && `${hmEn(n.yMin)} of study`, n.yQ > 0 && `${n.yQ} ${n.yQ === 1 ? 'question' : 'questions'}${n.yAcc !== null ? ` (${n.yAcc}% right)` : ''}`].filter(Boolean).join(' and ')
    parts.push(`Yesterday: ${what}.`)
  }
  if (n.lastWeekMin >= 30 && n.weekMin > 0) {
    const diff = Math.round(((n.weekMin - n.lastWeekMin) / n.lastWeekMin) * 100)
    if (diff >= 10) parts.push(`This week is ${diff}% ahead of last week.`)
    else if (diff <= -10) parts.push(`This week is ${-diff}% behind last week so far.`)
  }
  return parts.length ? ` ${parts.join(' ')}` : ''
}

function capiWelcomeEn(ctx: CapiContext): MascotMessage {
  const h = ctx.now.getHours()
  const late = h < 5 || h >= 23
  const greeting = late ? 'Hey' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  const pose: CapiPose = late ? 'dormindo' : h < 12 ? 'acenando' : 'estudando'
  const title = `${greeting}, ${ctx.name}!`
  const close = { label: 'Thanks, Mendi!' }
  if (!ctx.hasSubjects) return { pose: 'acenando', title, text: "I'm Mendi, the owl who's got your back. Let's start by adding your subjects.", actions: [{ label: 'Add subjects', primary: true, to: '/materias' }, close] }
  if (!ctx.hasWeek) return { pose: 'pensando', title, text: "A new week's coming up! Tell me what you want to focus on and I'll build the plan.", actions: [{ label: 'Plan the week', primary: true, to: '/checkin' }, close] }
  if (late) return { pose, title, text: 'Studying late? Do something light and get some sleep. Sleep is when memory sticks.', actions: [close] }
  const reviewLine = ctx.reviewsDue.length ? ` You also have ${ctx.reviewsDue.length === 1 ? `1 review waiting (${ctx.reviewsDue[0]})` : `${ctx.reviewsDue.length} reviews waiting`}.` : ''
  const next = ctx.nextToday
  if (next?.flexLeft) return { pose: 'focado', title, text: `You still have ${hmEn(next.flexLeft)} to go today. Next up: ${next.label}.${reviewLine}`, actions: [{ label: "Let's go", primary: true, run: () => ctx.startBlock(next.id) }, close] }
  if (next && next.start <= nowMin(ctx.now)) return { pose: 'focado', title, text: `It's time for ${next.label}. Ready?${reviewLine}`, actions: [{ label: "Let's go", primary: true, run: () => ctx.startBlock(next.id) }, close] }
  if (next) {
    const streakLine = ctx.streak > 1 ? ` You're on a ${ctx.streak}-day streak, don't break it!` : ''
    return { pose, title, text: `Your next block is ${next.label}, at ${hhmm(next.start)}.${streakLine}${reviewLine}`, actions: [{ label: 'Start now', primary: true, run: () => ctx.startBlock(next.id) }, close] }
  }
  if (ctx.reviewsDue.length) return { pose: 'estudando', title, text: `No new blocks right now, but${reviewLine.replace(' You also have', ' you have')} A quick review goes a long way.`, actions: [{ label: 'See reviews', primary: true, to: '/' }, close] }
  if (ctx.streak > 1) return { pose: 'formado', title, text: `${ctx.streak} days in a row! Nothing's planned for today, but a quick review keeps the streak alive.`, actions: [close] }
  return { pose: 'relaxando', title, text: 'Nothing on the plan today. Take a break or review something in your notebook.', actions: [{ label: 'Open notebook', to: '/caderno' }, close] }
}

const FACTS_EN = [
  'Did you know burrowing owls live in holes in the ground? I dig deep, just like you do when you really dig into a topic.',
  'Owls can turn their heads up to 270 degrees. That helps me keep an eye on all your subjects at once.',
  'Owls fly almost silently. Try studying like one: notifications off.',
]
const TIPS_EN = [
  'Tip: start with the hardest block while your mind is fresh.',
  "Tip: after studying, explain the topic in your own words. Where you get stuck is what you need to review.",
  'Tip: sleep is when memory gets locked in. Pulling an all-nighter usually costs you.',
]

/** Conversa ao clicar na Mendi, em inglês (com o mesmo assunto em português no botão PT). */
function capiQuestionEn(ctx: CapiContext, n: number, pt: MascotMessage): MascotMessage {
  const close = { label: 'Not now' }
  const list: MascotMessage[] = []
  if (ctx.timerRunning) list.push({ pose: 'focado', title: 'Full focus!', text: "You're in the middle of a block. I'll stay quiet over here.", actions: [{ label: 'Thanks!' }] })
  const next = ctx.nextToday
  if (next && !ctx.timerRunning) list.push({ pose: 'estudando', title: 'Ready to study?', text: next.flexLeft ? `You have ${hmEn(next.flexLeft)} left today. How about ${next.label} now?` : `Your next block is ${next.label}, at ${hhmm(next.start)}. Want to start early?`, actions: [{ label: 'Start', primary: true, run: () => ctx.startBlock(next.id) }, close] })
  if (ctx.reviewsDue.length) list.push({ pose: 'estudando', title: 'Review time', text: `${ctx.reviewsDue.length === 1 ? `Your ${ctx.reviewsDue[0]} review is due` : `${ctx.reviewsDue.length} reviews are due`}. Do a quick one now and it'll stick for good.`, actions: [{ label: 'See reviews', primary: true, to: '/' }, close] })
  list.push(
    { pose: 'pensando', title: 'Quick question', text: 'Which subject is the toughest this week? You can give it more weight in Subjects.', actions: [{ label: 'Adjust weights', primary: true, to: '/materias' }, close] },
    { pose: 'relaxando', title: 'Owl fact', text: pick(FACTS_EN), actions: [{ label: 'Cool!' }] },
    { pose: 'formado', title: "Mendi's tip", text: pick(TIPS_EN), actions: [{ label: 'Got it!' }] },
  )
  return withPt(list[n % list.length], pt)
}

function capiWelcomeBase(ctx: CapiContext): MascotMessage {
  const h = ctx.now.getHours()
  const late = h < 5 || h >= 23
  const greeting = late ? 'Olá' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
  const pose: CapiPose = late ? 'dormindo' : h < 12 ? 'acenando' : h < 18 ? pick(['acenando', 'relaxando']) : pick(['acenando', 'estudando'])
  const title = `${greeting}, ${ctx.name}!`
  const close = { label: 'Valeu, Mendi!' }

  if (!ctx.hasSubjects)
    return {
      pose: 'acenando',
      title,
      text: 'Eu sou a Mendi, a coruja que vai te acompanhar nos estudos. Bora começar cadastrando suas matérias?',
      actions: [{ label: 'Cadastrar matérias', primary: true, to: '/materias' }, close],
    }
  if (!ctx.hasWeek)
    return { pose: 'pensando', title, text: 'Semana nova chegando! Me conta onde você quer focar e eu monto o plano.', actions: [{ label: 'Montar a semana', primary: true, to: '/checkin' }, close] }
  if (late) return { pose, title, text: 'Estudando até tarde? Faz um bloco leve e vai descansar. É dormindo que a memória se fixa. 🌙', actions: [close] }

  const reviewLine = ctx.reviewsDue.length
    ? ` E tem ${ctx.reviewsDue.length === 1 ? `1 revisão pendente (${ctx.reviewsDue[0]})` : `${ctx.reviewsDue.length} revisões pendentes`} te esperando.`
    : ''
  const next = ctx.nextToday
  if (next?.flexLeft)
    return {
      pose: 'focado',
      title,
      text: `Hoje ainda ${next.flexLeft === 1 ? 'falta 1 minuto' : `faltam ${fmtLeft(next.flexLeft)}`} da sua meta. Próximo: ${next.label}.${reviewLine}`,
      actions: [{ label: 'Começar agora', primary: true, run: () => ctx.startBlock(next.id) }, close],
    }
  if (next && next.start <= nowMin(ctx.now))
    return { pose: 'focado', title, text: `Agora é hora de ${next.label}. Vamos nessa?${reviewLine}`, actions: [{ label: 'Começar agora', primary: true, run: () => ctx.startBlock(next.id) }, close] }
  if (next) {
    const streakLine = ctx.streak > 1 ? ` Você está há ${ctx.streak} dias seguidos estudando, não quebra a sequência!` : ''
    return { pose, title, text: `Seu próximo bloco é ${next.label}, às ${hhmm(next.start)}.${streakLine}${reviewLine}`, actions: [{ label: 'Começar já', primary: true, run: () => ctx.startBlock(next.id) }, close] }
  }
  if (ctx.reviewsDue.length)
    return { pose: 'estudando', title, text: `Nada de bloco novo agora, mas${reviewLine.replace(' E tem', '')} Revisar rapidinho faz toda a diferença.`, actions: [{ label: 'Ver revisões', primary: true, to: '/' }, close] }
  if (ctx.streak > 1) return { pose: 'formado', title, text: `${ctx.streak} dias seguidos de estudo! Hoje está livre no plano, mas uma revisão rápida mantém a sequência.`, actions: [close] }
  return { pose: 'relaxando', title, text: 'Hoje não tem nada no plano. Aproveita para descansar ou revisar algo no caderno.', actions: [{ label: 'Abrir caderno', to: '/caderno' }, close] }
}

/** Perguntas e conversas quando você clica na Mendi. `n` alterna o assunto. */
export function capiQuestion(ctx: CapiContext, n: number): MascotMessage {
  const close = { label: 'Agora não' }
  const contextual: MascotMessage[] = []

  if (ctx.timerRunning) contextual.push({ pose: 'focado', title: 'Foco total!', text: 'Você está no meio de um bloco. Vou ficar quietinha aqui do lado. 🤫', actions: [{ label: 'Valeu!' }] })

  const missed = ctx.missedToday[0]
  if (missed)
    contextual.push({
      pose: 'pensando',
      title: 'Uma perguntinha…',
      text: `O bloco de ${missed.label} (${hhmm(missed.start)}) ficou pra trás. Você conseguiu estudar?`,
      actions: [
        {
          label: 'Sim, já estudei',
          primary: true,
          run: () => ctx.markDone(missed.id),
        },
        {
          label: 'Não deu',
          run: () => showMascot({ pose: 'relaxando', title: 'Tudo bem!', text: 'Acontece. Se der, encaixa uma revisão curta hoje ou amanhã. O importante é não parar.', autoHideMs: 7000 }),
        },
      ],
    })

  const next = ctx.nextToday
  if (next && !ctx.timerRunning)
    contextual.push({
      pose: 'estudando',
      title: 'Bora estudar?',
      text: next.flexLeft ? `Faltam ${fmtLeft(next.flexLeft)} da meta de hoje. Que tal ${next.label} agora?` : next.start <= nowMin(ctx.now) ? `Já está na hora de ${next.label}. Quer começar?` : `Seu próximo bloco é ${next.label}, às ${hhmm(next.start)}. Quer adiantar?`,
      actions: [{ label: 'Começar', primary: true, run: () => ctx.startBlock(next.id) }, close],
    })

  if (ctx.reviewsDue.length)
    contextual.push({
      pose: 'estudando',
      title: 'Hora de revisar',
      text: `${ctx.reviewsDue.length === 1 ? `A revisão de ${ctx.reviewsDue[0]} venceu` : `${ctx.reviewsDue.length} revisões venceram`}. Uma revisada rápida e isso fica na memória de vez.`,
      actions: [{ label: 'Ver revisões', primary: true, to: '/' }, close],
    })

  if (ctx.notesCount === 0 && ctx.hasSubjects)
    contextual.push({ pose: 'estudando', title: 'Caderno vazio?', text: 'Você ainda não escreveu nenhuma nota. Que tal anotar o que aprendeu hoje?', actions: [{ label: 'Abrir caderno', primary: true, to: '/caderno' }, close] })

  const general: MascotMessage[] = [
    {
      pose: 'pensando',
      title: 'Como você está hoje?',
      text: 'Me conta: como está sua energia agora?',
      actions: [
        {
          label: 'Cheio de energia ⚡',
          primary: true,
          run: () => showMascot({ pose: 'focado', title: 'Então aproveita!', text: 'Ataca a matéria mais difícil primeiro, enquanto a cabeça está a mil.', autoHideMs: 7000 }),
        },
        {
          label: 'Meio cansado 😴',
          run: () => showMascot({ pose: 'relaxando', title: 'Vai no seu ritmo', text: 'Faz um bloco curto e leve, uma revisão já conta. E descansa direitinho depois.', autoHideMs: 7000 }),
        },
      ],
    },
    {
      pose: 'pensando',
      title: 'Pergunta rápida',
      text: 'Qual matéria está sendo a mais difícil essa semana? Vale aumentar o peso dela em Matérias.',
      actions: [{ label: 'Ajustar pesos', primary: true, to: '/materias' }, close],
    },
    { pose: pick<CapiPose>(['relaxando', 'acenando', 'formado']), title: 'Curiosidade de coruja', text: pick(CAPI_FACTS), actions: [{ label: 'Haha, legal!' }] },
    { pose: pick<CapiPose>(['estudando', 'focado', 'formado']), title: 'Dica da Mendi', text: pick(CAPI_TIPS), actions: [{ label: 'Anotado!' }] },
  ]

  const all = [...contextual, ...general]
  const pt = all[n % all.length]
  return ctx.immersion ? capiQuestionEn(ctx, n, pt) : pt
}

const fmtLeft = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m}min`)
