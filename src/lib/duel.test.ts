import { describe, expect, it } from 'vitest'
import { duelNow, duelPrizes, weekStart, type DuelInput } from './duel'

const at = (d: number, h = 12) => new Date(2026, 11, d, h).getTime()
const iso = (d: number) => `2026-12-${String(d).padStart(2, '0')}`

describe('duelo da semana', () => {
  it('semana começa na segunda', () => {
    expect(new Date(weekStart(at(13))).getDate()).toBe(7)
    expect(new Date(weekStart(at(14))).getDate()).toBe(14)
  })
  it('compara só o mesmo trecho da semana passada', () => {
    const input: DuelInput = {
      sessions: [
        { at: at(1), seconds: 3600 }, // terça passada
        { at: at(5), seconds: 3600 }, // sábado passado: fica fora se hoje é terça
        { at: at(8), seconds: 1800 },
      ],
      blocks: [iso(8), iso(8)],
      practice: [{ date: iso(1), done: 30 }],
      dutyDays: [iso(8)],
      rank: [{ at: at(8), delta: 20 }],
    }
    const d = duelNow(input, at(8, 20))
    expect(d.past.min).toBe(60)
    expect(d.me.min).toBe(30)
    expect(d.me.blocos).toBe(2)
    expect(d.wins).toBe(3) // blocos, obrigatório, rank
    expect(d.losses).toBe(2) // minutos, questões
  })
  it('paga semana fechada com 3+ vitórias', () => {
    const input: DuelInput = { sessions: [{ at: at(9), seconds: 600 }], blocks: [iso(9)], practice: [{ date: iso(10), done: 5 }], dutyDays: [], rank: [] }
    const p = duelPrizes(input, at(15))
    expect(p).toHaveLength(1)
    expect(new Date(p[0].at).getDate()).toBe(14)
    expect(duelPrizes(input, at(13))).toHaveLength(0)
  })
  it('minutos de inglês entram e 3 x 3 não paga', () => {
    const base: DuelInput = { sessions: [{ at: at(9), seconds: 600 }], blocks: [iso(9)], practice: [{ date: iso(10), done: 5 }], dutyDays: [], rank: [] }
    // semana passada (30/11 a 06/12) ganha em obrigatório, rank e inglês; esta ganha em minutos, blocos e questões
    const input: DuelInput = { ...base, dutyDays: [iso(2)], rank: [{ at: at(2), delta: 10 }], english: [{ date: iso(3), seconds: 1200 }] }
    expect(duelPrizes(input, at(15))).toHaveLength(0)
    const won: DuelInput = { ...input, english: [{ date: iso(3), seconds: 1200 }, { date: iso(10), seconds: 2400 }] }
    expect(duelPrizes(won, at(15))).toHaveLength(1)
  })
})
