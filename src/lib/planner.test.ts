import { describe, expect, it } from 'vitest'
import type { Subject, Topic } from '../db/types'
import { applyCarryOver, buildSlots, orderTopics, planWeek, rotateForWeek, subtract, type PlanInput } from './planner'

const sub = (id: string, areaId: Subject['areaId'], extra: Partial<Subject> = {}): Subject => ({
  id,
  areaId,
  name: id,
  color: '#000000',
  weight: 3,
  mandatory: false,
  createdAt: 0,
  ...extra,
})

const evening = [{ start: 19 * 60, end: 22 * 60 }]
const base = (over: Partial<PlanInput> = {}): PlanInput => ({
  weekId: '2026-11-09', // segunda
  availability: [evening, evening, evening, evening, evening, [], []],
  percents: { faculdade: 70, ensino: 20, idiomas: 10 },
  subjects: [sub('calc', 'faculdade'), sub('fis', 'faculdade'), sub('hist', 'ensino'), sub('ing', 'idiomas')],
  topics: [],
  busy: [],
  settings: { blockMinutes: 50, minBlockMinutes: 25, breakMinutes: 10, maxSameSubjectInRow: 2 },
  now: new Date(2026, 10, 9, 8, 0), // segunda 08:00
  ...over,
})

describe('subtract', () => {
  it('remove o meio de uma janela', () => {
    expect(subtract({ start: 0, end: 100 }, [{ start: 40, end: 60 }])).toEqual([
      { start: 0, end: 40 },
      { start: 60, end: 100 },
    ])
  })
})

describe('buildSlots', () => {
  it('horário fixo: o bloco que foi para outro dia não é reposto no dia de origem', () => {
    const moved = { date: '2026-11-10', start: 19 * 60, end: 19 * 60 + 50, kind: 'study' as const, from: '2026-11-09' }
    const slots = buildSlots(base({ busy: [moved] }))
    expect(slots.filter((s) => s.date === '2026-11-09').reduce((a, s) => a + s.end - s.start, 0)).toBe(100)
  })
  it('corta 19–22h em 3 blocos de 50 min com pausa', () => {
    const slots = buildSlots(base())
    expect(slots.filter((s) => s.date === '2026-11-09')).toHaveLength(3)
    expect(slots).toHaveLength(15)
  })

  it('no meio da semana, ignora dias e horários passados', () => {
    const slots = buildSlots(base({ now: new Date(2026, 10, 11, 20, 0) })) // quarta 20:00
    expect(slots.every((s) => s.date >= '2026-11-11')).toBe(true)
    expect(slots.filter((s) => s.date === '2026-11-11').every((s) => s.start >= 20 * 60)).toBe(true)
  })

  it('respeita compromissos', () => {
    const slots = buildSlots(base({ busy: [{ date: '2026-11-09', start: 19 * 60, end: 22 * 60 }] }))
    expect(slots.some((s) => s.date === '2026-11-09')).toBe(false)
  })
})

describe('planWeek', () => {
  it('respeita aproximadamente o percentual das áreas', () => {
    const plan = planWeek(base())
    const fac = plan.filter((b) => b.subjectId === 'calc' || b.subjectId === 'fis').length
    expect(fac / plan.length).toBeGreaterThanOrEqual(0.66)
  })

  it('nunca põe mais de 2 blocos seguidos da mesma matéria', () => {
    const plan = planWeek(base())
    for (let i = 2; i < plan.length; i++) {
      const [a, b, c] = [plan[i - 2], plan[i - 1], plan[i]]
      if (a.date === c.date) expect(a.subjectId === b.subjectId && b.subjectId === c.subjectId).toBe(false)
    }
  })

  it('prazo próximo aumenta a fatia da matéria', () => {
    const normal = planWeek(base()).filter((b) => b.subjectId === 'calc').length
    const urgent = planWeek(
      base({ subjects: [sub('calc', 'faculdade', { deadline: '2026-11-11' }), sub('fis', 'faculdade'), sub('hist', 'ensino'), sub('ing', 'idiomas')] }),
    ).filter((b) => b.subjectId === 'calc').length
    expect(urgent).toBeGreaterThan(normal)
  })

  it('distribui tópicos pendentes em ordem', () => {
    const topics: Topic[] = [
      { id: 't2', subjectId: 'calc', name: 'Derivadas', order: 2, done: false, studiedSeconds: 0 },
      { id: 't1', subjectId: 'calc', name: 'Limites', order: 1, done: false, studiedSeconds: 0 },
      { id: 't0', subjectId: 'calc', name: 'Funções', order: 0, done: true, studiedSeconds: 0 },
    ]
    const calc = planWeek(base({ topics, topicsInBlocks: true })).filter((b) => b.subjectId === 'calc')
    expect(calc[0].topicId).toBe('t1')
    expect(calc[1].topicId).toBe('t2')
  })

  it('replanejar não repete o mesmo tópico na semana (perdido vai para o fim da fila)', () => {
    const topics: Topic[] = [0, 1, 2, 3].map((i) => ({ id: `p${i}`, subjectId: 'hist', name: `P${i}`, order: i, done: false, studiedSeconds: 0 }))
    // Segunda: "P0" perdido; terça: "P1" estudado. Replanejando na quarta:
    const busy = [
      { date: '2026-11-09', start: 1140, end: 1190, kind: 'study' as const, topicId: 'p0', missed: true, done: false },
      { date: '2026-11-10', start: 1140, end: 1190, kind: 'study' as const, topicId: 'p1', done: true },
    ]
    const hist = planWeek(base({ topics, busy, topicsInBlocks: true, now: new Date(2026, 10, 11, 8, 0) })).filter((b) => b.subjectId === 'hist')
    expect(hist.map((b) => b.topicId)).toEqual(['p2', 'p3'])
    // sem tópicos novos sobrando, o perdido volta antes do já estudado
    expect(rotateForWeek(topics.slice(0, 2), busy).map((t) => t.id)).toEqual(['p0', 'p1'])
  })

  it('por padrão o bloco de estudo é só da matéria (sem tópico marcado)', () => {
    const topics: Topic[] = [{ id: 't1', subjectId: 'calc', name: 'Limites', order: 1, done: false, studiedSeconds: 0 }]
    const calc = planWeek(base({ topics })).filter((b) => b.subjectId === 'calc')
    expect(calc.length).toBeGreaterThan(0)
    expect(calc.every((b) => b.topicId === undefined)).toBe(true)
  })

  it('encaixa revisões a partir do vencimento, até 20% da semana', () => {
    const reviews = [
      { topicId: 'r1', subjectId: 'calc', due: '2026-11-11' },
      { topicId: 'r2', subjectId: 'hist', due: '2026-11-01' },
    ]
    const plan = planWeek(base({ reviews, settings: { ...base().settings, reviewMinutes: 20, maxReviewShare: 0.2 } }))
    const rev = plan.filter((b) => b.kind === 'revisao')
    expect(rev).toHaveLength(2)
    expect(rev.find((b) => b.topicId === 'r1')!.date >= '2026-11-11').toBe(true)
    expect(rev.find((b) => b.topicId === 'r2')!.date).toBe('2026-11-09') // atrasada: primeiro horário
    // estudo não sobrepõe a revisão
    const r1 = rev.find((b) => b.topicId === 'r1')!
    expect(plan.some((b) => b.kind === 'study' && b.date === r1.date && b.start < r1.end && b.end > r1.start)).toBe(false)
  })

  it('respeita o teto de revisões', () => {
    const reviews = Array.from({ length: 40 }, (_, i) => ({ topicId: `r${i}`, subjectId: 'calc', due: '2026-11-09' }))
    const plan = planWeek(base({ reviews, settings: { ...base().settings, reviewMinutes: 20, maxReviewShare: 0.2 } }))
    const revMin = plan.filter((b) => b.kind === 'revisao').reduce((a, b) => a + b.end - b.start, 0)
    const allMin = plan.reduce((a, b) => a + b.end - b.start, 0)
    expect(revMin / allMin).toBeLessThanOrEqual(0.21)
  })

  it('conteúdo perdido ganha prioridade dentro da área', () => {
    const normal = planWeek(base()).filter((b) => b.subjectId === 'fis').length
    const carried = planWeek(base({ carryOver: { fis: 200 } })).filter((b) => b.subjectId === 'fis').length
    expect(carried).toBeGreaterThan(normal)
  })

  it('tópicos fracos já estudados vêm primeiro; concluídos muito fracos voltam', () => {
    const topics: Topic[] = [
      { id: 'a', subjectId: 'calc', name: 'A', order: 0, done: false, studiedSeconds: 0 },
      { id: 'b', subjectId: 'calc', name: 'B', order: 1, done: false, studiedSeconds: 0 },
      { id: 'c', subjectId: 'calc', name: 'C', order: 2, done: true, studiedSeconds: 0 },
      { id: 'd', subjectId: 'calc', name: 'D', order: 3, done: true, studiedSeconds: 0 },
    ]
    expect(orderTopics(topics, { b: 45, c: 20, d: 90 }).map((t) => t.id)).toEqual(['c', 'b', 'a'])
  })

  it('matéria com domínio baixo ganha mais tempo', () => {
    const normal = planWeek(base()).filter((b) => b.subjectId === 'fis').length
    const fraca = planWeek(base({ subjectMastery: { fis: 10, calc: 90 } })).filter((b) => b.subjectId === 'fis').length
    expect(fraca).toBeGreaterThan(normal)
  })

  it('sem matérias, não gera nada', () => {
    expect(planWeek(base({ subjects: [] }))).toEqual([])
  })
})

describe('modo flexível (horas por dia)', () => {
  const flex = (over: Partial<PlanInput> = {}) => base({ dailyMinutes: [120, 90, 0, 60, 0, 180, 0], settings: { blockMinutes: 50, minBlockMinutes: 25, breakMinutes: 0, maxSameSubjectInRow: 2 }, ...over })
  it('divide as horas de cada dia em blocos que somam exatamente a meta', () => {
    const slots = buildSlots(flex())
    const sum = (d: string) => slots.filter((s) => s.date === d).reduce((a, s) => a + s.end - s.start, 0)
    expect(sum('2026-11-09')).toBe(120)
    expect(sum('2026-11-10')).toBe(90)
    expect(sum('2026-11-11')).toBe(0)
    expect(sum('2026-11-14')).toBe(180)
    // 120 = 50 + 70: o resto de 20 min (menor que o mínimo) junta no último bloco
    expect(slots.filter((s) => s.date === '2026-11-09').map((s) => s.end - s.start)).toEqual([50, 70])
  })
  it('hoje vale inteiro, mesmo à noite', () => {
    const slots = buildSlots(flex({ now: new Date(2026, 10, 9, 22, 30) }))
    expect(slots.filter((s) => s.date === '2026-11-09').reduce((a, s) => a + s.end - s.start, 0)).toBe(120)
  })
  it('o que já foi feito no dia desconta da meta', () => {
    const slots = buildSlots(flex({ busy: [{ date: '2026-11-09', start: 360, end: 410, kind: 'study', done: true }] }))
    expect(slots.filter((s) => s.date === '2026-11-09').reduce((a, s) => a + s.end - s.start, 0)).toBe(70)
  })
  it('bloco arrastado para outro dia leva o tempo junto (o dia de origem não ganha outro no lugar)', () => {
    const moved = { date: '2026-11-10', start: 360, end: 410, kind: 'study' as const, from: '2026-11-09' }
    const slots = buildSlots(flex({ busy: [moved] }))
    const sum = (d: string) => slots.filter((s) => s.date === d).reduce((a, s) => a + s.end - s.start, 0)
    expect(sum('2026-11-09')).toBe(70)
    expect(sum('2026-11-10')).toBe(90)
  })
  it('planWeek preenche as horas com matérias', () => {
    const plan = planWeek(flex())
    expect(plan.reduce((a, b) => a + b.end - b.start, 0)).toBe(450)
  })

  it('atraso de uma área não engole as outras (semana temática continua aparecendo)', () => {
    const subs: Subject[] = [
      { id: 'fac', name: 'Faculdade', areaId: 'faculdade', color: '#000', weight: 1 } as Subject,
      { id: 'bio', name: 'Biologia', areaId: 'ensino', color: '#000', weight: 1 } as Subject,
      { id: 'ing', name: 'Inglês', areaId: 'idiomas', color: '#000', weight: 1 } as Subject,
    ]
    const targets = new Map([['fac', 470], ['bio', 94], ['ing', 62]])
    applyCarryOver(targets, { subjects: subs, carryOver: { fac: 400, ing: 150 } })
    expect(Math.round(targets.get('fac')!)).toBe(470)
    expect(Math.round(targets.get('bio')!)).toBe(94)
    expect(Math.round(targets.get('ing')!)).toBe(62)
  })

  it('atraso puxa tempo das outras matérias da mesma área', () => {
    const subs: Subject[] = [
      { id: 'a', name: 'A', areaId: 'ensino', color: '#000', weight: 1 } as Subject,
      { id: 'b', name: 'B', areaId: 'ensino', color: '#000', weight: 1 } as Subject,
    ]
    const targets = new Map([['a', 100], ['b', 100]])
    applyCarryOver(targets, { subjects: subs, carryOver: { a: 100 } })
    expect(Math.round(targets.get('a')!)).toBe(133)
    expect(Math.round(targets.get('b')!)).toBe(67)
  })
})

describe('reuseBlocks (replanejar sem apagar tudo)', () => {
  it('reaproveita blocos iguais e parecidos, só apaga o que sobra', async () => {
    const { reuseBlocks } = await import('../db/repo')
    const base = { weekId: 'w', kind: 'study' as const, done: false, studiedSeconds: 0, auto: true }
    const old = [
      { ...base, id: 'a', date: '2026-12-08', start: 600, end: 650, subjectId: 'bio' },
      { ...base, id: 'b', date: '2026-12-08', start: 660, end: 710, subjectId: 'ing' },
      { ...base, id: 'c', date: '2026-12-09', start: 600, end: 650, subjectId: 'bio' },
    ]
    const planned = [
      { ...base, date: '2026-12-08', start: 600, end: 650, subjectId: 'bio' }, // igual a "a"
      { ...base, date: '2026-12-08', start: 700, end: 750, subjectId: 'ing' }, // "b" em outro horário
      { ...base, date: '2026-12-10', start: 600, end: 650, subjectId: 'his' }, // novo
    ]
    const r = reuseBlocks(old, planned)
    expect(r.keep).toEqual(['a'])
    expect(r.update.map((u) => [u.id, u.start])).toEqual([['b', 700]])
    expect(r.add).toHaveLength(1)
    expect(r.remove).toEqual(['c'])
  })
})

describe('estudo fixo conta na cota (v161)', () => {
  it('fixar blocos de uma matéria não muda as horas de cada matéria na semana', () => {
    const subjects = [sub('calc', 'faculdade'), sub('mat', 'ensino'), sub('ing', 'idiomas')]
    const input = (busy: PlanInput['busy']) =>
      base({ subjects, busy, availability: [[], [], [], [], [], [], []], dailyMinutes: [180, 180, 180, 180, 180, 180, 0], settings: { blockMinutes: 50, minBlockMinutes: 25, breakMinutes: 0, maxSameSubjectInRow: 2 } })
    const sum = (bs: { subjectId?: string; start: number; end: number }[], id: string) => bs.filter((b) => b.subjectId === id).reduce((a, b) => a + b.end - b.start, 0)
    const free = planWeek(input([]))
    let busy: PlanInput['busy'] = []
    for (let k = 0; k < 3; k++) {
      const f = planWeek(input(busy)).find((b) => b.subjectId === 'calc' && !busy.some((x) => x.date === b.date && x.start === b.start))!
      busy = [...busy, { ...f }]
    }
    const again = planWeek(input(busy))
    for (const id of ['calc', 'mat', 'ing']) expect(sum(again, id) + sum(busy, id)).toBe(sum(free, id))
  })
})
