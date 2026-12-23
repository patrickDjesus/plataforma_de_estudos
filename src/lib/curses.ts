import { heatOf } from './heat'

/*
 * Cartas de maldição do Empresarial: sorteadas ao pegar um projeto, mais e mais raras quanto
 * maior a dificuldade. Cada carta muda uma regra do projeto (nunca o conteúdo do cargo) e
 * soma um adicional no salário das tarefas e no bônus do projeto.
 */

export type CurseId =
  | 'semCaderno'
  | 'ferias'
  | 'semExemplos'
  | 'tresRodadas'
  | 'prazoCurto'
  | 'memoria'
  | 'qaSeco'
  | 'esquema'
  | 'colega'
  | 'urgente'
  | 'incidente18h'
  | 'bugVolta'
  | 'producao'

export type CurseRarity = 'comum' | 'raro' | 'epico' | 'lendario'
export type CurseTrack = 'codigo' | 'banco'

export interface Curse {
  id: CurseId
  name: string
  /** Regra em uma frase curta (vai na carta). */
  text: string
  /** Adicional no salário (0,1 = +10%). */
  bonus: number
  rarity: CurseRarity
  tracks: CurseTrack[]
  /** Só sai a partir desta dificuldade. */
  minHeat: number
}

const BOTH: CurseTrack[] = ['codigo', 'banco']

export const CURSES: Curse[] = [
  { id: 'semCaderno', name: 'Sem Caderno', text: 'O Caderno rápido fica trancado.', bonus: 0.1, rarity: 'comum', tracks: BOTH, minHeat: 1 },
  { id: 'ferias', name: 'Gerente de férias', text: 'Sem dica e sem perguntas.', bonus: 0.1, rarity: 'comum', tracks: BOTH, minHeat: 1 },
  { id: 'semExemplos', name: 'Sem exemplos', text: 'Nenhum exemplo de entrada e saída.', bonus: 0.1, rarity: 'comum', tracks: ['codigo'], minHeat: 1 },
  { id: 'tresRodadas', name: 'Só 3 execuções', text: 'Cada pedido roda no máximo 3 vezes.', bonus: 0.15, rarity: 'raro', tracks: ['banco'], minHeat: 1 },
  { id: 'prazoCurto', name: 'Prazo pela metade', text: 'A demora corta o salário a partir de 10 min.', bonus: 0.15, rarity: 'raro', tracks: BOTH, minHeat: 1 },
  { id: 'memoria', name: 'Memória curta', text: 'Um pedido depende do outro. Dá para reler o pedido, mas seu SQL antigo tranca.', bonus: 0.15, rarity: 'raro', tracks: ['banco'], minHeat: 2 },
  { id: 'qaSeco', name: 'QA seco', text: 'O erro volta sem dizer onde.', bonus: 0.2, rarity: 'raro', tracks: BOTH, minHeat: 2 },
  { id: 'esquema', name: 'Esquema escondido', text: 'Você só vê o nome das tabelas.', bonus: 0.2, rarity: 'raro', tracks: ['banco'], minHeat: 2 },
  { id: 'colega', name: 'Código do colega', text: 'Uma tarefa usa a função de um colega. Ela tem um bug.', bonus: 0.2, rarity: 'raro', tracks: ['codigo'], minHeat: 2 },
  { id: 'urgente', name: 'Urgente!', text: 'Um pedido urgente interrompe o seu. 6 min.', bonus: 0.25, rarity: 'epico', tracks: BOTH, minHeat: 2 },
  { id: 'incidente18h', name: 'Incidente das 18h', text: 'O último pedido tem 15 min ou paga metade.', bonus: 0.25, rarity: 'epico', tracks: BOTH, minHeat: 3 },
  { id: 'bugVolta', name: 'Bug que volta', text: 'Um relatório aprovado volta com dado novo.', bonus: 0.25, rarity: 'epico', tracks: ['banco'], minHeat: 3 },
  { id: 'producao', name: 'Banco de produção', text: 'O que você roda fica. Backup custa dinheiro.', bonus: 0.35, rarity: 'lendario', tracks: ['banco'], minHeat: 3 },
]

export const CURSE: Record<CurseId, Curse> = Object.fromEntries(CURSES.map((c) => [c.id, c])) as Record<CurseId, Curse>

export const RARITY_NAME: Record<CurseRarity, string> = { comum: 'Comum', raro: 'Rara', epico: 'Épica', lendario: 'Lendária' }

/**
 * Chance de quantas cartas saem (0, 1, 2, 3, 4) em cada dificuldade.
 * No Normal quase nunca; no Impossível sempre pelo menos uma e às vezes quatro.
 */
export const COUNT_ODDS: Record<number, number[]> = {
  1: [0.88, 0.12, 0, 0, 0],
  2: [0.62, 0.33, 0.05, 0, 0],
  3: [0.4, 0.42, 0.15, 0.03, 0],
  4: [0.18, 0.42, 0.28, 0.12, 0],
  5: [0, 0.3, 0.38, 0.24, 0.08],
}

/** Peso de cada raridade: quanto maior a dificuldade, mais carta rara. */
export function rarityWeight(r: CurseRarity, heat: number): number {
  const h = heatOf(heat).lv
  return r === 'comum' ? 10 : r === 'raro' ? 5 + h : r === 'epico' ? 1 + h : Math.max(0, h - 2)
}

/** Chance de vir pelo menos N cartas (para mostrar no medidor). */
export function atLeast(heat: number, n: number): number {
  const odds = COUNT_ODDS[heatOf(heat).lv]
  return odds.slice(n).reduce((a, b) => a + b, 0)
}

export const poolFor = (track: CurseTrack, heat: number) => CURSES.filter((c) => c.tracks.includes(track) && heatOf(heat).lv >= c.minHeat)

/** Chance de cada raridade aparecer numa carta (para o medidor). */
export function rarityOdds(track: CurseTrack, heat: number): { rarity: CurseRarity; p: number }[] {
  const pool = poolFor(track, heat)
  const total = pool.reduce((a, c) => a + rarityWeight(c.rarity, heat), 0) || 1
  return (['comum', 'raro', 'epico', 'lendario'] as CurseRarity[])
    .map((rarity) => ({ rarity, p: pool.filter((c) => c.rarity === rarity).reduce((a, c) => a + rarityWeight(c.rarity, heat), 0) / total }))
    .filter((x) => x.p > 0)
}

/** Iniciante (Estagiário e Júnior) não pega carta no Normal (v163). */
export const GENTLE_ROLES = ['Estagiário', 'Júnior']
export const noCurses = (heat: number, role?: string) => heatOf(heat).lv === 1 && !!role && GENTLE_ROLES.includes(role)

/** Sorteia as cartas do projeto (sem repetir). */
export function drawCurses(track: CurseTrack, heat: number, rnd: () => number = Math.random, role?: string): CurseId[] {
  if (noCurses(heat, role)) return []
  const odds = COUNT_ODDS[heatOf(heat).lv]
  let r = rnd()
  let n = 0
  while (n < odds.length - 1 && (r -= odds[n]) >= 0) n++
  let pool = poolFor(track, heat)
  const out: CurseId[] = []
  while (out.length < n && pool.length) {
    const total = pool.reduce((a, c) => a + rarityWeight(c.rarity, heat), 0)
    if (total <= 0) break
    let x = rnd() * total
    let k = 0
    while (k < pool.length - 1 && (x -= rarityWeight(pool[k].rarity, heat)) > 0) k++
    out.push(pool[k].id)
    pool = pool.filter((c, j) => j !== k && !clashOf(c.id, out))
  }
  // Ordem da revelação: da mais comum para a mais rara
  const order: CurseRarity[] = ['comum', 'raro', 'epico', 'lendario']
  return out.sort((a, b) => order.indexOf(CURSE[a].rarity) - order.indexOf(CURSE[b].rarity))
}

/* ---------------- Cartas que não combinam ---------------- */

/**
 * Pares que juntos deixam o pedido impossível (v177). A 1ª fica, a 2ª é barrada:
 * no sorteio ela não sai, na escolha aparece trancada e em projeto antigo ela para de valer
 * (o adicional dela continua pago).
 */
export const CLASHES: { keep: CurseId; drop: CurseId; why: string }[] = [
  { keep: 'esquema', drop: 'tresRodadas', why: 'Com o esquema escondido você precisa rodar para descobrir as colunas.' },
  { keep: 'memoria', drop: 'tresRodadas', why: 'A Memória curta faz você refazer a consulta antiga.' },
  { keep: 'qaSeco', drop: 'tresRodadas', why: 'Com o QA seco você só acha o erro rodando e comparando.' },
  { keep: 'semExemplos', drop: 'qaSeco', why: 'Sem exemplo e sem saber onde errou, não tem como achar o erro.' },
]

/** Carta da lista que barra esta (e o motivo), ou null. */
export function clashOf(id: CurseId, list: readonly string[] | undefined): { with: CurseId; why: string } | null {
  for (const c of CLASHES) {
    if (c.keep === id && has(list, c.drop)) return { with: c.drop, why: c.why }
    if (c.drop === id && has(list, c.keep)) return { with: c.keep, why: c.why }
  }
  return null
}

/** Tira da lista as cartas barradas, mantendo as primeiras (as que ele escolheu vêm antes). */
export function settleCurses(list: unknown): CurseId[] {
  const l = cleanCurses(list)
  return l.filter((id) => !CLASHES.some((c) => c.drop === id && l.includes(c.keep)))
}

/** Cartas que ele escolheu na mão/** Cartas que ele escolheu na mão (kv `cartas-escolhidas`): entram em todo projeto novo, junto com as sorteadas. */
export const CHOSEN_KEY = 'cartas-escolhidas'
export type ChosenCurses = Partial<Record<CurseTrack, CurseId[]>>

/** Junta as escolhidas com as sorteadas, sem repetir, da mais comum para a mais rara. */
export function withChosen(drawn: CurseId[], chosen: readonly string[] | undefined, track: CurseTrack): CurseId[] {
  const mine = settleCurses(cleanCurses(chosen).filter((id) => CURSE[id].tracks.includes(track)))
  const out = [...mine]
  // Sorteada que não combina com uma escolhida fica de fora
  for (const id of drawn) if (!out.includes(id) && !clashOf(id, out)) out.push(id)
  const order: CurseRarity[] = ['comum', 'raro', 'epico', 'lendario']
  return out.sort((a, b) => order.indexOf(CURSE[a].rarity) - order.indexOf(CURSE[b].rarity))
}

export const has = (list: readonly string[] | undefined, id: CurseId) => !!list?.includes(id)
export const cleanCurses = (list: unknown): CurseId[] => (Array.isArray(list) ? list.filter((x): x is CurseId => typeof x === 'string' && x in CURSE) : [])

/** Soma dos adicionais das cartas. */
export const curseBonus = (list: readonly string[] | undefined) => cleanCurses(list).reduce((a, id) => a + CURSE[id].bonus, 0)

/* ---------------- Regras com números ---------------- */

/** Incidente das 18h: o último pedido tem este tempo (trabalhando). */
export const INCIDENT_MIN = 15
/** Urgente: tempo para responder (relógio de verdade). */
export const URGENT_MIN = 6
/** Só 3 execuções. */
export const RUN_LIMIT = 3

/** Backup do banco de produção: metade do salário de uma entrega 10 do cargo. */
export const backupCost = (rate: number) => Math.max(20, Math.round(rate * 0.5))

/** Texto para a IA ao montar o projeto (só as cartas que mudam o pedido). */
export function cursePromptRules(list: readonly string[] | undefined, track: CurseTrack): string {
  const out: string[] = []
  if (has(list, 'memoria'))
    out.push('MEMÓRIA CURTA: do 2º pedido em diante, cada pedido depende do resultado do anterior ("pega aqueles clientes que deram no relatório de antes e..."), sem repetir o filtro por extenso. A dependência é sempre de VALORES que aparecem no pedido anterior (nomes, cidades, ids, datas); a "solucao" usa esses valores direto (sem subconsulta se o cargo não usa subconsulta); quem não lembrou relê o pedido antigo e refaz a consulta. A referência tem que ser achável SÓ pelo texto do pedido antigo + o banco (nunca "a primeira daquela lista" sem dizer a ordem: diga "a primeira em ordem alfabética"). A "solucao" de cada pedido continua completa e sozinha.')
  if (has(list, 'memoria'))
    out.push('MEMÓRIA CURTA no NÍVEL DE CAOS 5 (pedido por exemplo): a ligação com o pedido anterior vai na frase de para que serve ("dos clientes daquela lista de antes"); a amostra de linhas continua igual.')
  if (has(list, 'semExemplos') && track === 'codigo')
    out.push('SEM EXEMPLOS: a mensagem NUNCA traz exemplos de entrada → saída, nem no NÍVEL DE CAOS 5 (aí o gerente descreve a regra em 1 ou 2 frases curtas e objetivas no lugar dos exemplos). Tudo que os testes cobram tem que estar dito em palavras na mensagem, nos critérios ou no arquivo.')
  if (has(list, 'ferias'))
    out.push('GERENTE DE FÉRIAS: ninguém responde perguntas neste projeto. Nenhum pedido pode ser vago nem depender de perguntar: vale mais que a regra de pedido vago do cargo. Tudo que a conferência cobra tem que dar para descobrir pelo que está na tela (mensagem, exemplos, dados, arquivo).')
  if (has(list, 'colega') && track === 'codigo')
    out.push('CÓDIGO DO COLEGA: em UMA tarefa (não a primeira), o "codigoExtra" traz uma função auxiliar pronta que um colega escreveu (com o nome dele num comentário, tipo "# feito pelo Júlio, já testei") e que a tarefa precisa usar. Ela tem UM bug sutil (borda, arredondamento, comparação) que faz um dos testes falhar se ele confiar nela. A mensagem não avisa do bug. Use só recursos do cargo.')
  return out.join('\n')
}
