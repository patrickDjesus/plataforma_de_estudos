import { describe, expect, it } from 'vitest'
import { BOX_PITY, COLLECTIBLE, ITEM, LIMITED, SETS, SHOP, boxDry, dailyShop, drawBox, onSaleToday, priceToday, resalePrice, seasonOf, seeded } from './shopCatalog'
import { computeWallet } from './wallet'
import { EDITOR_THEMES } from './editorThemes'
import { ACCENTS } from './cosmetics'

describe('vitrine do dia', () => {
  it('é igual para a mesma data e muda entre datas', () => {
    expect(dailyShop('2026-12-11')).toEqual(dailyShop('2026-12-11'))
    const days = ['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14'].map((d) => dailyShop(d).picks.join())
    expect(new Set(days).size).toBeGreaterThan(1)
  })
  it('traz 4 exclusivos diferentes e uma oferta de item comum', () => {
    for (let i = 1; i <= 60; i++) {
      const day = `2027-01-${String((i % 28) + 1).padStart(2, '0')}-${i}`
      const s = dailyShop(day)
      expect(s.picks).toHaveLength(4)
      expect(new Set(s.picks).size).toBe(4)
      for (const id of s.picks) expect(ITEM[id].limited).toBe(true)
      expect(ITEM[s.deal.id].limited).toBeFalsy()
      expect(s.deal.price).toBeLessThan(ITEM[s.deal.id].price)
    }
  })
  it('exclusivo só se compra no dia dele; a oferta sai mais barata', () => {
    const s = dailyShop('2026-12-11')
    expect(onSaleToday(s.picks[0], '2026-12-11')).toBe(true)
    const other = LIMITED.find((it) => !s.picks.includes(it.id))!
    expect(onSaleToday(other.id, '2026-12-11')).toBe(false)
    expect(onSaleToday('planta', '2026-12-11')).toBe(true)
    expect(priceToday(s.deal.id, '2026-12-11')).toBe(s.deal.price)
  })
  it('raridade sai com mais ou menos a frequência esperada', () => {
    const count: Record<string, number> = {}
    for (let i = 0; i < 500; i++) for (const id of dailyShop(`d${i}`).picks) count[ITEM[id].rarity!] = (count[ITEM[id].rarity!] ?? 0) + 1
    expect(count.lendario).toBeGreaterThan(0)
    expect(count.lendario).toBeLessThan(count.raro)
  })
})

describe('caixa surpresa', () => {
  it('nunca sorteia o que você já tem', () => {
    const rand = seeded('x')
    const owned = new Set(COLLECTIBLE.slice(0, COLLECTIBLE.length - 3).map((i) => i.id))
    for (let i = 0; i < 30; i++) {
      const got = drawBox(owned, rand)
      expect(got).not.toBeNull()
      expect(owned.has(got!)).toBe(false)
    }
    expect(drawBox(new Set(COLLECTIBLE.map((i) => i.id)))).toBeNull()
  })
  it('o item da caixa entra na coleção e o preço sai do saldo', () => {
    const w = computeWallet([{ at: 1, amount: 1000, kind: 'treino' }], [{ id: 'b', at: Date.UTC(2026, 0, 20), kind: 'compra', amount: 450, item: 'caixa', ref: 'mago' }], Date.UTC(2026, 0, 30))
    expect(w.owned.has('mago')).toBe(true)
    expect(w.owned.has('caixa')).toBe(false)
    expect(w.saldo).toBe(550)
  })
})

describe('catálogo', () => {
  it('ids únicos e todo tema e cor têm cadastro', () => {
    expect(new Set(SHOP.map((i) => i.id)).size).toBe(SHOP.length)
    for (const t of EDITOR_THEMES) if (t.id !== 'padrao') expect(ITEM[t.id]?.cat).toBe('tema')
    for (const it of SHOP.filter((i) => i.equip === 'cor')) expect(ACCENTS[it.id]).toBeTruthy()
    for (const it of COLLECTIBLE) expect(it.rarity).toBeTruthy()
  })
})

describe('época, conjuntos e brechó', () => {
  it('temporada certa em cada data (Natal vira o ano)', () => {
    expect(seasonOf('2026-12-11')).toBe('natal')
    expect(seasonOf('2027-01-03')).toBe('natal')
    expect(seasonOf('2027-01-10')).toBeNull()
    expect(seasonOf('2027-06-20')).toBe('junina')
    expect(seasonOf('2027-10-31')).toBe('halloween')
    expect(seasonOf('2027-02-10')).toBe('carnaval')
    expect(seasonOf('2027-04-01')).toBe('pascoa')
    expect(seasonOf('2027-08-03')).toBe('aulas')
    expect(seasonOf('2027-05-10')).toBeNull()
    expect(onSaleToday('arvore', '2026-12-11')).toBe(true)
    expect(onSaleToday('arvore', '2027-03-01')).toBe(false)
    expect(onSaleToday('palha', '2026-12-11')).toBe(false)
  })
  it('prêmio de conjunto não se compra, não cai na caixa nem na oferta', () => {
    for (const s of SETS) {
      expect(ITEM[s.reward].secret).toBe(true)
      expect(onSaleToday(s.reward, '2026-12-11')).toBe(false)
      for (const id of s.items) expect(ITEM[id]).toBeTruthy()
    }
    const rand = seeded('y')
    for (let i = 0; i < 200; i++) {
      const got = drawBox(new Set(), rand)!
      expect(ITEM[got].secret || ITEM[got].season).toBeFalsy()
    }
    for (let i = 0; i < 200; i++) {
      const d = ITEM[dailyShop(`x${i}`).deal.id]
      expect(d.secret || d.season || d.limited).toBeFalsy()
    }
  })
  it('conjunto completo libera o prêmio; vender uma peça tira', () => {
    const t = Date.UTC(2026, 0, 20)
    const buys = SETS[0].items.map((id, i) => ({ id: 'c' + i, at: t + i, kind: 'compra' as const, amount: 100, item: id }))
    const w = computeWallet([{ at: 1, amount: 5000, kind: 'treino' }], buys, Date.UTC(2026, 0, 30))
    expect(w.owned.has(SETS[0].reward)).toBe(true)
    const sold = computeWallet([{ at: 1, amount: 5000, kind: 'treino' }], [...buys, { id: 'v', at: t + 10, kind: 'venda', amount: resalePrice(SETS[0].items[0]), item: SETS[0].items[0] }], Date.UTC(2026, 0, 30))
    expect(sold.owned.has(SETS[0].reward)).toBe(false)
    expect(sold.owned.has(SETS[0].items[0])).toBe(false)
    expect(sold.saldo).toBe(w.saldo + resalePrice(SETS[0].items[0]))
  })
  it('brechó paga metade e não compra casa, conforto nem prêmio', () => {
    expect(resalePrice('planta')).toBe(Math.round((ITEM.planta.price * 0.5) / 10) * 10)
    expect(resalePrice('casa-1')).toBe(0)
    expect(resalePrice('cafe')).toBe(0)
    expect(resalePrice('led')).toBe(0)
  })
  it('venda de item que não tem não mexe no saldo', () => {
    const w = computeWallet([{ at: 1, amount: 500, kind: 'treino' }], [{ id: 'v', at: Date.UTC(2026, 0, 20), kind: 'venda', amount: 999, item: 'coroa' }], Date.UTC(2026, 0, 30))
    expect(w.saldo).toBe(500)
  })
})

describe('caixa surpresa: garantia (v162)', () => {
  it('conta caixas seguidas sem épico e garante na 10ª', () => {
    const comum = COLLECTIBLE.filter((i) => i.rarity === 'comum').map((i) => i.id)
    const epico = COLLECTIBLE.find((i) => i.rarity === 'epico')!.id
    expect(boxDry([epico, ...comum.slice(0, 3)])).toBe(3)
    expect(boxDry([...comum.slice(0, 3), epico])).toBe(0)
    // sorte sempre "comum" (rand baixo cai no 1º peso) vira épico/lendário com a garantia
    for (let k = 0; k < 20; k++) {
      const id = drawBox(new Set(), () => 0.01, BOX_PITY - 1)!
      expect(['epico', 'lendario']).toContain(ITEM[id].rarity)
    }
    expect(ITEM[drawBox(new Set(), () => 0.01, 0)!].rarity).toBe('comum')
  })
})
