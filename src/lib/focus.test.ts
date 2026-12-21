import { describe, expect, it } from 'vitest'
import { buildPhases } from './focus'

describe('buildPhases', () => {
  it('50 min com 25/5 vira foco, pausa, foco e fecha 50', () => {
    expect(buildPhases(50, 25, 5).map((p) => `${p.kind}${p.minutes}`)).toEqual(['foco22', 'pausa5', 'foco23'])
  })
  it('bloco curto é um foco do tamanho do bloco', () => {
    expect(buildPhases(20, 25, 5)).toEqual([{ kind: 'foco', minutes: 20 }])
    expect(buildPhases(30, 25, 5)).toEqual([{ kind: 'foco', minutes: 30 }])
  })
  it('a soma das fases é o bloco', () => {
    for (const t of [30, 45, 50, 60, 90, 120]) expect(buildPhases(t, 25, 5).reduce((a, p) => a + p.minutes, 0)).toBe(t)
  })
  it('90 min vira 3 focos', () => {
    expect(buildPhases(90, 25, 5).filter((p) => p.kind === 'foco')).toHaveLength(3)
  })
})
