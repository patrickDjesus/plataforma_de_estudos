import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, CalendarClock, Clock, Home as HomeIcon, Lock, PiggyBank, Receipt, Sparkles, Store, X } from 'lucide-react'
import { db } from '../db/db'
import { useDutyDays, useStreakFolgas } from '../db/daily'
import { BILLS, HOME_NAMES, HOME_RATE, savingsRate, ITEM, SHOP, brl, folgaThisWeek, type ShopItem, type OutfitSlot, type Payslip, type Wallet } from '../lib/wallet'
import { BOX_PITY, BOX_PRICE, COLLECTIBLE, boxDry, boxOdds, fmtOdds, EQUIP_DEFAULT, RARITY, RARITY_ORDER, SEASONS, SETS, dailyShop, onSaleToday, priceToday, resalePrice, seasonOf, type EquipSlot, type Rarity, type ShopSet } from '../lib/shopCatalog'
import { dutyStreak } from '../lib/dailyDuty'
import { themeById } from '../lib/editorThemes'
import { toISODate } from '../lib/dates'
import { centerOf, confetti, playSfx, previewPack } from '../lib/sfx'
import { burst, clickFx } from '../lib/particles'
import { demoKeys, demoTrail, loadFont, FONTS } from '../lib/cosmetics'
import { askConfirm } from '../components/confirm'
import { Card } from '../components/ui'
import { Capybara, type Outfit } from '../components/Capybara'
import { Coin, DeskItemArt, DeskScene, HouseArt } from '../components/ShopArt'
import { PLANT_STAGE_NAME, plantStage } from '../components/ShopPets'
import { AccentPreview, BgPreview, BoxArt, ClickArt, CursorPreview, DanceArt, FontArt, KeySoundArt, MolduraArt, RarityChip, TitleArt, TrailArt, TypingPreview, VictoryArt, VictorySoundArt } from '../components/CosmeticArt'
import { BagPill, FlyToBag, GradIcon, ItemCard, ItemDialog, PriceChip, STORE_INFO, SetsCard, ShopBtn, StoreCard, type StoreId, type TagState } from '../components/ShopUI'
import { Holerite, buy, equip, moveSavings, openBox, sell, useItem, useWallet } from '../components/Wallet'

/* ---------------- O que tem em cada loja ---------------- */

type Section = { title: string; items: ShopItem[] }
const free = (equipSlot: EquipSlot, cat: ShopItem['cat']): ShopItem => ({ id: '', cat, equip: equipSlot, name: EQUIP_DEFAULT[equipSlot], price: 0 })
const FREE_THEME: ShopItem = { id: 'padrao', cat: 'tema', name: 'Padrão', price: 0 }
const HOUSE_0: ShopItem = { id: 'casa-0', cat: 'casa', name: HOME_NAMES[0], price: 0, level: 0 }

const byShelf = (a: ShopItem, b: ShopItem) => Number(!!a.season) - Number(!!b.season) || Number(!!a.limited) - Number(!!b.limited) || RARITY_ORDER.indexOf(a.rarity ?? 'comum') - RARITY_ORDER.indexOf(b.rarity ?? 'comum') || a.price - b.price
const shelf = (f: (i: ShopItem) => boolean) => SHOP.filter((i) => f(i) && !i.secret).sort(byShelf)
const slot = (s: EquipSlot) => shelf((i) => i.equip === s)

function sectionsOf(store: StoreId, season: ReturnType<typeof seasonOf>): Section[] {
  switch (store) {
    case 'moveis':
      return [
        { title: 'Mesa e parede', items: shelf((i) => i.cat === 'mesa' && !i.pet && !i.limited && !i.season) },
        { title: 'Raridades', items: shelf((i) => i.cat === 'mesa' && !i.pet && !!i.limited) },
        { title: 'De época', items: shelf((i) => i.cat === 'mesa' && !!i.season) },
      ]
    case 'pets':
      return [{ title: 'Bichos da mesa', items: shelf((i) => !!i.pet) }]
    case 'atelie':
      return (
        [
          ['chapeu', 'Chapéus'],
          ['oculos', 'Óculos'],
          ['pescoco', 'Pescoço'],
          ['roupa', 'Roupas'],
        ] as [OutfitSlot, string][]
      ).map(([s, title]) => ({ title, items: shelf((i) => i.cat === 'mendi' && i.slot === s) }))
    case 'oficina':
      return [
        { title: 'Temas', items: [FREE_THEME, ...shelf((i) => i.cat === 'tema' && !i.equip)] },
        { title: 'Fontes', items: [free('fonte', 'tema'), ...slot('fonte')] },
        { title: 'Cursor', items: [free('cursor', 'tema'), ...slot('cursor')] },
        { title: 'Ao digitar', items: [free('digitar', 'tema'), ...slot('digitar')] },
        { title: 'Som das teclas', items: [free('tecla', 'tema'), ...slot('tecla')] },
      ]
    case 'festa':
      return [
        { title: 'Efeito de vitória', items: [free('vitoria', 'vitoria'), ...slot('vitoria')] },
        { title: 'Dança da Mendi', items: [free('danca', 'vitoria'), ...slot('danca')] },
        { title: 'Som de vitória', items: [free('somVitoria', 'vitoria'), ...slot('somVitoria')] },
      ]
    case 'tintas':
      return [
        { title: 'Cor do site', items: [free('cor', 'site'), ...slot('cor')] },
        { title: 'Fundo', items: [free('fundo', 'site'), ...slot('fundo')] },
        { title: 'Clique', items: [free('clique', 'site'), ...slot('clique')] },
        { title: 'Rastro do mouse', items: [free('rastro', 'site'), ...slot('rastro')] },
      ]
    case 'cartorio':
      return [
        { title: 'Títulos (aparecem no Início)', items: [free('titulo', 'titulo'), ...slot('titulo')] },
        { title: 'Moldura do rank', items: [free('moldura', 'titulo'), ...slot('moldura')] },
      ]
    case 'imobiliaria':
      return [{ title: 'Casas', items: [HOUSE_0, ...SHOP.filter((i) => i.cat === 'casa')] }]
    case 'conveniencia':
      return [{ title: 'Confortos', items: SHOP.filter((i) => i.cat === 'conforto') }]
    case 'estacao':
      return [{ title: season ? SEASONS[season].name : 'Época', items: shelf((i) => !!season && i.season === season) }]
    case 'brecho':
      return []
  }
}

const SETS_IN: Partial<Record<StoreId, string[]>> = { moveis: ['cafe', 'gamer', 'madrugada'], pets: ['bicharada'], oficina: ['madrugada'], festa: ['bicharada'], cartorio: ['cafe'] }
const WINDOW: Partial<Record<StoreId, string[]>> = {
  moveis: ['planta', 'luminaria', 'cafeteira'],
  pets: ['raposa', 'sapo'],
  atelie: ['coroa'],
  oficina: ['monitor', 'teclado'],
  festa: ['vit-baloes', 'dan-pulinho'],
  tintas: ['cor-roxo', 'cor-turquesa'],
  cartorio: ['mol-louros'],
  imobiliaria: ['casa-2'],
  conveniencia: ['cafe', 'folga'],
  brecho: ['vinil', 'globo'],
  estacao: ['arvore', 'pisca'],
}
/** Vitrine da lojinha de época, pela época aberta. */
const SEASON_WINDOW: Record<NonNullable<ReturnType<typeof seasonOf>>, string[]> = {
  natal: ['arvore', 'pisca'],
  junina: ['bandeirinhas', 'palha'],
  halloween: ['abobora'],
  carnaval: ['mascara', 'cartola'],
  pascoa: ['coelho', 'ovo-pascoa'],
  aulas: ['mochila', 'capelo'],
}

/* ---------------- Desenho de qualquer item ---------------- */

/** Itens que são "quadro" (ocupam o retângulo todo) ficam emoldurados na prateleira. */
const isFramed = (it: ShopItem) => it.cat === 'casa' || (it.cat === 'tema' && !it.equip) || (!!it.equip && !['titulo', 'moldura', 'danca'].includes(it.equip))

type Promo = { role: string; track: 'codigo' | 'banco' }

function ItemArt({ it, plant = 3, rankPos = 6, promos }: { it: ShopItem; plant?: number; rankPos?: number; promos?: Promo[] }) {
  if (it.cat === 'mendi')
    return (
      <div className="flex h-full items-end justify-center">
        <Capybara pose="acenando" size={118} outfit={{ [it.slot!]: it.id }} alive={false} className="h-auto max-h-full w-auto" />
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
    case 'fonte':
      return <FontArt id={it.id} />
    case 'vitoria':
      return <VictoryArt id={it.id || 'confete'} />
    case 'somVitoria':
      return <VictorySoundArt id={it.id} />
    case 'danca':
      return <DanceArt id={it.id} />
    case 'cor':
      return <AccentPreview id={it.id} />
    case 'fundo':
      return <BgPreview id={it.id} />
    case 'clique':
      return <ClickArt id={it.id} />
    case 'rastro':
      return <TrailArt id={it.id} />
    case 'moldura':
      return it.id ? <MolduraArt id={it.id} pos={rankPos} /> : <MolduraArt id="" pos={rankPos} />
    case 'titulo':
      return it.id ? (
        <TitleArt id={it.id} />
      ) : (
        <div className="flex h-full items-center justify-center">
          <span className="rounded-full border-2 border-dashed border-slate-300 px-5 py-1.5 text-xs font-bold text-slate-400">Sem título</span>
        </div>
      )
  }
  return <DeskItemArt id={it.id} plant={plant} promos={promos?.length ? promos : undefined} />
}

/** Prêmio de conjunto em miniatura (título e efeito não cabem na caixinha). */
function PrizeMini({ it, plant }: { it: ShopItem; plant: number }) {
  if (it.equip === 'titulo')
    return (
      <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
        <path d="M13 4 h6 l-3 14 z M21 4 h6 l-3 14 z" fill="#e0475b" />
        <path d="M13 4 l3 14 3 -14 z" fill="#3e63f2" opacity=".9" />
        <circle cx="20" cy="25" r="11" fill="#f0a91c" />
        <circle cx="20" cy="25" r="8" fill="#ffd76a" />
        <path d="M20 19.5 l1.7 3.6 3.9 .5 -2.9 2.7 .8 3.9 -3.5 -1.9 -3.5 1.9 .8 -3.9 -2.9 -2.7 3.9 -.5 z" fill="#c77d00" />
      </svg>
    )
  if (it.equip === 'vitoria')
    return (
      <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
        {[
          [12, 14, '#ff8fb1', -18],
          [27, 24, '#8fb6ff', 14],
        ].map(([x, y, c, r], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${r})`} fill={c as string}>
            <ellipse cx="0" cy="3" rx="5" ry="4.2" />
            <circle cx="-5" cy="-3" r="1.9" />
            <circle cx="-1.8" cy="-5.6" r="1.9" />
            <circle cx="1.8" cy="-5.6" r="1.9" />
            <circle cx="5" cy="-3" r="1.9" />
          </g>
        ))}
      </svg>
    )
  return <ItemArt it={it} plant={plant} />
}

/** Botão de testar (efeitos que dá para ver ou ouvir sem comprar). */
function tryAction(it: ShopItem): { label: string; run: (el: HTMLElement) => void } | undefined {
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

interface Status {
  tag: TagState
  price?: number
  old?: number
  lockText?: string
  stampText?: string
  /** Pode comprar agora. */
  buyable?: boolean
  /** Ação de quem já tem. */
  use?: { label: string; run?: () => void }
}

/* ---------------- Página ---------------- */

export function CarteiraPage() {
  const w = useWallet()
  const settings = useLiveQuery(() => db.settings.get('main'), [])
  const exams = useLiveQuery(() => db.exams.toArray(), [])
  const dutyDays = useDutyDays()
  const streakF = useStreakFolgas()
  const now = useClock()
  const [view, setView] = useState<'lojas' | StoreId>('lojas')
  const [open, setOpen] = useState<ShopItem | null>(null)
  const [slip, setSlip] = useState<Payslip | null>(null)
  const [slips, setSlips] = useState(false)
  const [tryOn, setTryOn] = useState<Partial<Record<OutfitSlot, string>>>({})
  const [box, setBox] = useState<string | null>(null)
  const [bag, setBag] = useState({ n: 0, bump: 0 })
  const [paying, setPaying] = useState(false)
  const [flight, setFlight] = useState<{ it: ShopItem; from: DOMRect } | null>(null)
  const bagEl = useRef<HTMLSpanElement | null>(null)
  const top = useRef<HTMLDivElement>(null)

  const go = useCallback((v: 'lojas' | StoreId) => {
    setView(v)
    setTryOn({})
    window.setTimeout(() => top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30)
  }, [])

  // Prévia das fontes ao entrar na Oficina
  useEffect(() => {
    if (view === 'oficina') Object.keys(FONTS).forEach(loadFont)
  }, [view])

  if (!w || !settings) return null

  const day = toISODate(new Date(now))
  const season = seasonOf(day)
  const shop = dailyShop(day)
  const outfit: Outfit = settings.outfit ?? {}
  const eq = settings.equip ?? {}
  const hidden = new Set(settings.deskHidden ?? [])
  const onDesk = new Set([...w.owned].filter((i) => ITEM[i]?.cat === 'mesa' && !hidden.has(i)))
  const midnight = new Date(now)
  midnight.setHours(24, 0, 0, 0)
  const left = midnight.getTime() - now
  const owned = COLLECTIBLE.filter((i) => w.owned.has(i.id)).length
  const folgas = new Set([...w.used.filter((u) => u.item === 'folga' && u.day).map((u) => u.day!), ...streakF.light])
  const streak = dutyStreak(dutyDays, day, folgas)
  const plant = plantStage(streak, dutyDays.size > 0)
  const promos = (exams ?? [])
    .filter((e) => e.passed)
    .sort((a, b) => a.at - b.at)
    .map((e) => ({ role: e.next, track: e.track }))
  const rankPos = 6

  /* ---------- estado de um item ---------- */
  const statusOf = (it: ShopItem, sellMode = false): Status => {
    if (sellMode) return { tag: 'sell', price: resalePrice(it.id, w.paid) }
    const isFree = !it.price && !it.secret
    const has = isFree || w.owned.has(it.id)
    if (it.cat === 'casa') {
      if (it.level! === w.home) return { tag: 'using', price: it.price, stampText: 'Morando' }
      if (it.level! < w.home) return { tag: 'owned', price: it.price, stampText: 'Já morou' }
      return { tag: w.saldo >= it.price ? 'buy' : 'poor', price: it.price, buyable: w.saldo >= it.price }
    }
    if (it.use) {
      if (it.use === 'folga') return folgaThisWeek(w) ? { tag: 'locked', lockText: 'Usada na semana' } : { tag: w.saldo >= it.price ? 'buy' : 'poor', price: it.price, buyable: w.saldo >= it.price }
      return { tag: 'locked', price: it.price, lockText: `${brl(it.price)} no Treino` }
    }
    if (!has) {
      if (it.secret) return { tag: 'prize' }
      if (!onSaleToday(it.id, day)) return { tag: 'locked', lockText: it.season ? `Volta: ${SEASONS[it.season].name}` : 'Só na vitrine' }
      const price = priceToday(it.id, day)
      return { tag: w.saldo >= price ? 'buy' : 'poor', price, old: price < it.price ? it.price : undefined, buyable: w.saldo >= price }
    }
    // já tem
    if (it.cat === 'mendi') {
      const wearing = outfit[it.slot!] === it.id
      return { tag: wearing ? 'using' : 'owned', stampText: wearing ? 'Vestindo' : undefined, use: { label: wearing ? 'Tirar' : 'Vestir', run: () => db.settings.update('main', { outfit: { ...outfit, [it.slot!]: wearing ? undefined : it.id } }) } }
    }
    if (it.cat === 'mesa') {
      const on = !hidden.has(it.id)
      return { tag: on ? 'using' : 'owned', stampText: on ? 'Na mesa' : undefined, use: { label: on ? 'Tirar da mesa' : 'Pôr na mesa', run: () => db.settings.update('main', { deskHidden: on ? [...hidden, it.id] : [...hidden].filter((x) => x !== it.id) }) } }
    }
    if (it.cat === 'tema' && !it.equip) {
      const using = themeById(settings.editorTheme).id === it.id
      return { tag: using ? 'using' : isFree ? 'free' : 'owned', use: using ? { label: 'Em uso' } : { label: 'Usar', run: () => db.settings.update('main', { editorTheme: it.id }) } }
    }
    if (it.equip) {
      const using = (eq[it.equip] ?? '') === it.id
      return { tag: using ? 'using' : isFree ? 'free' : 'owned', use: using ? { label: 'Em uso' } : { label: 'Usar', run: () => equip(it.equip!, it.id) } }
    }
    return { tag: 'owned' }
  }

  const storeName = (id: StoreId) => (id === 'estacao' && season ? `Lojinha de ${SEASONS[season].name.replace('Festa ', '')}` : STORE_INFO[id].name)

  /* ---------- comprar / vender ---------- */
  const doBuy = async (it: ShopItem) => {
    const ok = await buy(it.id, it.use === 'folga' ? { day: toISODate(new Date()) } : {})
    if (!ok) return
    setPaying(true)
    const art = document.querySelector('[data-balcao-art]')?.getBoundingClientRect()
    window.setTimeout(() => {
      setPaying(false)
      setOpen(null)
      if (art) setFlight({ it, from: art })
      if (it.rarity === 'lendario' || it.rarity === 'epico') confetti(innerWidth / 2, innerHeight / 2, it.rarity === 'lendario' ? 140 : 70, [RARITY[it.rarity].color, '#ffd34d', '#ffffff'])
    }, 650)
    if (!it.use && it.cat !== 'casa') await useItem(it.id)
  }
  const doSell = async (it: ShopItem) => {
    const v = resalePrice(it.id, w.paid)
    if (!(await askConfirm(`Vender ${it.name} por ${brl(v)}? Ele sai da sua coleção.`, true, { title: 'Brechó', yes: 'Vender', no: 'Ficar com ele' }))) return
    if (await sell(it.id)) setOpen(null)
  }
  const openTheBox = async () => {
    if (!(await askConfirm(`Abrir a Caixa surpresa por ${brl(BOX_PRICE)}? Sai um item que você ainda não tem. Chances: ${boxOdds(w.owned).map(([r, p]) => `${RARITY[r].name} ${fmtOdds(p)}`).join(' · ')}.`, false, { title: 'Caixa surpresa', yes: 'Abrir', no: 'Agora não' }))) return
    const got = await openBox()
    if (got) setBox(got)
  }

  /* ---------- grade de itens ---------- */
  const spot = (it: ShopItem, sellMode = false) => {
    const st = statusOf(it, sellMode)
    const selected = view === 'atelie' && tryOn[it.slot!] === it.id
    return (
      <ItemCard
        key={it.id || `free-${it.equip}`}
        name={it.name}
        art={<ItemArt it={it} plant={plant} rankPos={rankPos} promos={promos} />}
        framed={isFramed(it)}
        rarity={it.rarity}
        selected={selected}
        onClick={() => {
          if (view === 'atelie' && it.slot && !sellMode) setTryOn((t) => ({ ...t, [it.slot!]: it.id }))
          setOpen({ ...it, ...(sellMode ? { note: '__sell' } : {}) })
        }}
        tag={<PriceChip state={st.tag} price={st.price} old={st.old} lockText={st.lockText} stampText={st.stampText} />}
      />
    )
  }
  const grid = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'

  const setsFor = (ids: string[]) =>
    SETS.filter((s) => ids.includes(s.id)).map((s: ShopSet) => ({
      name: s.name,
      done: w.owned.has(s.reward),
      pieces: s.items.map((id) => ({ id, name: ITEM[id].name, have: w.owned.has(id), art: <ItemArt it={ITEM[id]} plant={plant} /> })),
      reward: { name: ITEM[s.reward].name, art: <PrizeMini it={ITEM[s.reward]} plant={plant} /> },
    }))

  /* ---------- balcão ---------- */
  const balcao = () => {
    if (!open) return null
    const sellMode = open.note === '__sell'
    const it: ShopItem = sellMode ? ITEM[open.id] : open
    const st = statusOf(it, sellMode)
    const t = tryAction(it)
    const inSet = SETS.find((s) => s.items.includes(it.id))
    const prizeOf = SETS.find((s) => s.reward === it.id)
    const lines = [
      it.cat === 'casa' ? `Poupança rende ${(HOME_RATE[it.level!] * 100).toLocaleString('pt-BR')}% por sexta · contas: ${BILLS[it.level!] ? `${brl(BILLS[it.level!])} por semana` : 'nenhuma'}` : '',
      it.note && it.note !== '__sell' ? it.note : '',
      it.id === 'planta-viva' ? `Hoje: ${PLANT_STAGE_NAME[plant].toLowerCase()} (sequência de ${streak} ${streak === 1 ? 'dia' : 'dias'})` : '',
      it.limited && !w.owned.has(it.id) ? 'Exclusivo: só aparece na Vitrine do dia ou na Caixa surpresa.' : '',
      it.season ? `De época: só se compra no ${SEASONS[it.season].name}.` : '',
      inSet ? `Faz parte do conjunto ${inSet.name} (${inSet.items.filter((x) => w.owned.has(x)).length}/${inSet.items.length}).` : '',
      prizeOf ? `Prêmio de quem completa ${prizeOf.name}.` : '',
      it.equip === 'rastro' ? '' : '',
    ]
    // Prévia grande: mesa e bichos aparecem na sua mesa
    let preview: ReactNode = <ItemArt it={it} plant={plant} rankPos={rankPos} promos={promos} />
    let framed = isFramed(it)
    if (it.cat === 'mesa' && !sellMode) {
      preview = (
        <div className="h-full overflow-hidden rounded-[12px] shadow-[0_10px_24px_-14px_rgba(0,0,0,.5)]">
          <DeskScene items={new Set([...onDesk, it.id])} home={w.home} plant={plant} promos={promos} mendi={<Capybara pose="acenando" size={120} className="h-auto w-full" outfit={outfit} alive={false} />} />
        </div>
      )
      framed = false
    } else if (it.cat === 'mendi') preview = <Capybara pose="acenando" size={190} outfit={{ ...outfit, ...tryOn, [it.slot!]: it.id }} className="mx-auto h-full w-auto" />
    else if (it.equip === 'danca') preview = <DanceArt id={it.id} size={it.id === 'dan-mortal' ? 118 : 160} />
    else if (it.equip === 'moldura') preview = (
      <div className="flex h-full items-center justify-center">
        <div className="scale-[1.9]">
          <MolduraArt id={it.id} pos={rankPos} />
        </div>
      </div>
    )

    const actions: ReactNode[] = []
    if (sellMode) {
      actions.push(
        <ShopBtn key="v" tone="green" onClick={() => doSell(it)} className="flex-1">
          Vender por {brl(resalePrice(it.id, w.paid))}
        </ShopBtn>,
      )
    } else {
      if (st.buyable)
        actions.push(
          <ShopBtn key="b" onClick={() => doBuy(it)} disabled={paying} className="flex-1">
            {it.use === 'folga' ? 'Folgar hoje' : it.cat === 'casa' ? 'Mudar para cá' : 'Comprar'}
          </ShopBtn>,
        )
      else if (st.tag === 'poor')
        actions.push(
          <ShopBtn key="p" disabled className="flex-1">
            <Lock size={14} /> Faltam {brl((st.price ?? 0) - w.saldo)}
          </ShopBtn>,
        )
      else if (st.tag === 'locked' || st.tag === 'prize')
        actions.push(
          <ShopBtn key="l" tone="plain" disabled className="flex-1">
            <Lock size={14} /> {st.tag === 'prize' ? 'Complete o conjunto' : st.lockText}
          </ShopBtn>,
        )
      else if (st.use)
        actions.push(
          <ShopBtn key="u" tone={st.use.run ? 'green' : 'plain'} onClick={st.use.run ? () => void st.use!.run!() : undefined} disabled={!st.use.run} className="flex-1">
            {st.use.label}
          </ShopBtn>,
        )
      if (t)
        actions.push(
          <ShopBtn key="t" tone="plain" onClick={() => t.run(document.querySelector('[data-balcao-art]') as HTMLElement)}>
            {t.label}
          </ShopBtn>,
        )
    }
    const canSell = !sellMode && w.owned.has(it.id) && resalePrice(it.id, w.paid) > 0
    return (
      <ItemDialog
        name={it.name}
        rarity={it.rarity}
        rarityLabel={it.id ? <RarityChip id={it.id} /> : undefined}
        lines={lines.filter(Boolean)}
        preview={preview}
        framed={framed}
        priceLabel={sellMode ? 'O brechó paga' : undefined}
        price={sellMode ? brl(resalePrice(it.id, w.paid)) : st.price !== undefined && (st.tag === 'buy' || st.tag === 'poor') ? brl(st.price) : undefined}
        old={st.old}
        paying={paying}
        onClose={() => setOpen(null)}
        actions={
          <>
            {actions}
            {canSell && (
              <button onClick={() => setOpen({ ...it, note: '__sell' })} className="w-full pt-1 text-center text-[12px] font-semibold text-muted underline decoration-dotted underline-offset-4 hover:text-ink">
                Vender no brechó por {brl(resalePrice(it.id, w.paid))}
              </button>
            )}
          </>
        }
      />
    )
  }

  /* ---------- lojas ---------- */
  const storeIds: StoreId[] = [...(season ? (['estacao'] as StoreId[]) : []), 'moveis', 'pets', 'atelie', 'oficina', 'festa', 'tintas', 'cartorio', 'imobiliaria', 'conveniencia', 'brecho']
  const previewIds = (id: StoreId) => {
    const ids = id === 'brecho' ? [...w.owned].filter((x) => resalePrice(x, w.paid) > 0).slice(-2) : id === 'estacao' && season ? SEASON_WINDOW[season] : (WINDOW[id] ?? [])
    return (ids.length ? ids : (WINDOW[id] ?? [])).filter((x) => ITEM[x] || x === 'casa-2')
  }
  const storePreview = (id: StoreId) =>
    previewIds(id).map((x) => {
      const it = ITEM[x] ?? HOUSE_0
      return isFramed(it) ? (
        <span key={x} className="mb-2 block aspect-[4/3] w-[44%] max-w-[110px] overflow-hidden rounded-[10px] border border-white shadow-[0_6px_14px_-8px_rgba(16,24,40,.45)]">
          <ItemArt it={it} />
        </span>
      ) : (
        <span key={x} className="shop-card-art block h-[64px] w-[64px] shrink-0 sm:h-[84px] sm:w-[84px]">
          <ItemArt it={it} plant={plant} rankPos={rankPos} promos={promos} />
        </span>
      )
    })
  const storeSub = (id: StoreId) => {
    if (id === 'brecho') return 'Vende pela metade'
    const items = sectionsOf(id, season).flatMap((x) => x.items).filter((i) => i.id && !i.use && i.price)
    const mine = items.filter((i) => w.owned.has(i.id)).length
    if (id === 'conveniencia') return `${sectionsOf(id, season)[0].items.length} confortos`
    return mine ? `${mine} de ${items.length} são seus` : `${items.length} itens`
  }

  const sellable = view === 'brecho' ? COLLECTIBLE.filter((i) => w.owned.has(i.id) && resalePrice(i.id, w.paid) > 0) : []

  return (
    <div className="space-y-5">
      {/* A mesa */}
      <div className="overflow-hidden rounded-[26px] border border-line bg-white">
        <DeskScene items={onDesk} home={w.home} plant={plant} promos={promos} mendi={<Capybara pose="acenando" size={200} className="h-auto w-full" />} />
        <div className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
          <Stat icon={<Coin size={22} />} label="Saldo" value={brl(w.saldo)} big />
          <Stat
            icon={<CalendarClock size={20} className="text-[#0f8a63]" />}
            label="Ganho nesta semana"
            value={`+${brl(w.weekEarned)}`}
            tone="text-[#0f8a63]"
            extra={
              <button onClick={() => setSlips(true)} className="ml-auto inline-flex items-center gap-1 rounded-lg bg-[#f3f4f7] px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-[#e8eaef]">
                <Receipt size={13} /> Holerites
              </button>
            }
          />
          <Savings savings={w.savings} saldo={w.saldo} home={w.home} />
          <Stat icon={<HomeIcon size={20} className="text-[#7a5200]" />} label={HOME_NAMES[w.home]} value={BILLS[w.home] ? `${brl(BILLS[w.home])}/semana` : 'Sem contas'} sub={BILLS[w.home] ? `Poupança rende ${(HOME_RATE[w.home] * 100).toLocaleString('pt-BR')}%` : undefined} />
        </div>
      </div>

      <div ref={top} className="scroll-mt-24" />

      {view === 'lojas' ? (
        <>
          <Vitrine
            w={w}
            picks={shop.picks.map((id) => ITEM[id])}
            deal={ITEM[shop.deal.id]}
            left={left}
            boxDone={owned >= COLLECTIBLE.filter((i) => !i.season && !i.secret).length}
            onItem={(it) => setOpen(it)}
            onBox={openTheBox}
            statusOf={statusOf}
            art={(it) => <ItemArt it={it} plant={plant} promos={promos} />}
          />

          <Card className="!p-4 sm:!p-5">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <GradIcon icon={Store} grad={['#7d97ff', '#3e63f2']} size={40} />
              <h2 className="font-display text-[19px] font-extrabold text-ink">Lojas</h2>
              <span className="ml-auto flex items-center gap-2 rounded-full bg-[#f6f7fa] px-3 py-1.5 text-[12px] font-bold text-slate-600">
                Álbum
                <span className="h-1.5 w-16 overflow-hidden rounded-full bg-[#e6e9f0]">
                  <span className="block h-full rounded-full bg-gradient-to-r from-[#ffc24d] to-[#e8930b]" style={{ width: `${(owned / COLLECTIBLE.length) * 100}%` }} />
                </span>
                <b className="font-display text-ink tabular-nums">
                  {owned}/{COLLECTIBLE.length}
                </b>
              </span>
              <BagPill count={bag.n} bump={bag.bump} refEl={(el) => (bagEl.current = el)} />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {storeIds.map((id) => (
                <StoreCard key={id} id={id} name={storeName(id)} sub={storeSub(id)} preview={storePreview(id)} onClick={() => go(id)} badge={id === 'estacao' ? <span className="rounded-full bg-[#e24f55] px-2 py-0.5 text-[10px] font-extrabold text-white uppercase">Só agora</span> : undefined} />
              ))}
            </div>
          </Card>
        </>
      ) : (
        <Card className="!p-4 sm:!p-5">
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <button onClick={() => go('lojas')} className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">
              <ArrowLeft size={16} strokeWidth={2.4} /> Lojas
            </button>
            <GradIcon icon={STORE_INFO[view].icon} grad={STORE_INFO[view].grad} size={40} />
            <h2 className="min-w-0 font-display text-[19px] font-extrabold text-ink">{storeName(view)}</h2>
            <span className="ml-auto">
              <BagPill count={bag.n} bump={bag.bump} refEl={(el) => (bagEl.current = el)} />
            </span>
          </div>

          <div className={view === 'atelie' ? 'grid items-start gap-5 lg:grid-cols-[260px_1fr]' : ''}>
            {view === 'atelie' && (
              <div className="rounded-[20px] border border-line p-3 lg:sticky lg:top-24" style={{ background: 'radial-gradient(120% 90% at 50% 20%, #ffffff, #f3eeff 60%, #e6dcff)' }}>
                <Capybara pose="acenando" size={200} outfit={{ ...outfit, ...tryOn }} className="mx-auto h-auto w-[72%] lg:w-[86%]" />
                <div className="mt-2 flex min-h-7 justify-center">
                  {Object.keys(tryOn).length > 0 ? (
                    <button onClick={() => setTryOn({})} className="rounded-full bg-white px-3 py-1 text-[12px] font-bold text-[#6a46e0] shadow-sm">
                      Tirar o que está provando
                    </button>
                  ) : (
                    <span className="text-[12px] font-semibold text-[#7a6bb0]">Toque numa peça para provar</span>
                  )}
                </div>
              </div>
            )}
            <div className="min-w-0 space-y-7">
              {view === 'brecho' ? (
                sellable.length ? (
                  <section>
                    <div className="mb-3 flex items-baseline justify-between gap-2">
                      <h3 className="text-[13px] font-bold tracking-wide text-muted uppercase">Seus itens</h3>
                      <span className="text-[12px] font-semibold text-muted">Paga metade do preço</span>
                    </div>
                    <div className={grid}>{sellable.sort(byShelf).map((it) => spot(it, true))}</div>
                  </section>
                ) : (
                  <div className="py-10 text-center">
                    <div className="font-display text-lg font-bold text-ink">Nada para vender ainda</div>
                    <p className="text-sm text-muted">O que você comprar pode ser vendido aqui pela metade.</p>
                  </div>
                )
              ) : (
                sectionsOf(view, season)
                  .filter((x) => x.items.length)
                  .map((x) => (
                    <section key={x.title}>
                      <h3 className="mb-3 text-[13px] font-bold tracking-wide text-muted uppercase">{x.title}</h3>
                      <div className={view === 'atelie' ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4' : grid}>{x.items.map((it) => spot(it))}</div>
                    </section>
                  ))
              )}
              {SETS_IN[view] && <SetsCard sets={setsFor(SETS_IN[view]!)} />}
            </div>
          </div>
        </Card>
      )}

      {balcao()}
      {flight && (
        <FlyToBag
          art={<ItemArt it={flight.it} plant={plant} promos={promos} />}
          from={flight.from}
          to={() => bagEl.current?.getBoundingClientRect()}
          onDone={() => {
            setFlight(null)
            setBag((b) => ({ n: b.n + 1, bump: b.bump + 1 }))
            playSfx('pop')
          }}
        />
      )}
      {slips && <SlipList slips={w.payslips} onPick={(p) => setSlip(p)} onClose={() => setSlips(false)} />}
      {slip && <Holerite slip={slip} quiet onClose={() => setSlip(null)} />}
      {box && <BoxReveal id={box} plant={plant} onClose={() => setBox(null)} />}
    </div>
  )
}

/* ---------------- Vitrine do dia ---------------- */

const fmtLeft = (ms: number) => {
  const m = Math.max(1, Math.round(ms / 60_000))
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}min` : `${m} min`
}

function Vitrine({
  w,
  picks,
  deal,
  left,
  boxDone,
  onItem,
  onBox,
  statusOf,
  art,
}: {
  w: Wallet
  picks: ShopItem[]
  deal: ShopItem
  left: number
  boxDone: boolean
  onItem: (it: ShopItem) => void
  onBox: () => void
  statusOf: (it: ShopItem) => Status
  art: (it: ShopItem) => ReactNode
}) {
  const card = (it: ShopItem, corner?: ReactNode) => {
    const st = statusOf(it)
    return <ItemCard key={it.id} name={it.name} art={art(it)} framed={isFramed(it)} rarity={it.rarity} corner={corner} onClick={() => onItem(it)} tag={<PriceChip state={st.tag} price={st.price ?? it.price} old={st.old} stampText={st.stampText} lockText={st.lockText} />} />
  }
  const canBox = w.saldo >= BOX_PRICE && !boxDone
  const [odds, setOdds] = useState(false)
  const dry = useLiveQuery(async () => boxDry((await db.wallet.toArray()).filter((e) => e.item === 'caixa' && e.ref).sort((a, b) => a.at - b.at).map((e) => e.ref!)), [], 0)
  return (
    <Card className="!p-4 sm:!p-5">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <GradIcon icon={Sparkles} grad={['#ffc24d', '#e8730b']} size={40} />
        <div className="min-w-0">
          <h2 className="font-display text-[19px] leading-tight font-extrabold text-ink">Vitrine do dia</h2>
          <span className="text-[12px] text-muted">Itens exclusivos, trocam todo dia</span>
        </div>
        <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-[#fff4d6] px-3 py-1.5 text-[12px] font-bold text-[#8a5a00]">
          <Clock size={13} strokeWidth={2.6} /> Fecha em {fmtLeft(left)}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {picks.map((it) => card(it))}
        {card(
          deal,
          <span className="absolute top-2 left-2 rounded-full bg-gradient-to-br from-[#ff6b7a] to-[#e2364b] px-2 py-0.5 font-display text-[11px] font-extrabold text-white shadow-[0_4px_10px_-4px_#e2364b]">−30%</span>,
        )}
        <div className="group relative w-fit" onTouchStart={() => setOdds(true)} onTouchEnd={() => window.setTimeout(() => setOdds(false), 1800)} onMouseEnter={() => setOdds(true)} onMouseLeave={() => setOdds(false)}>
          <ItemCard
            name="Caixa surpresa"
            art={<BoxArt />}
            rarity="epico"
            onClick={canBox ? onBox : () => undefined}
            tag={<PriceChip state={boxDone ? 'locked' : canBox ? 'buy' : 'poor'} lockText="Coleção completa" price={BOX_PRICE} />}
          />
          {odds && !boxDone && (
            <div className="pointer-events-none absolute inset-x-1.5 top-1.5 z-20 rounded-2xl bg-[#141827]/95 p-3 text-white shadow-[0_16px_30px_-12px_rgba(0,0,0,.6)]">
              <div className="mb-2 text-[10.5px] font-extrabold tracking-[.14em] text-white/60 uppercase">Chances</div>
              {boxOdds(w.owned).map(([r, p]) => (
                <div key={r} className="mb-1.5 last:mb-0">
                  <div className="flex items-center justify-between text-[12px] font-bold">
                    <span style={{ color: RARITY[r].color }}>{RARITY[r].name}</span>
                    <span className="tabular-nums">{fmtOdds(p)}</span>
                  </div>
                  <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full" style={{ width: `${Math.max(3, p)}%`, background: RARITY[r].color }} />
                  </div>
                </div>
              ))}
              <div className="mt-2 border-t border-white/10 pt-2 text-[11.5px] font-bold text-[#fcd34d]">
                {dry >= BOX_PITY - 1 ? 'A próxima é épica ou melhor!' : `Épico garantido em ${BOX_PITY - dry} caixas`}
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}

/* ---------------- Caixa surpresa ---------------- */

function BoxReveal({ id, plant, onClose }: { id: string; plant: number; onClose: () => void }) {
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
                <div className={`relative h-36 overflow-hidden ${isFramed(it) ? '' : 'p-3'}`}>
                  <ItemArt it={it} plant={plant} />
                </div>
              </div>
            </div>
            <div className="mt-3">
              <RarityChip id={id} />
            </div>
            <div className="mt-1.5 font-display text-2xl font-extrabold text-white">{it.name}</div>
            <div className="mt-4 flex gap-2">
              <ShopBtn tone="plain" onClick={onClose} className="flex-1">
                Guardar
              </ShopBtn>
              <ShopBtn
                onClick={async () => {
                  await useItem(id)
                  onClose()
                }}
                className="flex-1"
              >
                Usar agora
              </ShopBtn>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/* ---------------- Números e holerites ---------------- */

function SlipList({ slips, onPick, onClose }: { slips: Payslip[]; onPick: (p: Payslip) => void; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[55] flex items-end justify-center bg-[#0b1026]/45 sm:items-center sm:p-4" onMouseDown={onClose}>
      <div className="balcao-in w-full max-w-[420px] overflow-hidden rounded-t-[22px] bg-white sm:rounded-[22px]" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <span className="font-display text-lg font-extrabold">Holerites</span>
          <button onClick={onClose} className="rounded-full p-1.5 text-muted hover:bg-slate-100" aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto">
          {slips.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted">O primeiro holerite chega na sexta.</p>
          ) : (
            slips.map((p) => (
              <button key={p.at} onClick={() => onPick(p)} className="flex w-full items-center gap-4 border-b border-line px-5 py-3.5 text-left last:border-0 hover:bg-[#f8f9fb]">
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
      </div>
    </div>
  )
}

function Stat({ icon, label, value, sub, tone = 'text-ink', big, extra }: { icon: ReactNode; label: string; value: string; sub?: string; tone?: string; big?: boolean; extra?: ReactNode }) {
  return (
    <div className="bg-white px-5 py-4">
      <div className="flex items-center gap-2 text-xs font-bold text-muted">
        {icon}
        <span className="truncate">{label}</span>
        {extra}
      </div>
      <div className={`mt-1 font-display font-extrabold tabular-nums ${big ? 'text-[28px] leading-tight' : 'text-xl'} ${tone}`}>{value}</div>
      {sub && <div className="text-[11px] text-muted">{sub}</div>}
    </div>
  )
}

function Savings({ savings, saldo, home }: { savings: number; saldo: number; home: number }) {
  const [open, setOpen] = useState<'' | 'deposito' | 'saque'>('')
  const [v, setV] = useState('')
  const max = open === 'deposito' ? saldo : savings
  const n = Math.min(max, Math.max(0, Math.round(Number(v.replace(/\D/g, '')) || 0)))
  return (
    <div className="bg-white px-5 py-4">
      <div className="flex items-center gap-2 text-xs font-bold text-muted">
        <PiggyBank size={20} className="text-[#d0568a]" />
        Poupança · rende {(savingsRate(home, Date.now() + 7 * 864e5) * 100).toLocaleString('pt-BR')}% na sexta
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
            className="act-btn h-9 rounded-xl px-3.5 font-display text-xs font-bold text-white disabled:opacity-40"
            style={{ background: 'linear-gradient(145deg,#f472b6,#b23c72)', boxShadow: '0 10px 18px -10px #b23c72' }}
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
            <button onClick={() => setOpen('deposito')} disabled={saldo < 1} className="act-btn inline-flex items-center rounded-xl px-3 py-1.5 font-display text-xs font-bold text-white disabled:opacity-40" style={{ background: 'linear-gradient(145deg,#f472b6,#b23c72)', boxShadow: '0 10px 18px -10px #b23c72' }}>
              Guardar
            </button>
            <button onClick={() => setOpen('saque')} disabled={savings < 1} className="act-btn inline-flex items-center rounded-xl px-3 py-1.5 font-display text-xs font-bold text-white disabled:opacity-40" style={{ background: 'linear-gradient(145deg,#94a3b8,#475569)', boxShadow: '0 10px 18px -10px #475569' }}>
              Sacar
            </button>
          </span>
        </div>
      )}
    </div>
  )
}

function ThemePreview({ id }: { id: string }) {
  const t = themeById(id)
  const k = (s: string) => <span style={{ color: t.keyword }}>{s}</span>
  return (
    <div className={`h-full overflow-hidden text-left font-mono text-[11px] leading-[1.65] ${id === 'tema-ouro' ? 'ring-1 ring-[#ffcf4d]/50' : ''}`} style={{ background: t.bg, color: t.text }}>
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
