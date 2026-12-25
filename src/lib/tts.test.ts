import { describe, expect, it, vi } from 'vitest'
import { claudeSpeaker } from './tts'

describe('voz volta depois de trocar de aba', () => {
  it('continua do trecho em que a plataforma cortou', async () => {
    vi.useFakeTimers()
    let vis = 'visible'
    const doc = new EventTarget() as EventTarget & { visibilityState: string }
    Object.defineProperty(doc, 'visibilityState', { get: () => vis })
    vi.stubGlobal('document', doc)
    vi.stubGlobal('window', globalThis)
    let state: (e: { state: string; reason?: string }) => void = () => undefined
    let line: (e: { line: number }) => void = () => undefined
    const calls: unknown[] = []
    const t = {
      speak: (x: unknown) => (calls.push(x), new Promise(() => undefined)),
      stop: () => undefined,
      onState: (h: typeof state) => ((state = h), () => undefined),
      onLine: (h: typeof line) => ((line = h), () => undefined),
    }
    const sp = claudeSpeaker(t)
    void sp.speakLines([
      { text: 'Muito bem!', lang: 'pt' },
      { text: 'in on at', lang: 'en' },
      { text: 'Agora você.', lang: 'pt' },
    ])
    line({ line: 1 })
    vis = 'hidden'
    state({ state: 'idle', reason: 'hidden' })
    vis = 'visible'
    document.dispatchEvent(new Event('visibilitychange'))
    vi.advanceTimersByTime(400)
    expect(calls).toHaveLength(2)
    expect((calls[1] as { text: string }[]).map((l) => l.text)).toEqual(['in on at', 'Agora você.'])
    // parado de propósito não volta
    sp.stop()
    state({ state: 'idle', reason: 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
    vi.advanceTimersByTime(400)
    expect(calls).toHaveLength(2)
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
})
