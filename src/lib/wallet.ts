import type { CareerExam, CareerMark, CodeChallenge, OfficeProject, SqlChallenge, SqlProject, WalletEvent } from '../db/types'
import { ROLES, type Role } from './career'

/*
 * Salário do modo carreira. Dinheiro de mentira: não compra cargo, nota nem requisito.
 * Ganha por entrega (cargo × nota), bônus de projeto, sequência limpa e promoção.
 * O que entra na semana fica "a receber" e cai na conta toda sexta (holerite).
 */

/** Valor de uma entrega nota 10, por cargo. */
export const RATE: Record<Role, number> = { Estagiário: 60, Júnior: 110, 'Júnior+': 160, Pleno: 240 }
export const SAVINGS_RATE = 0.01
export const CLEAN_STREAK = 5

export type EarnKind = 'treino' | 'pipeline' | 'desafio_sql' | 'empresarial' | 'projeto' | 'sequencia' | 'promocao'
export const EARN_LABEL: Record<EarnKind, string> = {
  treino: 'Treino de código',
  pipeline: 'Pipelines',
  desafio_sql: 'Desafios de banco',
  empresarial: 'Pedidos do Empresarial',
  projeto: 'Bônus de projeto entregue',
  sequencia: 'Bônus de sequência limpa',
  promocao: 'Bônus de promoção',
}

export interface Earning {
  at: number
  amount: number
  kind: EarnKind
}

const isRole = (r: string): r is Role => (ROLES as readonly string[]).includes(r)
export const pay = (role: string, score: number) => (isRole(role) ? Math.round((RATE[role] * Math.max(0, Math.min(10, score))) / 10) : 0)

/** Tudo o que você já ganhou, lido das entregas (vale também para o que foi feito antes da carteira existir). */
export function walletEarnings(code: CodeChallenge[], sql: SqlChallenge[], projects: OfficeProject[], sqlProjects: SqlProject[], exams: CareerExam[]): Earning[] {
  const out: Earning[] = []
  const tracks: Record<'codigo' | 'banco', CareerMark[]> = { codigo: [], banco: [] }
  const mark = (m: CareerMark | undefined, kind: EarnKind, track: 'codigo' | 'banco') => {
    if (!m) return
    tracks[track].push(m)
    if (!m.fail) out.push({ at: m.at, amount: pay(m.role, m.score), kind })
  }
  for (const c of code) mark(c.career, 'treino', 'codigo')
  for (const c of sql) mark(c.career, c.pipeline ? 'pipeline' : 'desafio_sql', c.pipeline ? 'codigo' : 'banco')
  for (const p of projects) {
    for (const t of p.tasks) mark(t.career, 'empresarial', 'codigo')
    if (p.finishedAt && isRole(p.level)) out.push({ at: p.finishedAt, amount: Math.round(RATE[p.level] * 4 * ((p.grade ?? 8) / 10)), kind: 'projeto' })
  }
  for (const p of sqlProjects) {
    for (const t of p.tasks) mark(t.career, 'empresarial', 'banco')
    if (p.finishedAt && isRole(p.level)) out.push({ at: p.finishedAt, amount: RATE[p.level] * 4, kind: 'projeto' })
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

/* ---------------- Loja ---------------- */

export type ShopCat = 'mesa' | 'mendi' | 'casa' | 'tema' | 'conforto'
export type OutfitSlot = 'chapeu' | 'oculos' | 'pescoco' | 'roupa'
export interface ShopItem {
  id: string
  cat: ShopCat
  name: string
  price: number
  slot?: OutfitSlot
  /** Casa: 0 é a inicial. */
  level?: number
  rare?: boolean
  /** Consumível: some quando usa. */
  use?: 'folga' | 'cafe' | 'troca'
}

export const SHOP: ShopItem[] = [
  { id: 'planta', cat: 'mesa', name: 'Plantinha', price: 150 },
  { id: 'poster', cat: 'mesa', name: 'Pôster', price: 220 },
  { id: 'quadro', cat: 'mesa', name: 'Quadro de post-its', price: 260 },
  { id: 'luminaria', cat: 'mesa', name: 'Luminária', price: 320 },
  { id: 'teclado', cat: 'mesa', name: 'Teclado mecânico', price: 480 },
  { id: 'cafeteira', cat: 'mesa', name: 'Cafeteira', price: 620 },
  { id: 'monitor', cat: 'mesa', name: 'Segundo monitor', price: 950 },
  { id: 'cadeira', cat: 'mesa', name: 'Cadeira gamer', price: 1400 },

  { id: 'bone', cat: 'mendi', slot: 'chapeu', name: 'Boné', price: 260 },
  { id: 'gorro', cat: 'mendi', slot: 'chapeu', name: 'Gorro', price: 320 },
  { id: 'coroa', cat: 'mendi', slot: 'chapeu', name: 'Coroa', price: 5000, rare: true },
  { id: 'oculos', cat: 'mendi', slot: 'oculos', name: 'Óculos redondo', price: 360 },
  { id: 'escuros', cat: 'mendi', slot: 'oculos', name: 'Óculos escuros', price: 520 },
  { id: 'cachecol', cat: 'mendi', slot: 'pescoco', name: 'Cachecol', price: 290 },
  { id: 'gravata', cat: 'mendi', slot: 'pescoco', name: 'Gravata', price: 420 },
  { id: 'moletom', cat: 'mendi', slot: 'roupa', name: 'Moletom da empresa', price: 740 },
  { id: 'capa', cat: 'mendi', slot: 'roupa', name: 'Capa de herói', price: 4200, rare: true },

  { id: 'casa-1', cat: 'casa', level: 1, name: 'Quitinete', price: 3000 },
  { id: 'casa-2', cat: 'casa', level: 2, name: 'Apartamento', price: 9000 },
  { id: 'casa-3', cat: 'casa', level: 3, name: 'Apê com varanda', price: 20000 },
  { id: 'casa-4', cat: 'casa', level: 4, name: 'Casa com quintal', price: 45000 },

  { id: 'tema-neon', cat: 'tema', name: 'Neon', price: 600 },
  { id: 'tema-floresta', cat: 'tema', name: 'Floresta', price: 600 },
  { id: 'tema-retro', cat: 'tema', name: 'Retrô', price: 850 },

  { id: 'cafe', cat: 'conforto', use: 'cafe', name: 'Café', price: 40 },
  { id: 'troca', cat: 'conforto', use: 'troca', name: 'Trocar tarefa', price: 80 },
  { id: 'folga', cat: 'conforto', use: 'folga', name: 'Dia de folga', price: 800 },
]
export const ITEM = Object.fromEntries(SHOP.map((i) => [i.id, i])) as Record<string, ShopItem>
export const HOME_NAMES = ['Quarto na casa da família', 'Quitinete', 'Apartamento', 'Apê com varanda', 'Casa com quintal']
/** Aluguel, luz e internet por semana trabalhada, por casa. */
export const BILLS = [0, 120, 260, 480, 760]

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
  pending: number
  pendingLines: Payslip['lines']
  savings: number
  owned: Set<string>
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
  const used: WalletEvent[] = []
  const payslips: Payslip[] = []
  for (const ev of evs) {
    if (ev.t === 'ganho') week.push(ev.e)
    else if (ev.t === 'sexta') {
      const gross = week.reduce((a, e) => a + e.amount, 0)
      const interest = Math.floor(savings * SAVINGS_RATE)
      savings += interest
      saldo += gross
      const bills = gross > 0 ? Math.min(saldo, BILLS[home] ?? 0) : 0
      saldo -= bills
      if (gross || interest) payslips.push({ at: ev.at, lines: group(week), gross, interest, bills, home, net: gross + interest - bills })
      week = []
    } else {
      const w = ev.w
      if (w.kind === 'compra') {
        saldo -= w.amount
        const it = ITEM[w.item ?? '']
        if (it?.use) used.push(w)
        else if (w.item) owned.add(w.item)
        if (it?.level) home = Math.max(home, it.level)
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
  return {
    saldo,
    pending: week.reduce((a, e) => a + e.amount, 0),
    pendingLines: group(week),
    savings,
    owned,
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
