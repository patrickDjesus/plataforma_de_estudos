import { markActive } from './presence'
/**
 * Ler em voz alta (inglês).
 * - No claude.ai: capacidade `tts` (voz do Claude; não existe no Safari nem nos apps de celular).
 * - Fora dele, ou se faltar: a voz do navegador (speechSynthesis), se tiver uma em inglês.
 */
export interface Speaker {
  /** voice: voz do Claude (buttery, airy, glassy, rounded); a do navegador ignora. rate: 0,7 a 1,5 (vence o slow). */
  speak(text: string, opts?: { slow?: boolean; voice?: string; rate?: number; lang?: 'en' | 'pt' }): Promise<void>
  /** Vários trechos numa fala só, cada um no seu idioma (sem pausa de 2–3 s entre um pedido e outro). */
  speakLines(lines: { text: string; lang: 'en' | 'pt' }[], opts?: { rate?: number }): Promise<void>
  stop(): void
  /** Avisa quando começa e termina de falar. */
  onState(h: (speaking: boolean) => void): () => void
}

type ClaudeTTS = {
  speak(text: string | { text: string; language?: string; voice?: string; rate?: number }[], o?: { language?: string; voice?: string; rate?: number }): Promise<unknown>
  stop(): void
  onState(h: (e: { state: string; reason?: string }) => void): () => void
}

function claudeSpeaker(t: ClaudeTTS): Speaker {
  return {
    speak: (text, o) => t.speak(text.slice(0, 2000), { language: o?.lang === 'pt' ? 'pt-BR' : 'en', rate: o?.rate ?? (o?.slow ? 0.72 : 1), ...(o?.voice ? { voice: o.voice } : {}) }).then(() => undefined),
    // uma leitura só: a plataforma prepara o próximo trecho enquanto fala o atual
    speakLines: (lines, o) => t.speak(lines.map((l) => ({ text: l.text.slice(0, 2000), language: l.lang === 'pt' ? 'pt-BR' : 'en' })), { rate: o?.rate ?? 1 }).then(() => undefined),
    stop: () => t.stop(),
    onState: (h) => t.onState(({ state }) => h(state === 'speaking')),
  }
}

function browserSpeaker(): Speaker | null {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return null
  const subs = new Set<(s: boolean) => void>()
  const emit = (s: boolean) => subs.forEach((h) => h(s))
  const voice = (pt?: boolean) => {
    const vs = synth.getVoices()
    if (pt) return vs.find((v) => v.lang === 'pt-BR') ?? vs.find((v) => v.lang.startsWith('pt'))
    return vs.find((v) => v.lang === 'en-US' && /google|natural|samantha/i.test(v.name)) ?? vs.find((v) => v.lang === 'en-US') ?? vs.find((v) => v.lang.startsWith('en'))
  }
  return {
    speak: (text, o) =>
      new Promise<void>((resolve) => {
        synth.cancel()
        const u = new SpeechSynthesisUtterance(text)
        u.lang = o?.lang === 'pt' ? 'pt-BR' : 'en-US'
        const v = voice(o?.lang === 'pt')
        if (v) u.voice = v
        u.rate = o?.rate ?? (o?.slow ? 0.72 : 1)
        u.onstart = () => emit(true)
        u.onend = u.onerror = () => {
          emit(false)
          resolve()
        }
        synth.speak(u)
      }),
    speakLines: (lines, o) =>
      new Promise<void>((resolve) => {
        synth.cancel()
        if (!lines.length) return resolve()
        // tudo na fila de uma vez: o navegador emenda um trecho no outro
        lines.forEach((l, i) => {
          const u = new SpeechSynthesisUtterance(l.text)
          u.lang = l.lang === 'pt' ? 'pt-BR' : 'en-US'
          const v = voice(l.lang === 'pt')
          if (v) u.voice = v
          u.rate = o?.rate ?? 1
          if (i === 0) u.onstart = () => emit(true)
          if (i === lines.length - 1)
            u.onend = u.onerror = () => {
              emit(false)
              resolve()
            }
          synth.speak(u)
        })
      }),
    stop: () => {
      synth.cancel()
      emit(false)
    },
    onState: (h) => {
      subs.add(h)
      return () => subs.delete(h)
    },
  }
}

let cached: Promise<Speaker | null> | null = null
export function getSpeaker(): Promise<Speaker | null> {
  if (cached) return cached
  cached = (async () => {
    const claude = (window as unknown as { claude?: { use(n: string): Promise<unknown> } }).claude
    let sp: Speaker | null = null
    if (claude?.use) {
      const t = (await claude.use('tts').catch(() => null)) as ClaudeTTS | null
      if (t) sp = claudeSpeaker(t)
    }
    sp ??= browserSpeaker()
    // Ouvir a voz conta como estar presente (não apaga o tempo de escuta)
    if (sp) {
      const base = sp
      let beat = 0
      base.onState((on) => {
        window.clearInterval(beat)
        markActive()
        if (on) beat = window.setInterval(markActive, 10_000)
      })
    }
    return sp
  })()
  return cached
}
