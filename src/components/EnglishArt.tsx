import { useId, type ReactNode } from 'react'
import type { OutsideKind } from '../lib/english'

/*
 * Desenhos do Inglês, no mesmo estilo das portas do Código e dos selos do obrigatório:
 * quadrado com degradê, sombra embaixo, brilho em cima e partes que se mexem ao passar o mouse
 * (o pai precisa da classe en-hov; ver index.css).
 */

function Base({ from, to, shade, size, children, live = false }: { from: string; to: string; shade: string; size: number; children: (id: string) => ReactNode; live?: boolean }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 80 80" width={size} height={size} aria-hidden className={`en-art shrink-0 ${live ? 'en-live' : ''}`}>
      <defs>
        <linearGradient id={`ea-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <rect x="4" y="8" width="72" height="68" rx="20" fill={shade} />
      <rect x="4" y="4" width="72" height="68" rx="20" fill={`url(#ea-${id})`} />
      <ellipse cx="26" cy="16" rx="16" ry="6" fill="#fff" opacity=".22" />
      {children(id)}
    </svg>
  )
}

const star = (x: number, y: number, r: number, cls = 'cl-twk', fill = '#fff', delay = 0) => (
  <path className={cls} style={delay ? { animationDelay: `${delay}s` } : undefined} d={`M${x} ${y - r} l${r * 0.32} ${r * 0.68} ${r * 0.68} ${r * 0.32} -${r * 0.68} ${r * 0.32} -${r * 0.32} ${r * 0.68} -${r * 0.32} -${r * 0.68} -${r * 0.68} -${r * 0.32} ${r * 0.68} -${r * 0.32}z`} fill={fill} />
)
/** Balão de fala (retângulo arredondado com rabinho). */
const bubble = (x: number, y: number, w: number, h: number, fill: string, tail: 'l' | 'r' = 'l', extra?: { opacity?: number; transform?: string }) => {
  const r = 7
  const tx = tail === 'l' ? x + 9 : x + w - 9
  const d = `M${x + r} ${y} h${w - 2 * r} a${r} ${r} 0 0 1 ${r} ${r} v${h - 2 * r} a${r} ${r} 0 0 1 -${r} ${r} H${tail === 'r' ? tx + 2 : tx + 8} l${tail === 'r' ? 2 : -6} 7 l${tail === 'r' ? -8 : 0} -7 H${x + r} a${r} ${r} 0 0 1 -${r} -${r} v-${h - 2 * r} a${r} ${r} 0 0 1 ${r} -${r}z`
  return <path d={d} fill={fill} opacity={extra?.opacity} transform={extra?.transform} />
}
const label = (x: number, y: number, t: string, fill: string, size = 12) => (
  <text x={x} y={y} textAnchor="middle" fill={fill} fontFamily="Sora, sans-serif" fontWeight="800" fontSize={size}>
    {t}
  </text>
)

/** Treino de hoje: balão "Hi!", resposta chegando e um raio. */
export function TrainArt({ size = 72, live }: { size?: number; live?: boolean }) {
  return (
    <Base from="#b38cff" to="#6a3fd6" shade="#4a28a0" size={size} live={live}>
      {() => (
        <>
          <g className="cl-float">
            {bubble(15, 22, 42, 28, '#2e1a78', 'l', { opacity: 0.3, transform: 'translate(2 3)' })}
            {bubble(15, 22, 42, 28, '#fff', 'l')}
            {label(36, 41, 'Hi!', '#6a3fd6', 16)}
          </g>
          {bubble(42, 46, 26, 17, '#ffd34d', 'r')}
          <g className="cl-dots">
            <circle cx="49" cy="54.5" r="2.2" fill="#6a3fd6" />
            <circle cx="55" cy="54.5" r="2.2" fill="#6a3fd6" />
            <circle cx="61" cy="54.5" r="2.2" fill="#6a3fd6" />
          </g>
          <path className="cl-zap" d="M62 7 L55 21 L60.5 21 L57 32 L68 17 L62.5 17 L66 7Z" fill="#ffd34d" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
          {star(13, 60, 4)}
        </>
      )}
    </Base>
  )
}

/** Frases para lembrar: cartões empilhados e a setinha de revisar. */
export function PhrasesArt({ size = 72, live }: { size?: number; live?: boolean }) {
  return (
    <Base from="#ffd36b" to="#e8930b" shade="#b8650a" size={size} live={live}>
      {() => (
        <>
          <rect x="14" y="20" width="32" height="40" rx="6" fill="#fff" opacity=".55" transform="rotate(-12 30 40)" />
          <g className="cl-float">
            <rect x="24" y="19" width="34" height="42" rx="6" fill="#8a4b06" opacity=".28" transform="translate(2 3)" />
            <rect x="24" y="19" width="34" height="42" rx="6" fill="#fff" />
            {label(41, 33, 'EN', '#e8930b', 11)}
            <path d="M30 41h22M30 48h16" stroke="#f3d9b0" strokeWidth="3" strokeLinecap="round" />
          </g>
          <circle cx="58" cy="57" r="12" fill="#8a4b06" opacity=".28" transform="translate(1 2)" />
          <circle cx="58" cy="57" r="12" fill="#6a3fd6" />
          <g className="en-spin" style={{ transformOrigin: '58px 57px' }}>
            <path d="M51.5 55 a7 7 0 0 1 12.2 -2.6 M64.5 59 a7 7 0 0 1 -12.2 2.6" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M64.6 49.2 l-0.6 4 -4 -0.6 M51.4 64.8 l0.6 -4 4 0.6" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          {star(64, 13, 3.6)}
        </>
      )}
    </Base>
  )
}

/** Tradução relâmpago: português vira inglês num raio. */
export function FlashArt({ size = 72, live }: { size?: number; live?: boolean }) {
  return (
    <Base from="#8aa3ff" to="#3e63f2" shade="#2a3fb8" size={size} live={live}>
      {() => (
        <>
          {bubble(10, 13, 32, 22, '#1c2a80', 'l', { opacity: 0.3, transform: 'translate(2 3)' })}
          {bubble(10, 13, 32, 22, '#7ef0b5', 'l')}
          {label(26, 28.5, 'PT', '#0f6b4c', 12)}
          <g className="cl-float">
            {bubble(38, 40, 32, 22, '#1c2a80', 'r', { opacity: 0.3, transform: 'translate(2 3)' })}
            {bubble(38, 40, 32, 22, '#fff', 'r')}
            {label(54, 55.5, 'EN', '#3e63f2', 12)}
          </g>
          <path className="cl-zap" d="M44 18 L35 36 L42 36 L37 52 L52 31 L45 31 L50 18Z" fill="#ffd34d" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" />
          {star(64, 16, 3.6)}
          {star(14, 58, 3, 'cl-twk', '#fff', 0.6)}
        </>
      )}
    </Base>
  )
}

/** Fala de 1 minuto: microfone com ondas de som. */
export function SpeakArt({ size = 72, live }: { size?: number; live?: boolean }) {
  return (
    <Base from="#f59ac6" to="#d6337f" shade="#9c1f5a" size={size} live={live}>
      {() => (
        <>
          <g fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round">
            <path className="en-wave" d="M19 30 a16 16 0 0 0 0 18" />
            <path className="en-wave" style={{ animationDelay: '.25s' }} d="M12 25 a24 24 0 0 0 0 28" opacity=".7" />
            <path className="en-wave" d="M61 30 a16 16 0 0 1 0 18" />
            <path className="en-wave" style={{ animationDelay: '.25s' }} d="M68 25 a24 24 0 0 1 0 28" opacity=".7" />
          </g>
          <g className="cl-float">
            <rect x="31" y="14" width="18" height="32" rx="9" fill="#7a1444" opacity=".3" transform="translate(2 3)" />
            <rect x="31" y="14" width="18" height="32" rx="9" fill="#fff" />
            <path d="M35 24h10M35 30h10M35 36h10" stroke="#f59ac6" strokeWidth="2.4" strokeLinecap="round" />
          </g>
          <path d="M26 39 a14 14 0 0 0 28 0" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M40 53v8M32 62h16" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
          {star(64, 13, 3.6, 'cl-twk', '#ffe66d')}
        </>
      )}
    </Base>
  )
}

/** Como se fala: balão com a onda do som. */
export function SoundArt({ size = 72, live }: { size?: number; live?: boolean }) {
  const bars = [9, 16, 24, 14, 20, 11, 7]
  return (
    <Base from="#4fe0d8" to="#0e8fa3" shade="#0a6b7a" size={size} live={live}>
      {() => (
        <>
          {bubble(12, 16, 50, 36, '#06454f', 'l', { opacity: 0.3, transform: 'translate(2 3)' })}
          {bubble(12, 16, 50, 36, '#fff', 'l')}
          {bars.map((h, i) => (
            <rect key={i} className="en-wbar" style={{ animationDelay: `${i * 0.11}s` }} x={19.5 + i * 5.4} y={34 - h / 2} width="3.4" height={h} rx="1.7" fill={i % 3 === 1 ? '#ff8fb1' : '#0e8fa3'} />
          ))}
          <circle cx="60" cy="57" r="9" fill="#06454f" opacity=".3" transform="translate(1 2)" />
          <circle cx="60" cy="57" r="9" fill="#ffd34d" />
          <path d="M56 55.5 q4 -5 8 0 M57.5 58.5 q2.5 2.5 5 0" fill="none" stroke="#8a4b06" strokeWidth="2" strokeLinecap="round" />
          {star(66, 13, 3.6)}
        </>
      )}
    </Base>
  )
}

/** Como eu digo isso?: a dúvida vira a frase em inglês. */
export function BridgeArt({ size = 72, live }: { size?: number; live?: boolean }) {
  return (
    <Base from="#c09dff" to="#7c4dff" shade="#4e24b8" size={size} live={live}>
      {() => (
        <>
          {bubble(9, 12, 28, 24, '#2e1a78', 'l', { opacity: 0.3, transform: 'translate(2 3)' })}
          {bubble(9, 12, 28, 24, '#ffd34d', 'l')}
          {label(23, 30, '?', '#7a3507', 17)}
          <path d="M33 44 q2 12 14 12" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 6" />
          <g className="cl-float">
            {bubble(36, 31, 35, 26, '#2e1a78', 'r', { opacity: 0.3, transform: 'translate(2 3)' })}
            {bubble(36, 31, 35, 26, '#fff', 'r')}
            {label(53.5, 48.5, 'Aa', '#7c4dff', 14)}
          </g>
          {star(66, 14, 4, 'cl-zap', '#ffe66d')}
          {star(14, 60, 3)}
        </>
      )}
    </Base>
  )
}

/* ---------- Inglês de fora (selos pequenos, como os do obrigatório) ---------- */

function Small({ from, to, size, children }: { from: string; to: string; size: number; children: ReactNode }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden className="en-art shrink-0">
      <defs>
        <linearGradient id={`es-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <rect x="2" y="4" width="44" height="42" rx="13" fill={to} />
      <rect x="2" y="2" width="44" height="42" rx="13" fill={`url(#es-${id})`} />
      <ellipse cx="17" cy="11" rx="11" ry="4.5" fill="#fff" opacity=".22" />
      {children}
    </svg>
  )
}

const OUTSIDE_ART: Record<OutsideKind, { from: string; to: string; art: ReactNode }> = {
  serie: {
    from: '#ff9a8a',
    to: '#e5484d',
    art: (
      <>
        <path d="M18 10l6 5 6-5" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="9" y="15" width="30" height="21" rx="4" fill="#fff" />
        <rect x="12" y="18" width="24" height="15" rx="2.5" fill="#2b1f3a" />
        <path className="cl-zap" d="M22 21.5v8l6-4z" fill="#ffd34d" />
      </>
    ),
  },
  video: {
    from: '#ffb15e',
    to: '#e2551b',
    art: (
      <>
        <rect x="15" y="8" width="18" height="30" rx="4" fill="#fff" />
        <rect x="17.5" y="12" width="13" height="20" rx="2" fill="#ffe3cf" />
        <path className="cl-zap" d="M22 18v8l6-4z" fill="#e2551b" />
        <circle cx="24" cy="35" r="1.4" fill="#e2551b" />
      </>
    ),
  },
  podcast: {
    from: '#c09dff',
    to: '#6a3fd6',
    art: (
      <>
        <path d="M12 28v-4a12 12 0 0 1 24 0v4" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
        <rect x="9" y="26" width="8" height="11" rx="3.5" fill="#fff" />
        <rect x="31" y="26" width="8" height="11" rx="3.5" fill="#fff" />
        <g fill="#ffd34d">
          <rect className="en-wbar" x="21" y="25" width="2" height="8" rx="1" />
          <rect className="en-wbar" style={{ animationDelay: '.15s' }} x="25" y="23" width="2" height="12" rx="1" />
        </g>
      </>
    ),
  },
  jogo: {
    from: '#5fcbff',
    to: '#0b5cad',
    art: (
      <>
        <path d="M14 17h20a7 7 0 0 1 6.8 8.6l-1.6 6.6a4 4 0 0 1-6.8 1.8L29 30H19l-3.4 4a4 4 0 0 1-6.8-1.8l-1.6-6.6A7 7 0 0 1 14 17z" fill="#fff" />
        <path d="M14 21v7M10.5 24.5h7" stroke="#0b5cad" strokeWidth="2.4" strokeLinecap="round" />
        <circle className="cl-twk" cx="31" cy="22.5" r="2" fill="#ff5a5f" />
        <circle cx="35" cy="26.5" r="2" fill="#22b573" />
      </>
    ),
  },
  conversa: {
    from: '#3fdba5',
    to: '#0f8a63',
    art: (
      <>
        <path d="M8 13a4 4 0 0 1 4-4h16a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4h-9l-5 4v-4h-2a4 4 0 0 1-4-4z" fill="#fff" />
        <path d="M40 22a4 4 0 0 0-4-4H24a4 4 0 0 0-4 4v8a4 4 0 0 0 4 4h7l5 4v-4a4 4 0 0 0 4-4z" fill="#ffd34d" />
        <g className="cl-dots" fill="#0f8a63">
          <circle cx="25.5" cy="26" r="1.5" />
          <circle cx="30" cy="26" r="1.5" />
          <circle cx="34.5" cy="26" r="1.5" />
        </g>
      </>
    ),
  },
  leitura: {
    from: '#ffd36b',
    to: '#e8930b',
    art: (
      <>
        <path d="M24 15c-4-3-9-3.5-14-2.5v22c5-1 10-.5 14 2.5 4-3 9-3.5 14-2.5v-22c-5-1-10-.5-14 2.5z" fill="#fff" />
        <path d="M24 15v22" stroke="#e8930b" strokeWidth="1.8" />
        <path d="M14 20h6M14 25h6M28 20h6M28 25h6" stroke="#f3c98a" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
}

export function OutsideArt({ kind, size = 34 }: { kind: OutsideKind; size?: number }) {
  const a = OUTSIDE_ART[kind]
  return (
    <Small from={a.from} to={a.to} size={size}>
      {a.art}
    </Small>
  )
}
