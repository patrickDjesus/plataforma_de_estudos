import { describe, expect, it } from 'vitest'
import { AI_STEPS, aiTopicId, rushTopics, trackState } from './aiTrack'

const ids = (i: number) => AI_STEPS[i].topics.map((t) => aiTopicId(t.slug))

describe('trilha de IA', () => {
  it('começa no primeiro degrau com tudo zerado', () => {
    const st = trackState(() => undefined)
    expect(st.current).toBe(0)
    expect(st.steps[0].open).toBe(true)
    expect(st.steps[1].open).toBe(false)
    expect(rushTopics(() => undefined, 0)).toEqual(ids(0))
  })

  it('só passa o degrau com todos os tópicos estudados e média 60+', () => {
    const base = new Set(ids(0))
    const quase = trackState((id) => (base.has(id) && id !== ids(0)[0] ? 90 : undefined))
    expect(quase.current).toBe(0)
    const firme = trackState((id) => (base.has(id) ? 65 : undefined))
    expect(firme.current).toBe(1)
    expect(firme.steps[0].passed).toBe(true)
  })

  it('traz de volta tópico fraco de degrau passado', () => {
    const fraco = ids(0)[2]
    const s = (id: string) => (ids(0).includes(id) ? (id === fraco ? 40 : 80) : undefined)
    const st = trackState(s)
    expect(st.current).toBe(1)
    expect(rushTopics(s, st.current)).toEqual([...ids(1), fraco])
  })

  it('ids dos tópicos são únicos', () => {
    const all = AI_STEPS.flatMap((s) => s.topics.map((t) => t.slug))
    expect(new Set(all).size).toBe(all.length)
  })
})

import { defaultRushState, hydrateRush, planBatch } from './rush'
import { AI_LEVEL, AI_MAX_DIF } from './aiTrack'
it('Trilha IA: dificuldade baixa e nível antigo trocado', () => {
  const S = defaultRushState()
  S.started = true
  S.cfg.subjects = [{ id: 'trilha-ia', focus: '', topicIds: [] }]
  S.cfg.level = AI_LEVEL
  S.level = 6
  S.stats.done = 20
  expect(Math.max(...planBatch(S, 5, () => undefined).map((p) => p.d))).toBeLessThanOrEqual(AI_MAX_DIF)
  const old = hydrateRush({ ...S, cfg: { ...S.cfg, level: 'faculdade de computação, trilha para desenvolver uma IA no TCC: x' } })
  expect(old.cfg.level).toBe(AI_LEVEL)
})
