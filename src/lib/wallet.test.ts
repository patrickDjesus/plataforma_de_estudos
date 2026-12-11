import { describe, expect, it } from 'vitest'
import { BILLS, RATE, computeWallet, lastFriday, nextFriday, pay, walletEarnings, type Earning } from './wallet'
import type { CodeChallenge, WalletEvent } from '../db/types'

const DAY = 86_400_000
// segunda, 5 de jan de 2026
const MON = new Date(2026, 0, 5, 10).getTime()
const FRI = new Date(2026, 0, 9).getTime()

describe('carteira', () => {
  it('sexta: próxima e última', () => {
    expect(nextFriday(MON)).toBe(FRI)
    expect(nextFriday(FRI)).toBe(FRI + 7 * DAY)
    expect(lastFriday(MON + 6 * DAY)).toBe(FRI)
  })

  it('paga pelo cargo e pela nota; ver solução não paga', () => {
    expect(pay('Estagiário', 10)).toBe(RATE['Estagiário'])
    expect(pay('Júnior', 7)).toBe(77)
    const code = [
      { career: { role: 'Estagiário', score: 10, at: MON } },
      { career: { role: 'Estagiário', score: 0, at: MON + 1, fail: true } },
      {},
    ] as unknown as CodeChallenge[]
    const e = walletEarnings(code, [], [], [], [])
    expect(e).toHaveLength(1)
    expect(e[0].amount).toBe(60)
  })

  it('5 notas 10 seguidas dão bônus de sequência', () => {
    const code = Array.from({ length: 6 }, (_, i) => ({ career: { role: 'Estagiário', score: 10, at: MON + i } })) as unknown as CodeChallenge[]
    const e = walletEarnings(code, [], [], [], [])
    expect(e.filter((x) => x.kind === 'sequencia')).toHaveLength(1)
  })

  it('o salário cai na hora e a sexta só fecha o holerite', () => {
    const earn: Earning[] = [{ at: MON, amount: 100, kind: 'treino' }]
    const before = computeWallet(earn, [], MON + DAY)
    expect(before.saldo).toBe(100)
    expect(before.weekEarned).toBe(100)
    expect(before.earned).toBe(100)
    const after = computeWallet(earn, [], FRI + 1000)
    expect(after.saldo).toBe(100)
    expect(after.weekEarned).toBe(0)
    expect(after.payslips[0].gross).toBe(100)
  })

  it('compra, poupança rende e casa traz contas', () => {
    const earn: Earning[] = [
      { at: MON, amount: 5000, kind: 'treino' },
      { at: MON + 7 * DAY, amount: 500, kind: 'treino' },
    ]
    const ev: WalletEvent[] = [
      { id: 'a', at: FRI + DAY, kind: 'compra', item: 'casa-1', amount: 3000 },
      { id: 'b', at: FRI + DAY + 1, kind: 'deposito', amount: 1000 },
    ]
    const w = computeWallet(earn, ev, FRI + 7 * DAY + 1000)
    expect(w.home).toBe(1)
    expect(w.owned.has('casa-1')).toBe(true)
    expect(w.savings).toBe(1010)
    // 5000 - 3000 - 1000 + 500 - contas
    expect(w.saldo).toBe(1500 - BILLS[1])
  })

  it('semana sem trabalho não cobra contas', () => {
    const earn: Earning[] = [{ at: MON, amount: 4000, kind: 'treino' }]
    const ev: WalletEvent[] = [{ id: 'a', at: FRI + DAY, kind: 'compra', item: 'casa-1', amount: 3000 }]
    const w = computeWallet(earn, ev, FRI + 21 * DAY)
    expect(w.saldo).toBe(1000)
  })

  it('consumível não vira item comprado', () => {
    const earn: Earning[] = [{ at: MON, amount: 500, kind: 'treino' }]
    const ev: WalletEvent[] = [{ id: 'a', at: FRI + DAY, kind: 'compra', item: 'cafe', amount: 40, ref: 'x' }]
    const w = computeWallet(earn, ev, FRI + 2 * DAY)
    expect(w.owned.has('cafe')).toBe(false)
    expect(w.used).toHaveLength(1)
    expect(w.saldo).toBe(460)
  })
})
