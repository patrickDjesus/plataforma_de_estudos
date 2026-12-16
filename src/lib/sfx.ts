/** Sons curtinhos (Web Audio) e confete em canvas. O som de vitória e o efeito podem ser trocados na loja. */
import { burst } from './particles'

type Note = [freq: number, at: number, dur: number, type: OscillatorType]
const SEQS: Record<string, Note[]> = {
  ok: [[660, 0, 0.12, 'triangle'], [880, 0.09, 0.14, 'triangle'], [1320, 0.18, 0.22, 'triangle']],
  bad: [[300, 0, 0.16, 'sine'], [210, 0.14, 0.3, 'sine']],
  pop: [[740, 0, 0.06, 'sine']],
  big: [[523, 0, 0.12, 'triangle'], [659, 0.1, 0.12, 'triangle'], [784, 0.2, 0.12, 'triangle'], [1047, 0.3, 0.35, 'triangle']],
  whoosh: [[400, 0, 0.08, 'sine'], [600, 0.05, 0.1, 'sine']],
  badge: [[880, 0, 0.15, 'sine'], [1174, 0.12, 0.25, 'sine'], [1760, 0.28, 0.4, 'triangle']],
  shield: [[180, 0, 0.18, 'square'], [240, 0.1, 0.25, 'triangle'], [360, 0.2, 0.3, 'triangle']],
  zap: [[1400, 0, 0.06, 'sawtooth'], [900, 0.05, 0.06, 'sawtooth'], [500, 0.1, 0.12, 'sawtooth']],
  boss: [[70, 0, 0.3, 'sine'], [70, 0.35, 0.3, 'sine'], [55, 0.7, 0.6, 'sine'], [110, 0.75, 0.5, 'sawtooth']],
  skip: [[600, 0, 0.06, 'sine'], [900, 0.05, 0.06, 'sine'], [1300, 0.1, 0.1, 'sine']],
  blip: [[1500, 0, 0.03, 'sine']],
  gift: [[988, 0, 0.1, 'triangle'], [1319, 0.1, 0.1, 'triangle'], [1568, 0.2, 0.25, 'triangle']],
  flip: [[320, 0, 0.05, 'triangle'], [520, 0.03, 0.07, 'triangle']],
  curse: [[98, 0, 0.5, 'sawtooth'], [131, 0.06, 0.5, 'sine'], [156, 0.12, 0.6, 'sine'], [92, 0.3, 0.7, 'sine']],
  cash: [[1568, 0, 0.05, 'square'], [2093, 0.05, 0.05, 'square'], [2637, 0.12, 0.35, 'triangle'], [3136, 0.16, 0.4, 'sine']],
}
export type Sfx = keyof typeof SEQS

/** Pacotes de som de vitória da loja: trocam os sons de acerto, conquista e presente. */
const PACKS: Record<string, { vol: number; seqs: Partial<Record<Sfx, Note[]>> }> = {
  'som-sinos': {
    vol: 0.9,
    seqs: {
      ok: [[1319, 0, 0.5, 'sine'], [2637, 0, 0.25, 'sine'], [1760, 0.11, 0.7, 'sine'], [3520, 0.11, 0.3, 'sine']],
      big: [[1319, 0, 0.6, 'sine'], [1661, 0.1, 0.6, 'sine'], [1976, 0.2, 0.6, 'sine'], [2637, 0.3, 1.1, 'sine'], [5274, 0.3, 0.4, 'sine']],
      badge: [[1976, 0, 0.6, 'sine'], [2637, 0.14, 0.9, 'sine'], [3951, 0.14, 0.4, 'sine']],
      gift: [[1568, 0, 0.5, 'sine'], [2093, 0.12, 0.8, 'sine']],
    },
  },
  'som-arcade': {
    vol: 0.45,
    seqs: {
      ok: [[523, 0, 0.06, 'square'], [659, 0.06, 0.06, 'square'], [784, 0.12, 0.06, 'square'], [1047, 0.18, 0.18, 'square']],
      big: [[392, 0, 0.06, 'square'], [523, 0.06, 0.06, 'square'], [659, 0.12, 0.06, 'square'], [784, 0.18, 0.06, 'square'], [1047, 0.24, 0.06, 'square'], [1319, 0.3, 0.06, 'square'], [1568, 0.36, 0.3, 'square']],
      badge: [[988, 0, 0.07, 'square'], [1319, 0.07, 0.35, 'square']],
      gift: [[784, 0, 0.06, 'square'], [1047, 0.07, 0.06, 'square'], [1568, 0.14, 0.2, 'square']],
    },
  },
  'som-fanfarra': {
    vol: 0.42,
    seqs: {
      ok: [[392, 0, 0.12, 'sawtooth'], [523, 0.12, 0.12, 'sawtooth'], [659, 0.24, 0.35, 'sawtooth'], [523, 0.24, 0.35, 'triangle']],
      big: [[523, 0, 0.1, 'sawtooth'], [523, 0.13, 0.1, 'sawtooth'], [523, 0.26, 0.1, 'sawtooth'], [698, 0.4, 0.3, 'sawtooth'], [784, 0.72, 0.7, 'sawtooth'], [659, 0.72, 0.7, 'triangle'], [523, 0.72, 0.7, 'triangle']],
      badge: [[659, 0, 0.12, 'sawtooth'], [784, 0.12, 0.12, 'sawtooth'], [1047, 0.24, 0.5, 'sawtooth'], [784, 0.24, 0.5, 'triangle']],
      gift: [[784, 0, 0.1, 'sawtooth'], [1047, 0.1, 0.3, 'sawtooth']],
    },
  },
  'som-orquestra': {
    vol: 0.5,
    seqs: {
      ok: [[523, 0, 0.7, 'triangle'], [659, 0, 0.7, 'triangle'], [784, 0, 0.7, 'triangle'], [1047, 0.12, 0.8, 'sine'], [1568, 0.24, 0.8, 'sine']],
      big: [[349, 0, 0.5, 'triangle'], [440, 0, 0.5, 'triangle'], [523, 0, 0.5, 'triangle'], [392, 0.45, 0.5, 'triangle'], [494, 0.45, 0.5, 'triangle'], [587, 0.45, 0.5, 'triangle'], [523, 0.9, 1.3, 'triangle'], [659, 0.9, 1.3, 'triangle'], [784, 0.9, 1.3, 'triangle'], [1047, 0.9, 1.3, 'sine'], [2093, 1, 1, 'sine']],
      badge: [[784, 0, 0.5, 'triangle'], [988, 0, 0.5, 'triangle'], [1175, 0, 0.5, 'triangle'], [1568, 0.2, 0.9, 'sine'], [1047, 0.2, 0.9, 'triangle']],
      gift: [[659, 0, 0.4, 'triangle'], [784, 0, 0.4, 'triangle'], [1047, 0.15, 0.7, 'sine']],
    },
  },
}
let victoryPack = ''
export function setVictoryPack(id?: string) {
  victoryPack = id && PACKS[id] ? id : ''
}
/** Toca um som de um pacote (prévia na loja). */
export function previewPack(id: string) {
  const prev = victoryPack
  victoryPack = id
  playSfx('big')
  victoryPack = prev
}

let actx: AudioContext | null = null
export function playSfx(kind: Sfx) {
  try {
    actx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    const now = actx.currentTime
    const pack = victoryPack ? PACKS[victoryPack] : undefined
    const seq = pack?.seqs[kind] ?? SEQS[kind] ?? []
    const vol = pack?.seqs[kind] ? pack.vol : 1
    for (const [f, t, d, type] of seq) {
      const o = actx.createOscillator()
      const g = actx.createGain()
      o.type = type
      o.frequency.value = f
      g.gain.setValueAtTime(0, now + t)
      g.gain.linearRampToValueAtTime((kind === 'blip' ? 0.05 : kind === 'boss' ? 0.3 : 0.16) * vol, now + t + 0.01)
      g.gain.exponentialRampToValueAtTime(0.001, now + t + d)
      o.connect(g).connect(actx.destination)
      o.start(now + t)
      o.stop(now + t + d + 0.05)
    }
  } catch {
    /* sem som */
  }
}

// ---------- Confete (vira o efeito de vitória comprado na loja) ----------
let victoryStyle = 'confete'
export function setVictoryStyle(style?: string) {
  victoryStyle = style || 'confete'
}

/** Estoura a comemoração a partir de um ponto da tela (no estilo que estiver em uso). */
export function confetti(x: number, y: number, n = 50, colors?: string[]) {
  burst(victoryStyle, x, y, n, colors)
  // A Mendi dança junto (se tiver dança comprada)
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('mendi:vitoria'))
}

// ---------- Teclas do editor ----------
let noiseBuf: AudioBuffer | null = null
function noise(a: AudioContext) {
  if (noiseBuf) return noiseBuf
  noiseBuf = a.createBuffer(1, a.sampleRate * 0.2, a.sampleRate)
  const d = noiseBuf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return noiseBuf
}
function ctxAudio() {
  actx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
  return actx
}
function tone(a: AudioContext, f: number, at: number, dur: number, type: OscillatorType, vol: number, to?: number) {
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(f, at)
  if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur)
  g.gain.setValueAtTime(vol, at)
  g.gain.exponentialRampToValueAtTime(0.001, at + dur)
  o.connect(g).connect(a.destination)
  o.start(at)
  o.stop(at + dur + 0.02)
}
function click(a: AudioContext, at: number, dur: number, freq: number, q: number, vol: number, type: BiquadFilterType = 'bandpass') {
  const s = a.createBufferSource()
  s.buffer = noise(a)
  const f = a.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  const g = a.createGain()
  g.gain.setValueAtTime(vol, at)
  g.gain.exponentialRampToValueAtTime(0.001, at + dur)
  s.connect(f).connect(g).connect(a.destination)
  s.start(at, Math.random() * 0.1, dur + 0.02)
}
const PENTA = [523, 587, 659, 784, 880, 1047, 1175]

/** Som de uma tecla no editor, no estilo comprado. */
export function keySound(style: string, key: string) {
  try {
    const a = ctxAudio()
    const t = a.currentTime
    const enter = key === 'Enter'
    const back = key === 'Backspace'
    if (style === 'tec-mecanico') {
      click(a, t, 0.03, 2600 + Math.random() * 900, 1.4, enter ? 0.32 : 0.22)
      tone(a, enter ? 110 : back ? 130 : 150 + Math.random() * 20, t, 0.05, 'sine', 0.14)
    } else if (style === 'tec-bolha') {
      const f = (back ? 300 : 420) + Math.random() * 160
      tone(a, f, t, 0.05, 'sine', 0.13, f * 2.4)
    } else if (style === 'tec-maquina') {
      click(a, t, 0.018, 3800, 0.8, 0.3, 'highpass')
      tone(a, 1700, t, 0.012, 'square', 0.03)
      if (enter) {
        tone(a, 2093, t + 0.05, 0.9, 'sine', 0.09)
        tone(a, 4186, t + 0.05, 0.4, 'sine', 0.03)
      }
    } else if (style === 'tec-8bit') {
      const f = back ? 330 : enter ? 1568 : PENTA[Math.floor(Math.random() * PENTA.length)]
      tone(a, f, t, 0.05, 'square', 0.045)
    }
  } catch {
    /* sem som */
  }
}

export function centerOf(el: Element | null): [number, number] {
  if (!el) return [innerWidth / 2, innerHeight / 3]
  const r = el.getBoundingClientRect()
  return [r.left + r.width / 2, r.top + r.height / 2]
}
