/*
 * Aplica no site o que foi comprado na loja e está "em uso": cor do site, cursor do editor,
 * efeito e som de vitória, efeito de clique, rastro do mouse, efeito e som ao digitar.
 */
import { clickFx, trailFx, typeFx } from './particles'
import { keySound, playSfx, setVictoryPack, setVictoryStyle } from './sfx'

export const ACCENTS: Record<string, { brand: string; soft: string; name: string }> = {
  '': { brand: '#3e63f2', soft: '#edf1ff', name: 'Azul' },
  'cor-roxo': { brand: '#7c4dff', soft: '#f1ebff', name: 'Roxo' },
  'cor-verde': { brand: '#0f9d63', soft: '#e4f6ee', name: 'Verde' },
  'cor-rosa': { brand: '#e2407e', soft: '#fdebf2', name: 'Rosa' },
  'cor-laranja': { brand: '#ef6a1c', soft: '#fff0e5', name: 'Laranja' },
  'cor-turquesa': { brand: '#0b9fb0', soft: '#e2f6f8', name: 'Turquesa' },
  'cor-grafite': { brand: '#2b3245', soft: '#eceef3', name: 'Grafite' },
  'cor-rubi': { brand: '#c8102e', soft: '#fde8ec', name: 'Rubi' },
  'cor-ouro': { brand: '#b77900', soft: '#fff3d4', name: 'Ouro' },
}

/** Fontes do editor (Google Fonts, carregadas só quando precisa). */
export const FONTS: Record<string, { family: string; css: string; size?: string }> = {
  'fon-plex': { family: 'IBM Plex Mono', css: 'IBM+Plex+Mono:wght@400;600' },
  'fon-jetbrains': { family: 'JetBrains Mono', css: 'JetBrains+Mono:wght@400;600' },
  'fon-space': { family: 'Space Mono', css: 'Space+Mono:wght@400;700' },
  'fon-fira': { family: 'Fira Code', css: 'Fira+Code:wght@400;600' },
  'fon-vt': { family: 'VT323', css: 'VT323', size: '1.3em' },
}
const loadedFonts = new Set<string>()
export function loadFont(id: string) {
  const f = FONTS[id]
  if (!f || loadedFonts.has(id) || typeof document === 'undefined') return
  loadedFonts.add(id)
  const l = document.createElement('link')
  l.rel = 'stylesheet'
  l.href = `https://fonts.googleapis.com/css2?family=${f.css}&display=swap`
  document.head.appendChild(l)
}
export const fontStack = (id?: string) => (id && FONTS[id] ? `'${FONTS[id].family}', ui-monospace, Menlo, Consolas, monospace` : '')

let eq: Record<string, string> = {}
let installed = false

/** Dança da Mendi em uso (a mascote dança quando sai confete). */
export const currentDance = () => eq.danca ?? ''

export function applyCosmetics(equip: Record<string, string> = {}) {
  eq = equip
  const root = document.documentElement
  const a = ACCENTS[equip.cor ?? '']
  if (equip.cor && a) {
    root.style.setProperty('--color-brand', a.brand)
    root.style.setProperty('--color-brand-soft', a.soft)
  } else {
    root.style.removeProperty('--color-brand')
    root.style.removeProperty('--color-brand-soft')
  }
  if (equip.cursor) root.dataset.cursor = equip.cursor
  else delete root.dataset.cursor
  if (equip.fundo) root.dataset.sitebg = equip.fundo
  else delete root.dataset.sitebg
  if (equip.fonte && FONTS[equip.fonte]) {
    loadFont(equip.fonte)
    root.style.setProperty('--cm-font', fontStack(equip.fonte))
    root.style.setProperty('--cm-font-size', FONTS[equip.fonte].size ?? '')
  } else {
    root.style.removeProperty('--cm-font')
    root.style.removeProperty('--cm-font-size')
  }
  setVictoryStyle(equip.vitoria)
  setVictoryPack(equip.somVitoria)
  install()
}

function install() {
  if (installed || typeof window === 'undefined') return
  installed = true
  addEventListener(
    'pointerdown',
    (e) => {
      if (eq.clique) clickFx(eq.clique, e.clientX, e.clientY)
    },
    { capture: true, passive: true },
  )
  let lx = 0
  let ly = 0
  addEventListener(
    'pointermove',
    (e) => {
      if (!eq.rastro || e.pointerType !== 'mouse') return
      if (Math.hypot(e.clientX - lx, e.clientY - ly) < 12) return
      lx = e.clientX
      ly = e.clientY
      trailFx(eq.rastro, lx, ly)
    },
    { passive: true },
  )
  addEventListener('keydown', onKey, true)
}

function onKey(e: KeyboardEvent) {
  if (!eq.tecla && !eq.digitar) return
  const t = e.target as HTMLElement | null
  if (!t?.closest?.('.cm-content')) return
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (!(e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace' || e.key === 'Tab')) return
  if (eq.tecla) keySound(eq.tecla, e.key)
  const d = eq.digitar
  if (!d) return
  const ed = t.closest('.cm-editor') as HTMLElement | null
  if (!ed) return
  if (d === 'dig-tremer') {
    ed.classList.remove('cm-shake')
    void ed.offsetWidth
    ed.classList.add('cm-shake')
    return
  }
  requestAnimationFrame(() => {
    const c = (ed.querySelector('.cm-cursor-primary') ?? ed.querySelector('.cm-cursor')) as HTMLElement | null
    const r = c?.getBoundingClientRect()
    if (!r || !r.height) return
    const x = r.left
    const y = r.top + r.height / 2
    if (d === 'dig-combo') bumpCombo(ed, x, y)
    else typeFx(d, x, y)
  })
}

/* ---------------- Combo ---------------- */

let combo = 0
let comboTimer = 0
let badge: HTMLDivElement | null = null
const TIERS = [0, 10, 25, 50, 100]

function bumpCombo(ed: HTMLElement, x: number, y: number) {
  combo++
  if (!badge) {
    badge = document.createElement('div')
    badge.className = 'combo-badge'
    badge.setAttribute('aria-hidden', 'true')
    document.body.appendChild(badge)
  }
  const r = ed.getBoundingClientRect()
  badge.style.left = `${r.right - 16}px`
  badge.style.top = `${Math.max(8, r.top + 12)}px`
  const tier = TIERS.filter((n) => combo >= n).length
  badge.className = `combo-badge cb-${tier}`
  badge.innerHTML = `<span>COMBO</span><b>${combo}</b>`
  badge.classList.remove('cb-bump')
  void badge.offsetWidth
  badge.classList.add('cb-bump')
  if (TIERS.includes(combo) || combo % 100 === 0) {
    typeFx('combo', x, y)
    playSfx('blip')
  }
  window.clearTimeout(comboTimer)
  comboTimer = window.setTimeout(() => {
    badge?.classList.add('cb-out')
    combo = 0
  }, 1600)
}

/** Prévia de digitação na loja: anda com o efeito pela tela por um instante. */
export function demoTrail(style: string, x: number, y: number) {
  let i = 0
  const id = window.setInterval(() => {
    const k = i / 24
    trailFx(style, x - 70 + k * 140, y + Math.sin(k * Math.PI * 2) * 26)
    if (++i > 24) window.clearInterval(id)
  }, 22)
}

export function demoKeys(style: string) {
  const keys = ['d', 'e', 'f', ' ', 'o', 'k', 'Enter']
  keys.forEach((k, i) => window.setTimeout(() => keySound(style, k), i * 110))
}
