import { describe, expect, it } from 'vitest'
import { addBatch, addVariants, advance, defaultRushState, finish, localCheck, localTheoryCheck, override, parseLoose, parseNum, planBatch, rawList, type RushQ, type RushState, looksLikeCalc, tiposFor } from './rush'

const name = (id: string) => ({ fis: 'Física', bio: 'Biologia' })[id] ?? id
const topicName = (id: string) => ({ t1: 'Cinemática', t2: 'Dinâmica' })[id]

function stateWith(...subs: string[]): RushState {
  const S = defaultRushState()
  S.cfg.subjects = subs.map((id) => ({ id, focus: '', topicIds: [] }))
  S.started = true
  return S
}
const rawQ = (over: Partial<Record<string, unknown>> = {}) => ({
  materia: 'Física',
  topico: 'Cinemática',
  conceito: 'MRU',
  tipo: 'conta',
  formato: 'multipla',
  enunciado: 'Um carro anda 100 m em 10 s. Velocidade?',
  alternativas: ['5 m/s', '10 m/s', '20 m/s', '1 m/s', '50 m/s'],
  correta: 1,
  gabarito: '10 m/s',
  unidade: 'm/s',
  valor: 10,
  tolerancia: 0.02,
  resolucao: '1) v = d/t\n2) 100/10 = 10',
  erros: ['', '', '', '', ''],
  ideia: 'v = d/t',
  dica: 'Divida',
  dificuldade: 3,
  ...over,
})

describe('JSON tolerante', () => {
  it('aceita LaTeX com barra simples e cercas de código', () => {
    const v = parseLoose('```json\n[{"enunciado": "Calcule $\\frac{1}{2}$"}]\n```') as { enunciado: string }[]
    expect(v[0].enunciado).toContain('\\frac')
  })
  it('acha a lista dentro de "questoes"', () => {
    expect(rawList({ questoes: [{ a: 1 }] })).toHaveLength(1)
    expect(rawList('x')).toEqual([])
  })
})

describe('correção local', () => {
  const q = { valor: 0.25, tolerancia: 0.02, unidade: 'm/s', gabarito: '0,25 m/s' } as RushQ
  it('números em vários formatos', () => {
    expect(parseNum('1/4')?.v).toBe(0.25)
    expect(parseNum('2,5x10^3')?.v).toBe(2500)
    expect(parseNum('1.000')?.v).toBe(1000)
  })
  it('valor com tolerância e unidade', () => {
    expect(localCheck(q, '0,25')).toBe(true)
    expect(localCheck(q, '0.251 m/s')).toBe(true)
    expect(localCheck(q, '0,25 km/h')).toBeNull()
    expect(localCheck(q, '0,3')).toBeNull()
  })
  it('teoria: ignora artigos, acentos e plural', () => {
    const t = { valor: null, gabarito: 'A mitocôndria' } as RushQ
    expect(localTheoryCheck(t, 'mitocondrias')).toBe(true)
    expect(localTheoryCheck(t, 'ribossomo')).toBeNull()
  })
})

describe('fila e dificuldade', () => {
  it('primeira leva passa pelas matérias e começa fácil', () => {
    const S = stateWith('fis', 'bio')
    const plan = planBatch(S, 5, topicName)
    expect(plan.map((p) => p.d)).toEqual([2, 3, 4, 3, 5])
    expect(new Set(plan.map((p) => p.s.id))).toEqual(new Set(['fis', 'bio']))
  })
  it('tópicos escolhidos viram assunto e topicId', () => {
    const S = stateWith('fis')
    S.cfg.subjects[0].topicIds = ['t1']
    const plan = planBatch(S, 2, topicName)
    expect(plan[0].focus).toEqual({ label: 'Cinemática', topicId: 't1' })
    addBatch(S, plan, [rawQ({ topico: '' }), rawQ()])
    expect(S.queue[0].topicId).toBe('t1')
    expect(S.queue[0].materia).toBe('fis')
  })
  it('usa a matéria que a IA escreveu, mesmo se ela devolver fora de ordem', () => {
    const S = stateWith('fis', 'bio')
    const plan = planBatch(S, 2, topicName)
    const nm = (id: string) => (id === 'fis' ? 'Física' : 'Biologia')
    const order = plan.map((p) => p.s.id)
    // a IA devolve as duas questões na ordem invertida
    const raw = [...order].reverse().map((id) => rawQ({ materia: nm(id), conceito: `c-${id}` }))
    addBatch(S, plan, raw, nm)
    for (const q of S.queue) expect(q.conceito).toBe(`c-${q.materia}`)
  })
  it('acertar sobe a dificuldade; errar desce e pede 3 variações', () => {
    const S = stateWith('fis')
    addBatch(S, planBatch(S, 2, topicName), [rawQ(), rawQ()])
    advance(S, name)
    const lv = S.level
    expect(finish(S, { correct: true, conf: 'certeza', hintUsed: false, usedFifty: false }, name)).toBeNull()
    expect(S.level).toBeGreaterThan(lv)
    expect(S.stats.streak).toBe(1)
    expect(S.score).toBeGreaterThan(0)
    advance(S, name)
    const req = finish(S, { correct: false, conf: 'acho', hintUsed: false, usedFifty: false }, name)
    expect(req?.n).toBe(3)
    expect(S.stats.streak).toBe(1) // o escudo segurou o combo
    expect(S.items.shield).toBe(0)
    expect(S.families[req!.q.family].last).toBe('errou')
  })
  it('variações entram nas posições +3, +7 e +12', () => {
    const S = stateWith('fis')
    for (let i = 0; i < 3; i++) addBatch(S, planBatch(S, 5, topicName), Array.from({ length: 5 }, () => rawQ()))
    advance(S, name)
    const q = S.current!
    const sp = addVariants(S, q, [rawQ(), rawQ(), rawQ()], 3, {})
    expect(sp?.n).toBe(3)
    const pos = S.queue.map((x, i) => (x.kind === 'revisao' ? i : -1)).filter((i) => i >= 0)
    expect(pos).toEqual([2, 6, 11])
    expect(S.queue[2].family).toBe(q.family)
  })
  it('"na real eu acertei" desfaz o erro e cancela as revisões', () => {
    const S = stateWith('fis')
    S.items.shield = 0
    addBatch(S, planBatch(S, 3, topicName), [rawQ(), rawQ(), rawQ()])
    advance(S, name)
    const q = S.current!
    finish(S, { correct: false, conf: 'acho', hintUsed: false, usedFifty: false }, name)
    addVariants(S, q, [rawQ()], 1, {})
    override(S)
    expect(S.stats.correct).toBe(1)
    expect(S.queue.some((x) => x.parentQ === q.id)).toBe(false)
    expect(S.families[q.family]).toBeUndefined()
  })
})

describe('teoria × conta', () => {
  it('mistura vira tipo por questão', () => {
    expect(tiposFor(0, 5)).toEqual(['teoria', 'teoria', 'teoria', 'teoria', 'teoria'])
    expect(tiposFor(100, 3)).toEqual(['conta', 'conta', 'conta'])
    expect(tiposFor(50, 10).filter((t) => t === 'conta')).toHaveLength(5)
  })
  it('reconhece questão de conta mesmo marcada como teoria', () => {
    expect(looksLikeCalc({ alternativas: ['15 km/h', '30 km/h', '60 km/h', '32 km/h', '10 km/h'], resolucao: '1. v = 30/2 = 15 km/h' })).toBe(true)
    expect(looksLikeCalc({ alternativas: ['Inércia', 'Ação e reação', 'Gravitação', 'Conservação da energia', 'Empuxo'], valor: null, unidade: '', resolucao: '1. Corpo tende a manter o movimento (inércia).' })).toBe(false)
    expect(looksLikeCalc({ alternativas: ['1889', '1822', '1888', '1930', '1964'], resolucao: '1. A República foi proclamada em 1889.' })).toBe(false)
  })
})

describe('só teoria na revisão', () => {
  it('variação com conta não entra e a fila perde as contas antigas', () => {
    const S = defaultRushState()
    S.cfg.mix = 0
    const q = { id: 'x', family: 'x', materia: 'fis', conceito: 'Circuitos', topico: 'Eletricidade', tipo: 'teoria', formato: 'aberta', alternativas: [], enunciado: 'a', gabarito: 'b', resolucao: '', dificuldade: 4 } as unknown as RushQ
    S.queue.push({ ...q, id: 'velha', tipo: 'teoria', resolucao: '1. P = 12/20 = 0,6' } as RushQ)
    const conta = { enunciado: 'Calcule a razão P2/P1', formato: 'aberta', tipo: 'conta', valor: 4, unidade: '', resolucao: '1. P1 = 36/40' }
    const teoria = { enunciado: 'Em paralelo, o brilho de cada lâmpada aumenta ou diminui?', formato: 'aberta', tipo: 'teoria', gabarito: 'aumenta', resolucao: '1. Cada uma recebe a tensão toda.' }
    addVariants(S, q, [conta, teoria], 2, { offs: [0, 1] })
    expect(S.queue.map((x) => x.enunciado)).toEqual(['Em paralelo, o brilho de cada lâmpada aumenta ou diminui?'])
  })
})
