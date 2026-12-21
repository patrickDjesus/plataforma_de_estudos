import type { CareerExam, CareerMark, CodeChallenge, OfficeProject, SqlChallenge, SqlProject, WalletEvent } from '../db/types'
import { ROLES, type Role } from './career'
import { ITEM, SETS } from './shopCatalog'
import { heatOf, slowFactor } from './heat'
import { INCIDENT_MIN, curseBonus, has } from './curses'

/*
 * Salário do modo carreira. Dinheiro de mentira: não compra cargo, nota nem requisito.
 * Ganha por entrega (cargo × nota), bônus de projeto, sequência limpa e promoção.
 * O salário cai na conta na hora da entrega. Na sexta sai o holerite (resumo da semana), a poupança rende e as contas da casa são pagas.
 */

/** Valor de uma entrega nota 10, por cargo. */
export const RATE: Record<Role, number> = { Estagiário: 60, Júnior: 110, 'Júnior+': 160, Pleno: 240, Sênior: 340, 'Tech Lead': 460 }
export const SAVINGS_RATE = 0.01
export const CLEAN_STREAK = 5

export type EarnKind = 'treino' | 'pipeline' | 'desafio_sql' | 'empresarial' | 'projeto' | 'sequencia' | 'promocao' | 'temporada' | 'chefao' | 'duelo' | 'turno' | 'caso' | 'auditoria' | 'obrigatorio' | 'ingles'
export const EARN_LABEL: Record<EarnKind, string> = {
  treino: 'Treino de código',
  pipeline: 'Pipelines',
  desafio_sql: 'Desafios de banco',
  empresarial: 'Pedidos do Empresarial',
  projeto: 'Bônus de projeto entregue',
  sequencia: 'Bônus de sequência limpa',
  promocao: 'Bônus de promoção',
  temporada: 'Prêmio da temporada do rank',
  chefao: 'Chefão de domingo',
  duelo: 'Duelo da semana',
  turno: 'Turno ao vivo (SQL)',
  caso: 'Casos SQL resolvidos',
  auditoria: 'Auditoria da semana',
  obrigatorio: 'Obrigatório do dia fechado',
  ingles: 'Treinos de inglês',
}

/** Prêmios que não vêm das entregas (temporada do rank, chefão, duelo): já calculados fora. */
export type Prize = { at: number; amount: number; kind: 'temporada' | 'chefao' | 'duelo' | 'turno' | 'caso' | 'auditoria' | 'obrigatorio' | 'ingles' }

/** Estudo do dia a dia também paga (desde v162): obrigatório fechado e rodadas do treino de inglês (até 3/dia). */
export const DUTY_PAY = 50
export const ENGLISH_PAY = 20
export const STUDY_PAY_SINCE = '2026-12-21'
const dayAt = (iso: string, min: number) => new Date(iso + 'T00:00:00').getTime() + min * 60000
export function studyPrizes(dutyDays: Iterable<string>, enRounds: { id: string; rounds: number }[]): Prize[] {
  const out: Prize[] = []
  for (const d of dutyDays) if (d >= STUDY_PAY_SINCE) out.push({ at: dayAt(d, 23 * 60 + 50), amount: DUTY_PAY, kind: 'obrigatorio' })
  for (const r of enRounds) if (r.id >= STUDY_PAY_SINCE && r.rounds > 0) out.push({ at: dayAt(r.id, 21 * 60), amount: ENGLISH_PAY * Math.min(3, r.rounds), kind: 'ingles' })
  return out
}

export interface Earning {
  at: number
  amount: number
  kind: EarnKind
}

const isRole = (r: string): r is Role => (ROLES as readonly string[]).includes(r)
export const pay = (role: string, score: number) => (isRole(role) ? Math.round((RATE[role] * Math.max(0, Math.min(10, score))) / 10) : 0)

/** Salário de um pedido: cargo × nota, mais o bônus da dificuldade, menos a demora. */
/** Adicional da dificuldade + das cartas de maldição. */
export const boost = (base: number, heat?: number, curses?: readonly string[]) => Math.round(base * (1 + heatOf(heat).bonus + curseBonus(curses)))
/** Cartas que mexem no salário de um pedido: prazo curto e o incidente das 18h no último. */
export type PayMods = { curses?: readonly string[]; last?: boolean }
export const lateCut = (ms: number | undefined, mods?: PayMods) => (mods?.last && has(mods.curses, 'incidente18h') && (ms ?? 0) > INCIDENT_MIN * 60_000 ? 0.5 : 1)
export const taskPay = (role: string, score: number, heat?: number, ms?: number, mods?: PayMods) =>
  Math.round(boost(pay(role, score), heat, mods?.curses) * slowFactor(ms, has(mods?.curses, 'prazoCurto')) * lateCut(ms, mods))
/** Bônus de projeto do Empresarial. */
export const projectBonus = (role: string, grade: number, heat?: number, curses?: readonly string[]) => (isRole(role) ? boost(Math.round(RATE[role] * 4 * (grade / 10)), heat, curses) : 0)
/** Pedido urgente atendido / relatório que aguentou o dado novo: metade de uma entrega 10. */
export const sidePay = (role: string, heat?: number, curses?: readonly string[]) => boost(Math.round(pay(role, 10) / 2), heat, curses)

/** Tudo o que você já ganhou, lido das entregas (vale também para o que foi feito antes da carteira existir). */
export function walletEarnings(code: CodeChallenge[], sql: SqlChallenge[], projects: OfficeProject[], sqlProjects: SqlProject[], exams: CareerExam[], prizes: Prize[] = []): Earning[] {
  const out: Earning[] = prizes.filter((p) => p.amount > 0).map((p) => ({ ...p }))
  const tracks: Record<'codigo' | 'banco', CareerMark[]> = { codigo: [], banco: [] }
  const mark = (m: CareerMark | undefined, kind: EarnKind, track: 'codigo' | 'banco', heat?: number, mods?: PayMods) => {
    if (!m) return
    tracks[track].push(m)
    if (!m.fail) out.push({ at: m.at, amount: taskPay(m.role, m.score, heat, m.ms, mods), kind })
  }
  const side = (p: OfficeProject | SqlProject) => {
    for (const s of [p.urgent, 'comeback' in p ? p.comeback : undefined]) if (s?.paidAt && isRole(p.level)) out.push({ at: s.paidAt, amount: sidePay(p.level, p.heat, p.curses), kind: 'empresarial' })
  }
  for (const c of code) mark(c.career, 'treino', 'codigo')
  for (const c of sql) mark(c.career, c.pipeline ? 'pipeline' : 'desafio_sql', c.pipeline ? 'codigo' : 'banco')
  for (const p of projects) {
    p.tasks.forEach((t, i) => mark(t.career, 'empresarial', 'codigo', p.heat, { curses: p.curses, last: i === p.tasks.length - 1 }))
    side(p)
    if (p.finishedAt && isRole(p.level)) out.push({ at: p.finishedAt, amount: projectBonus(p.level, p.grade ?? 8, p.heat, p.curses), kind: 'projeto' })
  }
  for (const p of sqlProjects) {
    p.tasks.forEach((t, i) => mark(t.career, 'empresarial', 'banco', p.heat, { curses: p.curses, last: i === p.tasks.length - 1 }))
    side(p)
    if (p.finishedAt && isRole(p.level)) out.push({ at: p.finishedAt, amount: projectBonus(p.level, p.grade ?? 10, p.heat, p.curses), kind: 'projeto' })
  }
  for (const e of exams) if (e.passed && isRole(e.next)) out.push({ at: e.at + e.seconds * 1000, amount: RATE[e.next] * 6, kind: 'promocao' })
  // Sequência limpa: a cada 5 entregas seguidas com nota 10 (sem devolução e sem dica)
  for (const list of Object.values(tracks)) {
    let run = 0
    for (const m of [...list].sort((a, b) => a.at - b.at)) {
      if (!m.fail && m.score >= 10) {
        run++
        if (run % CLEAN_STREAK === 0 && isRole(m.role)) out.push({ at: m.at, amount: RATE[m.role] * 2, kind: 'sequencia' })
      } else run = 0
    }
  }
  return out.sort((a, b) => a.at - b.at)
}

/* ---------------- Loja (catálogo em shopCatalog.ts) ---------------- */

export { ITEM, SHOP, type ShopCat, type ShopItem, type OutfitSlot } from './shopCatalog'

export const HOME_NAMES = ['Quarto na casa da família', 'Quitinete', 'Apartamento', 'Apê com varanda', 'Casa com quintal']
/** Aluguel, luz e internet por semana trabalhada, por casa. */
export const BILLS = [0, 120, 260, 480, 760]
/** Rendimento da poupança por casa (v162): casa melhor rende mais. Vale das sextas a partir de HOME_RATE_SINCE. */
export const HOME_RATE = [0.01, 0.015, 0.02, 0.025, 0.03]
export const HOME_RATE_SINCE = new Date(2026, 11, 25).getTime()
export const savingsRate = (home: number, at = Date.now()) => (at >= HOME_RATE_SINCE ? (HOME_RATE[home] ?? SAVINGS_RATE) : SAVINGS_RATE)

/* ---------------- Pagamento de sexta ---------------- */

/** Sexta 00:00 de cada semana. */
export function nextFriday(after: number): number {
  const d = new Date(after)
  d.setHours(0, 0, 0, 0)
  const add = (5 - d.getDay() + 7) % 7 || 7
  d.setDate(d.getDate() + add)
  return d.getTime()
}
export function lastFriday(now: number): number {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() - 5 + 7) % 7))
  return d.getTime()
}

export interface Payslip {
  at: number
  lines: { kind: EarnKind; count: number; amount: number }[]
  gross: number
  interest: number
  bills: number
  home: number
  net: number
}

export interface Wallet {
  saldo: number
  /** Quanto entrou nesta semana (já está no saldo). */
  weekEarned: number
  weekLines: Payslip['lines']
  /** Total já ganho com trabalho (para o aviso de +R$ na hora). */
  earned: number
  savings: number
  owned: Set<string>
  /** Quanto você pagou em cada item (o brechó paga metade do menor entre isso e o preço de hoje). */
  paid: Map<string, number>
  home: number
  payslips: Payslip[]
  nextPayday: number
  /** Consumíveis usados: dia da folga, tarefa do café/troca. */
  used: WalletEvent[]
}

const group = (list: Earning[]): Payslip['lines'] => {
  const m = new Map<EarnKind, { kind: EarnKind; count: number; amount: number }>()
  for (const e of list) {
    const g = m.get(e.kind) ?? { kind: e.kind, count: 0, amount: 0 }
    g.count++
    g.amount += e.amount
    m.set(e.kind, g)
  }
  return [...m.values()]
}

/** Refaz a conta inteira em ordem: ganhos ficam a receber, sexta paga (com rendimento e contas), compras e poupança mexem no saldo. */
export function computeWallet(earnings: Earning[], events: WalletEvent[], now = Date.now()): Wallet {
  type Ev = { at: number; t: 'ganho'; e: Earning } | { at: number; t: 'mov'; w: WalletEvent } | { at: number; t: 'sexta' }
  const evs: Ev[] = [...earnings.map((e) => ({ at: e.at, t: 'ganho' as const, e })), ...events.map((w) => ({ at: w.at, t: 'mov' as const, w }))]
  const first = evs.reduce((a, e) => Math.min(a, e.at), Infinity)
  if (first !== Infinity) for (let f = nextFriday(first); f <= now; f = nextFriday(f)) evs.push({ at: f, t: 'sexta' })
  // na mesma hora, a sexta vem antes do que aconteceu nela
  evs.sort((a, b) => a.at - b.at || (a.t === 'sexta' ? -1 : b.t === 'sexta' ? 1 : 0))

  let saldo = 0
  let savings = 0
  let home = 0
  let week: Earning[] = []
  const owned = new Set<string>()
  const paid = new Map<string, number>()
  const used: WalletEvent[] = []
  const payslips: Payslip[] = []
  let earned = 0
  for (const ev of evs) {
    if (ev.t === 'ganho') {
      week.push(ev.e)
      saldo += ev.e.amount
      earned += ev.e.amount
    }
    else if (ev.t === 'sexta') {
      const gross = week.reduce((a, e) => a + e.amount, 0)
      const interest = Math.floor(savings * savingsRate(home, ev.at))
      savings += interest
      // Desde HOME_RATE_SINCE as contas vêm toda sexta (antes: só em semana com entrega)
      const bills = gross > 0 || ev.at >= HOME_RATE_SINCE ? Math.min(saldo, BILLS[home] ?? 0) : 0
      saldo -= bills
      if (gross || interest || bills) payslips.push({ at: ev.at, lines: group(week), gross, interest, bills, home, net: gross + interest - bills })
      week = []
    } else {
      const w = ev.w
      if (w.kind === 'compra') {
        saldo -= w.amount
        const it = ITEM[w.item ?? '']
        if (w.item === 'caixa') {
          if (w.ref) {
            owned.add(w.ref)
            paid.set(w.ref, w.amount)
          }
        } else if (it?.use) used.push(w)
        else if (w.item) {
          owned.add(w.item)
          paid.set(w.item, w.amount)
        }
        if (it?.level) home = Math.max(home, it.level)
      } else if (w.kind === 'venda') {
        if (w.item && owned.has(w.item)) {
          owned.delete(w.item)
          saldo += w.amount
        }
      } else if (w.kind === 'deposito') {
        saldo -= w.amount
        savings += w.amount
      } else if (w.kind === 'saque') {
        const x = Math.min(w.amount, savings)
        savings -= x
        saldo += x
      }
    }
  }
  // Conjunto completo libera o prêmio
  for (const set of SETS) if (set.items.every((i) => owned.has(i))) owned.add(set.reward)
  return {
    saldo,
    weekEarned: week.reduce((a, e) => a + e.amount, 0),
    weekLines: group(week),
    earned,
    savings,
    owned,
    paid,
    home,
    payslips: payslips.reverse(),
    nextPayday: nextFriday(now),
    used,
  }
}

export const brl = (n: number) => `R$ ${Math.round(n).toLocaleString('pt-BR')}`

/** Consumíveis: limites. */
export const cafeUsedToday = (w: Wallet, now = Date.now()) => w.used.some((u) => u.item === 'cafe' && new Date(u.at).toDateString() === new Date(now).toDateString())
export function folgaThisWeek(w: Wallet, now = Date.now()) {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)) // segunda
  return w.used.some((u) => u.item === 'folga' && u.at >= d.getTime())
}
