import { useEffect, useRef } from 'react'

/**
 * Fogo de partículas num canvas: cada partícula é um borrão de luz somado
 * ("lighter"), então onde elas se juntam o centro fica branco-amarelo e as
 * bordas laranja/vermelho, como chama de verdade. As línguas nascem de focos
 * que andam devagar pela base; a turbulência faz a ponta tremer e afinar.
 */

type P = { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; seed: number; kind: 0 | 1 | 2 }

// Rampa de cor da chama pela idade (0 = base quente, 1 = ponta).
const RAMP: [number, number, number, number][] = [
  [255, 236, 170, 0.42],
  [255, 196, 80, 0.42],
  [255, 140, 30, 0.42],
  [240, 88, 20, 0.38],
  [210, 44, 18, 0.3],
  [140, 20, 16, 0.18],
  [60, 8, 8, 0.06],
]
const STEPS = 24

function makeSprites(): HTMLCanvasElement[] {
  const out: HTMLCanvasElement[] = []
  for (let i = 0; i < STEPS; i++) {
    const t = i / (STEPS - 1)
    const f = t * (RAMP.length - 1)
    const a = RAMP[Math.floor(f)]
    const b = RAMP[Math.min(RAMP.length - 1, Math.floor(f) + 1)]
    const k = f - Math.floor(f)
    const [r, g, bl, al] = a.map((v, j) => v + (b[j] - v) * k)
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const x = c.getContext('2d')!
    const grad = x.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, `rgba(${r | 0},${g | 0},${bl | 0},${al})`)
    grad.addColorStop(0.35, `rgba(${r | 0},${g | 0},${bl | 0},${al * 0.55})`)
    grad.addColorStop(1, `rgba(${r | 0},${g | 0},${bl | 0},0)`)
    x.fillStyle = grad
    x.fillRect(0, 0, 64, 64)
    out.push(c)
  }
  return out
}

let SPRITES: HTMLCanvasElement[] | null = null

export function FireCanvas({ height, intensity, embers, className = '' }: { height: number; intensity: number; embers: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    SPRITES ??= makeSprites()
    const sprites = SPRITES
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const dpr = Math.min(1.5, window.devicePixelRatio || 1)
    let W = 0
    let H = 0
    const resize = () => {
      const r = cv.getBoundingClientRect()
      W = Math.max(1, r.width)
      H = Math.max(1, r.height)
      cv.width = Math.round(W * dpr)
      cv.height = Math.round(H * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(cv)

    // Focos das línguas: posição e força variam devagar.
    const nSrc = Math.max(4, Math.round(W / 46))
    const src = Array.from({ length: nSrc }, (_, i) => ({ x: (i + 0.5) / nSrc, ph: Math.random() * 10, sp: 0.6 + Math.random() * 0.9 }))
    const ps: P[] = []
    let visible = true
    let raf = 0
    let last = performance.now()
    let T = 0
    let acc = 0
    let emAcc = 0

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && !raf && !reduce) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      }
    })
    io.observe(cv)

    const spawn = (dt: number) => {
      const fh = H * height
      const rate = W * 1.8 * intensity // partículas por segundo
      acc += rate * dt
      while (acc >= 1) {
        acc -= 1
        const s = src[(Math.random() * src.length) | 0]
        const pulse = 0.55 + 0.45 * Math.sin(T * s.sp * 2.2 + s.ph) * Math.sin(T * 1.3 + s.ph * 2)
        if (Math.random() > 0.5 + pulse * 0.5) continue
        const life = (0.55 + Math.random() * 0.45) * (0.75 + pulse * 0.5)
        const x = (s.x + Math.sin(T * 0.35 + s.ph) * 0.04) * W + (Math.random() - 0.5) * (W / nSrc) * 0.9
        ps.push({ x, y: H + 6, vx: (Math.random() - 0.5) * 14, vy: -(fh / life) * (0.8 + Math.random() * 0.4), age: 0, life, size: (26 + Math.random() * 22) * (0.7 + 0.5 * intensity), seed: Math.random() * 100, kind: 0 })
      }
      // Fumaça escura no alto e fagulhas soltas.
      if (intensity > 0.6 && Math.random() < dt * W * 0.06) {
        ps.push({ x: Math.random() * W, y: H - fh * (0.6 + Math.random() * 0.3), vx: (Math.random() - 0.5) * 10, vy: -20 - Math.random() * 20, age: 0, life: 1.6 + Math.random(), size: 40 + Math.random() * 30, seed: Math.random() * 100, kind: 2 })
      }
      emAcc += embers * dt
      while (emAcc >= 1) {
        emAcc -= 1
        ps.push({ x: Math.random() * W, y: H - Math.random() * fh * 0.5, vx: (Math.random() - 0.5) * 30, vy: -(40 + Math.random() * 70), age: 0, life: 1.4 + Math.random() * 1.6, size: 1.2 + Math.random() * 1.6, seed: Math.random() * 100, kind: 1 })
      }
    }

    const step = (dt: number) => {
      T += dt
      spawn(dt)
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i]
        p.age += dt
        if (p.age >= p.life || p.y < -40) {
          ps.splice(i, 1)
          continue
        }
        const t = p.age / p.life
        // Turbulência: duas ondas cruzadas dependentes da altura e do tempo.
        const turb = Math.sin(p.y * 0.045 + T * 5 + p.seed) * 38 + Math.sin(p.y * 0.11 - T * 7.5 + p.seed * 2) * 16
        if (p.kind === 1) {
          p.vx += (Math.sin(T * 3 + p.seed) * 40 - p.vx * 0.5) * dt
        } else {
          p.vx += (turb * t - p.vx * 1.6) * dt
        }
        p.vy *= p.kind === 0 ? 1 + dt * 0.6 : 1
        p.x += p.vx * dt
        p.y += p.vy * dt
      }
    }

    const draw = () => {
      ctx.clearRect(0, 0, W, H)
      // Fumaça primeiro, por baixo, escurecendo.
      ctx.globalCompositeOperation = 'source-over'
      for (const p of ps) {
        if (p.kind !== 2) continue
        const t = p.age / p.life
        ctx.globalAlpha = Math.sin(Math.PI * t) * 0.18
        const s = p.size * (1 + t)
        ctx.drawImage(sprites[STEPS - 1], p.x - s / 2, p.y - s / 2, s, s)
      }
      ctx.globalCompositeOperation = 'lighter'
      // Brilho largo na base.
      const g = ctx.createLinearGradient(0, H, 0, H - H * height * 0.6)
      g.addColorStop(0, `rgba(255,120,30,${0.22 * intensity})`)
      g.addColorStop(1, 'rgba(255,80,20,0)')
      ctx.globalAlpha = 1
      ctx.fillStyle = g
      ctx.fillRect(0, H - H * height * 0.6, W, H * height * 0.6)
      for (const p of ps) {
        if (p.kind === 2) continue
        const t = p.age / p.life
        if (p.kind === 1) {
          ctx.globalAlpha = (1 - t) * (0.6 + 0.4 * Math.sin(T * 20 + p.seed))
          const s = p.size * 5
          ctx.drawImage(sprites[2], p.x - s / 2, p.y - s / 2, s, s)
          continue
        }
        // Afina na ponta: tamanho cai com a idade, cor esfria.
        const s = p.size * Math.pow(1 - t, 0.7) * (t < 0.12 ? 0.6 + t * 3.3 : 1)
        if (s < 1) continue
        ctx.globalAlpha = t < 0.1 ? t * 10 : 1
        const idx = Math.min(STEPS - 1, Math.floor(Math.pow(t, 0.8) * STEPS))
        ctx.drawImage(sprites[idx], p.x - s / 2, p.y - s * 0.62, s, s * 1.25)
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }

    function frame(now: number) {
      raf = 0
      if (!visible || document.hidden) return
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000))
      last = now
      step(dt)
      draw()
      raf = requestAnimationFrame(frame)
    }

    if (reduce) {
      for (let i = 0; i < 90; i++) step(1 / 30)
      draw()
    } else {
      for (let i = 0; i < 40; i++) step(1 / 30) // já começa acesa
      raf = requestAnimationFrame(frame)
    }
    const onVis = () => {
      if (!document.hidden && visible && !raf && !reduce) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [height, intensity, embers])
  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} style={{ filter: 'blur(0.6px) saturate(1.2)' }} />
}
