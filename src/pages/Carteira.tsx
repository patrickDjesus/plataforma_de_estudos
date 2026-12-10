import { useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Armchair, CalendarClock, Check, Coffee, Home as HomeIcon, Lock, PiggyBank, Receipt, Shirt, Code2, Wallet as WalletIcon, X } from 'lucide-react'
import { db } from '../db/db'
import { BILLS, HOME_NAMES, ITEM, SHOP, brl, folgaThisWeek, type ShopCat, type ShopItem, type OutfitSlot, type Payslip } from '../lib/wallet'
import { EDITOR_THEMES, themeById } from '../lib/editorThemes'
import { toISODate } from '../lib/dates'
import { confetti } from '../lib/sfx'
import { askConfirm } from '../components/confirm'
import { Capybara, type Outfit } from '../components/Capybara'
import { Coin, DeskItemArt, DeskScene, HouseArt } from '../components/ShopArt'
import { Holerite, buy, moveSavings, useWallet } from '../components/Wallet'

const CATS: { id: ShopCat; label: string; icon: ReactNode; from: string; to: string }[] = [
  { id: 'mesa', label: 'Mesa', icon: <Armchair size={16} />, from: '#ffd9a8', to: '#ffb27a' },
  { id: 'mendi', label: 'Mendi', icon: <Shirt size={16} />, from: '#d6e0ff', to: '#a9bbff' },
  { id: 'casa', label: 'Casa', icon: <HomeIcon size={16} />, from: '#cdeedd', to: '#93dcb5' },
  { id: 'tema', label: 'Editor', icon: <Code2 size={16} />, from: '#2a2f3d', to: '#16181d' },
  { id: 'conforto', label: 'Confortos', icon: <Coffee size={16} />, from: '#ffe6ef', to: '#ffc1d6' },
]

export function CarteiraPage() {
  const w = useWallet()
  const settings = useLiveQuery(() => db.settings.get('main'), [])
  const [tab, setTab] = useState<'loja' | 'holerites'>('loja')
  const [cat, setCat] = useState<ShopCat>('mesa')
  const [slip, setSlip] = useState<Payslip | null>(null)
  const [tryOn, setTryOn] = useState<Partial<Record<OutfitSlot, string>>>({})
  if (!w || !settings) return null

  const outfit: Outfit = settings.outfit ?? {}
  const hidden = new Set(settings.deskHidden ?? [])
  const onDesk = new Set([...w.owned].filter((i) => ITEM[i]?.cat === 'mesa' && !hidden.has(i)))
  const days = Math.max(0, Math.ceil((w.nextPayday - Date.now()) / 86_400_000))

  const purchase = async (it: ShopItem, e?: React.MouseEvent) => {
    if (!(await askConfirm(`Comprar ${it.name} por ${brl(it.price)}?`, false, { title: 'Comprar', yes: 'Comprar', no: 'Agora não' }))) return
    const ok = await buy(it.id, it.use === 'folga' ? { day: toISODate(new Date()) } : {})
    if (!ok) return
    if (e) confetti(e.clientX, e.clientY, 40, ['#ffd34d', '#ffb648', '#ffffff', '#2fcf9b'])
    if (it.slot) await db.settings.update('main', { outfit: { ...outfit, [it.slot]: it.id } })
    if (it.cat === 'tema') await db.settings.update('main', { editorTheme: it.id })
  }

  return (
    <div className="space-y-5">
      {/* A mesa */}
      <div className="overflow-hidden rounded-[26px] border border-line bg-white">
        <DeskScene items={onDesk} home={w.home} mendi={<Capybara pose="acenando" size={200} className="h-auto w-full" />} />
        <div className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
          <Stat icon={<Coin size={22} />} label="Saldo" value={brl(w.saldo)} big />
          <Stat icon={<CalendarClock size={20} className="text-[#0f8a63]" />} label={days <= 1 ? 'Cai amanhã' : `Cai na sexta · ${days} dias`} value={`+${brl(w.pending)}`} tone="text-[#0f8a63]" />
          <Savings savings={w.savings} saldo={w.saldo} />
          <Stat icon={<HomeIcon size={20} className="text-[#7a5200]" />} label={HOME_NAMES[w.home]} value={BILLS[w.home] ? `${brl(BILLS[w.home])}/semana` : 'Sem contas'} sub={BILLS[w.home] ? 'Só em semana com entrega' : undefined} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ['loja', 'Loja', <WalletIcon key="l" size={16} />],
            ['holerites', 'Holerites', <Receipt key="h" size={16} />],
          ] as const
        ).map(([id, label, icon]) => (
          <button key={id} onClick={() => setTab(id)} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${tab === id ? 'bg-white text-brand shadow-[0_4px_14px_-6px_rgba(16,24,40,.25)]' : 'text-slate-500 hover:text-ink'}`}>
            {icon}
            {label}
          </button>
        ))}
      </div>

      {tab === 'holerites' ? (
        <div className="overflow-hidden rounded-[22px] border border-line bg-white">
          {w.payslips.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted">O primeiro holerite chega na sexta.</p>
          ) : (
            w.payslips.map((p) => (
              <button key={p.at} onClick={() => setSlip(p)} className="flex w-full items-center gap-4 border-b border-line px-5 py-3.5 text-left last:border-0 hover:bg-[#f8f9fb]">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#121826] text-white">
                  <Receipt size={18} />
                </span>
                <span className="flex-1">
                  <span className="block text-sm font-bold">{new Date(p.at).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}</span>
                  <span className="block text-xs text-muted">{p.lines.reduce((a, l) => a + l.count, 0)} lançamentos</span>
                </span>
                <span className="font-display text-lg font-extrabold text-[#0f8a63] tabular-nums">+{brl(p.net)}</span>
              </button>
            ))
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {CATS.map((c) => (
              <button
                key={c.id}
                onClick={() => setCat(c.id)}
                className={`inline-flex items-center gap-2 rounded-full border-2 px-3.5 py-1.5 text-sm font-bold transition ${cat === c.id ? 'border-ink bg-ink text-white' : 'border-line bg-white text-slate-600 hover:border-slate-300'}`}
              >
                {c.icon}
                {c.label}
              </button>
            ))}
          </div>

          {cat === 'mendi' ? (
            <div className="grid items-start gap-5 lg:grid-cols-[300px_1fr]">
              <div className="rounded-[22px] border border-line bg-gradient-to-b from-[#eef2ff] to-white p-5 lg:sticky lg:top-24">
                <div className="flex justify-center">
                  <Capybara pose="acenando" size={210} outfit={{ ...outfit, ...tryOn }} />
                </div>
                <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                  {Object.entries({ ...outfit, ...tryOn })
                    .filter(([, v]) => v)
                    .map(([slot, id]) => (
                      <span key={slot} className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${tryOn[slot as OutfitSlot] && !w.owned.has(id!) ? 'bg-[#fff4e5] text-[#7a4a00]' : 'bg-[#eef2ff] text-brand'}`}>
                        {ITEM[id!]?.name}
                      </span>
                    ))}
                </div>
                {Object.keys(tryOn).length > 0 && (
                  <button onClick={() => setTryOn({})} className="mx-auto mt-3 block text-xs font-bold text-muted hover:text-ink">
                    Tirar o provador
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {SHOP.filter((i) => i.cat === 'mendi').map((it) => {
                  const owned = w.owned.has(it.id)
                  const wearing = outfit[it.slot!] === it.id
                  return (
                    <ItemCard
                      key={it.id}
                      it={it}
                      art={
                        <div className="flex h-full items-end justify-center pt-2">
                          <Capybara pose="acenando" size={118} outfit={{ [it.slot!]: it.id }} alive={false} />
                        </div>
                      }
                      onArt={() => setTryOn((t) => (t[it.slot!] === it.id ? { ...t, [it.slot!]: undefined } : { ...t, [it.slot!]: it.id }))}
                      selected={tryOn[it.slot!] === it.id}
                      action={
                        owned ? (
                          <Action
                            on={wearing}
                            onClick={() => db.settings.update('main', { outfit: { ...outfit, [it.slot!]: wearing ? undefined : it.id } })}
                            label={wearing ? 'Tirar' : 'Vestir'}
                          />
                        ) : (
                          <BuyBtn it={it} saldo={w.saldo} onBuy={(e) => purchase(it, e)} />
                        )
                      }
                    />
                  )
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {cat === 'tema' &&
                EDITOR_THEMES.map((t) => {
                  const it: ShopItem = ITEM[t.id] ?? { id: t.id, cat: 'tema', name: t.name, price: 0 }
                  const owned = t.id === 'padrao' || w.owned.has(t.id)
                  const using = themeById(settings.editorTheme).id === t.id
                  return (
                    <ItemCard
                      key={t.id}
                      it={it}
                      art={<ThemePreview id={t.id} />}
                      dark
                      action={owned ? <Action on={using} label={using ? 'Em uso' : 'Usar'} onClick={() => db.settings.update('main', { editorTheme: t.id })} /> : <BuyBtn it={it} saldo={w.saldo} onBuy={(e) => purchase(it, e)} />}
                    />
                  )
                })}
              {cat === 'casa' && (
                <ItemCard
                  it={{ id: 'casa-0', cat: 'casa', name: HOME_NAMES[0], price: 0 }}
                  art={<HouseArt level={0} />}
                  full
                  note="Sem contas"
                  action={<Action on={w.home === 0} label={w.home === 0 ? 'Morando' : 'Já morou'} />}
                />
              )}
              {cat !== 'tema' &&
                SHOP.filter((i) => i.cat === cat).map((it) => {
                  const owned = w.owned.has(it.id)
                  let action: ReactNode
                  if (it.cat === 'mesa')
                    action = owned ? (
                      <Action
                        on={!hidden.has(it.id)}
                        label={hidden.has(it.id) ? 'Pôr na mesa' : 'Na mesa'}
                        onClick={() => db.settings.update('main', { deskHidden: hidden.has(it.id) ? [...hidden].filter((x) => x !== it.id) : [...hidden, it.id] })}
                      />
                    ) : (
                      <BuyBtn it={it} saldo={w.saldo} onBuy={(e) => purchase(it, e)} />
                    )
                  else if (it.cat === 'casa')
                    action =
                      it.level! <= w.home ? (
                        <Action on={it.level === w.home} label={it.level === w.home ? 'Morando' : 'Já morou'} />
                      ) : (
                        <BuyBtn it={it} saldo={w.saldo} onBuy={(e) => purchase(it, e)} />
                      )
                  else if (it.use === 'folga') {
                    const used = folgaThisWeek(w)
                    action = used ? <Action label="Usada nesta semana" /> : <BuyBtn it={it} saldo={w.saldo} label="Folgar hoje" onBuy={(e) => purchase(it, e)} />
                  } else action = <Action label="No Treino" />
                  return (
                    <ItemCard
                      key={it.id}
                      it={it}
                      art={it.cat === 'casa' ? <HouseArt level={it.level!} /> : <DeskItemArt id={it.id} />}
                      note={it.cat === 'casa' ? `Contas ${brl(BILLS[it.level!])}/semana` : it.use === 'folga' ? 'Salva a sequência · 1 por semana' : it.use === 'cafe' ? '+10 min no prazo · 1 por dia' : it.use === 'troca' ? 'Troca a tarefa em andamento' : undefined}
                      full={it.cat === 'casa'}
                      action={action}
                    />
                  )
                })}
            </div>
          )}
        </>
      )}
      {slip && <Holerite slip={slip} quiet onClose={() => setSlip(null)} />}
    </div>
  )
}

function Stat({ icon, label, value, sub, tone = 'text-ink', big }: { icon: ReactNode; label: string; value: string; sub?: string; tone?: string; big?: boolean }) {
  return (
    <div className="bg-white px-5 py-4">
      <div className="flex items-center gap-2 text-xs font-bold text-muted">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className={`mt-1 font-display font-extrabold tabular-nums ${big ? 'text-[28px] leading-tight' : 'text-xl'} ${tone}`}>{value}</div>
      {sub && <div className="text-[11px] text-muted">{sub}</div>}
    </div>
  )
}

function Savings({ savings, saldo }: { savings: number; saldo: number }) {
  const [open, setOpen] = useState<'' | 'deposito' | 'saque'>('')
  const [v, setV] = useState('')
  const max = open === 'deposito' ? saldo : savings
  const n = Math.min(max, Math.max(0, Math.round(Number(v.replace(/\D/g, '')) || 0)))
  return (
    <div className="bg-white px-5 py-4">
      <div className="flex items-center gap-2 text-xs font-bold text-muted">
        <PiggyBank size={20} className="text-[#d0568a]" />
        Poupança · rende 1% na sexta
      </div>
      {open ? (
        <div className="mt-1.5 flex items-center gap-1.5">
          <input
            autoFocus
            inputMode="numeric"
            value={v}
            onChange={(e) => setV(e.target.value)}
            placeholder={`até ${Math.floor(max)}`}
            className="h-9 w-full min-w-0 rounded-xl border border-line px-3 text-sm font-bold tabular-nums outline-none focus:border-brand"
          />
          <button
            disabled={!n}
            onClick={async () => {
              await moveSavings(open, n)
              setOpen('')
              setV('')
            }}
            className="h-9 rounded-xl bg-ink px-3 text-xs font-bold text-white disabled:opacity-40"
          >
            {open === 'deposito' ? 'Guardar' : 'Sacar'}
          </button>
          <button onClick={() => setOpen('')} className="h-9 rounded-xl px-2 text-muted" aria-label="Cancelar">
            <X size={15} />
          </button>
        </div>
      ) : (
        <div className="mt-1 flex items-center gap-2">
          <span className="font-display text-xl font-extrabold text-[#b23c72] tabular-nums">{brl(savings)}</span>
          <span className="ml-auto flex gap-1">
            <button onClick={() => setOpen('deposito')} disabled={saldo < 1} className="rounded-lg bg-[#fdeaf2] px-2.5 py-1 text-xs font-bold text-[#b23c72] disabled:opacity-40">
              Guardar
            </button>
            <button onClick={() => setOpen('saque')} disabled={savings < 1} className="rounded-lg bg-[#f3f4f7] px-2.5 py-1 text-xs font-bold text-slate-600 disabled:opacity-40">
              Sacar
            </button>
          </span>
        </div>
      )}
    </div>
  )
}

function ItemCard({ it, art, action, note, onArt, selected, full }: { it: ShopItem; art: ReactNode; action: ReactNode; note?: string; onArt?: () => void; selected?: boolean; dark?: boolean; full?: boolean }) {
  const cat = CATS.find((c) => c.id === it.cat)!
  return (
    <div className={`flex flex-col overflow-hidden rounded-[20px] border-2 bg-white transition ${selected ? 'border-brand' : 'border-line'}`}>
      <button
        type="button"
        onClick={onArt}
        disabled={!onArt}
        className={`relative h-36 overflow-hidden ${full ? '' : 'p-3'} ${onArt ? 'cursor-pointer' : 'cursor-default'}`}
        style={{ background: `linear-gradient(160deg, ${cat.from}, ${cat.to})` }}
      >
        {art}
        {it.rare && <span className="absolute top-2 left-2 rounded-full bg-[#121826] px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-[#ffd34d] uppercase">Raro</span>}
        {onArt && <span className={`absolute top-2 right-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${selected ? 'bg-brand text-white' : 'bg-white/80 text-slate-600'}`}>{selected ? 'Provando' : 'Provar'}</span>}
      </button>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div>
          <div className="text-sm font-bold">{it.name}</div>
          {note && <div className="text-[11px] text-muted">{note}</div>}
        </div>
        <div className="mt-auto">{action}</div>
      </div>
    </div>
  )
}

function BuyBtn({ it, saldo, onBuy, label }: { it: ShopItem; saldo: number; onBuy: (e: React.MouseEvent) => void; label?: string }) {
  const can = saldo >= it.price
  return (
    <button
      onClick={onBuy}
      disabled={!can}
      title={can ? undefined : `Faltam ${brl(it.price - saldo)}`}
      className={`flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-extrabold tabular-nums transition ${can ? 'act-btn bg-[#ffcf4d] text-[#5a3c00] hover:bg-[#ffc22a]' : 'bg-[#f3f4f7] text-slate-400'}`}
    >
      {can ? <Coin size={18} /> : <Lock size={13} />}
      {label ? `${label} · ` : ''}
      {brl(it.price)}
    </button>
  )
}

function Action({ label, on, onClick }: { label: string; on?: boolean; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      className={`flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-bold transition ${on ? 'bg-[#e9f9f2] text-[#0f8a63]' : onClick ? 'bg-[#f3f4f7] text-slate-700 hover:bg-[#e8eaef]' : 'bg-[#f6f7f9] text-slate-400'}`}
    >
      {on && <Check size={14} />}
      {label}
    </button>
  )
}

function ThemePreview({ id }: { id: string }) {
  const t = themeById(id)
  const k = (s: string) => <span style={{ color: t.keyword }}>{s}</span>
  return (
    <div className="h-full overflow-hidden rounded-xl text-left font-mono text-[11px] leading-[1.65] shadow-[0_10px_20px_-12px_rgba(0,0,0,.6)]" style={{ background: t.bg, color: t.text }}>
      <div className="flex gap-1 px-2.5 pt-2 pb-1" style={{ background: t.gutter }}>
        <i className="h-2 w-2 rounded-full bg-[#ff5f57]" />
        <i className="h-2 w-2 rounded-full bg-[#febc2e]" />
        <i className="h-2 w-2 rounded-full bg-[#28c840]" />
      </div>
      <div className="px-3 py-1.5">
        <div>
          {k('def')} <span style={{ color: t.type }}>total</span>
          <span style={{ color: t.punct }}>(</span>itens<span style={{ color: t.punct }}>):</span>
        </div>
        <div className="pl-3">
          <span style={{ color: t.comment }}># soma os preços</span>
        </div>
        <div className="pl-3">
          s <span style={{ color: t.operator }}>=</span> <span style={{ color: t.number }}>0</span>
        </div>
        <div className="pl-3">
          {k('for')} i {k('in')} itens<span style={{ color: t.punct }}>:</span>
        </div>
        <div className="pl-6">
          s <span style={{ color: t.operator }}>+=</span> i<span style={{ color: t.punct }}>[</span>
          <span style={{ color: t.string }}>"preco"</span>
          <span style={{ color: t.punct }}>]</span>
        </div>
        <div className="pl-3">
          {k('return')} s<span className="shop-blink" style={{ borderLeft: `2px solid ${t.caret}`, marginLeft: 2 }} />
        </div>
      </div>
    </div>
  )
}

