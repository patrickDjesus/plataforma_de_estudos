import type { ReactNode } from 'react'
import { Abobora, Arvore, BandeirinhasArt, BandeirinhasWall, Beta, Cachorro, Caneca, Hamster, LedArt, Mascara, Mochila, Mural, OvoPascoa, Papagaio, PiscaArt, PiscaWall, PlantaViva } from './ShopPets'

/*
 * Desenhos da carteira: itens da mesa (cada um numa caixa 120×120, apoiado em y=108),
 * a cena da mesa, as casas e a vista da janela. Mesmo estilo da Mendi: formas cheias,
 * degradê suave, brilho branco, sem contorno.
 */

const S = {
  ink: '#23263a',
  steel: '#3a3f4d',
  steel2: '#2b2f3a',
  screen: '#1b2030',
  wood: '#c98b55',
  woodDark: '#a06536',
  woodLight: '#e0a86f',
  mint: '#7ef0b5',
  pink: '#ff7ab2',
  sky: '#9cc7ff',
  sun: '#ffd866',
  brand: '#3e63f2',
}

/** Linhas de código coloridas numa tela. */
function CodeLines({ x, y, w, rows = 6, gap = 7, h = 3.4 }: { x: number; y: number; w: number; rows?: number; gap?: number; h?: number }) {
  const pattern = [
    [0, 0.35, S.pink, 0.4, 0.3, S.sky],
    [0.08, 0.5, S.mint],
    [0.08, 0.25, S.sun, 0.36, 0.3, '#c9cede'],
    [0.16, 0.45, S.sky],
    [0.08, 0.2, S.pink, 0.31, 0.4, S.mint],
    [0, 0.3, '#6f7a90'],
    [0.08, 0.55, S.sun],
  ] as (string | number)[][]
  return (
    <g>
      {Array.from({ length: rows }, (_, i) => {
        const p = pattern[i % pattern.length]
        const bars: ReactNode[] = []
        for (let k = 0; k < p.length; k += 3)
          bars.push(<rect key={k} x={x + (p[k] as number) * w} y={y + i * gap} width={(p[k + 1] as number) * w} height={h} rx={h / 2} fill={p[k + 2] as string} opacity=".9" />)
        return <g key={i}>{bars}</g>
      })}
    </g>
  )
}

/* ---------------- Itens da mesa (caixa 120×120) ---------------- */

export function Planta() {
  return (
    <g>
      <ellipse cx="60" cy="108" rx="22" ry="3.5" fill="#0b1026" opacity=".12" />
      <g className="shop-sway">
        {[
          [-48, 30, '#1f9a58'],
          [-20, 36, '#2fbf71'],
          [8, 38, '#27ad65'],
          [36, 32, '#2fbf71'],
          [62, 26, '#1f9a58'],
        ].map(([rot, len, c], i) => (
          <g key={i} transform={`rotate(${rot} 60 74)`}>
            <path d={`M60 74 Q${60 - 13} ${74 - (len as number) * 0.55} 60 ${74 - (len as number)} Q${60 + 13} ${74 - (len as number) * 0.55} 60 74 Z`} fill={c as string} />
            <path d={`M60 72 L60 ${76 - (len as number)}`} stroke="#fff" strokeOpacity=".35" strokeWidth="1.4" strokeLinecap="round" />
          </g>
        ))}
      </g>
      <path d="M40 76 L80 76 L75 107 Q60 110 45 107 Z" fill="#e07a4f" />
      <path d="M40 76 L80 76 L79 82 L41 82 Z" fill="#c4603a" />
      <rect x="37" y="70" width="46" height="8" rx="3" fill="#ef8d61" />
      <path d="M46 86 L48 102" stroke="#fff" strokeOpacity=".3" strokeWidth="3" strokeLinecap="round" />
    </g>
  )
}

export function Poster() {
  return (
    <g>
      <rect x="28" y="12" width="64" height="88" rx="4" fill={S.steel2} />
      <rect x="33" y="17" width="54" height="78" rx="2" fill="#fff8ee" />
      <defs>
        <linearGradient id="pst-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b4bd6" />
          <stop offset=".55" stopColor="#ff7a8a" />
          <stop offset="1" stopColor="#ffc46b" />
        </linearGradient>
      </defs>
      <rect x="38" y="22" width="44" height="54" rx="2" fill="url(#pst-sky)" />
      <circle cx="60" cy="56" r="11" fill="#ffe08a" />
      <path d="M38 76 L50 58 L58 68 L68 52 L82 76 Z" fill="#3b2a6e" />
      <path d="M38 76 L46 66 L54 76 Z" fill="#2a1d52" />
      {[30, 34, 38].map((y) => (
        <rect key={y} x="48" y={y - 4} width="2" height="2" rx="1" fill="#fff" opacity=".8" transform={`translate(${(y - 30) * 4} 0)`} />
      ))}
      <rect x="40" y="82" width="28" height="3.4" rx="1.7" fill={S.ink} opacity=".75" />
      <rect x="40" y="88" width="18" height="2.6" rx="1.3" fill={S.ink} opacity=".35" />
      <circle cx="60" cy="14" r="3" fill="#ff5d6c" />
    </g>
  )
}

export function Quadro() {
  const notes: [number, number, number, string][] = [
    [24, 32, -6, '#ffe27a'],
    [52, 30, 4, '#ff9ec4'],
    [80, 34, -3, '#9fd8ff'],
    [34, 60, 5, '#a8eec2'],
    [64, 62, -5, '#ffe27a'],
  ]
  return (
    <g>
      <rect x="10" y="20" width="100" height="78" rx="5" fill={S.woodDark} />
      <rect x="15" y="25" width="90" height="68" rx="3" fill="#d9a66b" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <circle key={i} cx={22 + i * 15} cy={44 + (i % 2) * 30} r="1" fill="#b98448" />
      ))}
      {notes.map(([x, y, r, c], i) => (
        <g key={i} transform={`rotate(${r} ${x + 9} ${y + 9})`}>
          <rect x={x} y={y} width="19" height="19" rx="1.5" fill={c} />
          <path d={`M${x} ${y + 15} L${x + 19} ${y + 15} L${x + 19} ${y + 19} L${x} ${y + 19} Z`} fill="#000" opacity=".06" />
          <rect x={x + 3.5} y={y + 6} width="12" height="1.8" rx=".9" fill={S.ink} opacity=".35" />
          <rect x={x + 3.5} y={y + 10} width="8" height="1.8" rx=".9" fill={S.ink} opacity=".25" />
          <circle cx={x + 9.5} cy={y + 2.5} r="2" fill={i % 2 ? S.brand : '#ff5d6c'} />
        </g>
      ))}
    </g>
  )
}

export function Luminaria() {
  return (
    <g>
      <defs>
        <linearGradient id="lmp-light" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff2b8" stopOpacity=".75" />
          <stop offset="1" stopColor="#fff2b8" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path className="shop-glow" d="M78 54 L104 106 L58 106 L72 54 Z" fill="url(#lmp-light)" />
      <ellipse cx="34" cy="106" rx="18" ry="4" fill="#0b1026" opacity=".14" />
      <path d="M18 106 Q18 98 34 98 Q50 98 50 106 Z" fill={S.steel} />
      <path d="M34 100 L44 60 L74 44" fill="none" stroke={S.steel} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="44" cy="60" r="4.5" fill="#ffcf4d" />
      <circle cx="34" cy="100" r="3.5" fill="#ffcf4d" />
      <g transform="rotate(28 76 46)">
        <path d="M62 40 Q76 30 90 40 L94 56 L58 56 Z" fill="#ffcf4d" />
        <path d="M62 40 Q76 30 90 40 L91 44 L61 44 Z" fill="#f0a91c" />
        <ellipse cx="76" cy="56" rx="18" ry="3.5" fill="#fff6cc" />
        <path d="M66 43 Q72 38 80 39" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="2" strokeLinecap="round" />
      </g>
    </g>
  )
}

export function Teclado() {
  const keys: ReactNode[] = []
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 12; c++) {
      const x = 17 + r * 1.2 + c * 7.3 - r * 0.6
      const y = 80 + r * 5.6
      const accent = (r === 0 && c === 0 && '#ff5d6c') || (r === 2 && c === 11 && S.brand) || (r === 1 && c > 8 && '#c9cede')
      keys.push(<rect key={`${r}-${c}`} x={x} y={y} width="6" height="4.4" rx="1.2" fill={accent || '#e8eaf0'} />)
    }
  return (
    <g>
      <ellipse cx="60" cy="107" rx="48" ry="3.5" fill="#0b1026" opacity=".14" />
      <path d="M16 76 L104 76 L110 103 L10 103 Z" fill={S.steel2} />
      <path d="M10 103 L110 103 L110 106 Q60 108 10 106 Z" fill="#1a1d26" />
      {keys}
      <rect x="34" y="97" width="44" height="4" rx="1.2" fill="#e8eaf0" />
      <path className="shop-rgb" d="M12 105.5 L108 105.5" stroke="url(#kb-rgb)" strokeWidth="1.6" strokeLinecap="round" />
      <defs>
        <linearGradient id="kb-rgb" x1="0" x2="1">
          <stop offset="0" stopColor="#ff5d8f" />
          <stop offset=".5" stopColor="#7ef0b5" />
          <stop offset="1" stopColor="#5b7cff" />
        </linearGradient>
      </defs>
    </g>
  )
}

export function Cafeteira() {
  return (
    <g>
      <ellipse cx="60" cy="107" rx="30" ry="3.5" fill="#0b1026" opacity=".14" />
      <defs>
        <linearGradient id="cft-body" x1="0" x2="1">
          <stop offset="0" stopColor="#4fd3bd" />
          <stop offset="1" stopColor="#2ea996" />
        </linearGradient>
      </defs>
      <rect x="30" y="30" width="60" height="76" rx="9" fill="url(#cft-body)" />
      <rect x="27" y="24" width="66" height="10" rx="4" fill="#d6dbe5" />
      <rect x="38" y="40" width="44" height="16" rx="4" fill="#1f7f71" />
      <circle cx="48" cy="48" r="5" fill="#f3f6fb" />
      <path d="M48 48 L51 45" stroke="#ff5d6c" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="66" cy="48" r="2.4" fill="#ffd34d" />
      <circle cx="74" cy="48" r="2.4" fill="#7ef0b5" />
      <rect x="46" y="60" width="28" height="8" rx="3" fill="#d6dbe5" />
      <rect x="57" y="68" width="6" height="6" rx="1.5" fill="#b9c0ce" />
      <rect x="36" y="94" width="48" height="6" rx="2" fill="#d6dbe5" />
      <path d="M50 80 L70 80 L68 94 L52 94 Z" fill="#fff" />
      <path d="M70 83 Q76 84 75 88 Q74 91 69 91" fill="none" stroke="#fff" strokeWidth="2.4" />
      <rect x="52" y="81" width="16" height="3" fill="#6b3f22" />
      <path className="shop-steam" d="M58 76 Q55 70 58 65 Q61 60 58 55" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity=".8" />
      <path d="M35 36 L35 96" stroke="#fff" strokeOpacity=".22" strokeWidth="3" strokeLinecap="round" />
    </g>
  )
}

export function Monitor() {
  return (
    <g>
      <ellipse cx="60" cy="107" rx="30" ry="3.5" fill="#0b1026" opacity=".14" />
      <path d="M52 78 L68 78 L70 98 L50 98 Z" fill={S.steel} />
      <rect x="34" y="97" width="52" height="8" rx="4" fill={S.steel2} />
      <rect x="6" y="12" width="108" height="68" rx="6" fill={S.steel2} />
      <rect x="10" y="16" width="100" height="58" rx="3" fill={S.screen} />
      <rect x="10" y="16" width="22" height="58" rx="3" fill="#20263a" />
      <CodeLines x={38} y={22} w={66} rows={7} gap={7} />
      <rect className="shop-blink" x="60" y="66" width="2" height="6" fill={S.mint} />
      <path d="M14 20 L40 20" stroke="#fff" strokeOpacity=".08" strokeWidth="2" />
      <circle cx="60" cy="77" r="1.2" fill="#7ef0b5" />
    </g>
  )
}

export function Cadeira() {
  return (
    <g>
      <ellipse cx="60" cy="110" rx="34" ry="4" fill="#0b1026" opacity=".14" />
      <path d="M60 86 L60 100 M60 100 L34 106 M60 100 L86 106 M60 100 L60 108" stroke={S.steel} strokeWidth="4" strokeLinecap="round" />
      {[34, 86, 60].map((x) => (
        <circle key={x} cx={x} cy={x === 60 ? 109 : 107} r="3.2" fill={S.ink} />
      ))}
      <path d="M36 8 Q60 -2 84 8 L86 70 Q60 76 34 70 Z" fill="#1d2130" />
      <path d="M36 8 Q40 6 44 5 L46 70 L35 70 Z" fill={S.brand} />
      <path d="M84 8 Q80 6 76 5 L74 70 L85 70 Z" fill={S.brand} />
      <rect x="48" y="12" width="24" height="12" rx="6" fill="#2c3246" />
      <path d="M52 34 L68 34 M54 40 L66 40" stroke="#2c3246" strokeWidth="3" strokeLinecap="round" />
      <path d="M26 72 Q60 64 94 72 L92 84 Q60 90 28 84 Z" fill="#262b3b" />
      <path d="M28 74 Q60 68 92 74" fill="none" stroke={S.brand} strokeWidth="2" opacity=".8" />
      <rect x="20" y="56" width="12" height="5" rx="2.5" fill="#2c3246" />
      <rect x="88" y="56" width="12" height="5" rx="2.5" fill="#2c3246" />
      <path d="M26 61 L28 72 M94 61 L92 72" stroke="#2c3246" strokeWidth="3" />
      <path d="M40 14 L42 60" stroke="#fff" strokeOpacity=".12" strokeWidth="3" strokeLinecap="round" />
    </g>
  )
}

/* ---------------- Exclusivos da vitrine ---------------- */

export function Globo() {
  return (
    <g>
      <ellipse cx="60" cy="107" rx="22" ry="3.5" fill="#0b1026" opacity=".14" />
      <defs>
        <clipPath id="glb-c">
          <circle cx="60" cy="52" r="30" />
        </clipPath>
        <radialGradient id="glb-s" cx=".35" cy=".3" r=".75">
          <stop offset="0" stopColor="#8fd3ff" />
          <stop offset="1" stopColor="#2f7fd8" />
        </radialGradient>
      </defs>
      <path d="M50 104 L70 104 L66 94 L54 94 Z" fill={S.woodDark} />
      <rect x="40" y="102" width="40" height="6" rx="3" fill={S.wood} />
      <rect x="58" y="82" width="4" height="14" fill="#c9a24d" />
      <path d="M26 52 A34 34 0 0 0 94 52" fill="none" stroke="#c9a24d" strokeWidth="4" transform="rotate(-20 60 52)" />
      <circle cx="60" cy="52" r="30" fill="url(#glb-s)" />
      <g clipPath="url(#glb-c)">
        <g className="shop-globe">
          {[0, 120].map((dx) => (
            <g key={dx} transform={`translate(${dx} 0)`} fill="#4fc77a">
              <path d="M30 34 Q42 26 52 34 Q56 44 48 50 Q50 60 42 66 Q34 60 34 52 Q26 44 30 34 Z" />
              <path d="M64 44 Q74 38 84 44 Q90 56 82 62 Q74 70 68 60 Q60 54 64 44 Z" />
              <path d="M92 28 Q104 24 112 32 Q108 40 98 40 Q90 36 92 28 Z" />
              <path d="M100 58 Q110 54 116 62 Q112 74 102 72 Q96 66 100 58 Z" />
              <path d="M44 74 Q54 70 60 78 L50 82 Z" />
            </g>
          ))}
        </g>
      </g>
      <ellipse cx="50" cy="40" rx="10" ry="6" fill="#fff" opacity=".3" transform="rotate(-30 50 40)" />
    </g>
  )
}

export function Lava() {
  return (
    <g>
      <ellipse cx="60" cy="107" rx="18" ry="3" fill="#0b1026" opacity=".14" />
      <defs>
        <linearGradient id="lava-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb0d8" />
          <stop offset="1" stopColor="#c86bff" />
        </linearGradient>
        <clipPath id="lava-c">
          <path d="M50 30 L70 30 L78 82 L42 82 Z" />
        </clipPath>
      </defs>
      <path d="M48 22 L72 22 L70 30 L50 30 Z" fill="#b9c0ce" />
      <path d="M50 30 L70 30 L78 82 L42 82 Z" fill="url(#lava-g)" />
      <g clipPath="url(#lava-c)">
        <ellipse className="shop-lava" cx="58" cy="70" rx="9" ry="11" fill="#ff7a3d" />
        <ellipse className="shop-lava" style={{ animationDelay: '-2.4s', animationDuration: '6.5s' }} cx="64" cy="60" rx="6" ry="7" fill="#ffb02e" />
        <ellipse className="shop-lava" style={{ animationDelay: '-4s', animationDuration: '7.5s' }} cx="54" cy="76" rx="5" ry="5" fill="#ff5d6c" />
      </g>
      <path d="M53 34 L48 78" stroke="#fff" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
      <path d="M42 82 L78 82 L84 106 L36 106 Z" fill="#9aa3b5" />
      <path d="M42 82 L78 82 L79 88 L41 88 Z" fill="#c9ced8" />
    </g>
  )
}

export function Aquario() {
  return (
    <g>
      <ellipse cx="60" cy="108" rx="48" ry="3.5" fill="#0b1026" opacity=".14" />
      <defs>
        <linearGradient id="aq-w" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fd8ff" />
          <stop offset="1" stopColor="#2f9fd8" />
        </linearGradient>
        <clipPath id="aq-c">
          <rect x="14" y="40" width="92" height="64" rx="4" />
        </clipPath>
      </defs>
      <rect x="14" y="40" width="92" height="64" rx="4" fill="#e6f6ff" />
      <g clipPath="url(#aq-c)">
        <rect x="14" y="48" width="92" height="56" fill="url(#aq-w)" />
        <path d="M14 96 Q40 88 60 94 Q84 100 106 92 L106 104 L14 104 Z" fill="#f2d49a" />
        <path className="shop-sway" d="M30 96 Q26 82 32 72 Q36 82 32 96" fill="#2fbf71" />
        <path className="shop-sway" style={{ animationDelay: '-1s' }} d="M90 96 Q86 78 94 66 Q98 80 94 96" fill="#27ad65" />
        <g className="shop-swim">
          <path d="M44 66 Q52 58 62 66 Q52 74 44 66 Z" fill="#ff8a3d" />
          <path d="M62 66 L70 60 L70 72 Z" fill="#ff8a3d" />
          <circle cx="49" cy="65" r="1.4" fill="#23263a" />
        </g>
        <g className="shop-swim" style={{ animationDelay: '-3s', animationDirection: 'reverse' }}>
          <path d="M70 82 Q76 76 84 82 Q76 88 70 82 Z" fill="#ffd34d" />
          <path d="M70 82 L64 78 L64 86 Z" fill="#ffd34d" />
          <circle cx="80" cy="81" r="1.2" fill="#23263a" />
        </g>
        {[0, 1, 2].map((i) => (
          <circle key={i} className="shop-bubble" style={{ animationDelay: `${i * 0.7}s` }} cx={36 + i * 3} cy="90" r={1.6 + i * 0.4} fill="#fff" opacity=".8" />
        ))}
      </g>
      <rect x="14" y="40" width="92" height="64" rx="4" fill="none" stroke="#bfe6ff" strokeWidth="2" />
      <rect x="10" y="36" width="100" height="7" rx="3" fill="#3a3f4d" />
      <path d="M20 50 L20 96" stroke="#fff" strokeOpacity=".4" strokeWidth="3" strokeLinecap="round" />
    </g>
  )
}

export function Trofeu() {
  return (
    <g>
      <ellipse cx="60" cy="107" rx="24" ry="3.5" fill="#0b1026" opacity=".14" />
      <defs>
        <linearGradient id="tr-g" x1="0" x2="1">
          <stop offset="0" stopColor="#ffe27a" />
          <stop offset="1" stopColor="#f0a91c" />
        </linearGradient>
      </defs>
      <rect x="38" y="92" width="44" height="14" rx="3" fill={S.woodDark} />
      <rect x="46" y="95" width="28" height="7" rx="1.5" fill="#ffe27a" opacity=".8" />
      <path d="M54 78 L66 78 L70 92 L50 92 Z" fill="#f0a91c" />
      <path d="M30 26 Q22 26 22 38 Q22 52 40 58" fill="none" stroke="#f0a91c" strokeWidth="5" />
      <path d="M90 26 Q98 26 98 38 Q98 52 80 58" fill="none" stroke="#f0a91c" strokeWidth="5" />
      <path d="M32 18 L88 18 Q88 64 60 74 Q32 64 32 18 Z" fill="url(#tr-g)" />
      <rect x="30" y="14" width="60" height="8" rx="3" fill="#ffcf4d" />
      <path d={`M60 30 L63.5 38 L72 38.6 L65.4 44 L67.6 52.4 L60 47.6 L52.4 52.4 L54.6 44 L48 38.6 L56.5 38 Z`} fill="#fff8dc" />
      <path className="shop-glint" d="M40 24 Q40 48 50 62" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="3.4" strokeLinecap="round" />
    </g>
  )
}

export function Gato() {
  return (
    <g>
      <ellipse cx="60" cy="108" rx="44" ry="4" fill="#0b1026" opacity=".12" />
      <ellipse cx="60" cy="100" rx="46" ry="10" fill="#7c6bff" />
      <ellipse cx="60" cy="97" rx="42" ry="8" fill="#9d90ff" />
      <g className="shop-breathe" style={{ transformOrigin: '60px 96px' }}>
        <path d="M86 92 Q104 96 100 80 Q96 72 88 78" fill="none" stroke="#f08a3c" strokeWidth="7" strokeLinecap="round" />
        <ellipse cx="62" cy="80" rx="30" ry="16" fill="#ffa552" />
        <path d="M44 72 Q48 82 44 92 M58 66 Q62 78 58 94 M72 68 Q76 80 72 94" fill="none" stroke="#e0782e" strokeWidth="3" strokeLinecap="round" />
        <circle cx="36" cy="82" r="14" fill="#ffa552" />
        <path d="M26 74 L24 62 L34 70 Z M40 70 L46 60 L48 72 Z" fill="#ffa552" />
        <path d="M27 72 L26 65 L32 70 Z" fill="#ffc6d8" />
        <path d="M28 84 Q31 86 34 84 M38 84 Q41 86 44 84" fill="none" stroke="#5a3214" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M34 88 L36 90 L38 88" fill="none" stroke="#5a3214" strokeWidth="1.4" strokeLinecap="round" />
        <ellipse cx="40" cy="94" rx="6" ry="3.4" fill="#fff1e2" />
      </g>
      <g className="capi-z" fill="#7c6bff" fontFamily="Sora, sans-serif" fontWeight="800">
        <text x="20" y="54" fontSize="12">
          z
        </text>
        <text x="12" y="42" fontSize="9">
          z
        </text>
      </g>
    </g>
  )
}

export function Vinil() {
  return (
    <g>
      <ellipse cx="60" cy="108" rx="50" ry="3.5" fill="#0b1026" opacity=".14" />
      <rect x="8" y="64" width="104" height="40" rx="6" fill={S.woodDark} />
      <rect x="8" y="60" width="104" height="12" rx="5" fill={S.wood} />
      <ellipse cx="50" cy="63.5" rx="36" ry="9" fill="#0b0c10" />
      <g transform="translate(50 62) scale(1 0.25)">
        <g className="shop-spin" style={{ transformOrigin: '0px 0px' }}>
          <circle r="36" fill="#14161d" />
          <circle r="27" fill="none" stroke="#2b2f3a" strokeWidth="1.6" />
          <circle r="19" fill="none" stroke="#2b2f3a" strokeWidth="1.6" />
          <circle r="11" fill="#ff5d8f" />
          <rect x="-3" y="-11" width="6" height="7" rx="2" fill="#fff" opacity=".7" />
          <path d="M-30 -14 A33 33 0 0 1 -10 -31" fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="4" strokeLinecap="round" />
        </g>
      </g>
      <circle cx="98" cy="62" r="5" fill="#c9ced8" />
      <path d="M98 62 L80 52 L66 58" fill="none" stroke="#c9ced8" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="96" cy="86" r="4" fill="#ffd34d" />
      <circle cx="84" cy="86" r="4" fill="#2fcf9b" />
      <g className="shop-note" fill="#7c6bff">
        <ellipse cx="100" cy="36" rx="4.4" ry="3.4" transform="rotate(-20 100 36)" />
        <rect x="103" y="18" width="2" height="18" />
        <path d="M103 18 Q112 20 110 28" fill="none" stroke="#7c6bff" strokeWidth="2" />
      </g>
    </g>
  )
}

/** Notebook velho (já vem na mesa). */
function Notebook() {
  return (
    <g>
      <ellipse cx="60" cy="107" rx="50" ry="3.5" fill="#0b1026" opacity=".14" />
      <rect x="14" y="30" width="92" height="64" rx="5" fill="#8d94a5" />
      <rect x="19" y="35" width="82" height="52" rx="2" fill={S.screen} />
      <CodeLines x={25} y={41} w={70} rows={6} gap={7} />
      <rect className="shop-blink" x="46" y="78" width="2" height="5" fill={S.mint} />
      <path d="M6 94 L114 94 L108 104 L12 104 Z" fill="#a4abba" />
      <rect x="48" y="96" width="24" height="3" rx="1.5" fill="#868d9d" />
      <circle cx="94" cy="90.5" r="2.2" fill="#ffcf4d" />
      <path d="M86 38 L98 50" stroke="#fff" strokeOpacity=".12" strokeWidth="1.2" />
    </g>
  )
}

/** Copinho de café de plástico (já vem na mesa). */
function Copinho() {
  return (
    <g>
      <ellipse cx="60" cy="107" rx="12" ry="2.5" fill="#0b1026" opacity=".14" />
      <path d="M49 84 L71 84 L68 106 L52 106 Z" fill="#f4f5f8" />
      <ellipse cx="60" cy="84" rx="11" ry="2.6" fill="#6b3f22" />
      <path d="M52 90 L54 102" stroke="#dfe2e8" strokeWidth="2" strokeLinecap="round" />
      <path className="shop-steam" d="M58 80 Q55 74 58 69 Q61 64 58 59" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".75" />
    </g>
  )
}

/** Cadeira de plástico (já vem). */
function CadeiraPlastico() {
  return (
    <g>
      <ellipse cx="60" cy="110" rx="34" ry="4" fill="#0b1026" opacity=".12" />
      <path d="M34 38 Q60 30 86 38 L84 72 L36 72 Z" fill="#f4f5f8" />
      {[44, 54, 64, 74].map((x) => (
        <rect key={x} x={x} y="44" width="4" height="20" rx="2" fill="#dfe2e8" />
      ))}
      <path d="M28 70 L92 70 L90 80 L30 80 Z" fill="#e9ebf0" />
      <path d="M32 80 L28 108 M88 80 L92 108 M44 80 L42 106 M76 80 L78 106" stroke="#dfe2e8" strokeWidth="5" strokeLinecap="round" />
    </g>
  )
}

/* ---------------- Consumíveis ---------------- */

export function CafeArt() {
  return (
    <g>
      <ellipse cx="60" cy="104" rx="30" ry="5" fill="#0b1026" opacity=".12" />
      <ellipse cx="60" cy="100" rx="32" ry="7" fill="#e8ebf2" />
      <path d="M38 52 L82 52 L78 94 Q60 102 42 94 Z" fill="#ff8a5c" />
      <path d="M82 60 Q98 60 96 74 Q94 86 79 86" fill="none" stroke="#ff8a5c" strokeWidth="6" />
      <ellipse cx="60" cy="52" rx="22" ry="5" fill="#6b3f22" />
      <path d="M46 60 L48 88" stroke="#fff" strokeOpacity=".35" strokeWidth="4" strokeLinecap="round" />
      <path d="M50 70 Q60 76 70 70" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".8" />
      {[50, 60, 70].map((x, i) => (
        <path key={x} className="shop-steam" style={{ animationDelay: `${i * 0.5}s` }} d={`M${x} 44 Q${x - 4} 36 ${x} 28 Q${x + 4} 20 ${x} 12`} fill="none" stroke="#c9cede" strokeWidth="3" strokeLinecap="round" />
      ))}
    </g>
  )
}

export function TrocaArt() {
  return (
    <g>
      <g transform="rotate(-8 46 60)">
        <rect x="18" y="26" width="50" height="64" rx="7" fill="#dfe3ec" />
        <rect x="26" y="36" width="30" height="4" rx="2" fill="#aab2c5" />
        <rect x="26" y="46" width="22" height="3" rx="1.5" fill="#c5cbd8" />
        <rect x="26" y="54" width="26" height="3" rx="1.5" fill="#c5cbd8" />
      </g>
      <g transform="rotate(7 74 62)">
        <rect x="52" y="30" width="50" height="64" rx="7" fill="#fff" />
        <rect x="52" y="30" width="50" height="12" rx="6" fill="#2fcf9b" />
        <rect x="60" y="50" width="30" height="4" rx="2" fill="#23263a" opacity=".7" />
        <rect x="60" y="60" width="24" height="3" rx="1.5" fill="#aab2c5" />
        <rect x="60" y="68" width="28" height="3" rx="1.5" fill="#aab2c5" />
      </g>
      <path d="M30 18 Q60 0 92 18" fill="none" stroke="#3e63f2" strokeWidth="5" strokeLinecap="round" />
      <path d="M86 8 L94 19 L81 22" fill="none" stroke="#3e63f2" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M90 106 Q60 120 28 104" fill="none" stroke="#ff8a5c" strokeWidth="5" strokeLinecap="round" />
      <path d="M33 114 L26 103 L38 99" fill="none" stroke="#ff8a5c" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  )
}

export function FolgaArt() {
  return (
    <g>
      <rect x="20" y="20" width="80" height="84" rx="10" fill="#fff" />
      <path d="M20 30 Q20 20 30 20 L90 20 Q100 20 100 30 L100 40 L20 40 Z" fill="#ff5d6c" />
      {[38, 60, 82].map((x) => (
        <rect key={x} x={x - 3} y="13" width="6" height="14" rx="3" fill="#3a3f4d" />
      ))}
      <circle cx="60" cy="70" r="14" fill="#ffd34d" />
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x="58.5" y="46" width="3" height="7" rx="1.5" fill="#ffb648" transform={`rotate(${i * 45} 60 70)`} />
      ))}
      <path d="M50 92 Q60 86 70 92" fill="none" stroke="#2fcf9b" strokeWidth="3" strokeLinecap="round" />
    </g>
  )
}

/* ---------------- Casas ---------------- */

export function HouseArt({ level }: { level: number }) {
  const win = (x: number, y: number, w = 8, h = 9, lit = true) => <rect x={x} y={y} width={w} height={h} rx="1.5" fill={lit ? '#ffe08a' : '#9fb3d9'} />
  return (
    <svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id={`hs-sky-${level}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={level === 3 ? '#ff9a7a' : '#bfe0ff'} />
          <stop offset="1" stopColor={level === 3 ? '#ffd9a0' : '#eaf5ff'} />
        </linearGradient>
      </defs>
      <rect width="160" height="120" fill={`url(#hs-sky-${level})`} />
      <circle cx="132" cy="24" r="10" fill="#fff6c9" opacity=".9" />
      <rect y="100" width="160" height="20" fill={level === 4 ? '#7fd38f' : '#c9d2e0'} />
      {level === 0 && (
        <g>
          <path d="M36 64 L80 30 L124 64 Z" fill="#e0614a" />
          <rect x="44" y="62" width="72" height="40" fill="#f6e3c8" />
          <rect x="72" y="76" width="16" height="26" rx="2" fill="#a86b3c" />
          {win(52, 72, 12, 12)}
          {win(96, 72, 12, 12, false)}
          <rect x="100" y="36" width="8" height="16" fill="#b8503c" />
        </g>
      )}
      {level === 1 && (
        <g>
          <rect x="24" y="44" width="34" height="58" fill="#c8cfdc" />
          <rect x="102" y="38" width="36" height="64" fill="#c8cfdc" />
          <rect x="58" y="30" width="44" height="72" fill="#f0b98a" />
          <rect x="56" y="26" width="48" height="6" rx="2" fill="#d99a68" />
          {[40, 56, 72].map((y) => (
            <g key={y}>
              {win(64, y, 10, 10, y !== 56)}
              {win(86, y, 10, 10, y === 56)}
            </g>
          ))}
          <rect x="74" y="88" width="12" height="14" rx="1.5" fill="#8a5530" />
        </g>
      )}
      {level === 2 && (
        <g>
          <rect x="16" y="58" width="30" height="44" fill="#c8cfdc" />
          <rect x="116" y="50" width="30" height="52" fill="#c8cfdc" />
          <rect x="46" y="18" width="70" height="84" rx="3" fill="#7d8fd8" />
          <rect x="46" y="18" width="70" height="8" rx="3" fill="#6577c4" />
          {[32, 46, 60, 74].map((y) =>
            [54, 70, 86, 100].map((x) => <g key={`${x}${y}`}>{win(x, y, 8, 9, (x + y) % 3 !== 0)}</g>),
          )}
          <rect x="72" y="88" width="18" height="14" rx="2" fill="#3a3f4d" />
        </g>
      )}
      {level === 3 && (
        <g>
          <rect x="12" y="62" width="26" height="40" fill="#c99a8e" opacity=".7" />
          <rect x="124" y="56" width="26" height="46" fill="#c99a8e" opacity=".7" />
          <rect x="48" y="8" width="66" height="94" rx="3" fill="#f4efe9" />
          {[20, 40, 60, 80].map((y) => (
            <g key={y}>
              <rect x="52" y={y} width="58" height="12" rx="1.5" fill="#9fd8ff" opacity=".8" />
              <rect x="44" y={y + 11} width="74" height="4" rx="2" fill="#ffffff" />
              <path d={`M46 ${y + 11} L46 ${y + 6} M116 ${y + 11} L116 ${y + 6}`} stroke="#c9cede" strokeWidth="1.5" />
              {y === 40 && <circle cx="104" cy={y + 6} r="4" fill="#2fbf71" />}
            </g>
          ))}
        </g>
      )}
      {level === 4 && (
        <g>
          <circle cx="28" cy="70" r="16" fill="#2fbf71" />
          <circle cx="38" cy="78" r="12" fill="#27ad65" />
          <rect x="26" y="82" width="5" height="20" fill="#8a5530" />
          <path d="M50 60 L96 26 L142 60 Z" fill="#3e63f2" />
          <rect x="58" y="58" width="76" height="44" fill="#fff8ee" />
          <rect x="88" y="76" width="16" height="26" rx="2" fill="#a86b3c" />
          {win(66, 68, 14, 12)}
          {win(112, 68, 14, 12)}
          {[8, 18, 28, 38, 140, 150].map((x) => (
            <rect key={x} x={x} y="92" width="5" height="12" rx="2" fill="#fff" />
          ))}
          <rect x="4" y="96" width="44" height="3" fill="#fff" />
          <rect x="136" y="96" width="24" height="3" fill="#fff" />
          {[64, 76, 118, 128].map((x, i) => (
            <circle key={x} cx={x} cy="104" r="3" fill={i % 2 ? '#ff7ab2' : '#ffd34d'} />
          ))}
        </g>
      )}
    </svg>
  )
}

/* ---------------- Vista da janela (muda com a casa) ---------------- */

function WindowView({ level }: { level: number }) {
  const sunset = level === 3
  return (
    <g>
      <defs>
        <linearGradient id={`win-sky-${level}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sunset ? '#6b5bd6' : '#7cc0ff'} />
          <stop offset="1" stopColor={sunset ? '#ffb27a' : '#d9efff'} />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="150" height="160" fill={`url(#win-sky-${level})`} />
      <circle cx={sunset ? 100 : 116} cy={sunset ? 108 : 30} r={sunset ? 18 : 12} fill={sunset ? '#ffd27a' : '#fff6c9'} />
      <g className="shop-drift">
        <ellipse cx="40" cy="34" rx="18" ry="6" fill="#fff" opacity=".85" />
        <ellipse cx="52" cy="30" rx="12" ry="7" fill="#fff" opacity=".85" />
      </g>
      {level === 0 && (
        <g>
          <path d="M-10 110 L40 74 L90 110 Z" fill="#d1604a" />
          <rect x="0" y="108" width="80" height="60" fill="#f1dcc0" />
          <rect x="28" y="118" width="18" height="16" fill="#ffe08a" />
          <path d="M70 120 L130 80 L170 110 L170 170 L70 170 Z" fill="#c9cfdb" />
          <path d="M84 96 Q110 108 150 94" fill="none" stroke="#fff" strokeWidth="1.4" />
          <rect x="96" y="100" width="10" height="13" rx="1" fill="#ff7ab2" />
          <rect x="114" y="101" width="12" height="11" rx="1" fill="#5b7cff" />
        </g>
      )}
      {level === 1 && (
        <g>
          <rect x="0" y="60" width="70" height="110" fill="#c78a6b" />
          {[72, 96, 120].map((y) => (
            <g key={y}>
              <rect x="10" y={y} width="14" height="16" rx="1.5" fill={y === 96 ? '#ffe08a' : '#9fb3d9'} />
              <rect x="40" y={y} width="14" height="16" rx="1.5" fill="#9fb3d9" />
            </g>
          ))}
          <rect x="96" y="70" width="4" height="90" fill="#3a3f4d" />
          <path d="M98 72 Q112 66 120 74" fill="none" stroke="#3a3f4d" strokeWidth="4" />
          <ellipse cx="120" cy="77" rx="6" ry="3.5" fill="#ffe08a" />
          <rect x="70" y="140" width="80" height="20" fill="#8e97a8" />
        </g>
      )}
      {(level === 2 || level === 3) && (
        <g>
          {[
            [0, 92, 26],
            [24, 70, 22],
            [44, 100, 18],
            [62, 58, 26],
            [86, 84, 20],
            [104, 66, 24],
            [126, 96, 30],
          ].map(([x, y, w], i) => (
            <g key={i}>
              <rect x={x} y={(level === 3 ? 30 : 0) + y} width={w} height="170" fill={sunset ? (i % 2 ? '#4b3f8a' : '#5a4b9c') : i % 2 ? '#7d8fd8' : '#90a0e0'} />
              {[0, 1, 2, 3].map((k) => (
                <rect key={k} x={x + 4} y={(level === 3 ? 30 : 0) + y + 8 + k * 12} width={w - 8} height="3" rx="1" fill={(i + k) % 3 ? '#ffe08a' : '#fff'} opacity={sunset ? 0.9 : 0.6} />
              ))}
            </g>
          ))}
          {sunset && <path d="M28 40 q4 -4 8 0 q4 -4 8 0 M56 28 q3 -3 6 0 q3 -3 6 0" fill="none" stroke="#3b2a6e" strokeWidth="1.6" strokeLinecap="round" />}
        </g>
      )}
      {level === 4 && (
        <g>
          <path d="M0 110 Q50 84 100 104 Q130 112 160 98 L160 170 L0 170 Z" fill="#8fdc9c" />
          <path d="M0 128 Q60 108 160 124 L160 170 L0 170 Z" fill="#6fcf83" />
          <circle cx="36" cy="92" r="16" fill="#2fbf71" />
          <rect x="34" y="100" width="4" height="22" fill="#8a5530" />
          <circle cx="112" cy="96" r="12" fill="#27ad65" />
          <rect x="110" y="102" width="4" height="18" fill="#8a5530" />
          {[8, 24, 40, 56, 72, 88, 104, 120, 136].map((x) => (
            <rect key={x} x={x} y="134" width="6" height="18" rx="2" fill="#fff" />
          ))}
          <rect x="0" y="140" width="150" height="4" fill="#fff" />
        </g>
      )}
    </g>
  )
}

/* ---------------- Cena da mesa ---------------- */

const WALL = ['#ece6f7', '#e6edf7', '#e8f2ec', '#f6ece2', '#eef1f8']
const CURTAIN = ['#b9a3e8', '#8fb4ec', '#7fd3a8', '#ff9a7a', '#9fb0f5']

/** Item da caixa 120×120 colocado na cena (pé em y=108 → `bottom`). */
const Place = ({ x, bottom, w, children }: { x: number; bottom: number; w: number; children: ReactNode }) => {
  const k = w / 120
  return <g transform={`translate(${x} ${bottom - 108 * k}) scale(${k})`}>{children}</g>
}

/** Sala com a mesa, a janela da casa e os itens comprados. Mendi entra por cima (HTML). */
export function DeskScene({ items, home, mendi, plant = 1, promos = [] }: { items: Set<string>; home: number; mendi: ReactNode; plant?: number; promos?: { role: string; track: 'codigo' | 'banco' }[] }) {
  const has = (id: string) => items.has(id)
  const DESK = 262
  return (
    <div className="relative w-full overflow-hidden" style={{ aspectRatio: '800 / 440' }}>
      <svg viewBox="0 0 800 440" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id="dk-wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={WALL[home] ?? WALL[0]} />
            <stop offset="1" stopColor="#ffffff" />
          </linearGradient>
          <linearGradient id="dk-floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d9a675" />
            <stop offset="1" stopColor="#c48e5d" />
          </linearGradient>
          <linearGradient id="dk-top" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={S.woodLight} />
            <stop offset="1" stopColor={S.wood} />
          </linearGradient>
          <clipPath id="dk-win">
            <rect x="0" y="0" width="150" height="160" rx="4" />
          </clipPath>
          <radialGradient id="dk-lamp" cx=".5" cy=".5" r=".5">
            <stop offset="0" stopColor="#fff3c4" stopOpacity=".55" />
            <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="800" height="330" fill="url(#dk-wall)" />
        <rect y="318" width="800" height="12" fill="#ffffff" />
        <rect y="330" width="800" height="110" fill="url(#dk-floor)" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <path key={i} d={`M${i * 110 - 20} 330 L${i * 110 - 60} 440`} stroke="#b57f50" strokeWidth="2" opacity=".5" />
        ))}
        <path d="M0 368 L800 368 M0 404 L800 404" stroke="#b57f50" strokeWidth="1.5" opacity=".35" />

        {/* janela */}
        <g transform="translate(42 44)">
          <rect x="-10" y="-10" width="170" height="180" rx="10" fill="#fff" />
          <g clipPath="url(#dk-win)">
            <WindowView level={home} />
          </g>
          <rect x="72" y="0" width="6" height="160" fill="#fff" />
          <rect x="0" y="76" width="150" height="6" fill="#fff" />
          <rect x="-16" y="166" width="182" height="10" rx="4" fill="#f1f3f8" />
          <path d={`M-18 -18 Q8 60 -6 178 L-30 178 Q-26 60 -30 -18 Z`} fill={CURTAIN[home] ?? CURTAIN[0]} opacity=".9" />
          <path d={`M168 -18 Q142 60 156 178 L180 178 Q176 60 180 -18 Z`} fill={CURTAIN[home] ?? CURTAIN[0]} opacity=".9" />
          <rect x="-36" y="-24" width="222" height="7" rx="3.5" fill="#8a93a8" />
        </g>

        {has('pisca') && <PiscaWall />}
        {has('bandeirinhas') && !has('pisca') && <BandeirinhasWall />}
        {/* peitoril: bichinhos e a planta da sequência */}
        {has('hamster') && (
          <Place x={22} bottom={212} w={62}>
            <Hamster />
          </Place>
        )}
        {has('beta') && (
          <Place x={has('hamster') ? 80 : 40} bottom={212} w={56}>
            <Beta />
          </Place>
        )}
        {has('planta-viva') && (
          <Place x={146} bottom={212} w={62}>
            <PlantaViva stage={plant} />
          </Place>
        )}

        {/* parede */}
        {has('mural') && (
          <Place x={331} bottom={172} w={88}>
            <Mural promos={promos} />
          </Place>
        )}
        {has('papagaio') && (
          <g>
            <line x1="583" y1="0" x2="583" y2="98" stroke="#8a93a8" strokeWidth="1.6" strokeDasharray="3 2" />
            <Place x={548} bottom={161} w={70}>
              <Papagaio />
            </Place>
          </g>
        )}
        {has('poster') && (
          <Place x={232} bottom={176} w={96}>
            <Poster />
          </Place>
        )}
        {has('quadro') && (
          <Place x={420} bottom={170} w={130}>
            <Quadro />
          </Place>
        )}

        {/* prateleira (exclusivos) */}
        {(has('trofeu') || has('globo') || has('lava')) && (
          <g>
            <rect x="612" y="150" width="172" height="9" rx="3" fill={S.woodDark} />
            <rect x="612" y="148" width="172" height="5" rx="2.5" fill={S.woodLight} />
            <path d="M630 159 L640 172 M766 159 L756 172" stroke={S.woodDark} strokeWidth="5" strokeLinecap="round" />
          </g>
        )}
        {has('trofeu') && (
          <Place x={616} bottom={149} w={66}>
            <Trofeu />
          </Place>
        )}
        {has('globo') && (
          <Place x={672} bottom={149} w={66}>
            <Globo />
          </Place>
        )}
        {has('lava') && (
          <Place x={728} bottom={149} w={58}>
            <Lava />
          </Place>
        )}

        {/* rack no chão (aquário e toca-discos) */}
        {(has('aquario') || has('vinil')) && (
          <g>
            <ellipse cx="100" cy="414" rx="82" ry="6" fill="#0b1026" opacity=".1" />
            <rect x="22" y="352" width="156" height="58" rx="5" fill={S.wood} />
            <rect x="22" y="348" width="156" height="8" rx="3" fill={S.woodLight} />
            <rect x="30" y="362" width="66" height="40" rx="3" fill={S.woodLight} />
            <rect x="104" y="362" width="66" height="40" rx="3" fill={S.woodLight} />
            <rect x="86" y="378" width="6" height="10" rx="3" fill={S.woodDark} />
            <rect x="108" y="378" width="6" height="10" rx="3" fill={S.woodDark} />
          </g>
        )}
        {has('aquario') && (
          <Place x={18} bottom={350} w={86}>
            <Aquario />
          </Place>
        )}
        {has('vinil') && (
          <Place x={has('aquario') ? 96 : 52} bottom={350} w={86}>
            <Vinil />
          </Place>
        )}

        {has('mascara') && (
          <Place x={640} bottom={100} w={64}>
            <Mascara hang />
          </Place>
        )}
        {has('ovo-pascoa') && (
          <Place x={312} bottom={434} w={54}>
            <OvoPascoa />
          </Place>
        )}
        {has('mochila') && (
          <Place x={462} bottom={432} w={70}>
            <Mochila />
          </Place>
        )}
        {has('arvore') && (
          <Place x={132} bottom={426} w={116}>
            <Arvore />
          </Place>
        )}
        {has('led') && (
          <g className="led-hue">
            <radialGradient id="led-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#ff4fd8" stopOpacity=".22" />
              <stop offset=".6" stopColor="#ff4fd8" stopOpacity=".08" />
              <stop offset="1" stopColor="#ff4fd8" stopOpacity="0" />
            </radialGradient>
            <ellipse cx="390" cy={DESK + 10} rx="300" ry="90" fill="url(#led-glow)" />
          </g>
        )}

        {/* luz da luminária na mesa */}
        {has('luminaria') && <ellipse cx="282" cy={DESK + 2} rx="80" ry="14" fill="url(#dk-lamp)" />}

        {/* mesa */}
        <ellipse cx="390" cy="408" rx="230" ry="10" fill="#0b1026" opacity=".08" />
        <rect x="196" y={DESK + 14} width="14" height="128" rx="3" fill={S.woodDark} />
        <rect x="468" y={DESK + 14} width="116" height="128" rx="5" fill={S.wood} />
        <rect x="476" y={DESK + 24} width="100" height="50" rx="4" fill={S.woodLight} />
        <rect x="476" y={DESK + 82} width="100" height="50" rx="4" fill={S.woodLight} />
        <rect x="514" y={DESK + 46} width="24" height="5" rx="2.5" fill={S.woodDark} />
        <rect x="514" y={DESK + 104} width="24" height="5" rx="2.5" fill={S.woodDark} />
        <rect x="182" y={DESK} width="414" height="18" rx="5" fill="url(#dk-top)" />
        <rect x="182" y={DESK + 14} width="414" height="5" rx="2" fill={S.woodDark} opacity=".6" />
        {has('led') && <rect className="led-hue" x="188" y={DESK + 18} width="402" height="4" rx="2" fill="#ff4fd8" />}

        {/* em cima da mesa */}
        {has('luminaria') && (
          <Place x={182} bottom={DESK + 1} w={96}>
            <Luminaria />
          </Place>
        )}
        <Place x={has('luminaria') ? 262 : 228} bottom={DESK + 2} w={128}>
          <Notebook />
        </Place>
        {has('monitor') && (
          <Place x={384} bottom={DESK + 2} w={136}>
            <Monitor />
          </Place>
        )}
        {has('teclado') && (
          <Place x={has('monitor') ? 402 : 368} bottom={DESK + 6} w={96}>
            <Teclado />
          </Place>
        )}
        {has('cafeteira') && (
          <Place x={500} bottom={DESK + 2} w={76}>
            <Cafeteira />
          </Place>
        )}
        {has('caneca') ? (
          <Place x={has('cafeteira') ? 460 : has('monitor') ? 512 : 410} bottom={DESK + 3} w={46}>
            <Caneca />
          </Place>
        ) : (
          !has('cafeteira') && (
            <Place x={has('monitor') ? 512 : 410} bottom={DESK + 2} w={56}>
              <Copinho />
            </Place>
          )
        )}
        {has('planta') && (
          <Place x={548} bottom={DESK + 2} w={74}>
            <Planta />
          </Place>
        )}

        {/* gato dormindo embaixo da mesa */}
        {has('gato') && (
          <Place x={250} bottom={412} w={112}>
            <Gato />
          </Place>
        )}

        {has('cachorro') && (
          <Place x={388} bottom={436} w={124}>
            <Cachorro />
          </Place>
        )}
        {has('abobora') && (
          <Place x={540} bottom={434} w={58}>
            <Abobora />
          </Place>
        )}

        {/* tapete e cadeira */}
        <ellipse cx="690" cy="412" rx="98" ry="16" fill="#3e63f2" opacity=".18" />
        <ellipse cx="690" cy="412" rx="76" ry="11" fill="#3e63f2" opacity=".14" />
        {has('cadeira') ? (
          <Place x={606} bottom={418} w={168}>
            <Cadeira />
          </Place>
        ) : (
          <Place x={618} bottom={414} w={144}>
            <CadeiraPlastico />
          </Place>
        )}
      </svg>
      {/* Mendi sentada na cadeira */}
      <div className="absolute" style={{ left: '76.2%', top: has('cadeira') ? '46%' : '47.5%', width: '20%' }}>
        {mendi}
      </div>
    </div>
  )
}

/** Miniatura de um item da mesa (cartão da loja). */
export function DeskItemArt({ id, plant = 3, promos }: { id: string; plant?: number; promos?: { role: string; track: 'codigo' | 'banco' }[] }) {
  const map: Record<string, ReactNode> = {
    caneca: <Caneca />,
    'planta-viva': <PlantaViva stage={plant} />,
    mural: <Mural promos={promos ?? [{ role: 'Júnior', track: 'codigo' }, { role: 'Júnior', track: 'banco' }, { role: 'Pleno', track: 'codigo' }]} />,
    led: <LedArt />,
    beta: <Beta />,
    hamster: <Hamster />,
    papagaio: <Papagaio />,
    cachorro: <Cachorro />,
    pisca: <PiscaArt />,
    arvore: <Arvore />,
    bandeirinhas: <BandeirinhasArt />,
    abobora: <Abobora />, mascara: <Mascara />, 'ovo-pascoa': <OvoPascoa />, mochila: <Mochila />, planta: <Planta />, poster: <Poster />, quadro: <Quadro />, luminaria: <Luminaria />, teclado: <Teclado />, cafeteira: <Cafeteira />, monitor: <Monitor />, cadeira: <Cadeira />, cafe: <CafeArt />, troca: <TrocaArt />, folga: <FolgaArt />, globo: <Globo />, lava: <Lava />, aquario: <Aquario />, trofeu: <Trofeu />, gato: <Gato />, vinil: <Vinil /> }
  return (
    <svg viewBox="0 0 120 120" className="h-full w-full" aria-hidden="true">
      {map[id]}
    </svg>
  )
}

/** Moeda (saldo no topo). */
export function Coin({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id="coin-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe27a" />
          <stop offset="1" stopColor="#f0a91c" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="21.5" r="17" fill="#d48a0f" />
      <circle cx="20" cy="19.5" r="17" fill="url(#coin-g)" />
      <circle cx="20" cy="19.5" r="12.5" fill="none" stroke="#fff3c4" strokeWidth="2" opacity=".8" />
      <path d="M23.5 14.5 Q20 12.5 17 14 Q14.5 15.6 16.8 17.8 Q18 18.8 21 19.6 Q25.4 21 23.6 24 Q21.6 26.6 16.2 24.6 M20 11.5 L20 27.5" fill="none" stroke="#b56d06" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M10 13 Q13 8.5 18 7.5" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".7" />
    </svg>
  )
}
