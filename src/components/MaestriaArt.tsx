import { useId } from 'react'

/** Cores de cada nível: base, sombra e brilho. */
const PAL = [
  { c: '#c07a3f', d: '#7a4520', l: '#f3c899' }, // Bronze
  { c: '#97a3b8', d: '#56617a', l: '#eef2f7' }, // Prata
  { c: '#e0a420', d: '#9a6608', l: '#ffe48f' }, // Ouro
  { c: '#3fa9ec', d: '#1b5fa6', l: '#c8ecff' }, // Diamante
  { c: '#19b277', d: '#0a6a45', l: '#aef2d3' }, // Esmeralda
  { c: '#9b4dff', d: '#5418ad', l: '#e6d0ff' }, // Mestre
]

/** Emblema da maestria: escudo da cor do nível com a pedra do nível no meio (moeda, anel, estrela, diamante, esmeralda, coroa). */
export function MaestriaBadge({ tier, size = 48, dim = false, className = '' }: { tier: number; size?: number; dim?: boolean; className?: string }) {
  const id = useId().replace(/:/g, '')
  const t = Math.max(0, Math.min(5, tier))
  const p = PAL[t]
  const gold = PAL[2]
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} style={dim ? { filter: 'grayscale(1)', opacity: 0.45 } : undefined} aria-hidden>
      <defs>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.l} />
          <stop offset="0.55" stopColor={p.c} />
          <stop offset="1" stopColor={p.d} />
        </linearGradient>
        <linearGradient id={`i${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p.d} />
          <stop offset="1" stopColor={p.c} />
        </linearGradient>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor={p.l} />
          <stop offset="1" stopColor={p.c} />
        </linearGradient>
        <linearGradient id={`o${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={gold.l} />
          <stop offset="1" stopColor={gold.c} />
        </linearGradient>
      </defs>
      {t === 5 && (
        <g fill={`url(#o${id})`} stroke={gold.d} strokeWidth="1.2" strokeLinejoin="round">
          <path d="M9 30c-3 6-2 14 4 19M55 30c3 6 2 14-4 19" fill="none" strokeWidth="2.4" stroke={gold.c} strokeLinecap="round" />
          <ellipse cx="7.5" cy="37" rx="2.4" ry="4" transform="rotate(-18 7.5 37)" />
          <ellipse cx="9.5" cy="45" rx="2.4" ry="4" transform="rotate(-42 9.5 45)" />
          <ellipse cx="56.5" cy="37" rx="2.4" ry="4" transform="rotate(18 56.5 37)" />
          <ellipse cx="54.5" cy="45" rx="2.4" ry="4" transform="rotate(42 54.5 45)" />
        </g>
      )}
      {/* Escudo */}
      <path d="M32 5 54.5 16.5v25L32 59 9.5 41.5v-25Z" fill={`url(#s${id})`} stroke={p.d} strokeWidth="2" strokeLinejoin="round" />
      <path d="M32 11 49 20v19.5L32 53 15 39.5V20Z" fill={`url(#i${id})`} opacity="0.9" />
      <path d="M32 11 49 20v4L32 15 15 24v-4Z" fill="#fff" opacity="0.22" />
      {/* Pedra do nível */}
      {t === 0 && (
        <g>
          <circle cx="32" cy="32" r="9" fill={`url(#g${id})`} stroke={p.d} strokeWidth="1.2" />
          <ellipse cx="29" cy="28.5" rx="3.6" ry="2.2" fill="#fff" opacity="0.6" />
        </g>
      )}
      {t === 1 && (
        <g>
          <circle cx="32" cy="32" r="10.5" fill={`url(#g${id})`} stroke={p.d} strokeWidth="1.2" />
          <circle cx="32" cy="32" r="6.5" fill="none" stroke={p.d} strokeWidth="1.2" opacity="0.55" />
          <ellipse cx="28.5" cy="27.5" rx="3.8" ry="2.2" fill="#fff" opacity="0.7" />
        </g>
      )}
      {t === 2 && (
        <g>
          <path d="m32 19.5 3.6 7.6 8.3 1-6.1 5.7 1.6 8.2L32 38l-7.4 4 1.6-8.2-6.1-5.7 8.3-1Z" fill={`url(#g${id})`} stroke={p.d} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="m32 19.5 3.6 7.6L32 32l-3.6-4.9Z" fill="#fff" opacity="0.55" />
        </g>
      )}
      {(t === 3 || t === 5) && (
        <g strokeLinejoin="round">
          <path d="M22 27.5 26.5 21h11l4.5 6.5L32 43Z" fill={`url(#g${id})`} stroke={p.d} strokeWidth="1.2" />
          <path d="M22 27.5h20M26.5 21 29 27.5 32 43M37.5 21 35 27.5 32 43M29 27.5 32 21l3 6.5" fill="none" stroke={p.d} strokeWidth="0.9" opacity="0.55" />
          <path d="M26.5 21H32l-3 6.5h-7Z" fill="#fff" opacity="0.6" />
        </g>
      )}
      {t === 4 && (
        <g strokeLinejoin="round">
          <path d="M26.5 20.5h11l4.5 4.5v13l-4.5 4.5h-11L22 38V25Z" fill={`url(#g${id})`} stroke={p.d} strokeWidth="1.2" />
          <path d="M28.5 25h7l2 2v9l-2 2h-7l-2-2v-9Z" fill="none" stroke={p.d} strokeWidth="0.9" opacity="0.55" />
          <path d="M26.5 20.5h11l-2 4.5h-7l-2-2Z" fill="#fff" opacity="0.55" />
        </g>
      )}
      {t === 5 && (
        <path d="M21 13.5 20 4l6.5 4.5L32 1.5l5.5 7L44 4l-1 9.5Z" fill={`url(#o${id})`} stroke={gold.d} strokeWidth="1.2" strokeLinejoin="round" />
      )}
      {t >= 3 && (
        <g fill="#fff">
          <path d="M47 9.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9Z" opacity="0.9" />
          <path d="M14.5 50l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6Z" opacity="0.75" />
        </g>
      )}
    </svg>
  )
}
