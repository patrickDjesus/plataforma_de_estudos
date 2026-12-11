import { useEffect, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Armchair, Award, CalendarClock, Check, Code2, Coffee, Home as HomeIcon, Lock, Palette, PiggyBank, Receipt, Shirt, Sparkles, Trophy, Wallet as WalletIcon, X } from 'lucide-react'
import { db } from '../db/db'
import { BILLS, HOME_NAMES, ITEM, SHOP, brl, folgaThisWeek, type ShopCat, type ShopItem, type OutfitSlot, type Payslip } from '../lib/wallet'
import { BOX_PRICE, COLLECTIBLE, DEAL_OFF, EQUIP_DEFAULT, RARITY, RARITY_ORDER, dailyShop, onSaleToday, priceToday, type EquipSlot, type Rarity } from '../lib/shopCatalog'
import { themeById } from '../lib/editorThemes'
import { toISODate } from '../lib/dates'
import { centerOf, confetti, playSfx, previewPack } from '../lib/sfx'
import { burst, clickFx } from '../lib/particles'
import { demoKeys, demoTrail } from '../lib/cosmetics'
import { askConfirm } from '../components/confirm'
import { Capybara, type Outfit } from '../components/Capybara'
import { Coin, DeskItemArt, DeskScene, HouseArt } from '../components/ShopArt'
import { AccentPreview, BgPreview, BoxArt, ClickArt, CursorPreview, KeySoundArt, RarityChip, TitleArt, TrailArt, TypingPreview, VictoryArt, VictorySoundArt } from '../components/CosmeticArt'
import { Holerite, buy, equip, moveSavings, openBox, useItem, useWallet } from '../components/Wallet'

const CATS: { id: ShopCat; label: string; icon: ReactNode; from: string; to: string }[] = [
  { id: 'mesa', label: 'Mesa', icon: <Armchair size={16} />, from: '#ffd9a8', to: '#ffb27a' },
  { id: 'mendi', label: 'Mendi', icon: <Shirt size={16} />, from: '#d6e0ff', to: '#a9bbff' },
  { id: 'casa', label: 'Casa', icon: <HomeIcon size={16} />, from: '#cdeedd', to: '#93dcb5' },
  { id: 'tema', label: 'Editor', icon: <Code2 size={16} />, from: '#2a2f3d', to: '#16181d' },
  { id: 'vitoria', label: 'Vitórias', icon: <Trophy size={16} />, from: '#fff0f6', to: '#ffd3e4' },
  { id: 'site', label: 'Site', icon: <Palette size={16} />, from: '#eaf1ff', to: '#cbdaff' },
  { id: 'titulo', label: 'Títulos', icon: <Award size={16} />, from: '#fffaf0', to: '#ffe7b3' },
  { id: 'conforto', label: 'Confortos', icon: <Coffee size={16} />, from: '#ffe6ef', to: '#ffc1d6' },
]
const catOf = (id: ShopCat) => CATS.find((c) => c.id === id)!

/** Seções de cada categoria (as de "em uso" ganham um cartão grátis no começo). */
const SECTIONS: Partial<Record<ShopCat, { title: string; slot?: EquipSlot; themes?: boolean }[]>> = {
  tema: [{ title: 'Temas', themes: true }, { title: 'Cursor', slot: 'cursor' }, { title: 'Ao digitar', slot: 'digitar' }, { title: 'Som das teclas', slot: 'tecla' }],
  vitoria: [{ title: 'Efeito de vitória', slot: 'vitoria' }, { title: 'Som de vitória', slot: 'somVitoria' }],
  site: [{ title: 'Cor do site', slot: 'cor' }, { title: 'Fundo', slot: 'fundo' }, { title: 'Clique', slot: 'clique' }, { title: 'Rastro do mouse', slot: 'rastro' }],
  titulo: [{ title: 'Títulos · aparecem no Início', slot: 'titulo' }],
}

const byShelf = (a: ShopItem, b: ShopItem) => Number(!!a.limited) - Number(!!b.limited) || RARITY_ORDER.indexOf(a.rarity ?? 'comum') - RARITY_ORDER.indexOf(b.rarity ?? 'comum') || a.price - b.price

/** Desenho de qualquer item (o id vazio é a opção grátis do slot). */
function ItemArt({ it }: { it: ShopItem }) {
  if (it.cat === 'mendi')
    return (
      <div className="flex h-full items-end justify-center pt-2">
        <Capybara pose="acenando" size={118} outfit={{ [it.slot!]: it.id }} alive={false} />
      </div>
    )
  if (it.cat === 'casa') return <HouseArt level={it.level ?? 0} />
  if (it.cat === 'tema' && !it.equip) return <ThemePreview id={it.id} />
  switch (it.equip) {
    case 'cursor':
      return <CursorPreview id={it.id} />
    case 'digitar':
      return <TypingPreview id={it.id} />
    case 'tecla':
      return <KeySoundArt id={it.id} />
    case 'vitoria':
      return <VictoryArt id={it.id || 'confete'} />
    case 'somVitoria':
      return <VictorySoundArt id={it.id} />
    case 'cor':
      return <AccentPreview id={it.id} />
    case 'fundo':
      return <BgPreview id={it.id} />
    case 'clique':
      return <ClickArt id={it.id} />
    case 'rastro':
      return <TrailArt id={it.id} />
    case 'titulo':
      return it.id ? (
        <TitleArt id={it.id} />
      ) : (
        <div className="flex h-full items-center justify-center">
          <span className="rounded-full border-2 border-dashed border-[#e3c98a] px-6 py-2 text-xs font-bold text-[#b39a5e]">sem título</span>
        </div>
      )
  }
  return <DeskItemArt id={it.id} />
}
const fullArt = (it: ShopItem) => it.cat === 'casa' || it.equip === 'vitoria'

/** Botão do canto do desenho: provar, testar ou ouvir. */
function artAction(it: ShopItem): { label: string; run: (el: HTMLElement) => void } | undefined {
  switch (it.equip) {
    case 'vitoria':
      return { label: 'Testar', run: (el) => burst(it.id || 'confete', ...centerOf(el), 90) }
    case 'somVitoria':
      return { label: 'Ouvir', run: () => previewPack(it.id) }
    case 'tecla':
      return it.id ? { label: 'Ouvir', run: () => demoKeys(it.id) } : undefined
    case 'clique':
      return it.id
        ? {
            label: 'Testar',
            run: (el) => {
              const [x, y] = centerOf(el)
              ;[0, 1, 2].forEach((i) => window.setTimeout(() => clickFx(it.id, x + (i - 1) * 36, y + (i % 2) * 14), i * 220))
            },
          }
        : undefined
    case 'rastro':
      return it.id ? { label: 'Testar', run: (el) => demoTrail(it.id, ...centerOf(el)) } : undefined
  }
  return undefined
}

function useClock(ms = 30_000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), ms)
    return () => window.clearInterval(t)
  }, [ms])
  return now
}

export function CarteiraPage() {
  const w = useWallet()
  const settings = useLiveQuery(() => db.settings.get('main'), [])
  const now = useClock()
  const [tab, setTab] = useState<'loja' | 'holerites'>('loja')
  const [cat, setCat] = useState<ShopCat>('mesa')
  const [slip, setSlip] = useState<Payslip | null>(null)
  const [tryOn, setTryOn] = useState<Partial<Record<OutfitSlot, string>>>({})
  const [box, setBox] = useState<string | null>(null)
  if (!w || !settings) return null

  const day = toISODate(new Date(now))
  const shop = dailyShop(day)
  const outfit: Outfit = settings.outfit ?? {}
  const eq = settings.equip ?? {}
  const hidden = new Set(settings.deskHidden ?? [])
  const onDesk = new Set([...w.owned].filter((i) => ITEM[i]?.cat === 'mesa' && !hidden.has(i)))
  const days = Math.max(0, Math.ceil((w.nextPayday - now) / 86_400_000))
  const midnight = new Date(now)
  midnight.setHours(24, 0, 0, 0)
  const left = midnight.getTime() - now
  const owned = COLLECTIBLE.filter((i) => w.owned.has(i.id)).length

  const purchase = async (it: ShopItem, e?: React.MouseEvent) => {
    const price = priceToday(it.id, day)
    if (!(await askConfirm(`Comprar ${it.name} por ${brl(price)}?`, false, { title: 'Comprar', yes: 'Comprar', no: 'Agora não' }))) return
    const ok = await buy(it.id, it.use === 'folga' ? { day: toISODate(new Date()) } : {})
    if (!ok) return
    if (e) confetti(e.clientX, e.clientY, it.rarity === 'lendario' ? 120 : 40, ['#ffd34d', '#ffb648', '#ffffff', '#2fcf9b'])
    if (!it.use && it.cat !== 'casa') await useItem(it.id)
  }
  const openTheBox = async () => {
    if (!(await askConfirm(`Abrir a Caixa surpresa por ${brl(BOX_PRICE)}? Sai um item que você ainda não tem.`, false, { title: 'Caixa surpresa', yes: 'Abrir', no: 'Agora não' }))) return
    const got = await openBox()
    if (got) setBox(got)
  }

  /** Botão de baixo do cartão, para qualquer item. */
  const actionFor = (it: ShopItem): ReactNode => {
    const has = w.owned.has(it.id)
    if (it.limited && !has && !onSaleToday(it.id, day)) return <Action label="Só na vitrine" icon={<Lock size={13} />} />
    if (it.cat === 'mendi') {
      if (!has) return <BuyBtn it={it} price={priceToday(it.id, day)} saldo={w.saldo} onBuy={(e) => purchase(it, e)} />
      const wearing = outfit[it.slot!] === it.id
      return <Action on={wearing} onClick={() => db.settings.update('main', { outfit: { ...outfit, [it.slot!]: wearing ? undefined : it.id } })} label={wearing ? 'Tirar' : 'Vestir'} />
    }
    if (it.cat === 'mesa') {
      if (!has) return <BuyBtn it={it} price={priceToday(it.id, day)} saldo={w.saldo} onBuy={(e) => purchase(it, e)} />
      return <Action on={!hidden.has(it.id)} label={hidden.has(it.id) ? 'Pôr na mesa' : 'Na mesa'} onClick={() => db.settings.update('main', { deskHidden: hidden.has(it.id) ? [...hidden].filter((x) => x !== it.id) : [...hidden, it.id] })} />
    }
    if (it.cat === 'casa') return it.level! <= w.home ? <Action on={it.level === w.home} label={it.level === w.home ? 'Morando' : 'Já morou'} /> : <BuyBtn it={it} price={it.price} saldo={w.saldo} onBuy={(e) => purchase(it, e)} />
    if (it.use === 'folga') return folgaThisWeek(w) ? <Action label="Usada nesta semana" /> : <BuyBtn it={it} price={it.price} saldo={w.saldo} label="Folgar hoje" onBuy={(e) => purchase(it, e)} />
    if (it.use) return <Action label="No Treino" />
    if (it.cat === 'tema' && !it.equip) {
      const free = it.id === 'padrao'
      if (!free && !has) return <BuyBtn it={it} price={priceToday(it.id, day)} saldo={w.saldo} onBuy={(e) => purchase(it, e)} />
      const using = themeById(settings.editorTheme).id === it.id
      return <Action on={using} label={using ? 'Em uso' : 'Usar'} onClick={using ? undefined : () => db.settings.update('main', { editorTheme: it.id })} />
    }
    if (it.equip) {
      if (it.id && !has) return <BuyBtn it={it} price={priceToday(it.id, day)} saldo={w.saldo} onBuy={(e) => purchase(it, e)} />
      const using = (eq[it.equip] ?? '') === it.id
      return <Action on={using} label={using ? 'Em uso' : 'Usar'} onClick={using ? undefined : () => equip(it.equip!, it.id)} />
    }
    return null
  }

  const card = (it: ShopItem, extra: Partial<Parameters<typeof ItemCard>[0]> = {}) => {
    const a = artAction(it)
    return <ItemCard key={it.id || `free-${it.equip}`} it={it} art={<ItemArt it={it} />} full={fullArt(it)} note={it.cat === 'casa' ? `Contas ${brl(BILLS[it.level!])}/semana` : it.note} action={actionFor(it)} onArt={a ? (el) => a.run(el) : undefined} artLabel={a?.label} {...extra} />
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
        <div className="ml-auto flex items-center gap-2.5 rounded-xl bg-white px-3.5 py-2 shadow-[0_4px_14px_-8px_rgba(16,24,40,.25)]">
          <span className="text-xs font-bold text-muted">Coleção</span>
          <span className="h-2 w-24 overflow-hidden rounded-full bg-[#eef0f4]">
            <span className="block h-full rounded-full bg-gradient-to-r from-[#a24dff] to-[#f5a312]" style={{ width: `${(owned / COLLECTIBLE.length) * 100}%` }} />
          </span>
          <span className="font-display text-sm font-extrabold tabular-nums">
            {owned}/{COLLECTIBLE.length}
          </span>
        </div>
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
          {/* Vitrine do dia */}
          <section className="vitrine-sky relative overflow-hidden rounded-[26px] p-4 sm:p-5">
            <VitrineStars />
            <div className="relative mb-4 flex flex-wrap items-end gap-x-4 gap-y-1">
              <div>
                <div className="flex items-center gap-2 font-display text-xl font-extrabold text-white">
                  <Sparkles size={20} className="text-[#ffd34d]" />
                  Vitrine do dia
                </div>
                <div className="text-xs font-semibold text-white/60">Exclusivos · trocam em {fmtLeft(left)}</div>
              </div>
              <div className="ml-auto flex gap-1.5">
                {RARITY_ORDER.map((r) => (
                  <span key={r} className="flex items-center gap-1 text-[10px] font-bold text-white/55">
                    <i className="h-2 w-2 rounded-full" style={{ background: RARITY[r].color }} />
                    {RARITY[r].name}
                  </span>
                ))}
              </div>
            </div>
            <div className="relative grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {shop.picks.map((id) => card(ITEM[id]))}
              {card(ITEM[shop.deal.id], { deal: ITEM[shop.deal.id].price })}
              <BoxCard saldo={w.saldo} done={owned >= COLLECTIBLE.length} onOpen={openTheBox} />
            </div>
          </section>

          <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
            {CATS.map((c) => (
              <button
                key={c.id}
                onClick={() => setCat(c.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full border-2 px-3.5 py-1.5 text-sm font-bold transition ${cat === c.id ? 'border-ink bg-ink text-white' : 'border-line bg-white text-slate-600 hover:border-slate-300'}`}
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
                      <span key={slot} className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${tryOn[slot as OutfitSlot] && !w.owned.has(id!) ? 'bg-[#fff4e5] text-[#7a4a00]' : 'bg-brand-soft text-brand'}`}>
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
                {SHOP.filter((i) => i.cat === 'mendi')
                  .sort(byShelf)
                  .map((it) =>
                    card(it, {
                      onArt: () => setTryOn((t) => (t[it.slot!] === it.id ? { ...t, [it.slot!]: undefined } : { ...t, [it.slot!]: it.id })),
                      artLabel: tryOn[it.slot!] === it.id ? 'Provando' : 'Provar',
                      selected: tryOn[it.slot!] === it.id,
                    }),
                  )}
              </div>
            </div>
          ) : SECTIONS[cat] ? (
            <div className="space-y-6">
              {SECTIONS[cat]!.map((sec) => {
                const items = sec.themes ? SHOP.filter((i) => i.cat === 'tema' && !i.equip) : SHOP.filter((i) => i.equip === sec.slot)
                const free: ShopItem = sec.themes ? { id: 'padrao', cat: 'tema', name: 'Padrão', price: 0 } : { id: '', cat, equip: sec.slot, name: EQUIP_DEFAULT[sec.slot!], price: 0 }
                return (
                  <div key={sec.title}>
                    <h3 className="mb-2.5 text-sm font-extrabold text-slate-700">{sec.title}</h3>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                      {card(free)}
                      {items.sort(byShelf).map((it) => card(it))}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {cat === 'casa' && card({ id: 'casa-0', cat: 'casa', name: HOME_NAMES[0], price: 0, level: 0 }, { note: 'Sem contas', action: <Action on={w.home === 0} label={w.home === 0 ? 'Morando' : 'Já morou'} /> })}
              {SHOP.filter((i) => i.cat === cat)
                .sort(cat === 'casa' || cat === 'conforto' ? () => 0 : byShelf)
                .map((it) => card(it))}
            </div>
          )}
        </>
      )}
      {slip && <Holerite slip={slip} quiet onClose={() => setSlip(null)} />}
      {box && <BoxReveal id={box} onClose={() => setBox(null)} />}
    </div>
  )
}

const fmtLeft = (ms: number) => {
  const m = Math.max(1, Math.round(ms / 60_000))
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}min` : `${m} min`
}

function VitrineStars() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      {Array.from({ length: 26 }, (_, i) => (
        <circle key={i} className="shop-twinkle" cx={`${(i * 37) % 100}%`} cy={`${(i * 53) % 100}%`} r={i % 5 === 0 ? 1.8 : 1} fill="#fff" opacity=".6" style={{ animationDelay: `${(i % 7) * 0.3}s`, transformBox: 'fill-box', transformOrigin: 'center' }} />
      ))}
    </svg>
  )
}

function BoxCard({ saldo, done, onOpen }: { saldo: number; done: boolean; onOpen: () => void }) {
  const can = saldo >= BOX_PRICE && !done
  return (
    <div className="rar-frame rar-frame-epico flex">
      <div className="flex flex-1 flex-col overflow-hidden rounded-[20px] bg-white">
        <button type="button" onClick={can ? onOpen : undefined} className="relative h-36 overflow-hidden bg-gradient-to-b from-[#2a1d63] to-[#4b2fb0] p-2">
          <BoxArt />
        </button>
        <div className="flex flex-1 flex-col gap-2 p-3">
          <div>
            <div className="text-sm font-bold">Caixa surpresa</div>
            <div className="text-[11px] text-muted">{done ? 'Coleção completa' : 'Um item que você não tem'}</div>
          </div>
          <button
            onClick={onOpen}
            disabled={!can}
            title={can ? undefined : done ? undefined : `Faltam ${brl(BOX_PRICE - saldo)}`}
            className={`mt-auto flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-extrabold tabular-nums transition ${can ? 'act-btn bg-[#7c4dff] text-white hover:bg-[#6a3cf0]' : 'bg-[#f3f4f7] text-slate-400'}`}
          >
            {can ? <Coin size={18} /> : <Lock size={13} />}
            {brl(BOX_PRICE)}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Abertura da caixa: treme, abre e mostra o item com a cor da raridade. */
function BoxReveal({ id, onClose }: { id: string; onClose: () => void }) {
  const it = ITEM[id]
  const rar: Rarity = it?.rarity ?? 'comum'
  const [stage, setStage] = useState<'shake' | 'open'>('shake')
  useEffect(() => {
    playSfx('whoosh')
    const t = window.setTimeout(() => {
      setStage('open')
      playSfx(rar === 'lendario' || rar === 'epico' ? 'big' : 'gift')
      const c = RARITY[rar].color
      confetti(innerWidth / 2, innerHeight / 2.6, rar === 'lendario' ? 220 : rar === 'epico' ? 140 : 80, [c, '#ffffff', '#ffd34d', c])
    }, 1300)
    return () => window.clearTimeout(t)
  }, [rar])
  if (!it) return null
  const cat = catOf(it.cat)
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0b1026]/70 p-4 backdrop-blur-[3px]" onMouseDown={stage === 'open' ? onClose : undefined}>
      <div className="w-full max-w-[340px] text-center" onMouseDown={(e) => e.stopPropagation()}>
        <div className={`mx-auto h-48 w-56 ${stage === 'shake' ? 'box-shake' : ''}`}>
          <BoxArt open={stage === 'open'} glow={RARITY[rar].color} />
        </div>
        {stage === 'open' && (
          <div className="box-reveal -mt-16">
            <div className={`rar-frame rar-frame-${rar} mx-auto w-48`}>
              <div className="overflow-hidden rounded-[20px] bg-white">
                <div className={`relative h-36 overflow-hidden ${fullArt(it) ? '' : 'p-3'}`} style={{ background: `linear-gradient(160deg, ${cat.from}, ${cat.to})` }}>
                  <ItemArt it={it} />
                </div>
              </div>
            </div>
            <div className="mt-3">
              <RarityChip id={id} />
            </div>
            <div className="mt-1.5 font-display text-2xl font-extrabold text-white">{it.name}</div>
            <div className="mt-4 flex gap-2">
              <button onClick={onClose} className="flex-1 rounded-2xl bg-white/15 py-3 font-display font-bold text-white hover:bg-white/25">
                Guardar
              </button>
              <button
                onClick={async () => {
                  await useItem(id)
                  onClose()
                }}
                className="act-btn flex-1 rounded-2xl bg-white py-3 font-display font-bold text-ink"
              >
                Usar agora
              </button>
            </div>
          </div>
        )}
      </div>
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

function ItemCard({
  it,
  art,
  action,
  note,
  onArt,
  artLabel,
  selected,
  full,
  deal,
}: {
  it: ShopItem
  art: ReactNode
  action: ReactNode
  note?: string
  onArt?: (el: HTMLElement) => void
  artLabel?: string
  selected?: boolean
  full?: boolean
  /** Preço cheio (oferta do dia). */
  deal?: number
}) {
  const cat = catOf(it.cat)
  const rar = it.rarity
  return (
    <div className={`rar-frame ${selected ? 'bg-brand' : `rar-frame-${rar ?? 'comum'}`} flex`}>
      <div className="flex flex-1 flex-col overflow-hidden rounded-[20px] bg-white">
        <button
          type="button"
          onClick={onArt ? (e) => onArt(e.currentTarget) : undefined}
          disabled={!onArt}
          className={`relative h-36 overflow-hidden ${full ? '' : 'p-3'} ${onArt ? 'cursor-pointer' : 'cursor-default'}`}
          style={{ background: `linear-gradient(160deg, ${cat.from}, ${cat.to})` }}
        >
          {art}
          {rar && rar !== 'comum' && (
            <span className="absolute top-2 left-2">
              <RarityChip id={it.id} />
            </span>
          )}
          {deal && <span className="absolute bottom-2 left-2 rounded-full bg-[#ff3b6b] px-2 py-0.5 text-[10px] font-extrabold text-white">−{Math.round(DEAL_OFF * 100)}%</span>}
          {artLabel && <span className={`absolute top-2 right-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${selected ? 'bg-brand text-white' : 'bg-white/85 text-slate-600'}`}>{artLabel}</span>}
        </button>
        <div className="flex flex-1 flex-col gap-2 p-3">
          <div>
            <div className="text-sm leading-tight font-bold">{it.name}</div>
            {deal ? <div className="text-[11px] text-muted line-through">{brl(deal)}</div> : note ? <div className="text-[11px] text-muted">{note}</div> : null}
          </div>
          <div className="mt-auto">{action}</div>
        </div>
      </div>
    </div>
  )
}

function BuyBtn({ it, price, saldo, onBuy, label }: { it: ShopItem; price: number; saldo: number; onBuy: (e: React.MouseEvent) => void; label?: string }) {
  const can = saldo >= price
  return (
    <button
      onClick={onBuy}
      disabled={!can}
      aria-label={`Comprar ${it.name}`}
      title={can ? undefined : `Faltam ${brl(price - saldo)}`}
      className={`flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-extrabold tabular-nums transition ${can ? 'act-btn bg-[#ffcf4d] text-[#5a3c00] hover:bg-[#ffc22a]' : 'bg-[#f3f4f7] text-slate-400'}`}
    >
      {can ? <Coin size={18} /> : <Lock size={13} />}
      {label ? `${label} · ` : ''}
      {brl(price)}
    </button>
  )
}

function Action({ label, on, onClick, icon }: { label: string; on?: boolean; onClick?: () => void; icon?: ReactNode }) {
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      className={`flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-bold transition ${on ? 'bg-[#e9f9f2] text-[#0f8a63]' : onClick ? 'bg-[#f3f4f7] text-slate-700 hover:bg-[#e8eaef]' : 'bg-[#f6f7f9] text-slate-400'}`}
    >
      {on ? <Check size={14} /> : icon}
      {label}
    </button>
  )
}

function ThemePreview({ id }: { id: string }) {
  const t = themeById(id)
  const k = (s: string) => <span style={{ color: t.keyword }}>{s}</span>
  return (
    <div className={`h-full overflow-hidden rounded-xl text-left font-mono text-[11px] leading-[1.65] shadow-[0_10px_20px_-12px_rgba(0,0,0,.6)] ${id === 'tema-ouro' ? 'ring-1 ring-[#ffcf4d]/50' : ''}`} style={{ background: t.bg, color: t.text }}>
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
