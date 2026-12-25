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

/** Repita comigo: o alto-falante fala, o microfone repete (setas em volta). */
export function EchoArt({ size = 72, live }: { size?: number; live?: boolean }) {
  return (
    <Base from="#7ee8c4" to="#12a37a" shade="#0b7556" size={size} live={live}>
      {() => (
        <>
          <g className="en-spin" style={{ transformOrigin: '40px 40px' }} fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" opacity=".85">
            <path d="M18 30 a24 24 0 0 1 38 -10" />
            <path d="M62 50 a24 24 0 0 1 -38 10" />
            <path d="M57 14 l-1 7 -7 -1" strokeLinejoin="round" />
            <path d="M23 66 l1 -7 7 1" strokeLinejoin="round" />
          </g>
          <g className="cl-float">
            <path d="M18 34h6l8-7v24l-8-7h-6z" fill="#0a5a43" opacity=".3" transform="translate(2 3)" />
            <path d="M18 34h6l8-7v24l-8-7h-6z" fill="#fff" />
          </g>
          <g fill="none" stroke="#ffd34d" strokeWidth="2.6" strokeLinecap="round">
            <path className="en-wave" d="M36 34 a8 8 0 0 1 0 10" />
          </g>
          <rect x="47" y="28" width="11" height="19" rx="5.5" fill="#0a5a43" opacity=".3" transform="translate(2 3)" />
          <rect x="47" y="28" width="11" height="19" rx="5.5" fill="#ffd34d" />
          <path d="M43.5 41 a9 9 0 0 0 18 0 M52.5 50v5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
          {star(65, 14, 3.4)}
        </>
      )}
    </Base>
  )
}

/** Sons que o brasileiro erra: boca falando "TH" com a onda. */
export function SoundsArt({ size = 72, live }: { size?: number; live?: boolean }) {
  return (
    <Base from="#ffa98a" to="#ec5b3c" shade="#b23a1f" size={size} live={live}>
      {() => (
        <>
          <g className="cl-float">
            <ellipse cx="33" cy="44" rx="19" ry="14" fill="#7a1f0c" opacity=".3" transform="translate(2 3)" />
            <ellipse cx="33" cy="44" rx="19" ry="14" fill="#fff" />
            <path d="M18 44 q15 -9 30 0 q-15 12 -30 0z" fill="#9b1c3a" />
            <path d="M22 41 h22" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
            <ellipse cx="33" cy="47" rx="7" ry="3.2" fill="#ff8fa3" />
          </g>
          <g fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round">
            <path className="en-wave" d="M55 38 a8 8 0 0 1 0 12" />
            <path className="en-wave" style={{ animationDelay: '.25s' }} d="M61 34 a14 14 0 0 1 0 20" opacity=".7" />
          </g>
          {bubble(44, 10, 28, 20, '#7a1f0c', 'l', { opacity: 0.3, transform: 'translate(2 3)' })}
          <g className="cl-zap">{bubble(44, 10, 28, 20, '#ffd34d', 'l')}</g>
          {label(58, 24.5, 'TH', '#9b2c0c', 11)}
          {star(12, 18, 3.4)}
        </>
      )}
    </Base>
  )
}

/** Escuta: fone de ouvido com ondas. */
export function ListenArt({ size = 72, live }: { size?: number; live?: boolean }) {
  const bars = [8, 14, 20, 12, 17]
  return (
    <Base from="#7cc8ff" to="#1f7ae0" shade="#14549e" size={size} live={live}>
      {() => (
        <>
          <path d="M16 46 v-6 a24 24 0 0 1 48 0 v6" fill="none" stroke="#0d3c73" strokeWidth="6" strokeLinecap="round" opacity=".3" transform="translate(2 3)" />
          <path d="M16 46 v-6 a24 24 0 0 1 48 0 v6" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
          <g className="cl-float">
            <rect x="10" y="40" width="14" height="22" rx="6" fill="#ffd34d" />
            <rect x="56" y="40" width="14" height="22" rx="6" fill="#ffd34d" />
          </g>
          {bars.map((h, i) => (
            <rect key={i} className="en-wbar" style={{ animationDelay: `${i * 0.13}s` }} x={30 + i * 4.6} y={51 - h / 2} width="3" height={h} rx="1.5" fill="#fff" />
          ))}
          {star(66, 13, 3.4)}
        </>
      )}
    </Base>
  )
}

/** Conversa encenada: duas pessoas com balões. */
export function TalkArt({ size = 72, live }: { size?: number; live?: boolean }) {
  return (
    <Base from="#ff9ad5" to="#b5179e" shade="#7c0f6c" size={size} live={live}>
      {() => (
        <>
          <circle cx="22" cy="50" r="8" fill="#fff" />
          <path d="M10 70 a12 11 0 0 1 24 0z" fill="#fff" />
          <circle cx="58" cy="50" r="8" fill="#ffd34d" />
          <path d="M46 70 a12 11 0 0 1 24 0z" fill="#ffd34d" />
          <g className="cl-float">
            {bubble(9, 12, 30, 20, '#5a0b4e', 'l', { opacity: 0.3, transform: 'translate(2 3)' })}
            {bubble(9, 12, 30, 20, '#fff', 'l')}
            {label(24, 26.5, 'Hi!', '#b5179e', 11)}
          </g>
          {bubble(42, 18, 30, 20, '#5a0b4e', 'r', { opacity: 0.3, transform: 'translate(2 3)' })}
          {bubble(42, 18, 30, 20, '#ffd34d', 'r')}
          <g className="cl-dots" fill="#b5179e">
            <circle cx="50" cy="28" r="2" />
            <circle cx="57" cy="28" r="2" />
            <circle cx="64" cy="28" r="2" />
          </g>
        </>
      )}
    </Base>
  )
}

/** Conte de novo: livro aberto e a seta de recontar. */
export function RetellArt({ size = 72, live }: { size?: number; live?: boolean }) {
  return (
    <Base from="#ffd36b" to="#f08c00" shade="#b35f00" size={size} live={live}>
      {() => (
        <>
          <g className="cl-float">
            <path d="M40 30c-6-5-14-6-24-4v32c10-2 18-1 24 4 6-5 14-6 24-4V26c-10-2-18-1-24 4z" fill="#8a4b06" opacity=".3" transform="translate(2 3)" />
            <path d="M40 30c-6-5-14-6-24-4v32c10-2 18-1 24 4 6-5 14-6 24-4V26c-10-2-18-1-24 4z" fill="#fff" />
            <path d="M40 30v32" stroke="#f3c98a" strokeWidth="2" />
            <path d="M22 36h12M22 43h12M22 50h8M46 36h12M46 43h12M46 50h8" stroke="#f3c98a" strokeWidth="2.6" strokeLinecap="round" />
          </g>
          <circle cx="60" cy="19" r="11" fill="#8a4b06" opacity=".3" transform="translate(1 2)" />
          <circle cx="60" cy="19" r="11" fill="#6a3fd6" />
          <g className="en-spin" style={{ transformOrigin: '60px 19px' }}>
            <path d="M54 19 a6 6 0 1 0 2 -4.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M55 11.5 l1 3.6 3.6 -1" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          {star(12, 16, 3.4)}
        </>
      )}
    </Base>
  )
}

/** Pedaços prontos: peças de quebra-cabeça se encaixando. */
export function ChunksArt({ size = 72, live }: { size?: number; live?: boolean }) {
  const piece = 'M0 0h10a5 5 0 0 1 10 0h10v10a5 5 0 0 0 0 10v10H20a5 5 0 0 0-10 0H0z'
  return (
    <Base from="#b3e86b" to="#4c9f12" shade="#35730a" size={size} live={live}>
      {() => (
        <>
          <path d={piece} transform="translate(13 22)" fill="#24520a" opacity=".3" />
          <path d={piece} transform="translate(11 19)" fill="#fff" />
          {label(26, 38, 'look', '#4c9f12', 8.5)}
          <g className="cl-float">
            <path d={piece} transform="translate(41 33) rotate(8 15 15)" fill="#24520a" opacity=".3" />
            <path d={piece} transform="translate(39 30) rotate(8 15 15)" fill="#ffd34d" />
            <text x="54" y="49" textAnchor="middle" fill="#7a4a00" fontFamily="Sora, sans-serif" fontWeight="800" fontSize="8.5" transform="rotate(8 54 46)">
              into
            </text>
          </g>
          {star(64, 14, 3.6, 'cl-zap', '#fff')}
          {star(16, 62, 3)}
        </>
      )}
    </Base>
  )
}

/** Base da gramática: blocos do verbo to be se encaixando (am, is, are). */
export function GrammarArt({ size = 72, live }: { size?: number; live?: boolean }) {
  const chip = (x: number, y: number, w: number, t: string, fill: string, ink: string) => (
    <>
      <rect x={x + 1.5} y={y + 2.5} width={w} height="16" rx="6" fill="#7a3300" opacity=".28" />
      <rect x={x} y={y} width={w} height="16" rx="6" fill={fill} />
      {label(x + w / 2, y + 11.8, t, ink, 10)}
    </>
  )
  return (
    <Base from="#ffbe5c" to="#f0742a" shade="#b14a12" size={size} live={live}>
      {() => (
        <>
          {chip(12, 16, 24, 'am', '#fff', '#e0631d')}
          <g className="cl-float">{chip(30, 34, 22, 'is', '#ffe08a', '#8a4a00')}</g>
          {chip(42, 52, 26, 'are', '#fff', '#e0631d')}
          <path d="M40 22 h18 M58 22 l-4 -3.5 M58 22 l-4 3.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" fill="none" opacity=".85" />
          {star(64, 14, 3.4)}
          {star(15, 60, 3, 'cl-zap', '#fff')}
        </>
      )}
    </Base>
  )
}

/** Erros da semana: alvo com a setinha (o que mais erra). */
export function ErrorsArt({ size = 72, live }: { size?: number; live?: boolean }) {
  return (
    <Base from="#ff8a9a" to="#e11d48" shade="#a3102f" size={size} live={live}>
      {() => (
        <>
          <circle cx="37" cy="43" r="22" fill="#7a0b22" opacity=".3" transform="translate(2 3)" />
          <circle cx="37" cy="43" r="22" fill="#fff" />
          <circle cx="37" cy="43" r="15" fill="#ffd0d8" />
          <circle cx="37" cy="43" r="8" fill="#fff" />
          <circle className="cl-twk" cx="37" cy="43" r="3.4" fill="#e11d48" />
          <g className="cl-zap">
            <path d="M38 42 L62 18" stroke="#3b1a5a" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M58 14 l8 -2 -2 8 -4 2 -4 -4z" fill="#ffd34d" />
          </g>
          {star(14, 16, 3.4)}
        </>
      )}
    </Base>
  )
}

/** Inglês do trabalho: notebook com código e balão. */
export function WorkArt({ size = 72, live }: { size?: number; live?: boolean }) {
  return (
    <Base from="#8aa3ff" to="#3e4fd6" shade="#2a339e" size={size} live={live}>
      {() => (
        <>
          <rect x="14" y="26" width="44" height="30" rx="5" fill="#141a5a" opacity=".3" transform="translate(2 3)" />
          <rect x="14" y="26" width="44" height="30" rx="5" fill="#fff" />
          <rect x="18" y="30" width="36" height="22" rx="3" fill="#1d2557" />
          <path className="cl-type" d="M22 36h10M22 41h18M22 46h8" stroke="#7ef0b5" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M9 58h54l-4 5H13z" fill="#fff" />
          <g className="cl-float">
            {bubble(46, 8, 26, 18, '#141a5a', 'l', { opacity: 0.3, transform: 'translate(2 3)' })}
            {bubble(46, 8, 26, 18, '#ffd34d', 'l')}
            {label(59, 21, 'EN', '#3e4fd6', 10)}
          </g>
        </>
      )}
    </Base>
  )
}

/** Retrato do mês: moldura com o rostinho e a folhinha do calendário. */
export function PortraitArt({ size = 72, live }: { size?: number; live?: boolean }) {
  return (
    <Base from="#7fd3ff" to="#1c8fd6" shade="#13629a" size={size} live={live}>
      {() => (
        <>
          <rect x="13" y="17" width="40" height="46" rx="6" fill="#0b3d63" opacity=".3" transform="translate(2 3)" />
          <rect x="13" y="17" width="40" height="46" rx="6" fill="#ffd34d" />
          <rect x="18" y="22" width="30" height="36" rx="4" fill="#e9f6ff" />
          <circle cx="33" cy="35" r="7" fill="#1c8fd6" />
          <path d="M21 58c1-8 6-12 12-12s11 4 12 12z" fill="#1c8fd6" />
          <g className="cl-float">
            <rect x="46" y="38" width="22" height="24" rx="5" fill="#0b3d63" opacity=".3" transform="translate(2 3)" />
            <rect x="46" y="38" width="22" height="24" rx="5" fill="#fff" />
            <rect x="46" y="38" width="22" height="8" rx="4" fill="#ec5b3c" />
            {label(57, 58, '30', '#1c8fd6', 10.5)}
          </g>
          {star(64, 16, 3.6, 'cl-twk', '#ffe66d')}
        </>
      )}
    </Base>
  )
}

/** Explique seu código: tela com </> e balão "EN". */
export function CodeTalkArt({ size = 72, live }: { size?: number; live?: boolean }) {
  return (
    <Base from="#5ee0c0" to="#0e8f7a" shade="#0a6455" size={size} live={live}>
      {() => (
        <>
          <rect x="10" y="26" width="44" height="34" rx="6" fill="#06362e" opacity=".3" transform="translate(2 3)" />
          <rect x="10" y="26" width="44" height="34" rx="6" fill="#163b45" />
          <rect x="10" y="26" width="44" height="8" rx="4" fill="#24505c" />
          <circle cx="16" cy="30" r="1.6" fill="#ff7b7b" />
          <circle cx="21" cy="30" r="1.6" fill="#ffd34d" />
          <path d="M23 42l-6 6 6 6M41 42l6 6-6 6M35 40l-6 16" fill="none" stroke="#7ef0b5" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <g className="cl-float">
            {bubble(42, 9, 28, 20, '#06362e', 'l', { opacity: 0.3, transform: 'translate(2 3)' })}
            {bubble(42, 9, 28, 20, '#fff', 'l')}
            {label(56, 23, 'EN', '#0e8f7a', 11)}
          </g>
          <g fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round">
            <path className="en-wave" d="M62 40 a10 10 0 0 1 0 14" />
            <path className="en-wave" style={{ animationDelay: '.25s' }} d="M67 36 a16 16 0 0 1 0 22" opacity=".7" />
          </g>
        </>
      )}
    </Base>
  )
}

/** Estrelinhas da última nota numa porta. */
export function DoorStars({ n, size = 13 }: { n: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-[1px]" aria-label={`${n} de 3 estrelas`}>
      {[0, 1, 2].map((i) => (
        <svg key={i} viewBox="0 0 20 20" width={size} height={size} aria-hidden>
          <path d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.6L10 14.7l-5.1 2.7 1-5.6-4.1-4 5.7-.8z" fill={i < n ? '#ffc93c' : '#e6e8ee'} stroke={i < n ? '#e8a200' : '#d5d8e0'} strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      ))}
    </span>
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

/** Jogos: controle de videogame com as teclas in / on / at caindo. */
export function GamesArt({ size = 72, live }: { size?: number; live?: boolean }) {
  return (
    <Base from="#7dd3fc" to="#2563eb" shade="#1e3a8a" size={size} live={live}>
      {() => (
        <>
          <path d="M18 44c0-7 5-12 12-12h20c7 0 12 5 12 12l2 9c1 5-5 8-8 4l-5-6H31l-5 6c-3 4-9 1-8-4z" fill="#1e3a8a" opacity=".3" transform="translate(1.5 2.5)" />
          <path d="M18 44c0-7 5-12 12-12h20c7 0 12 5 12 12l2 9c1 5-5 8-8 4l-5-6H31l-5 6c-3 4-9 1-8-4z" fill="#fff" />
          <rect x="26" y="40" width="10" height="3.4" rx="1.7" fill="#2563eb" />
          <rect x="29.3" y="36.7" width="3.4" height="10" rx="1.7" fill="#2563eb" />
          <circle cx="50" cy="39" r="2.8" fill="#f43f5e" />
          <circle cx="55" cy="44" r="2.8" fill="#facc15" />
          <circle cx="45" cy="44" r="2.8" fill="#22c55e" />
          <g className="cl-float">
            <rect x="13" y="13" width="17" height="11" rx="5" fill="#ffd34d" />
            {label(21.5, 21, 'in', '#7a4a00', 7.5)}
          </g>
          <g className="cl-zap">
            <rect x="49" y="10" width="19" height="11" rx="5" fill="#a78bfa" />
            {label(58.5, 18, 'at', '#fff', 7.5)}
          </g>
          {star(38, 15, 3, 'cl-zap', '#fff')}
        </>
      )}
    </Base>
  )
}
