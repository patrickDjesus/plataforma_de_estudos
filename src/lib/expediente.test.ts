import { describe, expect, it } from 'vitest'
import { expChecksum, parseExpCode } from './expediente'

// código gerado pelo próprio jogo (Godot) no teste automático
const CODE =
  'EXP1-eyJjIjpbIkdST1VQIEJZIl0sImNhcmdvIjoiRXN0YWdpw6FyaW8iLCJkIjoiMjAyNi0xMi0zMCIsImUiOiJsb2phIiwiZW4iOiJQb250byBBenVsIiwiaWQiOiIxNzk4NjU4NDA5MzcyIiwibGF0ZSI6MCwibWluIjoyNSwibm90YSI6IkQiLCJvayI6MSwiciI6MTYwLCJ0b3QiOjUsInYiOjF9-FJH8'

describe('expediente', () => {
  it('lê o código do jogo', () => {
    const r = parseExpCode('  ' + CODE + '\n', '2026-12-30')
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.day.min).toBe(25)
      expect(r.day.en).toBe('Ponto Azul')
      expect(r.day.cargo).toBe('Estagiário')
      expect(r.day.c).toEqual(['GROUP BY'])
    }
  })
  it('recusa código mexido, velho ou do futuro', () => {
    expect(parseExpCode(CODE.replace('FJH8', 'FJH9'), '2026-12-30').ok).toBe(false)
    expect(parseExpCode(CODE.slice(0, 60) + 'x' + CODE.slice(61), '2026-12-30').ok).toBe(false)
    expect(parseExpCode(CODE, '2027-01-20').ok).toBe(false)
    expect(parseExpCode(CODE, '2026-12-29').ok).toBe(false)
    expect(parseExpCode('oi', '2026-12-30').ok).toBe(false)
  })
  it('conferência igual à do jogo', () => {
    expect(expChecksum('')).toBe('0007')
  })
})
