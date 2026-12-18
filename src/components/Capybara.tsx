import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
/**
 * Mendi, a coruja-buraqueira mascote do Mendonça.
 * Um único desenho com corpo base + expressões + acessórios, em várias poses.
 * (O componente segue se chamando Capybara para não mexer no resto do site.)
 */
export type CapiPose =
  | 'acenando' // boas-vindas
  | 'estudando' // óculos e livro
  | 'comemorando' // chapéu de festa e confete
  | 'pensando' // pergunta
  | 'dormindo' // noite
  | 'relaxando' // laranja na cabeça
  | 'focado' // fones de ouvido
  | 'formado' // subiu de nível
  | 'chorando' // foi mal no desafio

export const CAPI_POSES: CapiPose[] = ['acenando', 'estudando', 'comemorando', 'pensando', 'dormindo', 'relaxando', 'focado', 'formado', 'chorando']

const C = {
  body: '#a7713f',
  bodyDark: '#8a5a2f',
  wing: '#7d4f28',
  belly: '#f6e6c8',
  bar: '#d2a46c',
  disc: '#f2d9ae',
  eye: '#2b1a0f',
  iris: '#ffc83d',
  irisRing: '#e09a12',
  beak: '#f6b43c',
  beakDark: '#d98a12',
  leg: '#e9b56a',
  blush: '#ff8f7e',
  brand: '#3e63f2',
}

type Eyes = 'normal' | 'feliz' | 'fechado' | 'cima' | 'determinado' | 'piscando' | 'triste'
type Mouth = 'sorriso' | 'aberta' | 'reta' | 'o' | 'triste'

const POSE: Record<CapiPose, { eyes: Eyes; mouth: Mouth }> = {
  acenando: { eyes: 'feliz', mouth: 'aberta' },
  estudando: { eyes: 'normal', mouth: 'sorriso' },
  comemorando: { eyes: 'feliz', mouth: 'aberta' },
  pensando: { eyes: 'cima', mouth: 'o' },
  dormindo: { eyes: 'fechado', mouth: 'reta' },
  relaxando: { eyes: 'fechado', mouth: 'sorriso' },
  focado: { eyes: 'determinado', mouth: 'reta' },
  formado: { eyes: 'piscando', mouth: 'sorriso' },
  chorando: { eyes: 'triste', mouth: 'triste' },
}


/* ---------- Roupa comprada na loja (vale para todas as Mendis do site) ---------- */
export type Outfit = Partial<Record<'chapeu' | 'oculos' | 'pescoco' | 'roupa', string>>
let outfitNow: Outfit = {}
const outfitSubs = new Set<() => void>()
export function setMendiOutfit(o: Outfit) {
  if (JSON.stringify(o) === JSON.stringify(outfitNow)) return
  outfitNow = o
  outfitSubs.forEach((f) => f())
}
const useOutfit = () =>
  useSyncExternalStore(
    (f) => {
      outfitSubs.add(f)
      return () => outfitSubs.delete(f)
    },
    () => outfitNow,
  )

/** Chapéus (na cabeça, acompanham a inclinação). */
const starD = (cx: number, cy: number, r: number) => {
  let d = ''
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r
    const a = (i * Math.PI) / 5 - Math.PI / 2
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)} `
  }
  return d + 'Z'
}
const heartD = (cx: number, cy: number, s: number) =>
  `M${cx} ${cy + s * 0.9} C${cx - s * 1.4} ${cy + s * 0.1} ${cx - s * 0.9} ${cy - s * 0.95} ${cx} ${cy - s * 0.35} C${cx + s * 0.9} ${cy - s * 0.95} ${cx + s * 1.4} ${cy + s * 0.1} ${cx} ${cy + s * 0.9} Z`

const FLOWERS: [number, number, string][] = [
  [48, 55, '#ff8fc0'],
  [65.6, 39, '#ffffff'],
  [84.5, 31.7, '#c9a6ff'],
  [100, 29, '#ff8fc0'],
  [115.5, 31.7, '#ffe27a'],
  [134.4, 39, '#ffffff'],
  [152, 55, '#c9a6ff'],
]

function Hat({ id }: { id: string }) {
  if (id === 'bone')
    return (
      <g>
        <path d="M44 52 Q44 12 100 10 Q156 12 156 52 Q100 40 44 52 Z" fill="#3e63f2" />
        <path d="M100 10 L100 46" stroke="#2f4fd0" strokeWidth="2" opacity=".6" />
        <path d="M70 16 Q66 30 64 46 M130 16 Q134 30 136 46" fill="none" stroke="#2f4fd0" strokeWidth="2" opacity=".5" />
        <circle cx="100" cy="11" r="4.5" fill="#2f4fd0" />
        <path d="M40 54 Q100 34 160 54 Q170 60 160 64 Q100 50 40 64 Q30 60 40 54 Z" fill="#2a47c2" />
        <path d="M87 38 L90 24 L100 34 L110 24 L113 38" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M58 30 Q70 18 88 14" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
      </g>
    )
  if (id === 'gorro')
    return (
      <g>
        <path d="M42 56 Q40 8 100 6 Q160 8 158 56 Z" fill="#ff6b6b" />
        {[60, 76, 92, 108, 124, 140].map((x) => (
          <path key={x} d={`M${x} ${x < 100 ? 14 + (100 - x) * 0.2 : 14 + (x - 100) * 0.2} Q${x + 2} 34 ${x} 50`} fill="none" stroke="#e24f55" strokeWidth="2.4" opacity=".7" />
        ))}
        <rect x="38" y="46" width="124" height="16" rx="8" fill="#e24f55" />
        {Array.from({ length: 15 }, (_, i) => (
          <rect key={i} x={45 + i * 7.8} y="49" width="3" height="10" rx="1.5" fill="#c9383f" opacity=".6" />
        ))}
        <circle cx="100" cy="2" r="11" fill="#fff4e8" />
        <circle cx="96" cy="-1" r="4" fill="#fff" />
        <path d="M58 24 Q72 12 90 10" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
      </g>
    )
  if (id === 'gorro-natal')
    return (
      <g>
        <path d="M44 54 Q44 12 98 8 Q140 8 160 34 Q170 50 176 70 Q166 60 150 52 Q156 54 156 54 Z" fill="#e24f55" />
        <path d="M98 8 Q140 8 160 34 Q170 50 176 70 Q164 50 146 40 Q130 26 98 8 Z" fill="#c9383f" />
        <path d="M60 24 Q74 14 92 12" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
        <rect x="38" y="44" width="124" height="18" rx="9" fill="#fff8f0" />
        {[50, 66, 84, 102, 120, 138, 152].map((x) => (
          <circle key={x} cx={x} cy={53 + (x % 3)} r="3.4" fill="#ece3d6" />
        ))}
        <circle className="mendi-shine" cx="176" cy="72" r="11" fill="#fff8f0" />
        <circle cx="172" cy="68" r="4" fill="#fff" />
      </g>
    )
  if (id === 'palha')
    return (
      <g>
        <ellipse cx="100" cy="50" rx="82" ry="14" fill="#e3b04b" />
        <ellipse cx="100" cy="47" rx="76" ry="10" fill="#f2c65f" />
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d={`M${30 + i * 12.5} ${44 + Math.abs(6 - i) * 0.6} l6 6`} stroke="#d39b35" strokeWidth="1.6" strokeLinecap="round" />
        ))}
        <path d="M58 46 Q58 8 100 6 Q142 8 142 46 Z" fill="#f2c65f" />
        {[18, 26, 34].map((y) => (
          <path key={y} d={`M${62 + (y - 18) * 0.2} ${y} Q100 ${y - 6} ${138 - (y - 18) * 0.2} ${y}`} fill="none" stroke="#d39b35" strokeWidth="1.6" />
        ))}
        <path d="M58 36 Q100 46 142 36 L142 45 Q100 54 58 45 Z" fill="#e24f55" />
        <rect x="112" y="16" width="14" height="12" rx="2" fill="#3e63f2" transform="rotate(12 119 22)" />
        <path d="M113 18 l12 9 M125 18 l-12 9" stroke="#fff" strokeWidth="1.2" opacity=".6" transform="rotate(12 119 22)" />
        <rect x="70" y="22" width="12" height="10" rx="2" fill="#2fcf9b" transform="rotate(-10 76 27)" />
        <path d="M66 20 Q78 10 92 9" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="3" strokeLinecap="round" />
      </g>
    )
  if (id === 'coroa')
    return (
      <g className="mendi-shine">
        <path d="M58 40 L54 2 L76 20 L100 -8 L124 20 L146 2 L142 40 Z" fill="#ffcf4d" />
        <path d="M58 40 L142 40 L141 50 Q100 56 59 50 Z" fill="#f0a91c" />
        <circle cx="54" cy="2" r="5" fill="#ffe27a" />
        <circle cx="100" cy="-8" r="6" fill="#ffe27a" />
        <circle cx="146" cy="2" r="5" fill="#ffe27a" />
        <circle cx="100" cy="30" r="6" fill="#ff5d8f" />
        <circle cx="76" cy="34" r="4" fill="#5b7cff" />
        <circle cx="124" cy="34" r="4" fill="#2fcf9b" />
        <path d="M64 36 L62 14" stroke="#fff" strokeOpacity=".55" strokeWidth="3" strokeLinecap="round" />
      </g>
    )
  if (id === 'mago')
    return (
      <g>
        <ellipse cx="100" cy="48" rx="70" ry="11" fill="#432aa8" />
        <path d="M60 47 Q78 24 90 4 Q100 -10 128 -8 Q114 -2 112 10 Q120 28 140 47 Z" fill="#5b3fd6" />
        <path d="M90 4 Q100 -10 128 -8 Q114 -2 112 10 Q104 4 90 4 Z" fill="#4a30b8" />
        <path d="M61 42 Q100 52 139 42 L141 49 Q100 60 59 49 Z" fill="#ffcf4d" />
        <path d={starD(84, 30, 5.5)} fill="#ffe27a" />
        <path d={starD(114, 20, 4)} fill="#ffe27a" />
        <path d={starD(104, 36, 3)} fill="#fff" />
        <path d="M74 18 A7 7 0 1 0 80 28 A5.5 5.5 0 1 1 74 18 Z" fill="#ffe27a" />
        <circle className="mendi-shine" cx="128" cy="-8" r="5.5" fill="#ffd34d" />
        <path d="M70 40 Q80 24 90 12" fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="3" strokeLinecap="round" />
      </g>
    )
  if (id === 'fone')
    return (
      <g>
        <path d="M34 84 Q32 14 100 12 Q168 14 166 84" fill="none" stroke="#23263a" strokeWidth="9" strokeLinecap="round" />
        <path d="M48 38 Q70 20 100 18" fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="3" strokeLinecap="round" />
        <rect x="18" y="60" width="28" height="46" rx="13" fill="#2b2f3a" />
        <rect x="154" y="60" width="28" height="46" rx="13" fill="#2b2f3a" />
        <rect className="shop-rgb" x="23" y="67" width="7" height="32" rx="3.5" fill="#ff4fd8" />
        <rect className="shop-rgb" x="170" y="67" width="7" height="32" rx="3.5" fill="#ff4fd8" />
        <path d="M30 102 Q40 124 72 120" fill="none" stroke="#23263a" strokeWidth="4.4" strokeLinecap="round" />
        <ellipse cx="76" cy="119" rx="6.5" ry="5.5" fill="#3a3f4d" />
        <circle cx="76" cy="119" r="2.4" fill="#ff4fd8" className="shop-rgb" />
      </g>
    )
  if (id === 'aureola')
    return (
      <g className="mendi-halo">
        <ellipse cx="100" cy="4" rx="37" ry="10" fill="none" stroke="#ffe27a" strokeWidth="9" opacity=".3" />
        <ellipse cx="100" cy="4" rx="34" ry="8" fill="none" stroke="#ffcf4d" strokeWidth="5" />
        <path d="M70 1 Q84 -4 100 -4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity=".75" />
      </g>
    )
  if (id === 'flores')
    return (
      <g>
        <path d="M44 60 Q60 34 100 28 Q140 34 156 60" fill="none" stroke="#2fbf71" strokeWidth="3.4" strokeLinecap="round" />
        {FLOWERS.slice(0, -1).map(([x, y], i) => (
          <ellipse key={i} cx={(x + FLOWERS[i + 1][0]) / 2} cy={(y + FLOWERS[i + 1][1]) / 2 - 3} rx="5" ry="2.6" fill="#27ad65" transform={`rotate(${-30 + i * 10} ${(x + FLOWERS[i + 1][0]) / 2} ${(y + FLOWERS[i + 1][1]) / 2 - 3})`} />
        ))}
        {FLOWERS.map(([x, y, c], i) => (
          <g key={i}>
            {[0, 72, 144, 216, 288].map((a) => (
              <circle key={a} cx={x + Math.cos((a * Math.PI) / 180 - 1.57) * 5} cy={y + Math.sin((a * Math.PI) / 180 - 1.57) * 5} r="4.6" fill={c} stroke={c === '#ffffff' ? '#f2d9e6' : 'none'} strokeWidth="1" />
            ))}
            <circle cx={x} cy={y} r="3.4" fill={c === '#ffe27a' ? '#ff9b3d' : '#ffcf4d'} />
          </g>
        ))}
      </g>
    )
  if (id === 'cartola')
    return (
      <g>
        <ellipse cx="100" cy="54" rx="62" ry="10" fill="#4b23b8" />
        <path d="M66 52 L70 8 Q100 0 130 8 L134 52 Q100 60 66 52 Z" fill="#6233d6" />
        <path d="M67 40 Q100 48 133 40 L134 50 Q100 58 66 50 Z" fill="#ffcf4d" />
        <path d="M78 14 Q80 28 78 40" fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="3" strokeLinecap="round" />
        <path d="M126 44 Q146 12 166 2 Q158 24 132 46 Z" fill="#ff5d8f" />
        <path d="M128 44 Q146 18 164 4" fill="none" stroke="#c9306a" strokeWidth="1.6" />
        <path d="M122 44 Q134 18 150 6 Q146 26 128 46 Z" fill="#2fbf71" />
        {[
          [86, 20, '#2fbf71', 20],
          [104, 14, '#ff9b3d', -30],
          [118, 26, '#2fb5d6', 45],
          [94, 32, '#ff5d8f', -10],
        ].map(([x, y, c, a]) => (
          <rect key={`${x}`} x={Number(x) - 3} y={Number(y) - 1.6} width="6" height="3.2" rx="1" fill={String(c)} transform={`rotate(${a} ${x} ${y})`} />
        ))}
      </g>
    )
  if (id === 'orelhas')
    return (
      <g>
        <g transform="rotate(-14 76 52)">
          <ellipse cx="76" cy="18" rx="14" ry="32" fill="#fbf7fb" stroke="#e8dce9" strokeWidth="2" />
          <ellipse cx="76" cy="22" rx="7" ry="22" fill="#ffc2d6" />
        </g>
        <g transform="rotate(20 124 52)">
          <ellipse cx="124" cy="18" rx="14" ry="32" fill="#fbf7fb" stroke="#e8dce9" strokeWidth="2" />
          <ellipse cx="124" cy="22" rx="7" ry="22" fill="#ffc2d6" />
        </g>
        <path d="M46 60 Q100 30 154 60" fill="none" stroke="#f490b5" strokeWidth="7" strokeLinecap="round" />
      </g>
    )
  if (id === 'capelo')
    return (
      <g>
        <path d="M64 34 L64 54 Q100 64 136 54 L136 34 Q100 46 64 34 Z" fill="#2a2f42" />
        <path d="M100 8 L170 28 L100 46 L30 28 Z" fill="#1c2030" />
        <path d="M100 8 L170 28 L100 22 L30 28 Z" fill="#fff" opacity=".08" />
        <path d="M100 27 L152 34 L154 58" fill="none" stroke="#ffcf4d" strokeWidth="2.4" strokeLinecap="round" />
        <rect x="149" y="56" width="10" height="14" rx="3" fill="#ffcf4d" />
        <circle cx="100" cy="27" r="4" fill="#ffcf4d" />
      </g>
    )
  return null
}

/** Óculos (na frente dos olhos). */
function Glasses({ id }: { id: string }) {
  if (id === 'oculos')
    return (
      <g>
        <circle cx={EX[0]} cy={EY} r="22" fill="#fff" fillOpacity=".12" stroke="#b5772c" strokeWidth="4" />
        <circle cx={EX[1]} cy={EY} r="22" fill="#fff" fillOpacity=".12" stroke="#b5772c" strokeWidth="4" />
        <path d="M95 77 Q100 72 105 77" fill="none" stroke="#b5772c" strokeWidth="4" />
        <path d="M52 74 L40 68 M148 74 L160 68" stroke="#b5772c" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M62 68 Q68 63 76 63 M114 68 Q120 63 128 63" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2.4" strokeLinecap="round" />
      </g>
    )
  if (id === 'escuros')
    return (
      <g>
        <path d="M48 66 Q48 62 54 62 L94 62 Q98 62 97 68 Q94 96 72 98 Q50 96 48 70 Z" fill="#1c2030" />
        <path d="M152 66 Q152 62 146 62 L106 62 Q102 62 103 68 Q106 96 128 98 Q150 96 152 70 Z" fill="#1c2030" />
        <path d="M96 66 Q100 62 104 66" fill="none" stroke="#1c2030" strokeWidth="4" />
        <path d="M48 66 L38 62 M152 66 L162 62" stroke="#1c2030" strokeWidth="4" strokeLinecap="round" />
        <path d="M58 70 L70 70 L60 86 Z M112 70 L124 70 L114 86 Z" fill="#fff" opacity=".22" />
        <path d="M54 66 L92 66 M108 66 L146 66" stroke="#5b7cff" strokeOpacity=".5" strokeWidth="2" strokeLinecap="round" />
      </g>
    )
  if (id === 'coracao')
    return (
      <g>
        {EX.map((x) => (
          <g key={x}>
            <path d={heartD(x, 80, 21)} fill="#ff5d8f" fillOpacity=".32" stroke="#e8336d" strokeWidth="4" strokeLinejoin="round" />
            <path d={`M${x - 14} ${72} Q${x - 10} ${66} ${x - 4} ${68}`} fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        ))}
        <path d="M96 74 Q100 70 104 74" fill="none" stroke="#e8336d" strokeWidth="4" />
        <path d="M48 72 L38 66 M152 72 L162 66" stroke="#e8336d" strokeWidth="3.4" strokeLinecap="round" />
      </g>
    )
  if (id === 'monoculo')
    return (
      <g>
        <path d="M144 96 Q160 118 150 146 Q146 158 152 170" fill="none" stroke="#d4a017" strokeWidth="2.2" strokeDasharray="2.5 2.5" strokeLinecap="round" />
        <circle cx={EX[1]} cy={EY} r="23" fill="#fff" fillOpacity=".14" stroke="#d4a017" strokeWidth="4.4" />
        <circle cx={EX[1]} cy={EY} r="23" fill="none" stroke="#ffe27a" strokeWidth="1.4" strokeDasharray="3 5" />
        <circle cx="143" cy="96" r="3" fill="#d4a017" />
        <path d="M112 70 Q118 63 126 63" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="2.4" strokeLinecap="round" />
      </g>
    )
  return null
}

/** Pescoço: cachecol ou gravata. */
function Neck({ id }: { id: string }) {
  if (id === 'cachecol')
    return (
      <g>
        <path d="M60 116 Q100 140 140 116 L142 130 Q100 154 58 130 Z" fill="#2fbf71" />
        <path d="M60 116 Q100 140 140 116" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2.4" />
        {[76, 92, 108, 124].map((x) => (
          <path key={x} d={`M${x} ${124 + Math.abs(100 - x) * -0.18 + 4} l0 12`} stroke="#ffd34d" strokeWidth="4" opacity=".9" />
        ))}
        <g className="mendi-scarf">
          <path d="M118 132 Q126 160 120 184 L138 184 Q142 158 134 128 Z" fill="#27ad65" />
          <path d="M121 150 L137 148 M122 164 L138 162" stroke="#ffd34d" strokeWidth="4" />
          {[122, 127, 132, 137].map((x) => (
            <path key={x} d={`M${x} 184 l0 6`} stroke="#27ad65" strokeWidth="2.6" strokeLinecap="round" />
          ))}
        </g>
      </g>
    )
  if (id === 'gravata')
    return (
      <g>
        <path d="M78 122 L100 132 L94 144 Z" fill="#fff" />
        <path d="M122 122 L100 132 L106 144 Z" fill="#fff" />
        <path d="M94 134 L106 134 L104 144 L96 144 Z" fill="#c9383f" />
        <path d="M96 144 L104 144 L110 176 L100 188 L90 176 Z" fill="#e24f55" />
        <path d="M93 158 L107 150 M91 170 L109 162" stroke="#ffcf4d" strokeWidth="3" />
        <path d="M97 148 L93 172" stroke="#fff" strokeOpacity=".3" strokeWidth="2" strokeLinecap="round" />
      </g>
    )
  if (id === 'borboleta')
    return (
      <g>
        <path d="M100 126 L78 114 Q70 126 78 138 Z" fill="#e24f55" />
        <path d="M100 126 L122 114 Q130 126 122 138 Z" fill="#e24f55" />
        {[
          [84, 122],
          [82, 131],
          [116, 122],
          [118, 131],
        ].map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="2" fill="#fff" opacity=".85" />
        ))}
        <rect x="94" y="119" width="12" height="14" rx="4" fill="#c9383f" />
        <path d="M80 117 Q82 116 86 118" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="2" strokeLinecap="round" />
      </g>
    )
  if (id === 'colar')
    return (
      <g>
        <path d="M62 116 Q100 150 138 116" fill="none" stroke="#f0a91c" strokeWidth="4" strokeDasharray="4 2.4" strokeLinecap="round" />
        <g className="mendi-shine">
          <circle cx="100" cy="142" r="11" fill="#f0a91c" />
          <circle cx="100" cy="140" r="11" fill="#ffcf4d" />
          <path d="M94 145 L95 135 L100 140 L105 135 L106 145" fill="none" stroke="#b56d06" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M93 134 Q96 131 100 131" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".8" />
        </g>
      </g>
    )
  return null
}

/** Asas de anjo: atrás de tudo, batendo devagar. */
function WingsBack() {
  const wing = (
    <g className="mendi-wing" style={{ transformOrigin: '68px 130px' }}>
      <path d="M70 124 Q36 92 8 98 Q-2 110 12 118 Q0 126 12 134 Q4 146 20 150 Q16 162 34 162 Q58 160 72 146 Z" fill="#ffffff" stroke="#c9d6ee" strokeWidth="2" strokeLinejoin="round" />
      <path d="M64 130 Q40 112 22 112 M62 138 Q42 130 26 134 M62 144 Q46 146 34 152" fill="none" stroke="#dfe7f6" strokeWidth="3" strokeLinecap="round" />
      <path d="M58 118 Q40 104 22 104" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  )
  return (
    <g>
      {wing}
      <g transform="translate(200 0) scale(-1 1)">{wing}</g>
    </g>
  )
}

/** Moletom: por cima do corpo (as asas ficam por fora). */
function Hoodie() {
  return (
    <g>
      <path d="M50 132 Q52 104 100 102 Q148 104 150 132 Q156 168 140 186 Q100 198 60 186 Q44 168 50 132 Z" fill="#3e63f2" />
      <path d="M66 112 Q100 134 134 112 Q128 122 100 124 Q72 122 66 112 Z" fill="#2f4fd0" />
      <path d="M90 126 L88 146 M110 126 L112 146" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="88" cy="148" r="2.6" fill="#fff" />
      <circle cx="112" cy="148" r="2.6" fill="#fff" />
      <path d="M72 162 L128 162 L132 180 Q100 186 68 180 Z" fill="#2f4fd0" />
      <path d="M93 136 L99 146 L105 136" fill="none" stroke="#fff" strokeOpacity=".0" />
      <path d="M90 150 L96 158 L102 150 L108 158" fill="none" stroke="#ffd34d" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M60 136 Q62 120 74 112" fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="4" strokeLinecap="round" />
    </g>
  )
}

/** Capa: atrás de tudo, com o fecho no pescoço. */
function CapeBack() {
  return (
    <g className="mendi-cape">
      <path d="M58 118 Q30 160 22 204 Q60 214 100 208 Q140 214 178 204 Q170 160 142 118 Q100 130 58 118 Z" fill="#e24f55" />
      <path d="M58 118 Q46 150 40 200 Q30 202 22 204 Q30 160 58 118 Z" fill="#c9383f" />
      <path d="M142 118 Q154 150 160 200 Q170 202 178 204 Q170 160 142 118 Z" fill="#c9383f" />
    </g>
  )
}

const EY = 80 // altura dos olhos
const EX = [74, 126] as const

/** Olho grande de coruja: íris amarela, pupila que segue o mouse, pálpebras para cada expressão. */
function Eye({ x, kind, side, look }: { x: number; kind: Eyes; side: 'l' | 'r'; look: [number, number] }) {
  const y = EY
  const lidLine = (d: string) => <path d={d} fill="none" stroke={C.eye} strokeWidth="4.4" strokeLinecap="round" />
  if (kind === 'feliz' || (kind === 'piscando' && side === 'l')) return lidLine(`M${x - 14} ${y + 4} Q${x} ${y - 12} ${x + 14} ${y + 4}`)
  if (kind === 'fechado') return lidLine(`M${x - 14} ${y} Q${x} ${y + 10} ${x + 14} ${y}`)
  const py = kind === 'cima' ? -5 : kind === 'triste' ? 4 : 0
  const lx = look[0] * 5
  const ly = look[1] * 4 + py
  return (
    <g>
      <g className="capi-blink">
        <circle cx={x} cy={y} r="18" fill="#fff" />
        <circle cx={x + lx * 0.4} cy={y + ly * 0.4} r="15" fill={C.iris} stroke={C.irisRing} strokeWidth="2" />
        <circle cx={x + lx} cy={y + ly} r="8.6" fill={C.eye} />
        <circle cx={x + lx + 3.4} cy={y + ly - 3.6} r="3" fill="#fff" />
        <circle cx={x + lx - 3} cy={y + ly + 3.4} r="1.3" fill="#fff" opacity=".8" />
      </g>
      {/* pálpebra de cima: brava (canto de dentro baixo) ou triste (canto de fora baixo) */}
      {(kind === 'determinado' || kind === 'triste') && <Lid x={x} y={y} low={kind === 'determinado' ? (side === 'l' ? 'r' : 'l') : side} />}
    </g>
  )
}

/** Pálpebra recortando o olho na diagonal: o lado "low" desce mais. */
function Lid({ x, y, low }: { x: number; y: number; low: 'l' | 'r' }) {
  const r = 19
  const pt = (deg: number) => [x + r * Math.cos((deg * Math.PI) / 180), y - r * Math.sin((deg * Math.PI) / 180)] as const
  const [a, b] = low === 'l' ? [pt(190), pt(32)] : [pt(148), pt(-10)]
  return (
    <g>
      <path d={`M${a[0]} ${a[1]} A${r} ${r} 0 0 1 ${b[0]} ${b[1]} Z`} fill={C.disc} />
      <path d={`M${a[0]} ${a[1]} L${b[0]} ${b[1]}`} stroke={C.eye} strokeWidth="3.4" strokeLinecap="round" />
    </g>
  )
}

/** Bico: fechado, aberto (falando/comemorando) ou em "o". */
function Beak({ kind }: { kind: Mouth }) {
  if (kind === 'aberta' || kind === 'o') {
    const big = kind === 'aberta'
    return (
      <g>
        <path d={`M100 ${big ? 116 : 112} L${big ? 92 : 94} 104 Q100 ${big ? 109 : 107} ${big ? 108 : 106} 104 Z`} fill="#b8432f" />
        <path d={`M92 104 Q100 ${big ? 120 : 114} 108 104 Q100 ${big ? 110 : 108} 92 104 Z`} fill={C.beakDark} />
        <path d="M89 95 Q100 88 111 95 L100 106 Z" fill={C.beak} />
        <path d="M94 94 Q100 91 104 93" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    )
  }
  return (
    <g>
      <path d="M89 95 Q100 88 111 95 Q106 104 100 112 Q94 104 89 95 Z" fill={C.beak} />
      <path d="M100 112 Q105 104 111 95 Q106 101 100 103 Z" fill={C.beakDark} opacity=".6" />
      <path d="M94 94 Q100 91 104 93" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="1.6" strokeLinecap="round" />
      {kind === 'triste' && <path d="M92 118 Q100 113 108 118" fill="none" stroke={C.eye} strokeWidth="2.6" strokeLinecap="round" />}
      {kind === 'sorriso' && <path d="M86 112 Q100 122 114 112" fill="none" stroke={C.bodyDark} strokeWidth="2.4" strokeLinecap="round" opacity=".55" />}
    </g>
  )
}

/** Asa com penas em degraus e pintinhas brancas (marca da buraqueira). */
/** Asas de boxe: a direita dá o jab (asa estica, luva vai junto), a esquerda fica na guarda. */
function BoxeWings() {
  const glove = (cx: number, cy: number, flip = false) => (
    <g transform={flip ? `translate(${cx * 2} 0) scale(-1 1)` : undefined}>
      <ellipse cx={cx} cy={cy} rx="17" ry="15.5" fill="url(#bx-glove)" stroke="#7f1d1d" strokeWidth="1.5" />
      <path d={`M${cx - 6} ${cy + 9} q-9 -2 -9 -10 q2 -5 8 -3`} fill="url(#bx-glove)" stroke="#7f1d1d" strokeWidth="1.5" />
      <path d={`M${cx - 6} ${cy - 9} q8 -4 14 2`} stroke="#fff" strokeOpacity=".55" strokeWidth="3" fill="none" strokeLinecap="round" />
    </g>
  )
  return (
    <>
      <defs>
        <radialGradient id="bx-glove" cx=".38" cy=".32" r=".75">
          <stop offset="0" stopColor="#ff8a8a" />
          <stop offset=".5" stopColor="#e11d2e" />
          <stop offset="1" stopColor="#8f0d17" />
        </radialGradient>
      </defs>
      {/* guarda: asa esquerda dobrada com a luva na frente do peito */}
      <g className="bx-guard">
        <path d="M58 112 Q32 132 40 160 Q48 174 66 166 Q58 154 62 142 Q60 126 64 116 Z" fill={C.wing} />
        <circle cx="46" cy="138" r="2.6" fill="#f3e6cf" opacity=".85" />
        <circle cx="48" cy="152" r="2.6" fill="#f3e6cf" opacity=".85" />
        <rect x="58" y="146" width="10" height="22" rx="3" fill="#f8fafc" transform="rotate(-20 63 157)" />
        {glove(76, 152, true)}
      </g>
      {/* jab: asa direita sai do ombro até a luva */}
      <g className="bx-arm" style={{ transformOrigin: '138px 130px' }}>
        <path d="M136 110 Q166 106 190 116 L192 142 Q166 150 142 152 Q150 140 144 132 Z" fill={C.wing} />
        <path d="M150 150 q4 6 10 4 M164 148 q4 6 10 3 M177 145 q4 5 9 2" stroke={C.wing} strokeWidth="5" strokeLinecap="round" fill="none" />
        <circle cx="160" cy="122" r="2.6" fill="#f3e6cf" opacity=".85" />
        <circle cx="174" cy="126" r="2.6" fill="#f3e6cf" opacity=".85" />
      </g>
      <g className="bx-fist">
        <rect x="184" y="115" width="10" height="28" rx="3" fill="#f8fafc" />
        {glove(206, 129)}
      </g>
    </>
  )
}

function Wing({ d, dots }: { d: string; dots: [number, number][] }) {
  return (
    <g>
      <path d={d} fill={C.wing} />
      {dots.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.6" fill="#fff" opacity=".75" />
      ))}
    </g>
  )
}
const WING_L = 'M58 112 Q30 128 34 166 Q38 182 50 180 Q46 172 50 166 Q44 160 52 154 Q48 146 56 140 Q56 124 58 112 Z'
const WING_R = 'M142 112 Q170 128 166 166 Q162 182 150 180 Q154 172 150 166 Q156 160 148 154 Q152 146 144 140 Q144 124 142 112 Z'
const DOTS_L: [number, number][] = [[46, 134], [42, 150], [50, 124]]
const DOTS_R: [number, number][] = [[154, 134], [158, 150], [150, 124]]
// ---------- Vida: olhos seguem o mouse, bocejo quando você fica parado ----------
let pointer: [number, number] | null = null
let lastMove = 0
if (typeof window !== 'undefined') {
  addEventListener(
    'pointermove',
    (e) => {
      pointer = [e.clientX, e.clientY]
      lastMove = performance.now()
    },
    { passive: true },
  )
  addEventListener('keydown', () => (lastMove = performance.now()), { passive: true })
}
// O site ignora o "reduzir movimento" do sistema: o Patrick quer tudo animado (v152).
const reduce = () => false

function useAlive(ref: React.RefObject<SVGSVGElement | null>, enabled: boolean) {
  const [look, setLook] = useState<[number, number]>([0, 0])
  const [yawn, setYawn] = useState(false)
  useEffect(() => {
    if (!enabled || reduce()) return
    let raf = 0
    let cur: [number, number] = [0, 0]
    let wander: [number, number] = [0, 0]
    let nextWander = 0
    let yawning = false
    const tick = (now: number) => {
      const el = ref.current
      if (el) {
        const r = el.getBoundingClientRect()
        let target: [number, number]
        if (pointer && now - lastMove < 6000 && r.width) {
          const cx = r.left + r.width / 2
          const cy = r.top + r.height * 0.4
          const dx = pointer[0] - cx
          const dy = pointer[1] - cy
          const d = Math.hypot(dx, dy) || 1
          const m = Math.min(1, d / 220)
          target = [(dx / d) * m, (dy / d) * m]
        } else {
          if (now > nextWander) {
            nextWander = now + 1500 + Math.random() * 3000
            wander = Math.random() < 0.35 ? [0, 0] : [(Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.2]
          }
          target = wander
        }
        cur = [cur[0] + (target[0] - cur[0]) * 0.075, cur[1] + (target[1] - cur[1]) * 0.075]
        setLook((old) => (Math.abs(old[0] - cur[0]) + Math.abs(old[1] - cur[1]) > 0.004 ? [cur[0], cur[1]] : old))
        // bocejo: parado há mais de 40 s (uma vez a cada 40 s)
        const idle = now - lastMove > 40000 && lastMove > 0
        if (idle && !yawning && Math.random() < 0.004) {
          yawning = true
          setYawn(true)
          window.setTimeout(() => {
            yawning = false
            setYawn(false)
          }, 1800)
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [enabled, ref])
  return { look, yawn }
}


export function Capybara({ pose = 'acenando', size = 120, className = '', alive = true, outfit, boxe = false }: { pose?: CapiPose; size?: number; className?: string; alive?: boolean; outfit?: Outfit; boxe?: boolean }) {
  const p = POSE[pose]
  const global = useOutfit()
  const wear = outfit ?? global
  const hat = wear.chapeu && !['comemorando', 'dormindo', 'formado', 'focado'].includes(pose) ? wear.chapeu : undefined
  const glasses = wear.oculos && pose !== 'estudando' ? wear.oculos : undefined
  const holdsBook = pose === 'estudando'
  const waving = pose === 'acenando' || pose === 'comemorando' || pose === 'formado'
  const chin = pose === 'pensando'
  const ref = useRef<SVGSVGElement>(null)
  const { look, yawn } = useAlive(ref, alive && pose !== 'dormindo')
  const eyes: Eyes = yawn ? 'fechado' : p.eyes
  const mouth: Mouth = yawn ? 'aberta' : p.mouth

  return (
    <svg ref={ref} width={size} height={size * 1.08} viewBox="0 -14 200 230" className={`capi capi-alive ${className}`} style={boxe ? { overflow: 'visible' } : undefined} role="img" aria-label={`Mendi, a coruja, ${pose}`}>
      <defs>
        <linearGradient id="capi-hat" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff5d8f" />
          <stop offset="1" stopColor="#ffb648" />
        </linearGradient>
        <radialGradient id="owl-shine" cx=".35" cy=".22" r=".65">
          <stop offset="0" stopColor="#fff" stopOpacity=".3" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="owl-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b47c47" />
          <stop offset="1" stopColor="#94602f" />
        </linearGradient>
      </defs>

      {/* sombra */}
      <ellipse cx="100" cy="206" rx="58" ry="7" fill="#0b1026" opacity=".09" />

      {/* extras atrás do corpo */}
      {pose === 'pensando' && (
        <g className="capi-float">
          <circle cx="172" cy="22" r="22" fill="#fff" stroke="#e3e6ee" strokeWidth="2" />
          <circle cx="154" cy="50" r="6" fill="#fff" stroke="#e3e6ee" strokeWidth="2" />
          <circle cx="146" cy="62" r="3.5" fill="#fff" stroke="#e3e6ee" strokeWidth="2" />
          <text x="172" y="32" textAnchor="middle" fontSize="28" fontWeight="800" fill={C.brand} fontFamily="Sora, sans-serif">
            ?
          </text>
        </g>
      )}
      {pose === 'comemorando' && (
        <g className="capi-confetti">
          <rect x="18" y="40" width="8" height="4" rx="1" fill="#ffb648" transform="rotate(30 22 42)" />
          <rect x="174" y="58" width="8" height="4" rx="1" fill="#2fd89a" transform="rotate(-20 178 60)" />
          <rect x="20" y="104" width="7" height="4" rx="1" fill="#5b7cff" transform="rotate(60 23 106)" />
          <rect x="180" y="112" width="7" height="4" rx="1" fill="#ff5d8f" transform="rotate(15 183 114)" />
          <circle cx="40" cy="14" r="3" fill="#ff5d8f" />
          <circle cx="160" cy="6" r="3" fill="#ffb648" />
          <circle cx="188" cy="84" r="2.5" fill="#5b7cff" />
          <circle cx="12" cy="72" r="2.5" fill="#2fd89a" />
        </g>
      )}
      {pose === 'relaxando' && (
        <g className="capi-z" fill="#8b5cf6">
          <path d="M162 40 v-18 l10 -3 v16" fill="none" stroke="#8b5cf6" strokeWidth="2.6" strokeLinecap="round" />
          <ellipse cx="159" cy="40" rx="4.4" ry="3.4" />
          <ellipse cx="169" cy="35" rx="4.4" ry="3.4" />
        </g>
      )}

      <g className="capi-bob">
        <g className="owl-sway">
        {wear.roupa === 'capa' && <CapeBack />}
        {wear.roupa === 'asas' && <WingsBack />}
        {/* pernas compridas (marca da buraqueira) */}
        <g stroke={C.leg} strokeWidth="6" strokeLinecap="round" fill="none">
          <path d="M84 184 V198 M78 201 L84 197 L90 201 M84 197 V202" />
          <path d="M116 184 V198 M110 201 L116 197 L122 201 M116 197 V202" />
        </g>

        {/* corpo (respira) */}
        <g className="capi-breathe">
          <ellipse cx="100" cy="146" rx="56" ry="46" fill="url(#owl-body)" />
          <ellipse cx="100" cy="154" rx="36" ry="34" fill={C.belly} />
          {/* listrinhas do peito */}
          <g fill="none" stroke={C.bar} strokeWidth="2.6" strokeLinecap="round">
            {[
              [86, 138],
              [104, 136],
              [78, 152],
              [96, 152],
              [114, 150],
              [86, 166],
              [104, 166],
              [95, 178],
            ].map(([x, y]) => (
              <path key={`${x}${y}`} d={`M${x - 5} ${y} Q${x} ${y + 4} ${x + 5} ${y}`} />
            ))}
          </g>
          <ellipse cx="100" cy="146" rx="56" ry="46" fill="url(#owl-shine)" />
        </g>

        {wear.roupa === 'moletom' && <Hoodie />}
        {/* asa esquerda */}
        {boxe ? (
          <BoxeWings />
        ) : holdsBook ? (
          <Wing d="M56 118 Q36 140 52 170 Q62 178 70 170 Q60 158 64 150 Q58 140 62 124 Z" dots={[[50, 140], [54, 156]]} />
        ) : (
          <g className="owl-wing-l">
            <Wing d={WING_L} dots={DOTS_L} />
          </g>
        )}

        {/* livro */}
        {holdsBook && (
          <g>
            <path d="M100 148 L60 142 L60 184 L100 190 Z" fill={C.brand} />
            <path d="M100 148 L140 142 L140 184 L100 190 Z" fill="#2f4fd0" />
            <path d="M100 151 L65 146 L65 180 L100 185 Z" fill="#fff" />
            <path d="M100 151 L135 146 L135 180 L100 185 Z" fill="#f3f5ff" />
            <path d="M72 156 L92 159 M72 164 L92 167 M72 172 L88 174 M108 159 L128 156 M108 167 L128 164" stroke="#c5ccea" strokeWidth="2" strokeLinecap="round" />
            {/* pontas das asas segurando */}
            <path d="M54 160 Q62 158 68 166 Q62 176 52 172 Z" fill={C.wing} />
            <path d="M146 160 Q138 158 132 166 Q138 176 148 172 Z" fill={C.wing} />
          </g>
        )}

        {/* asa direita */}
        {boxe ? null : holdsBook ? (
          <Wing d="M144 118 Q164 140 148 170 Q138 178 130 170 Q140 158 136 150 Q142 140 138 124 Z" dots={[[150, 140], [146, 156]]} />
        ) : waving ? (
          <g className="capi-wave">
            <Wing d="M136 110 Q154 104 164 84 Q170 66 178 54 Q190 54 190 66 Q198 72 192 82 Q198 90 188 96 Q176 120 148 132 Z" dots={[[176, 72], [170, 88], [160, 104]]} />
            <path d="M190 40 Q198 48 196 58 M182 30 Q194 38 196 26" fill="none" stroke={C.wing} strokeWidth="3" strokeLinecap="round" opacity=".4" />
          </g>
        ) : chin ? (
          <Wing d="M142 114 Q160 134 140 142 Q126 140 114 118 Q112 108 120 110 Q130 124 142 114 Z" dots={[[138, 132], [126, 124]]} />
        ) : (
          <g className="owl-wing-r">
            <Wing d={WING_R} dots={DOTS_R} />
          </g>
        )}

        {/* cabeça (inclina de leve na direção do olhar) */}
        <g className="capi-head" style={{ transform: `rotate(${(look[0] * 5).toFixed(2)}deg) translateX(${(look[0] * 1.5).toFixed(2)}px)`, transformOrigin: '100px 126px' }}>
          <g className="owl-tilt">
          {/* topetinho */}
          <g className="capi-ear capi-ear-l" style={{ transformOrigin: '100px 30px' }}>
            <path d="M88 34 Q86 16 96 24 Q98 10 106 22 Q114 14 112 34 Z" fill={C.bodyDark} />
          </g>
          <ellipse cx="100" cy="80" rx="64" ry="54" fill="url(#owl-body)" />
          {/* pintinhas brancas no alto da cabeça */}
          {[
            [70, 44],
            [84, 36],
            [100, 33],
            [116, 36],
            [130, 44],
            [58, 56],
            [142, 56],
          ].map(([x, y]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r="2.4" fill="#fff" opacity=".7" />
          ))}
          {/* disco facial */}
          <circle cx={EX[0]} cy={EY + 2} r="27" fill={C.disc} />
          <circle cx={EX[1]} cy={EY + 2} r="27" fill={C.disc} />
          <ellipse cx="100" cy="98" rx="20" ry="16" fill={C.disc} />
          {/* sobrancelhas brancas em V (marca da buraqueira) */}
          <path d="M44 62 Q70 46 96 70" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
          <path d="M156 62 Q130 46 104 70" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
          {/* "colar" branco no queixo */}
          <path d="M78 120 Q100 132 122 120 Q112 128 100 129 Q88 128 78 120 Z" fill="#fff" opacity=".9" />
          <ellipse cx="100" cy="80" rx="64" ry="54" fill="url(#owl-shine)" />
          <ellipse cx="52" cy="104" rx="8" ry="4.5" fill={C.blush} opacity=".55" />
          <ellipse cx="148" cy="104" rx="8" ry="4.5" fill={C.blush} opacity=".55" />
          <Eye x={EX[0]} kind={eyes} side="l" look={look} />
          <Eye x={EX[1]} kind={eyes} side="r" look={look} />
          <Beak kind={mouth} />
          {glasses && <Glasses id={glasses} />}
          {hat && <Hat id={hat} />}
          </g>
        </g>
        {wear.pescoco && <Neck id={wear.pescoco} />}
        {wear.roupa === 'capa' && <circle cx="100" cy="124" r="6" fill="#ffcf4d" stroke="#f0a91c" strokeWidth="2" />}

        {pose === 'chorando' && (
          <g>
            <path className="capi-tear" d="M66 96 Q62 106 66 110 Q70 106 66 96 Z" fill="#7cc4ff" />
            <path className="capi-tear capi-tear-2" d="M134 96 Q130 106 134 110 Q138 106 134 96 Z" fill="#7cc4ff" />
          </g>
        )}
        {/* acessórios da cabeça */}
        {pose === 'estudando' && (
          <g>
            <circle cx={EX[0]} cy={EY} r="21" fill="#fff" fillOpacity=".14" stroke="#23263a" strokeWidth="3.6" />
            <circle cx={EX[1]} cy={EY} r="21" fill="#fff" fillOpacity=".14" stroke="#23263a" strokeWidth="3.6" />
            <path d="M95 78 Q100 73 105 78" fill="none" stroke="#23263a" strokeWidth="3.6" />
            <path d="M53 76 L40 70 M147 76 L160 70" stroke="#23263a" strokeWidth="3.2" strokeLinecap="round" />
          </g>
        )}
        {pose === 'comemorando' && (
          <g>
            <path d="M100 -10 L82 30 Q100 37 118 30 Z" fill="url(#capi-hat)" />
            <path d="M88 16 L112 16 M85 24 L115 24" stroke="#fff" strokeWidth="3" opacity=".6" />
            <circle cx="100" cy="-11" r="6" fill="#ffd34d" />
          </g>
        )}
        {pose === 'dormindo' && (
          <g>
            <path d="M52 46 Q100 -6 150 46 Q100 32 52 46 Z" fill="#5b7cff" />
            <path d="M142 32 Q174 36 176 68" fill="none" stroke="#5b7cff" strokeWidth="10" strokeLinecap="round" />
            <circle cx="176" cy="72" r="8" fill="#fff" />
            <path d="M52 46 Q100 32 150 46" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
            <g className="capi-z" fill="#5b7cff" fontFamily="Sora, sans-serif" fontWeight="800">
              <text x="164" y="10" fontSize="20">
                Z
              </text>
              <text x="182" y="-4" fontSize="14">
                z
              </text>
            </g>
          </g>
        )}
        {pose === 'focado' && (
          <g>
            <path d="M38 84 Q36 16 100 14 Q164 16 162 84" fill="none" stroke="#23263a" strokeWidth="8" strokeLinecap="round" />
            <rect x="24" y="66" width="20" height="38" rx="10" fill={C.brand} />
            <rect x="156" y="66" width="20" height="38" rx="10" fill={C.brand} />
            <rect x="28" y="72" width="6" height="24" rx="3" fill="#fff" opacity=".35" />
          </g>
        )}
        {pose === 'formado' && (
          <g>
            <path d="M56 26 L100 8 L144 26 L100 44 Z" fill="#23263a" />
            <path d="M74 31 L74 41 Q100 51 126 41 L126 31 L100 41 Z" fill="#2f3248" />
            <path d="M140 27 L140 52" stroke="#ffd34d" strokeWidth="3" />
            <circle cx="140" cy="55" r="4.5" fill="#ffd34d" />
          </g>
        )}
        </g>
      </g>
    </svg>
  )
}
