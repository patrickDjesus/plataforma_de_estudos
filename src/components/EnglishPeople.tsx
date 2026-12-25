import { useId, type ReactNode } from 'react'

/*
 * Personagens das cenas da Conversa: rostinho redondo desenhado, um por cena
 * (barista, garçom, policial da imigração, chefe do time...). Pisca sozinho e mexe a boca quando fala.
 */

type Hair = 'curto' | 'coque' | 'cacheado' | 'longo' | 'careca' | 'topete'
interface Face {
  bg: string
  skin: string
  hair: string
  style: Hair
  shirt: string
  extra?: ReactNode
  /** Desenho por cima do cabelo (boné, gorro, chapéu). */
  hat?: ReactNode
  glasses?: boolean
  beard?: boolean
}

const BOW = <path d="M27 49l5 3-5 3zM37 49l-5 3 5 3z" fill="#1d1f2b" />
const TIE = <path d="M30.5 47h3l1.5 3-2 9h-2l-2-9z" fill="#c62f4a" />
const LAPELS = (c: string) => <path d="M22 50l8 10 2-12zM42 50l-8 10-2-12z" fill={c} />

export const FACES: Record<string, Face> = {
  cafe: {
    bg: '#ffe0c2',
    skin: '#f2c29b',
    hair: '#6b3b1f',
    style: 'coque',
    shirt: '#f6f1ea',
    extra: <path d="M23 52h18v12H23z" fill="#2f8f5b" />,
    hat: <path d="M19 22c1-8 7-11 13-11s12 3 13 11c-4-2-8-3-13-3s-9 1-13 3z" fill="#2f8f5b" />,
  },
  amigo: {
    bg: '#d9f0ff',
    skin: '#d9a07a',
    hair: '#24170f',
    style: 'cacheado',
    shirt: '#e8553e',
    extra: <path d="M24 50l-3 14M40 50l3 14" stroke="#ffd34d" strokeWidth="3" strokeLinecap="round" />,
  },
  restaurante: { bg: '#ffeef0', skin: '#f6d0b1', hair: '#2b2b33', style: 'topete', shirt: '#ffffff', extra: BOW },
  hotel: {
    bg: '#efe6ff',
    skin: '#8d5a3b',
    hair: '#1a120d',
    style: 'longo',
    shirt: '#6a3fd6',
    extra: (
      <>
        <path d="M26 47l6 6 6-6" fill="#ffd34d" />
        <rect x="35" y="54" width="9" height="5" rx="1.5" fill="#fff" />
      </>
    ),
  },
  aeroporto: {
    bg: '#dfe8f5',
    skin: '#e8b996',
    hair: '#3a2a20',
    style: 'curto',
    shirt: '#25406e',
    extra: <path d="M36 53l3-2 3 2v3l-3 2-3-2z" fill="#ffd34d" />,
    hat: (
      <>
        <path d="M18 21c2-7 8-10 14-10s12 3 14 10z" fill="#1c2f52" />
        <rect x="16" y="19" width="32" height="5" rx="2.5" fill="#132240" />
        <circle cx="32" cy="15" r="2.6" fill="#ffd34d" />
      </>
    ),
  },
  farmacia: {
    bg: '#dcf6ec',
    skin: '#f3c9a8',
    hair: '#b0682f',
    style: 'coque',
    shirt: '#ffffff',
    glasses: true,
    extra: (
      <>
        <path d="M24 50l8 9 8-9" fill="#bfe8d6" />
        <path d="M38 54h5M40.5 51.5v5" stroke="#1aa36b" strokeWidth="2.2" strokeLinecap="round" />
      </>
    ),
  },
  daily: {
    bg: '#e3f7f5',
    skin: '#c98b62',
    hair: '#2a1b12',
    style: 'curto',
    shirt: '#0e8f7a',
    beard: true,
    hat: (
      <>
        <path d="M17 31c0-11 7-17 15-17s15 6 15 17" fill="none" stroke="#1d1f2b" strokeWidth="2.6" />
        <rect x="14" y="27" width="6" height="9" rx="3" fill="#1d1f2b" />
        <path d="M17 35c0 6 4 8 9 8" fill="none" stroke="#1d1f2b" strokeWidth="1.8" />
        <circle cx="26.5" cy="43" r="1.8" fill="#1d1f2b" />
      </>
    ),
  },
  entrevista: { bg: '#fff3d6', skin: '#f0c8a6', hair: '#e2b04a', style: 'longo', shirt: '#2c3e66', extra: <>{LAPELS('#1d2b4a')}<path d="M29 47h6l-3 5z" fill="#fff" /></> },
  bug: { bg: '#ffe6e6', skin: '#e2ad8a', hair: '#8a8f99', style: 'careca', shirt: '#5b6577', glasses: true, extra: <>{LAPELS('#454e5e')}{TIE}</> },
  review: {
    bg: '#e6ecff',
    skin: '#f1c7a3',
    hair: '#4a2f1f',
    style: 'curto',
    shirt: '#3e4fd6',
    beard: true,
    glasses: true,
    extra: <path d="M27 48v6M37 48v6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />,
    hat: (
      <>
        <path d="M18 24c0-9 6-14 14-14s14 5 14 14z" fill="#e8553e" />
        <rect x="17" y="21" width="30" height="5" rx="2.5" fill="#c43c27" />
      </>
    ),
  },
  aumento: {
    bg: '#f3e8ff',
    skin: '#7a4a2e',
    hair: '#16100c',
    style: 'cacheado',
    shirt: '#b5179e',
    extra: (
      <>
        {LAPELS('#8a0f78')}
        <circle cx="19.5" cy="33" r="1.8" fill="#ffd34d" />
        <circle cx="44.5" cy="33" r="1.8" fill="#ffd34d" />
      </>
    ),
  },
  prazo: { bg: '#ffe1d6', skin: '#e8b48f', hair: '#2b1a12', style: 'topete', shirt: '#7a2e1f', beard: true, extra: <>{LAPELS('#5a1f14')}{TIE}</> },
  discordar: { bg: '#e2f3ff', skin: '#c98c64', hair: '#1c1410', style: 'curto', shirt: '#1f6fb2', glasses: true, extra: <path d="M27 48v6M37 48v6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" /> },
  feedback: { bg: '#e9fbe6', skin: '#f3cfb0', hair: '#c46a2a', style: 'coque', shirt: '#2f8f4e' },
  happyhour: { bg: '#fff1d1', skin: '#a8714c', hair: '#3a2416', style: 'cacheado', shirt: '#e0a21b', beard: true },
}

function hairBack(f: Face) {
  if (f.style === 'longo') return <path d="M18 30c0-12 6-18 14-18s14 6 14 18v22c-4 3-24 3-28 0z" fill={f.hair} />
  if (f.style === 'cacheado')
    return (
      <g fill={f.hair}>
        {[
          [20, 22, 6],
          [26, 16, 6.5],
          [33, 14, 7],
          [40, 17, 6.5],
          [45, 23, 6],
          [18, 30, 5],
          [46, 30, 5],
        ].map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
        ))}
      </g>
    )
  return null
}

function hairFront(f: Face) {
  switch (f.style) {
    case 'curto':
      return <path d="M20 28c0-10 5-15 12-15s12 5 12 15c-2-5-6-8-12-8s-10 3-12 8z" fill={f.hair} />
    case 'topete':
      return <path d="M20 27c0-10 5-15 13-16 6 0 11 4 11 12-3-3-6-4-10-4 1 2 0 3-2 3-4-2-9-1-12 5z" fill={f.hair} />
    case 'coque':
      return (
        <>
          <circle cx="32" cy="11" r="6" fill={f.hair} />
          <path d="M20 28c0-10 5-15 12-15s12 5 12 15c-1-4-5-7-12-7-6 0-10 3-12 7z" fill={f.hair} />
        </>
      )
    case 'longo':
      return <path d="M20 28c0-10 5-15 12-15s12 5 12 15c-4-1-9-5-11-9-2 4-8 8-13 9z" fill={f.hair} />
    case 'cacheado':
      return <path d="M21 25c2-6 6-8 11-8s9 2 11 8c-3-2-6-2-8-1-1-2-5-2-6 0-3-1-6-1-8 1z" fill={f.hair} />
    case 'careca':
      return <path d="M19.5 30c0-3 1-5 2-6M44.5 30c0-3-1-5-2-6" stroke={f.hair} strokeWidth="3" strokeLinecap="round" />
  }
}

/** Rostinho do personagem da cena (talking = boca mexendo). */
export function SceneFace({ id, size = 40, talking = false, className = '' }: { id: string; size?: number; talking?: boolean; className?: string }) {
  const f = FACES[id] ?? FACES.amigo
  const clip = `pf-${useId().replace(/:/g, '')}`
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden className={`shrink-0 ${className}`}>
      <defs>
        <clipPath id={clip}>
          <circle cx="32" cy="32" r="32" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <circle cx="32" cy="32" r="32" fill={f.bg} />
        {hairBack(f)}
        <path d="M6 66c2-13 12-19 26-19s24 6 26 19z" fill={f.shirt} />
        <rect x="28" y="40" width="8" height="9" rx="3" fill={f.skin} />
        <path d="M28 46c2 2 6 2 8 0v1c-2 2-6 2-8 0z" fill="#000" opacity=".12" />
        {f.extra}
        <circle cx="19.5" cy="31" r="3" fill={f.skin} />
        <circle cx="44.5" cy="31" r="3" fill={f.skin} />
        <ellipse cx="32" cy="30" rx="12.5" ry="13.5" fill={f.skin} />
        {f.beard && <path d="M20 31c0 8 5 13 12 13s12-5 12-13c-2 4-4 5-6 5-2-2-10-2-12 0-2 0-4-1-6-5z" fill={f.hair} opacity=".85" />}
        {hairFront(f)}
        <g className="pf-blink" style={{ transformOrigin: '32px 30px' }}>
          <circle cx="27" cy="30" r="1.9" fill="#1d1f2b" />
          <circle cx="37" cy="30" r="1.9" fill="#1d1f2b" />
        </g>
        {f.glasses && (
          <g fill="none" stroke="#1d1f2b" strokeWidth="1.4">
            <circle cx="27" cy="30" r="4.2" />
            <circle cx="37" cy="30" r="4.2" />
            <path d="M31.2 30h1.6" />
          </g>
        )}
        <circle cx="23.5" cy="35" r="2.2" fill="#ff7a8a" opacity=".3" />
        <circle cx="40.5" cy="35" r="2.2" fill="#ff7a8a" opacity=".3" />
        {talking ? (
          <ellipse className="pf-talk" cx="32" cy="37.5" rx="3" ry="2.2" fill="#7a2a33" style={{ transformOrigin: '32px 37px' }} />
        ) : (
          <path d="M28.5 36.5c2 2.2 5 2.2 7 0" fill="none" stroke="#7a2a33" strokeWidth="1.6" strokeLinecap="round" />
        )}
        {f.hat}
      </g>
    </svg>
  )
}
