import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, uid } from '../db/db'
import type { WalletEvent } from '../db/types'
import { EARN_LABEL, HOME_NAMES, ITEM, brl, computeWallet, studyPrizes, walletEarnings, type Payslip, type Prize, type Wallet } from '../lib/wallet'
import { nextMonthStart, seasons } from '../lib/rank'
import { loadRankEvents } from '../db/rank'
import { loadDutyDays } from '../db/daily'
import { loadDuelInput } from '../db/duel'
import { duelPrizes } from '../lib/duel'
import { bossPrizes, loadBosses } from '../lib/boss'
import { getKV } from '../db/kv'
import { AUDIT_KEY, CASO_KEY, TURNO_KEY, arcadePrizes, type AuditRun, type CasoRun, type TurnoRun } from '../lib/sqlArcade'
import { BOX_PRICE, boxDry, dailyShop, drawBox, onSaleToday, priceToday, resalePrice, type EquipSlot } from '../lib/shopCatalog'
import { applyEditorTheme } from '../lib/editorThemes'
import { applyCosmetics } from '../lib/cosmetics'
import { toISODate } from '../lib/dates'
import { SiteBg } from './CosmeticArt'
import { playSfx } from '../lib/sfx'
import { Capybara, setMendiOutfit } from './Capybara'
import { Coin } from './ShopArt'

/** Carteira lida das entregas e dos movimentos. */
/** Prêmios de fora das entregas: temporadas do rank fechadas (o resto entra aqui também). */
async function loadPrizes(): Promise<Prize[]> {
  const [events, duel, bosses, turnos, casos, audits, duty, enDays] = await Promise.all([loadRankEvents(), loadDuelInput(), loadBosses(), getKV<TurnoRun[]>(TURNO_KEY, []), getKV<CasoRun[]>(CASO_KEY, []), getKV<AuditRun[]>(AUDIT_KEY, []), loadDutyDays(), db.enDays.toArray()])
  return [
    ...studyPrizes(duty, enDays.map((d) => ({ id: d.id, rounds: (d.k?.treino?.items ?? 0) + (d.k?.aula?.items ?? 0) }))),
    ...seasons(events)
      .filter((x) => x.done && x.prize > 0)
      .map((x) => ({ at: nextMonthStart(x.month), amount: x.prize, kind: 'temporada' as const })),
    ...duelPrizes(duel).map((p) => ({ ...p, kind: 'duelo' as const })),
    ...bossPrizes(bosses).map((p) => ({ ...p, kind: 'chefao' as const })),
    ...arcadePrizes(turnos, casos, audits),
  ]
}

export function useWallet(): Wallet | undefined {
  return useLiveQuery(async () => {
    const [code, sql, projects, sqlProjects, exams, events, prizes] = await Promise.all([db.code.toArray(), db.sql.toArray(), db.projects.toArray(), db.sqlProjects.toArray(), db.exams.toArray(), db.wallet.toArray(), loadPrizes()])
    return computeWallet(walletEarnings(code, sql, projects, sqlProjects, exams, prizes), events)
  }, [])
}

async function walletNow() {
  const [code, sql, projects, sqlProjects, exams, events, prizes] = await Promise.all([db.code.toArray(), db.sql.toArray(), db.projects.toArray(), db.sqlProjects.toArray(), db.exams.toArray(), db.wallet.toArray(), loadPrizes()])
  return computeWallet(walletEarnings(code, sql, projects, sqlProjects, exams, prizes), events)
}

/** Compra (confere saldo, preço do dia e vitrine de novo na hora). Devolve false se não deu. */
export async function buy(itemId: string, extra: Partial<WalletEvent> = {}): Promise<boolean> {
  const it = ITEM[itemId]
  const day = toISODate(new Date())
  if (!it || !onSaleToday(itemId, day)) return false
  const price = priceToday(itemId, day)
  const w = await walletNow()
  if (w.saldo < price || (!it.use && w.owned.has(itemId))) return false
  await db.wallet.add({ id: uid(), at: Date.now(), kind: 'compra', amount: price, item: itemId, ...extra })
  playSfx('cash')
  return true
}

/** Taxa do Empresarial (backup do banco de produção): confere o saldo. */
export async function payFee(amount: number, ref: string): Promise<boolean> {
  const w = await walletNow()
  if (w.saldo < amount) return false
  await db.wallet.add({ id: uid(), at: Date.now(), kind: 'compra', amount: Math.round(amount), ref })
  playSfx('cash')
  return true
}

/** Brechó: vende pela metade, tira de uso e da coleção. */
export async function sell(itemId: string): Promise<boolean> {
  const it = ITEM[itemId]
  const w = await walletNow()
  const value = resalePrice(itemId, w.paid)
  if (!it || !value || !w.owned.has(itemId)) return false
  await db.wallet.add({ id: uid(), at: Date.now(), kind: 'venda', amount: value, item: itemId })
  const s = await db.settings.get('main')
  if (it.slot && s?.outfit?.[it.slot] === itemId) await db.settings.update('main', { outfit: { ...s.outfit, [it.slot]: undefined } })
  if (it.equip && s?.equip?.[it.equip] === itemId) await equip(it.equip, '')
  if (it.cat === 'tema' && !it.equip && s?.editorTheme === itemId) await db.settings.update('main', { editorTheme: 'padrao' })
  playSfx('cash')
  return true
}

/** Caixa surpresa: sorteia um item que você ainda não tem. Devolve o id ou null. */
export async function openBox(): Promise<string | null> {
  const w = await walletNow()
  if (w.saldo < BOX_PRICE) return null
  const boxes = (await db.wallet.toArray()).filter((e) => e.item === 'caixa' && e.ref).sort((a, b) => a.at - b.at).map((e) => e.ref!)
  const got = drawBox(w.owned, Math.random, boxDry(boxes))
  if (!got) return null
  await db.wallet.add({ id: uid(), at: Date.now(), kind: 'compra', amount: BOX_PRICE, item: 'caixa', ref: got })
  return got
}

/** Põe um item em uso (ou tira, com id vazio). */
export async function equip(slot: EquipSlot, id: string) {
  const s = await db.settings.get('main')
  const next = { ...(s?.equip ?? {}) }
  if (id) next[slot] = id
  else delete next[slot]
  await db.settings.update('main', { equip: next })
}

/** Veste/usa um item recém-ganho conforme o tipo. */
export async function useItem(id: string) {
  const it = ITEM[id]
  if (!it) return
  const s = await db.settings.get('main')
  if (it.slot) await db.settings.update('main', { outfit: { ...(s?.outfit ?? {}), [it.slot]: id } })
  else if (it.equip) await equip(it.equip, id)
  else if (it.cat === 'tema') await db.settings.update('main', { editorTheme: id })
  else if (it.cat === 'mesa') await db.settings.update('main', { deskHidden: (s?.deskHidden ?? []).filter((x) => x !== id) })
}

export async function moveSavings(kind: 'deposito' | 'saque', amount: number) {
  if (amount <= 0) return
  await db.wallet.add({ id: uid(), at: Date.now(), kind, amount: Math.round(amount) })
  playSfx('pop')
}

/** Aplica a roupa da Mendi, o tema do editor e tudo que está em uso (cor, fundo, efeitos) em todo o site. */
export function WalletSync() {
  const s = useLiveQuery(() => db.settings.get('main'), [])
  const eq = s?.equip
  useEffect(() => {
    setMendiOutfit(s?.outfit ?? {})
    applyEditorTheme(s?.editorTheme)
  }, [s?.outfit, s?.editorTheme])
  useEffect(() => {
    applyCosmetics(eq ?? {})
  }, [eq])
  return <SiteBg id={eq?.fundo} />
}

/** Saldo no topo, ao lado do cronômetro. */
/** No PC estreito vira só a moeda; o valor aparece a partir de telas médias. */
export function WalletPill({ full = false }: { full?: boolean }) {
  const w = useWallet()
  if (!w) return null
  const legend = dailyShop(toISODate(new Date())).picks.some((id) => ITEM[id]?.rarity === 'lendario' && !w.owned.has(id))
  return (
    <NavLink
      to="/carteira"
      title={legend ? 'Tem item lendário na vitrine hoje' : w.weekEarned ? `${brl(w.weekEarned)} ganhos nesta semana` : 'Carteira'}
      className={`act-btn relative flex h-10 shrink-0 items-center gap-1.5 rounded-full whitespace-nowrap border border-[#f6dfa0] bg-[#fffaf0] ${full ? 'pr-3' : 'pr-1.5 lg:pr-3'} pl-1.5 font-display text-[13px] font-extrabold text-[#7a5200] tabular-nums transition hover:border-[#f0c75a]`}
    >
      <Coin size={24} />
      {legend && <span className="pill-legend absolute -top-1 -right-1 h-3 w-3 rounded-full border-2 border-white bg-[#ffb02e]" />}
      <span className={full ? '' : 'hidden lg:inline'}>{full && w.saldo >= 10000 ? `R$ ${Math.floor(w.saldo / 1000).toLocaleString('pt-BR')} mil` : brl(w.saldo)}</span>
      <EarnPop earned={w.earned} />
    </NavLink>
  )
}

let lastEarnSound = 0

/** Salário na hora: quando entra dinheiro de trabalho, sobe um "+R$" do selo do saldo. */
function EarnPop({ earned }: { earned: number }) {
  const prev = useRef<number | null>(null)
  const [pops, setPops] = useState<{ id: number; amount: number }[]>([])
  useEffect(() => {
    const before = prev.current
    prev.current = earned
    if (before === null || earned <= before) return
    const id = Date.now() + Math.random()
    setPops((p) => [...p, { id, amount: earned - before }])
    if (Date.now() - lastEarnSound > 800) {
      lastEarnSound = Date.now()
      playSfx('cash')
    }
    const t = window.setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 2200)
    return () => window.clearTimeout(t)
  }, [earned])
  return (
    <>
      {pops.map((p) => (
        <span key={p.id} className="earn-pop pointer-events-none absolute top-full left-1/2 z-50 mt-1 rounded-full bg-[#0f8a63] px-2 py-0.5 text-[12px] font-extrabold whitespace-nowrap text-white shadow-md">
          +{brl(p.amount)}
        </span>
      ))}
    </>
  )
}

const SEEN = 'mendonca-holerite'

/** Sexta: o holerite aparece uma vez, com as moedas caindo. */
export function PaydayHost() {
  const w = useWallet()
  const [open, setOpen] = useState<Payslip | null>(null)
  const checked = useRef(false)
  useEffect(() => {
    if (!w || checked.current) return
    checked.current = true
    const last = w.payslips[0]
    if (!last || Date.now() - last.at > 8 * 86_400_000) return
    let seen = 0
    try {
      seen = Number(localStorage.getItem(SEEN) ?? 0)
    } catch {
      /* sem armazenamento */
    }
    if (last.at > seen) window.setTimeout(() => setOpen(last), 900)
  }, [w])
  if (!open) return null
  return (
    <Holerite
      slip={open}
      onClose={() => {
        try {
          localStorage.setItem(SEEN, String(open.at))
        } catch {
          /* ok */
        }
        setOpen(null)
      }}
    />
  )
}

function useCountUp(to: number, ms = 1400, delay = 500) {
  const [v, setV] = useState(0)
  useEffect(() => {
    let raf = 0
    const t0 = performance.now() + delay
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - t0) / ms))
      setV(Math.round(to * (1 - Math.pow(1 - k, 3))))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, ms, delay])
  return v
}

/** Resumo de estudo da semana do holerite (os 7 dias antes da sexta). */
function useStudyWeek(end: number) {
  return useLiveQuery(async () => {
    const start = end - 7 * 86_400_000
    const isoFrom = toISODate(new Date(start))
    const isoTo = toISODate(new Date(end - 1))
    const [sessions, blocks, practice, duty, events] = await Promise.all([
      db.sessions.filter((x) => x.startedAt >= start && x.startedAt < end).toArray(),
      db.blocks.filter((b) => b.done && b.date >= isoFrom && b.date <= isoTo && (b.kind === 'study' || b.kind === 'revisao')).count(),
      db.practice.filter((p) => p.date >= isoFrom && p.date <= isoTo).toArray(),
      loadDutyDays(),
      loadRankEvents(),
    ])
    return {
      seconds: sessions.reduce((a, x) => a + x.seconds, 0),
      blocks,
      questions: practice.reduce((a, p) => a + p.done, 0),
      duty: [...duty].filter((d) => d >= isoFrom && d <= isoTo).length,
      rank: events.filter((e) => e.at >= start && e.at < end).reduce((a, e) => a + e.delta, 0),
    }
  }, [end])
}

function StudyWeek({ end }: { end: number }) {
  const w = useStudyWeek(end)
  if (!w) return null
  const h = Math.floor(w.seconds / 3600)
  const m = Math.round((w.seconds % 3600) / 60)
  const items: [string, string][] = [
    [h ? `${h}h${m ? String(m).padStart(2, '0') : ''}` : `${m} min`, 'estudo'],
    [String(w.blocks), 'blocos'],
    [String(w.questions), 'questões'],
    [`${w.duty}/6`, 'obrigatório'],
    [`${w.rank >= 0 ? '+' : ''}${w.rank}`, 'rank'],
  ]
  return (
    <div className="mx-5 mt-4 border-t-2 border-dashed border-[#e3e6ee] pt-3">
      <div className="mb-2 text-[11px] font-bold tracking-wider text-muted uppercase">Sua semana de estudo</div>
      <div className="grid grid-cols-5 gap-1 text-center">
        {items.map(([v, l]) => (
          <div key={l} className="rounded-lg bg-[#f6f7f9] px-1 py-1.5">
            <div className="font-display text-sm font-extrabold tabular-nums">{v}</div>
            <div className="text-[10px] text-muted">{l}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

const dateLong = (at: number) => new Date(at).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

/** Holerite em papel: entregas, bônus, rendimento, contas e o líquido contando. */
export function Holerite({ slip, onClose, quiet = false }: { slip: Payslip; onClose: () => void; quiet?: boolean }) {
  const total = useCountUp(slip.net, quiet ? 1 : 1400, quiet ? 0 : 500)
  useEffect(() => {
    if (quiet) return
    const t = window.setTimeout(() => playSfx('cash'), 600)
    return () => window.clearTimeout(t)
  }, [quiet])
  const coins = useMemo(() => Array.from({ length: quiet ? 0 : 22 }, (_, i) => ({ left: Math.random() * 100, delay: Math.random() * 1.2, size: 16 + Math.random() * 16, spin: (Math.random() > 0.5 ? 1 : -1) * (200 + Math.random() * 400), key: i })), [quiet])
  const from = new Date(slip.at - 7 * 86_400_000).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
  const to = new Date(slip.at - 86_400_000).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-hidden bg-[#0b1026]/55 p-4 backdrop-blur-[3px]" onMouseDown={onClose}>
      {coins.map((c) => (
        <span key={c.key} className="coin-fall pointer-events-none absolute top-0" style={{ left: `${c.left}%`, animationDelay: `${c.delay}s`, ['--spin' as string]: `${c.spin}deg`, ['--fall' as string]: '105vh' }}>
          <Coin size={c.size} />
        </span>
      ))}
      <div className="slip-in relative w-full max-w-[380px]" onMouseDown={(e) => e.stopPropagation()}>
        <div className="absolute -top-16 left-1/2 -translate-x-1/2">
          <Capybara pose="comemorando" size={96} />
        </div>
        <div className="of-receipt overflow-hidden rounded-t-[20px] bg-white pb-6 shadow-[0_30px_60px_-20px_rgba(0,0,0,.5)]">
          <div className="bg-[#121826] px-5 pt-5 pb-4 text-white">
            <div className="flex items-center justify-between">
              <span className="font-display text-lg font-extrabold tracking-wide">Holerite</span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-white/80">
                {from} a {to}
              </span>
            </div>
            <div className="mt-0.5 text-xs text-white/60 first-letter:uppercase">{dateLong(slip.at)}</div>
          </div>
          <div className="space-y-2 px-5 pt-4 font-mono text-[13px]">
            {slip.lines.map((l) => (
              <Row key={l.kind} label={EARN_LABEL[l.kind]} sub={`×${l.count}`} value={`+${brl(l.amount)}`} />
            ))}
            {slip.interest > 0 && <Row label="Rendimento da poupança" value={`+${brl(slip.interest)}`} tone="text-[#0f8a63]" />}
            {slip.bills > 0 && <Row label={`Contas · ${HOME_NAMES[slip.home]}`} value={`−${brl(slip.bills)}`} tone="text-rose-600" />}
          </div>
          <StudyWeek end={slip.at} />
          <div className="mx-5 mt-4 border-t-2 border-dashed border-[#e3e6ee] pt-4">
            <div className="text-[11px] font-bold tracking-wider text-muted uppercase">Resultado da semana</div>
            <div className="flex items-center gap-2 font-display text-[40px] leading-none font-extrabold text-ink tabular-nums">
              <Coin size={34} />
              {brl(total)}
            </div>
          </div>
          <div className="px-5 pt-5">
            <button onClick={onClose} className="act-btn w-full rounded-2xl bg-[#121826] py-3 font-display font-bold text-white">
              Guardar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function Row({ label, sub, value, tone = 'text-ink' }: { label: string; sub?: string; value: string; tone?: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="font-sans font-semibold text-slate-700">{label}</span>
      {sub && <span className="text-[11px] text-muted">{sub}</span>}
      <span className="min-w-4 flex-1 translate-y-[-3px] border-b border-dotted border-[#cfd4de]" />
      <span className={`font-bold tabular-nums ${tone}`}>{value}</span>
    </div>
  )
}
