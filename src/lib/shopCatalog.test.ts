import { describe, expect, it } from 'vitest'
import { COLLECTIBLE, ITEM, LIMITED, SHOP, dailyShop, drawBox, onSaleToday, priceToday, seeded } from './shopCatalog'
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
