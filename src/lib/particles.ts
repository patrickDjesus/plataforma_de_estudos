/*
 * Motor de partículas num canvas só (por cima de tudo, sem pegar clique).
 * Usado pelas vitórias (confete e o efeito comprado na loja), pelo clique, pelo rastro
 * do mouse e pelos efeitos de digitação do editor.
 */

type Kind = 'paw' | 'rect' | 'star' | 'coin' | 'heart' | 'balloon' | 'dot' | 'glyph' | 'pixel' | 'rocket' | 'spark' | 'flake' | 'glow' | 'ring' | 'bubble'

interface P {
  k: Kind
  x: number
  y: number
  vx: number
  vy: number
  r: number
  rot: number
  vr: number
  c: string
  life: number
  max: number
  g: number
  drag: number
  sway: number
  phase: number
  /** Cor que gira no arco-íris. */
  hue?: number
  /** Pisca. */
  tw?: boolean
  /** Encolhe a cada quadro. */
  shrink?: number
  /** Cresce (onda). */
  grow?: number
  ch?: string
}

let canvas: HTMLCanvasElement | null = null
let ctx: CanvasRenderingContext2D | null = null
let parts: P[] = []
let raf = 0
const MAX = 900

function ensureCanvas() {
  if (canvas) return
  canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '80' })
  document.body.appendChild(canvas)
  ctx = canvas.getContext('2d')
  const size = () => {
    const d = window.devicePixelRatio || 1
    canvas!.width = innerWidth * d
    canvas!.height = innerHeight * d
    ctx!.setTransform(d, 0, 0, d, 0, 0)
  }
  size()
  addEventListener('resize', size)
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)]
/** Sempre falso: o site ignora o "reduzir movimento" do sistema (v152). */
export const reducedMotion = () => false

function add(p: Partial<P> & { k: Kind; x: number; y: number }) {
  if (parts.length > MAX) return
  const life = p.life ?? 90
  parts.push({ vx: 0, vy: 0, r: 6, rot: Math.random() * 6, vr: 0, c: '#fff', g: 0.25, drag: 0.99, sway: 0, phase: Math.random() * 6.3, max: life, ...p, life })
}

function start() {
  ensureCanvas()
  if (!raf) raf = requestAnimationFrame(tick)
}

/* ---------------- Desenho ---------------- */

function starPath(c: CanvasRenderingContext2D, r: number) {
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r
    const a = (i * Math.PI) / 5 - Math.PI / 2
    c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
  }
  c.closePath()
}
function heartPath(c: CanvasRenderingContext2D, s: number) {
  c.beginPath()
  c.moveTo(0, s * 0.9)
  c.bezierCurveTo(-s * 1.4, s * 0.1, -s * 0.9, -s * 0.95, 0, -s * 0.35)
  c.bezierCurveTo(s * 0.9, -s * 0.95, s * 1.4, s * 0.1, 0, s * 0.9)
  c.closePath()
}

function draw(c: CanvasRenderingContext2D, p: P, t: number) {
  const col = p.hue !== undefined ? `hsl(${(p.hue + t * 7) % 360} 92% 60%)` : p.c
  c.fillStyle = col
  c.strokeStyle = col
  switch (p.k) {
    case 'rect':
      c.rotate(p.rot)
      c.fillRect(-p.r / 2, -p.r / 3, p.r, p.r * 0.66)
      break
    case 'star':
      c.rotate(p.rot)
      if (p.tw) c.scale(0.75 + 0.35 * Math.sin(t * 0.35 + p.phase), 0.75 + 0.35 * Math.sin(t * 0.35 + p.phase))
      starPath(c, p.r)
      c.fill()
      break
    case 'heart':
      c.rotate(Math.sin(t * 0.1 + p.phase) * 0.25)
      heartPath(c, p.r)
      c.fill()
      c.fillStyle = 'rgba(255,255,255,.45)'
      c.beginPath()
      c.ellipse(-p.r * 0.45, -p.r * 0.2, p.r * 0.22, p.r * 0.14, -0.6, 0, Math.PI * 2)
      c.fill()
      break
    case 'coin': {
      const sx = Math.max(0.12, Math.abs(Math.cos(p.rot)))
      c.scale(sx, 1)
      c.fillStyle = '#d48a0f'
      c.beginPath()
      c.arc(0, p.r * 0.12, p.r, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#ffcf4d'
      c.beginPath()
      c.arc(0, 0, p.r, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = '#fff3c4'
      c.lineWidth = p.r * 0.14
      c.beginPath()
      c.arc(0, 0, p.r * 0.7, 0, Math.PI * 2)
      c.stroke()
      if (sx > 0.45) {
        c.fillStyle = '#b56d06'
        c.fillRect(-p.r * 0.1, -p.r * 0.45, p.r * 0.2, p.r * 0.9)
      }
      break
    }
    case 'balloon': {
      c.rotate(Math.sin(t * 0.05 + p.phase) * 0.12)
      c.strokeStyle = 'rgba(80,90,110,.55)'
      c.lineWidth = 1.2
      c.beginPath()
      c.moveTo(0, p.r * 1.25)
      c.quadraticCurveTo(p.r * 0.5, p.r * 2.2, -p.r * 0.2, p.r * 3.2)
      c.stroke()
      c.fillStyle = col
      c.beginPath()
      c.ellipse(0, 0, p.r, p.r * 1.2, 0, 0, Math.PI * 2)
      c.fill()
      c.beginPath()
      c.moveTo(-p.r * 0.18, p.r * 1.15)
      c.lineTo(p.r * 0.18, p.r * 1.15)
      c.lineTo(0, p.r * 1.35)
      c.fill()
      c.fillStyle = 'rgba(255,255,255,.5)'
      c.beginPath()
      c.ellipse(-p.r * 0.38, -p.r * 0.45, p.r * 0.2, p.r * 0.34, -0.4, 0, Math.PI * 2)
      c.fill()
      break
    }
    case 'paw': {
      c.rotate(p.rot)
      c.beginPath()
      c.ellipse(0, p.r * 0.35, p.r * 0.62, p.r * 0.5, 0, 0, Math.PI * 2)
      c.fill()
      for (const [dx, dy, rr] of [
        [-0.62, -0.25, 0.24],
        [-0.22, -0.62, 0.26],
        [0.22, -0.62, 0.26],
        [0.62, -0.25, 0.24],
      ]) {
        c.beginPath()
        c.ellipse(dx * p.r, dy * p.r, rr * p.r, rr * p.r * 1.2, dx * 0.6, 0, Math.PI * 2)
        c.fill()
      }
      break
    }
    case 'dot':
      c.beginPath()
      c.arc(0, 0, p.r, 0, Math.PI * 2)
      c.fill()
      break
    case 'glyph':
      c.font = `800 ${p.r}px ui-monospace, Menlo, Consolas, monospace`
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(p.ch ?? '1', 0, 0)
      break
    case 'pixel':
      c.fillRect(-p.r / 2, -p.r / 2, p.r, p.r)
      c.fillStyle = 'rgba(255,255,255,.35)'
      c.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 0.3)
      break
    case 'rocket':
    case 'spark': {
      c.lineCap = 'round'
      c.lineWidth = p.r
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(-p.vx * (p.k === 'rocket' ? 4 : 2.2), -p.vy * (p.k === 'rocket' ? 4 : 2.2))
      c.stroke()
      break
    }
    case 'flake': {
      c.rotate(p.rot)
      c.lineCap = 'round'
      c.lineWidth = Math.max(1.4, p.r * 0.18)
      for (let i = 0; i < 6; i++) {
        c.rotate(Math.PI / 3)
        c.beginPath()
        c.moveTo(0, 0)
        c.lineTo(0, -p.r)
        c.moveTo(0, -p.r * 0.55)
        c.lineTo(p.r * 0.25, -p.r * 0.78)
        c.moveTo(0, -p.r * 0.55)
        c.lineTo(-p.r * 0.25, -p.r * 0.78)
        c.stroke()
      }
      break
    }
    case 'glow': {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, p.r)
      g.addColorStop(0, '#ffffff')
      g.addColorStop(0.25, col)
      g.addColorStop(1, 'rgba(255,255,255,0)')
      c.fillStyle = g
      c.beginPath()
      c.arc(0, 0, p.r, 0, Math.PI * 2)
      c.fill()
      break
    }
    case 'ring':
      c.lineWidth = Math.max(1, 3.4 * (p.life / p.max))
      c.beginPath()
      c.arc(0, 0, p.r, 0, Math.PI * 2)
      c.stroke()
      break
    case 'bubble':
      c.lineWidth = 1.4
      c.globalAlpha *= 0.85
      c.beginPath()
      c.arc(0, 0, p.r, 0, Math.PI * 2)
      c.stroke()
      c.fillStyle = 'rgba(255,255,255,.7)'
      c.beginPath()
      c.arc(-p.r * 0.35, -p.r * 0.35, p.r * 0.25, 0, Math.PI * 2)
      c.fill()
      break
  }
}

const ROCKET_COLORS = ['#ff5d8f', '#ffd34d', '#5b7cff', '#2fcf9b', '#ff8a3d', '#b98cff']

function explode(p: P) {
  const n = reducedMotion() ? 10 : 46
  const col = p.c
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd(-0.05, 0.05)
    const sp = rnd(1.8, 5.6)
    add({ k: 'spark', x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rnd(2, 3.4), c: i % 5 === 0 ? '#ffffff' : col, g: 0.05, drag: 0.965, life: rnd(55, 85) })
  }
  for (let i = 0; i < 8; i++) add({ k: 'star', x: p.x + rnd(-30, 30), y: p.y + rnd(-30, 30), r: rnd(3, 5), c: '#fff6c4', g: 0.02, drag: 0.98, life: rnd(40, 70), tw: true })
  add({ k: 'ring', x: p.x, y: p.y, r: 6, grow: 3.2, c: col, g: 0, life: 26 })
}

function tick() {
  if (!ctx) return
  ctx.clearRect(0, 0, innerWidth, innerHeight)
  const born: P[] = []
  parts = parts.filter((p) => {
    if (p.life <= 0) {
      if (p.k === 'rocket') born.push(p)
      return false
    }
    return p.y < innerHeight + 220 && p.y > -300
  })
  for (const p of born) explode(p)
  for (const p of parts) {
    const t = p.max - p.life
    p.vy += p.g
    p.vx *= p.drag
    if (p.k !== 'rocket') p.vy *= p.drag > 0.98 ? 1 : p.drag
    p.x += p.vx + (p.sway ? Math.sin(t * 0.06 + p.phase) * p.sway : 0)
    p.y += p.vy
    p.rot += p.vr
    if (p.shrink) p.r *= p.shrink
    if (p.grow) p.r += p.grow
    p.life--
    ctx.save()
    const x = p.k === 'pixel' ? Math.round(p.x / 4) * 4 : p.x
    const y = p.k === 'pixel' ? Math.round(p.y / 4) * 4 : p.y
    ctx.translate(x, y)
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 30)) * (p.tw && p.k !== 'star' ? 0.55 + 0.45 * Math.sin(t * 0.25 + p.phase) : 1)
    draw(ctx, p, t)
    ctx.restore()
  }
  raf = parts.length ? requestAnimationFrame(tick) : 0
}

/* ---------------- Vitórias ---------------- */

export const VICTORY_STYLES = ['confete', 'vit-estrelas', 'vit-coracoes', 'vit-pixel', 'vit-moedas', 'vit-baloes', 'vit-fogos', 'vit-codigo', 'vit-neve', 'vit-vagalumes', 'vit-arcoiris', 'vit-patas'] as const
const CONFETE = ['#3e63f2', '#22b573', '#ffc93c', '#ffffff', '#7c8cff']

/** Estoura a vitória no estilo pedido a partir de um ponto da tela. */
export function burst(style: string, x: number, y: number, n = 50, colors: string[] = CONFETE) {
  if (reducedMotion()) n = Math.min(n, 12)
  const W = innerWidth
  const H = innerHeight
  switch (style) {
    case 'vit-estrelas':
      for (let i = 0; i < n * 0.8; i++) {
        const a = Math.random() * Math.PI * 2
        const sp = rnd(2, 8)
        add({ k: 'star', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, r: rnd(5, 11), vr: rnd(-0.08, 0.08), c: pick(['#ffd34d', '#ffe98a', '#ffffff', '#ffb648']), g: 0.06, drag: 0.96, life: rnd(70, 110), tw: true })
      }
      break
    case 'vit-patas':
      for (let i = 0; i < n * 0.55; i++) {
        const a = -Math.PI / 2 + rnd(-1.1, 1.1)
        const sp = rnd(4, 10)
        add({ k: 'paw', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rnd(8, 14), rot: rnd(-0.6, 0.6), vr: rnd(-0.04, 0.04), c: pick(['#c97a3a', '#e0a15f', '#8a5a2b', '#ffb36b', '#5b3a1e']), g: 0.22, drag: 0.985, life: rnd(90, 130) })
      }
      break
    case 'vit-coracoes':
      for (let i = 0; i < n * 0.6; i++)
        add({ k: 'heart', x: x + rnd(-20, 20), y: y + rnd(-10, 10), vx: rnd(-3, 3), vy: rnd(-6, -2), r: rnd(7, 14), c: pick(['#ff5d8f', '#ff3b6b', '#ff9ec4', '#e8336d']), g: -0.03, drag: 0.98, sway: 0.6, life: rnd(100, 140) })
      break
    case 'vit-pixel':
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2
        const sp = rnd(3, 8)
        add({ k: 'pixel', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 4, r: pick([6, 8, 8, 10]), c: pick(['#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c', '#ff77a8']), g: 0.3, drag: 0.99, life: rnd(70, 100) })
      }
      break
    case 'vit-moedas':
      for (let i = 0; i < n * 0.45; i++) add({ k: 'coin', x, y, vx: rnd(-5, 5), vy: rnd(-14, -7), r: rnd(9, 13), vr: rnd(0.15, 0.4), g: 0.35, drag: 0.995, life: 140 })
      for (let i = 0; i < n * 0.35; i++) add({ k: 'coin', x: Math.random() * W, y: rnd(-120, -20), vx: 0, vy: rnd(2, 5), r: rnd(8, 12), vr: rnd(0.1, 0.3), g: 0.15, drag: 0.995, life: 200 })
      break
    case 'vit-baloes':
      for (let i = 0; i < Math.max(4, n * 0.22); i++)
        add({ k: 'balloon', x: x + (Math.random() - 0.5) * W * 0.7, y: H + rnd(30, 140), vy: rnd(-4.2, -2.6), r: rnd(15, 24), c: pick(['#ff5d8f', '#ffd34d', '#5b7cff', '#2fcf9b', '#ff8a3d', '#b98cff']), g: -0.012, drag: 1, sway: 0.9, life: 320 })
      for (let i = 0; i < n * 0.3; i++) {
        const a = Math.random() * Math.PI * 2
        add({ k: 'rect', x, y, vx: Math.cos(a) * rnd(2, 6), vy: Math.sin(a) * rnd(2, 6) - 3, r: rnd(5, 8), vr: rnd(-0.3, 0.3), c: pick(colors), life: rnd(60, 90) })
      }
      break
    case 'vit-fogos': {
      const cnt = Math.max(2, Math.min(5, Math.round(n / 30)))
      for (let i = 0; i < cnt; i++) {
        window.setTimeout(() => {
          const g = 0.18
          const rx = x + (i - (cnt - 1) / 2) * 120 + rnd(-30, 30)
          const ty = Math.max(70, Math.min(y, H * 0.6) - rnd(20, 160))
          const vy = -Math.sqrt(2 * g * (H + 10 - ty))
          add({ k: 'rocket', x: rx, y: H + 10, vx: rnd(-0.6, 0.6), vy, r: 3, c: pick(ROCKET_COLORS), g, drag: 1, life: Math.round(-vy / g) })
          start()
        }, i * 220)
      }
      break
    }
    case 'vit-codigo':
      for (let i = 0; i < n; i++)
        add({ k: 'glyph', x, y, vx: rnd(-4.5, 4.5), vy: rnd(-11, -3), r: rnd(12, 19), ch: pick(['0', '1', '{', '}', '<', '>', '/', '=', ';', '(', ')', '[', ']', 'def', 'if']), c: pick(['#22c55e', '#16a34a', '#4ade80', '#0f8a63', '#86efac']), g: 0.22, drag: 0.99, life: rnd(80, 110) })
      break
    case 'vit-neve':
      for (let i = 0; i < n * 0.9; i++) add({ k: 'flake', x: Math.random() * W, y: rnd(-260, -10), vy: rnd(1, 2.4), r: rnd(5, 11), vr: rnd(-0.03, 0.03), c: pick(['#8fb8ff', '#a9c8ff', '#7fa6f0']), g: 0.004, drag: 1, sway: 1, life: 320 })
      for (let i = 0; i < n * 0.3; i++) {
        const a = Math.random() * Math.PI * 2
        add({ k: 'flake', x, y, vx: Math.cos(a) * rnd(1, 4), vy: Math.sin(a) * rnd(1, 4) - 1, r: rnd(4, 8), vr: rnd(-0.05, 0.05), c: '#8fb8ff', g: 0.03, drag: 0.97, life: rnd(70, 110) })
      }
      break
    case 'vit-vagalumes':
      for (let i = 0; i < n * 0.6; i++) {
        const a = Math.random() * Math.PI * 2
        const d = rnd(0, 90)
        add({ k: 'glow', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.6, vx: rnd(-0.7, 0.7), vy: rnd(-1.4, -0.3), r: rnd(10, 18), c: pick(['#fff27a', '#d9ff6b', '#ffe066', '#b6ff8a']), g: -0.004, drag: 1, sway: 0.7, life: rnd(150, 230), tw: true })
      }
      break
    case 'vit-arcoiris':
      for (let i = 0; i < n * 1.4; i++) {
        const a = Math.random() * Math.PI * 2
        const sp = rnd(4, 12)
        add({ k: Math.random() < 0.25 ? 'star' : 'rect', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 4, r: rnd(6, 12), vr: rnd(-0.3, 0.3), hue: Math.random() * 360, g: 0.2, drag: 0.985, life: rnd(90, 130) })
      }
      for (let i = 0; i < 3; i++) add({ k: 'ring', x, y, r: 8 + i * 14, grow: 4.5 - i, hue: i * 120, g: 0, life: 34 })
      break
    default:
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2
        const sp = 3 + Math.random() * 7
        add({ k: Math.random() < 0.3 ? 'star' : 'rect', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 4, r: 6 + Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: colors[i % colors.length], life: 70 + Math.random() * 40 })
      }
  }
  start()
}

/* ---------------- Clique, rastro e digitação ---------------- */

const brand = () => getComputedStyle(document.documentElement).getPropertyValue('--color-brand').trim() || '#3e63f2'

export function clickFx(style: string, x: number, y: number) {
  if (reducedMotion()) return
  if (style === 'cli-onda') {
    add({ k: 'ring', x, y, r: 4, grow: 2.2, c: brand(), g: 0, life: 26 })
    add({ k: 'ring', x, y, r: 2, grow: 1.3, c: brand(), g: 0, life: 22 })
  } else if (style === 'cli-faisca') {
    const c = brand()
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2
      add({ k: 'spark', x, y, vx: Math.cos(a) * rnd(3, 5), vy: Math.sin(a) * rnd(3, 5), r: 2.2, c: i % 3 ? c : '#ffd34d', g: 0, drag: 0.84, life: 18 })
    }
  } else if (style === 'cli-coracao') {
    for (let i = 0; i < 3; i++) add({ k: 'heart', x: x + rnd(-6, 6), y, vx: rnd(-1.2, 1.2), vy: rnd(-2.6, -1.4), r: rnd(5, 8), c: pick(['#ff5d8f', '#ff3b6b', '#ff9ec4']), g: -0.02, drag: 0.98, life: 50 })
  } else if (style === 'cli-moeda') {
    add({ k: 'coin', x, y: y - 4, vx: rnd(-1.5, 1.5), vy: -7.5, r: 9, vr: 0.32, g: 0.38, drag: 1, life: 44 })
    for (let i = 0; i < 4; i++) add({ k: 'star', x, y, vx: rnd(-3, 3), vy: rnd(-4, -1), r: 3, c: '#ffd34d', g: 0.1, drag: 0.95, life: 24 })
  } else return
  start()
}

export function trailFx(style: string, x: number, y: number) {
  if (style === 'ras-bolhas') add({ k: 'bubble', x: x + rnd(-4, 4), y: y + rnd(-4, 4), vx: rnd(-0.3, 0.3), vy: rnd(-1, -0.4), r: rnd(3, 6.5), c: brand(), g: -0.01, drag: 1, sway: 0.4, life: 46 })
  else if (style === 'ras-estrelas') add({ k: 'star', x: x + rnd(-3, 3), y: y + rnd(-3, 3), vx: rnd(-0.6, 0.6), vy: rnd(-0.6, 0.4), r: rnd(3, 5.5), vr: rnd(-0.1, 0.1), c: pick(['#ffd34d', '#ffe98a', '#ffb648', '#fff']), g: 0.05, drag: 0.97, life: 34, tw: true })
  else if (style === 'ras-cometa') add({ k: 'glow', x, y, r: 12, hue: (performance.now() / 12) % 360, g: 0, drag: 1, shrink: 0.93, life: 28 })
  else return
  start()
}

export function typeFx(style: string, x: number, y: number) {
  if (reducedMotion()) return
  const caret = getComputedStyle(document.documentElement).getPropertyValue('--cm-caret').trim() || '#7ef0b5'
  if (style === 'dig-faisca')
    for (let i = 0; i < 5; i++) {
      const a = rnd(-Math.PI, 0)
      add({ k: 'spark', x, y, vx: Math.cos(a) * rnd(1.5, 3.6), vy: Math.sin(a) * rnd(1.5, 3.6), r: 1.8, c: i % 2 ? caret : '#ffd34d', g: 0.12, drag: 0.92, life: 18 })
    }
  else if (style === 'dig-estrela')
    for (let i = 0; i < 2; i++) add({ k: 'star', x: x + rnd(-3, 3), y, vx: rnd(-1, 1), vy: rnd(-1.6, -0.6), r: rnd(3, 5), vr: rnd(-0.1, 0.1), c: pick(['#ffd34d', '#fff', caret]), g: -0.01, drag: 0.97, life: 32, tw: true })
  else if (style === 'combo')
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2
      add({ k: Math.random() < 0.5 ? 'star' : 'spark', x, y, vx: Math.cos(a) * rnd(2, 5), vy: Math.sin(a) * rnd(2, 5), r: rnd(2.5, 5), c: pick(['#ffd34d', '#ff5d8f', caret]), g: 0.06, drag: 0.93, life: 30 })
    }
  else return
  start()
}
