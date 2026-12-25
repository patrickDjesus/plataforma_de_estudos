/*
 * Minijogos do Inglês (v183): regras curtas com exceções, para deixar na ponta da língua
 * onde usar cada palavra. Banco local (abre na hora, sem esperar a IA).
 *
 * Cada frase tem uma lacuna "___", a resposta, o grupo da regra (g) e, quando é exceção, o porquê.
 * "—" = não vai nada ali (next Monday, this morning).
 */
import type { Ficha } from './ficha'
import { grammarKey, statusOf } from './ficha'
import { EXTRA_ITEMS, NEW_AFTER, NEW_RULES } from './minigamesBank'

export type GameId = 'encaixa' | 'caca' | 'certo' | 'chuva' | 'monte' | 'chefao'

export const GAMES: { id: GameId; title: string; short: string }[] = [
  { id: 'encaixa', title: 'Encaixa aí', short: '60 s' },
  { id: 'caca', title: 'Caça à exceção', short: '6 rodadas' },
  { id: 'certo', title: 'Certo ou errado?', short: '45 s' },
  { id: 'chuva', title: 'Chuva de palavras', short: '3 vidas' },
  { id: 'monte', title: 'Monte a frase', short: '8 frases' },
  { id: 'chefao', title: 'Chefão da regra', short: '10 frases' },
]

export interface GameItem {
  /** frase com ___ */
  s: string
  /** resposta certa */
  a: string
  /** grupo da regra (as frases do mesmo grupo seguem a mesma regra) */
  g: string
  /** opções próprias (senão valem as da regra) */
  o?: string[]
  /** forma da resposta para a Caça (padrão: a própria resposta) */
  t?: string
  /** exceção: por que foge da regra */
  why?: string
}

export interface GameRule {
  id: string
  title: string
  /** ponto da Base da gramática (para a ficha), quando existe */
  grammar?: string
  /** a regra numa linha */
  tip: string
  /** nível a partir do qual faz sentido */
  min: number
  opts: string[]
  /** o que cada grupo pede, para explicar o erro comum */
  groups: Record<string, string>
  items: GameItem[]
}

export const NONE = '—'

const BASE_RULES: GameRule[] = [
  {
    id: 'prep-tempo',
    title: 'in / on / at (tempo)',
    grammar: 'prep-tempo',
    tip: 'at + hora · on + dia/data · in + mês, ano, estação e partes do dia. Com next, last, this e every: nada.',
    min: 1,
    opts: ['in', 'on', 'at', NONE],
    groups: { hora: 'hora exata: at', dia: 'dia ou data: on', mes: 'mês, ano, estação: in', parte: 'parte do dia: in the…' },
    items: [
      { s: 'The meeting starts ___ 9 am.', a: 'at', g: 'hora' },
      { s: 'I have lunch ___ noon.', a: 'at', g: 'hora' },
      { s: 'The store closes ___ midnight.', a: 'at', g: 'hora' },
      { s: 'My flight leaves ___ 6:30.', a: 'at', g: 'hora' },
      { s: 'I go to the gym ___ Mondays.', a: 'on', g: 'dia' },
      { s: 'Her birthday is ___ May 5th.', a: 'on', g: 'dia' },
      { s: 'We have a call ___ Friday.', a: 'on', g: 'dia' },
      { s: 'The office is closed ___ Christmas Day.', a: 'on', g: 'dia' },
      { s: 'I started this job ___ 2023.', a: 'in', g: 'mes' },
      { s: 'We usually travel ___ July.', a: 'in', g: 'mes' },
      { s: 'It gets really hot ___ the summer.', a: 'in', g: 'mes' },
      { s: 'I study better ___ the morning.', a: 'in', g: 'parte' },
      { s: 'He works ___ the afternoon.', a: 'in', g: 'parte' },
      { s: 'We watch TV ___ the evening.', a: 'in', g: 'parte' },
      { s: "I can't sleep ___ night.", a: 'at', g: 'parte', why: 'night é exceção: at night, mesmo sendo parte do dia.' },
      { s: 'I wake up early ___ Monday morning.', a: 'on', g: 'parte', why: 'Com o dia junto (Monday morning), vale o dia: on.' },
      { s: "I'll call you ___ this afternoon.", a: NONE, g: 'parte', why: 'Com this (this morning, this afternoon) não vai preposição.' },
      { s: 'See you ___ next Monday.', a: NONE, g: 'dia', why: 'Com next, last, this e every não vai preposição: next Monday.' },
      { s: 'Stores are crowded ___ Christmas.', a: 'at', g: 'dia', why: 'at Christmas = no período do Natal. on Christmas Day = no dia 25.' },
      { s: 'I moved here ___ last year.', a: NONE, g: 'mes', why: 'Com last não vai preposição: last year.' },
      { s: "We'll finish it ___ the end of the month.", a: 'at', g: 'mes', why: 'at the end of / at the beginning of: at, mesmo falando do mês.' },
      { s: 'I relax ___ the weekend.', a: 'on', g: 'dia', why: 'No inglês americano: on the weekend (o britânico diz at the weekend).' },
    ],
  },
  {
    id: 'prep-lugar',
    title: 'in / on / at (lugar)',
    tip: 'in = dentro (bolsa, sala, cidade, país) · on = em cima/superfície · at = ponto (porta, ponto de ônibus).',
    min: 1,
    opts: ['in', 'on', 'at'],
    groups: { dentro: 'dentro de algo: in', superficie: 'em cima/na superfície: on', ponto: 'um ponto/local exato: at' },
    items: [
      { s: 'The keys are ___ my bag.', a: 'in', g: 'dentro' },
      { s: 'She lives ___ Brazil.', a: 'in', g: 'dentro' },
      { s: "There's milk ___ the fridge.", a: 'in', g: 'dentro' },
      { s: 'He works ___ São Paulo.', a: 'in', g: 'dentro' },
      { s: 'Get ___ the car.', a: 'in', g: 'dentro' },
      { s: 'Your phone is ___ the table.', a: 'on', g: 'superficie' },
      { s: "There's a picture ___ the wall.", a: 'on', g: 'superficie' },
      { s: 'The cat is sleeping ___ the floor.', a: 'on', g: 'superficie' },
      { s: 'Put the box ___ the shelf.', a: 'on', g: 'superficie' },
      { s: 'Wait for me ___ the bus stop.', a: 'at', g: 'ponto' },
      { s: 'Someone is ___ the door.', a: 'at', g: 'ponto' },
      { s: "Let's meet ___ the entrance.", a: 'at', g: 'ponto' },
      { s: 'Turn left ___ the traffic light.', a: 'at', g: 'ponto' },
      { s: "I'm ___ the bus right now.", a: 'on', g: 'dentro', why: 'Ônibus, trem, avião e metrô: on (on the bus). Carro e táxi: in.' },
      { s: 'She fell asleep ___ the train.', a: 'on', g: 'dentro', why: 'Transporte grande, em que dá para andar dentro: on the train.' },
      { s: 'He is ___ home.', a: 'at', g: 'dentro', why: 'at home, sem the. "Em casa" = at home.' },
      { s: "I'm ___ work until six.", a: 'at', g: 'dentro', why: 'at work / at school: o lugar como atividade.' },
      { s: 'I read it ___ the internet.', a: 'on', g: 'dentro', why: 'on the internet, on TV, on the phone, on the radio.' },
      { s: 'Your name is ___ the list.', a: 'on', g: 'dentro', why: 'on the list, on the menu, on page 3.' },
      { s: 'He lives ___ Main Street.', a: 'on', g: 'ponto', why: 'Rua sem número: on Main Street. Com número: at 25 Main Street.' },
      { s: 'The plant is ___ the corner of the room.', a: 'in', g: 'ponto', why: 'Canto de dentro de uma sala: in the corner. Na esquina: on/at the corner.' },
    ],
  },
  {
    id: 'a-an',
    title: 'a / an (pelo som)',
    grammar: 'artigos',
    tip: 'Vale o SOM, não a letra: an antes de som de vogal (an hour), a antes de som de consoante (a university).',
    min: 1,
    opts: ['a', 'an'],
    groups: { consoante: 'som de consoante: a', vogal: 'som de vogal: an' },
    items: [
      { s: 'I need ___ new laptop.', a: 'a', g: 'consoante' },
      { s: 'She drives ___ red car.', a: 'a', g: 'consoante' },
      { s: 'I have ___ dog.', a: 'a', g: 'consoante' },
      { s: "It's ___ good idea.", a: 'a', g: 'consoante' },
      { s: "I'll be there in ___ minute.", a: 'a', g: 'consoante' },
      { s: 'Can I have ___ apple?', a: 'an', g: 'vogal' },
      { s: "That's ___ interesting question.", a: 'an', g: 'vogal' },
      { s: 'I sent you ___ email.', a: 'an', g: 'vogal' },
      { s: 'He is ___ old friend.', a: 'an', g: 'vogal' },
      { s: 'I waited for ___ hour.', a: 'an', g: 'consoante', why: 'O h de hour não soa ("auer"): som de vogal, an hour.' },
      { s: 'She is ___ honest person.', a: 'an', g: 'consoante', why: 'honest começa com som de o ("ónest"): an honest.' },
      { s: 'He has ___ MBA.', a: 'an', g: 'consoante', why: 'A letra M se fala "em": som de vogal, an MBA.' },
      { s: 'He studies at ___ university.', a: 'a', g: 'vogal', why: 'university começa com som de "iu" (consoante): a university.' },
      { s: 'It is ___ European company.', a: 'a', g: 'vogal', why: 'European soa "iurópian": a European.' },
      { s: 'I bought ___ one-way ticket.', a: 'a', g: 'vogal', why: 'one soa "uan": a one-way ticket.' },
      { s: 'Every app needs ___ user.', a: 'a', g: 'vogal', why: 'user soa "iúzer": a user.' },
    ],
  },
  {
    id: 'do-does',
    title: 'Do / Does',
    grammar: 'do-does',
    tip: 'Does com he, she, it (e uma coisa só). Do com I, you, we, they (e várias coisas).',
    min: 1,
    opts: ['Do', 'Does'],
    groups: { um: 'ele/ela/uma coisa: Does', varios: 'eu/você/nós/eles: Do' },
    items: [
      { s: '___ she work here?', a: 'Does', g: 'um' },
      { s: '___ he like coffee?', a: 'Does', g: 'um' },
      { s: '___ it run on Windows?', a: 'Does', g: 'um' },
      { s: '___ your boss know?', a: 'Does', g: 'um' },
      { s: '___ you speak English?', a: 'Do', g: 'varios' },
      { s: '___ they live nearby?', a: 'Do', g: 'varios' },
      { s: '___ we need a meeting?', a: 'Do', g: 'varios' },
      { s: '___ your parents live with you?', a: 'Do', g: 'varios' },
      { s: '___ everyone know the plan?', a: 'Does', g: 'varios', why: 'everyone, someone, nobody parecem muitos, mas são singulares: Does.' },
      { s: '___ the news start at eight?', a: 'Does', g: 'varios', why: 'news parece plural, mas é singular: Does the news…?' },
      { s: '___ your team work on Fridays?', a: 'Does', g: 'varios', why: 'No inglês americano, team, company e family são singulares: Does.' },
      { s: '___ the police know about it?', a: 'Do', g: 'um', why: 'police é sempre plural: Do the police…?' },
      { s: '___ my glasses look okay?', a: 'Do', g: 'um', why: 'glasses, jeans e pants são plurais: Do my glasses…?' },
      { s: '___ people here speak English?', a: 'Do', g: 'um', why: 'people já é plural (pessoas): Do people…?' },
    ],
  },
  {
    id: 'some-any',
    title: 'some / any',
    tip: 'some na afirmativa · any na negativa e na pergunta. Oferecer ou pedir: some. any na afirmativa = qualquer.',
    min: 1.5,
    opts: ['some', 'any'],
    groups: { afirmativa: 'frase afirmativa: some', negperg: 'negativa ou pergunta: any' },
    items: [
      { s: 'I have ___ ideas for the app.', a: 'some', g: 'afirmativa' },
      { s: 'There are ___ cookies in the box.', a: 'some', g: 'afirmativa' },
      { s: 'I need ___ help with this.', a: 'some', g: 'afirmativa' },
      { s: 'She bought ___ new clothes.', a: 'some', g: 'afirmativa' },
      { s: "I don't have ___ money.", a: 'any', g: 'negperg' },
      { s: 'Are there ___ questions?', a: 'any', g: 'negperg' },
      { s: "We didn't find ___ bugs.", a: 'any', g: 'negperg' },
      { s: 'Do you have ___ plans tonight?', a: 'any', g: 'negperg' },
      { s: 'Would you like ___ coffee?', a: 'some', g: 'negperg', why: 'Oferecendo algo, a pergunta leva some: Would you like some…?' },
      { s: 'Can I have ___ water, please?', a: 'some', g: 'negperg', why: 'Pedindo algo, a pergunta leva some.' },
      { s: 'Could you give me ___ advice?', a: 'some', g: 'negperg', why: 'Pedido educado (Could you…): some.' },
      { s: 'You can call me ___ time.', a: 'any', g: 'afirmativa', why: 'any na afirmativa = qualquer: any time.' },
      { s: 'Pick ___ color you like.', a: 'any', g: 'afirmativa', why: 'any = qualquer um: any color.' },
    ],
  },
  {
    id: 'much-many',
    title: 'much / many',
    tip: 'many com o que se conta (people, bugs) · much com o que não se conta (time, money, water).',
    min: 1.5,
    opts: ['much', 'many'],
    groups: { conta: 'dá para contar: many', naoconta: 'não dá para contar: much' },
    items: [
      { s: 'How ___ people came?', a: 'many', g: 'conta' },
      { s: 'How ___ bugs did you find?', a: 'many', g: 'conta' },
      { s: "There aren't ___ chairs left.", a: 'many', g: 'conta' },
      { s: 'How ___ times did you try?', a: 'many', g: 'conta' },
      { s: 'How ___ water do you drink?', a: 'much', g: 'naoconta' },
      { s: "I don't have ___ time.", a: 'much', g: 'naoconta' },
      { s: 'How ___ money do you need?', a: 'much', g: 'naoconta' },
      { s: "There isn't ___ milk left.", a: 'much', g: 'naoconta' },
      { s: 'How ___ advice did she give you?', a: 'much', g: 'conta', why: 'advice não se conta em inglês (conselhos → advice, sem plural): much.' },
      { s: "We don't have ___ information.", a: 'much', g: 'conta', why: 'information não tem plural: much information.' },
      { s: 'How ___ luggage do you have?', a: 'much', g: 'conta', why: 'luggage (malas/bagagem) não se conta: much.' },
      { s: 'How ___ homework do you have?', a: 'much', g: 'conta', why: 'homework não tem plural: much homework.' },
      { s: 'How ___ feedback did you get?', a: 'much', g: 'conta', why: 'feedback não se conta: much feedback.' },
    ],
  },
  {
    id: 'for-since',
    title: 'for / since / ago',
    grammar: 'for-since',
    tip: 'for + quanto tempo (for 2 years) · since + desde quando (since 2021) · ago = atrás (two days ago).',
    min: 2.5,
    opts: ['for', 'since', 'ago'],
    groups: { duracao: 'quanto tempo: for', ponto: 'desde quando: since', atras: 'tempo atrás: ago' },
    items: [
      { s: 'I have lived here ___ five years.', a: 'for', g: 'duracao' },
      { s: "She's been sick ___ two days.", a: 'for', g: 'duracao' },
      { s: 'We waited ___ an hour.', a: 'for', g: 'duracao' },
      { s: "I haven't seen him ___ months.", a: 'for', g: 'duracao' },
      { s: 'I have worked here ___ 2021.', a: 'since', g: 'ponto' },
      { s: "He's been online ___ 8 am.", a: 'since', g: 'ponto' },
      { s: "I haven't eaten ___ lunch.", a: 'since', g: 'ponto' },
      { s: 'I met her two years ___.', a: 'ago', g: 'atras' },
      { s: 'He left ten minutes ___.', a: 'ago', g: 'atras' },
      { s: "I've lived here ___ last year.", a: 'since', g: 'duracao', why: 'last year é um ponto no tempo (desde quando): since last year.' },
      { s: "We've been friends ___ high school.", a: 'since', g: 'duracao', why: 'high school marca o começo: since high school.' },
      { s: "I've been busy ___ the last two weeks.", a: 'for', g: 'ponto', why: 'the last two weeks é um período (quanto tempo): for.' },
      { s: "It's been a long time ___ we talked.", a: 'since', g: 'duracao', why: 'Depois de It\'s been + tempo, o começo vem com since.' },
    ],
  },
  {
    id: 'comp',
    title: 'Comparar (-er / more)',
    grammar: 'comp',
    tip: 'Palavra curta: -er (faster, taller) · terminada em y: -ier (easier) · longa: more (more expensive).',
    min: 2,
    opts: [],
    groups: { curta: 'palavra curta: -er', longa: 'palavra longa: more' },
    items: [
      { s: 'This road is ___ than the other one.', a: 'longer', o: ['longer', 'more long'], t: '-er', g: 'curta' },
      { s: 'She is ___ than her brother.', a: 'taller', o: ['taller', 'more tall'], t: '-er', g: 'curta' },
      { s: 'My new laptop is ___ than the old one.', a: 'faster', o: ['faster', 'more fast'], t: '-er', g: 'curta' },
      { s: 'Python is ___ than C for beginners.', a: 'easier', o: ['easier', 'more easy'], t: '-er', g: 'curta' },
      { s: 'Today is ___ than yesterday.', a: 'colder', o: ['colder', 'more cold'], t: '-er', g: 'curta' },
      { s: 'This task is ___ than the last one.', a: 'more difficult', o: ['more difficult', 'difficulter'], t: 'more', g: 'longa' },
      { s: 'The hotel was ___ than I expected.', a: 'more expensive', o: ['more expensive', 'expensiver'], t: 'more', g: 'longa' },
      { s: 'Her talk was ___ than mine.', a: 'more interesting', o: ['more interesting', 'interestinger'], t: 'more', g: 'longa' },
      { s: 'This version is ___ than the old one.', a: 'better', o: ['better', 'gooder', 'more good'], t: 'irregular', g: 'curta', why: 'good é irregular: good → better → the best.' },
      { s: 'The traffic is ___ than last week.', a: 'worse', o: ['worse', 'badder', 'more bad'], t: 'irregular', g: 'curta', why: 'bad é irregular: bad → worse → the worst.' },
      { s: 'My house is ___ than yours.', a: 'farther', o: ['farther', 'farer', 'more far'], t: 'irregular', g: 'curta', why: 'far é irregular: far → farther (americano).' },
      { s: "I'm ___ than usual today.", a: 'more tired', o: ['more tired', 'tireder'], t: 'more', g: 'curta', why: 'Adjetivo que termina em -ed (tired, bored) usa more, mesmo curto.' },
      { s: 'This game is ___ than the last one.', a: 'more fun', o: ['more fun', 'funner'], t: 'more', g: 'curta', why: 'fun usa more no inglês padrão: more fun.' },
    ],
  },
  {
    id: 'ing-to',
    title: 'Verbo + -ing ou to',
    grammar: 'gerund-inf',
    tip: 'enjoy, avoid, finish, keep, mind + -ing · want, need, decide, plan, hope + to.',
    min: 2.5,
    opts: [],
    groups: { ing: 'enjoy, finish, avoid, keep: -ing', to: 'want, need, decide, plan: to' },
    items: [
      { s: 'I enjoy ___ new things.', a: 'learning', o: ['learning', 'to learn'], t: '-ing', g: 'ing' },
      { s: 'She finished ___ the report.', a: 'writing', o: ['writing', 'to write'], t: '-ing', g: 'ing' },
      { s: 'Avoid ___ too late.', a: 'working', o: ['working', 'to work'], t: '-ing', g: 'ing' },
      { s: 'Keep ___ until it works.', a: 'trying', o: ['trying', 'to try'], t: '-ing', g: 'ing' },
      { s: 'Do you mind ___ the window?', a: 'opening', o: ['opening', 'to open'], t: '-ing', g: 'ing' },
      { s: 'I want ___ English fluently.', a: 'to speak', o: ['to speak', 'speaking'], t: 'to', g: 'to' },
      { s: 'We decided ___ the app.', a: 'to rebuild', o: ['to rebuild', 'rebuilding'], t: 'to', g: 'to' },
      { s: 'I need ___ more sleep.', a: 'to get', o: ['to get', 'getting'], t: 'to', g: 'to' },
      { s: 'They plan ___ next year.', a: 'to move', o: ['to move', 'moving'], t: 'to', g: 'to' },
      { s: "I'm looking forward to ___ you.", a: 'seeing', o: ['seeing', 'see'], t: '-ing', g: 'to', why: 'Em look forward to, o to é preposição: vem -ing (looking forward to seeing).' },
      { s: "She's used to ___ in English.", a: 'working', o: ['working', 'work'], t: '-ing', g: 'to', why: 'be used to (estar acostumado) + -ing: used to working.' },
      { s: 'How about ___ a break?', a: 'taking', o: ['taking', 'to take'], t: '-ing', g: 'to', why: 'Depois de preposição (about, of, in, for) o verbo vem com -ing.' },
      { s: "Don't forget ___ the door.", a: 'to lock', o: ['to lock', 'locking'], t: 'to', g: 'ing', why: 'forget/remember + to = algo que ainda vai fazer (lembrar de trancar).' },
      { s: 'I stopped ___ coffee last year.', a: 'drinking', o: ['drinking', 'to drink'], t: '-ing', g: 'to', why: 'stop + -ing = parar de fazer. stop + to = parar para fazer.' },
    ],
  },
]

/** Regras do minigames.ts + frases extras + regras novas (minigamesBank.ts), na ordem da lista. */
export const RULES: GameRule[] = (() => {
  const out = BASE_RULES.map((r) => ({ ...r, items: [...r.items, ...(EXTRA_ITEMS[r.id] ?? [])] }))
  for (const r of NEW_RULES) {
    const k = out.findIndex((x) => x.id === NEW_AFTER[r.id])
    out.splice(k < 0 ? out.length : k + 1, 0, r)
  }
  return out
})()

export const ruleById = (id: string) => RULES.find((r) => r.id === id)
export const fichaKeyOf = (r: GameRule) => (r.grammar ? grammarKey(r.grammar) : `j:${r.id}`)

/* ---------------- montar frases ---------------- */

/** Frase com a resposta no lugar da lacuna ("—" some com o espaço). */
export function fill(s: string, ans: string): string {
  if (ans === NONE) return s.replace(/\s*___\s*/, ' ').replace(/^\s+/, '').replace(/\s+([.,!?])/g, '$1').replace(/\s{2,}/g, ' ')
  return s.replace('___', ans)
}
export const optsOf = (r: GameRule, it: GameItem) => it.o ?? r.opts
export const tagOf = (it: GameItem) => it.t ?? it.a

/** Rótulo curto do que a regra pede (para a Caça e o erro). */
export function tagLabel(tag: string): string {
  if (tag === NONE) return 'ficam sem nada'
  if (tag === '-er') return 'usam -er'
  if (tag === 'more') return 'usam more'
  if (tag === '-ing') return 'usam -ing'
  if (tag === 'to') return 'usam to'
  if (tag === 'irregular') return 'são irregulares'
  if (tag === '-s') return 'levam -s'
  if (tag === 'sem -s') return 'ficam sem -s'
  if (tag === '-ed') return 'levam -ed'
  if (tag === 'presente') return 'usam o presente'
  if (tag === 'passado') return 'usam o passado'
  return `levam ${tag}`
}

/** Por que é assim (exceção traz o motivo; normal, o que o grupo pede). */
export const whyOf = (r: GameRule, it: GameItem) => it.why ?? `Regra: ${r.groups[it.g] ?? r.tip}`

export interface Pick {
  r: GameRule
  it: GameItem
}

/** Sorteio simples e repetível (para testes). */
export function rng(seed: number) {
  let x = seed >>> 0 || 1
  return () => {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    return (x >>> 0) / 4294967296
  }
}
export function shuffle<T>(a: T[], rand: () => number = Math.random): T[] {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

/** Peso de cada regra pela ficha: fraco/escorregando aparecem mais. */
export function ruleWeight(r: GameRule, ficha: Ficha | null | undefined): number {
  const p = ficha?.pts[fichaKeyOf(r)]
  if (!p) return 2
  const st = statusOf(p)
  return st === 'fraco' || st === 'escorregando' ? 3.5 : st === 'firme' ? 1 : 2
}

/** Regras que valem para o nível (as de cima só aparecem perto do nível dele). */
export const rulesFor = (level: number) => RULES.filter((r) => r.min <= level + 0.6)

/**
 * Leva de frases: de uma regra só ou misturando (pela ficha). Exceções entram em ~1/3.
 */
export function deck(rules: GameRule[], n: number, ficha?: Ficha | null, rand: () => number = Math.random): Pick[] {
  const pool = rules.flatMap((r) => r.items.map((it) => ({ r, it, w: ruleWeight(r, ficha) * (it.why ? 1.3 : 1) })))
  const out: Pick[] = []
  let bag = [...pool]
  while (out.length < n && pool.length) {
    if (!bag.length) bag = [...pool]
    const total = bag.reduce((s, x) => s + x.w, 0)
    let k = rand() * total
    let i = 0
    for (; i < bag.length - 1; i++) {
      k -= bag[i].w
      if (k <= 0) break
    }
    const [x] = bag.splice(i, 1)
    // não repete a mesma frase colada
    if (out.length && out[out.length - 1].it === x.it && bag.length) continue
    out.push({ r: x.r, it: x.it })
  }
  return out
}

/* ---------------- Caça à exceção ---------------- */

export interface Hunt {
  r: GameRule
  /** o que as 3 normais pedem */
  tag: string
  cards: GameItem[]
  /** índice da exceção */
  odd: number
}

/** Rodadas da Caça: 3 frases do mesmo grupo que seguem a regra + 1 exceção do grupo que pede outra coisa. */
export function hunts(rules: GameRule[], n: number, rand: () => number = Math.random): Hunt[] {
  const all: { r: GameRule; ex: GameItem; tag: string; normal: GameItem[] }[] = []
  for (const r of rules)
    for (const ex of r.items.filter((x) => x.why)) {
      const normal = r.items.filter((x) => !x.why && x.g === ex.g)
      const tag = majority(normal.map(tagOf))
      if (tag && tagOf(ex) !== tag && normal.length >= 3) all.push({ r, ex, tag, normal: normal.filter((x) => tagOf(x) === tag) })
    }
  return shuffle(all, rand)
    .slice(0, n)
    .map(({ r, ex, tag, normal }) => {
      const three = shuffle(normal, rand).slice(0, 3)
      const odd = Math.floor(rand() * 4)
      const cards = [...three]
      cards.splice(odd, 0, ex)
      return { r, tag, cards, odd }
    })
}
function majority(xs: string[]): string | null {
  const c = new Map<string, number>()
  for (const x of xs) c.set(x, (c.get(x) ?? 0) + 1)
  let best: string | null = null
  for (const [k, v] of c) if (best === null || v > (c.get(best) ?? 0)) best = k
  return best
}

/* ---------------- Certo ou errado ---------------- */

export interface Judge extends Pick {
  shown: string
  right: boolean
}
export function judgeOf(p: Pick, rand: () => number = Math.random): Judge {
  const wrong = optsOf(p.r, p.it).filter((o) => o !== p.it.a)
  const right = !wrong.length || rand() < 0.5
  const ans = right ? p.it.a : wrong[Math.floor(rand() * wrong.length)]
  return { ...p, shown: fill(p.it.s, ans), right }
}

/* ---------------- Monte a frase ---------------- */

export interface Build extends Pick {
  target: string[]
  pieces: { id: number; w: string }[]
}
/** Peças embaralhadas da frase certa + 1 peça errada (a opção que confunde). */
export function buildOf(p: Pick, rand: () => number = Math.random): Build {
  const target = fill(p.it.s, p.it.a).split(' ')
  const extra = optsOf(p.r, p.it).filter((o) => o !== p.it.a && o !== NONE)
  const words = [...target]
  if (extra.length) words.push(...extra[Math.floor(rand() * extra.length)].split(' '))
  let pieces = shuffle(words, rand).map((w, id) => ({ id, w }))
  // não deixa sair já montada
  if (pieces.slice(0, target.length).every((x, i) => x.w === target[i])) pieces = [...pieces.slice(1), pieces[0]]
  return { ...p, target, pieces }
}
export const sameWords = (a: string[], b: string[]) => a.length === b.length && a.every((w, i) => w === b[i])

/* ---------------- Chefão ---------------- */

/** 10 frases de uma regra: 7 normais misturadas e as exceções no fim (até 3). */
export function bossDeck(r: GameRule, rand: () => number = Math.random): Pick[] {
  const exc = shuffle(r.items.filter((x) => x.why), rand).slice(0, 3)
  const normal = shuffle(r.items.filter((x) => !x.why), rand).slice(0, 10 - exc.length)
  return [...normal, ...exc].map((it) => ({ r, it }))
}
export const BOSS_HEARTS = 3

/* ---------------- pontos e recordes ---------------- */

/** Multiplicador do combo: ×1, ×2 a partir de 3 seguidas, ×3 a partir de 6, ×4 a partir de 10. */
export const comboMult = (combo: number) => (combo >= 10 ? 4 : combo >= 6 ? 3 : combo >= 3 ? 2 : 1)

export interface GameRecords {
  best: Partial<Record<GameId, number>>
  /** chefões vencidos por regra: dia da vitória */
  boss: Record<string, string>
  /** partidas jogadas */
  n: number
}
export const GAMES_KEY = 'en-jogos'
export const emptyRecords = (): GameRecords => ({ best: {}, boss: {}, n: 0 })
export function addRecord(rec: GameRecords | null | undefined, game: GameId, score: number, today: string, bossRule?: string): { rec: GameRecords; isBest: boolean } {
  const cur = rec ?? emptyRecords()
  const prev = cur.best[game] ?? 0
  const isBest = score > prev && score > 0
  return {
    rec: {
      best: { ...cur.best, [game]: Math.max(prev, score) },
      boss: bossRule ? { ...cur.boss, [bossRule]: today } : cur.boss,
      n: cur.n + 1,
    },
    isBest,
  }
}
