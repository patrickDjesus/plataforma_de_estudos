import type { ReactNode } from 'react'
import type { CurseId, CurseRarity } from '../lib/curses'
import { Lin, Rad, Shine, useUid } from './artKit'

/*
 * Desenhos das cartas de maldição: um emblema por carta (viewBox 100×100), luz de cima à
 * esquerda, contorno do próprio tom e brilho nas quinas, no mesmo acabamento da loja.
 */

export const RARITY_STYLE: Record<CurseRarity, { a: string; b: string; glow: string; ink: string; bg: string }> = {
  comum: { a: '#d5dbe6', b: '#6b7489', glow: '#cbd5e1', ink: '#e2e8f0', bg: '#1b1e27' },
  raro: { a: '#93c5fd', b: '#1d4ed8', glow: '#60a5fa', ink: '#bfdbfe', bg: '#0f1a33' },
  epico: { a: '#e9b6ff', b: '#7e22ce', glow: '#c084fc', ink: '#f3d9ff', bg: '#1f0f33' },
  lendario: { a: '#fff1b8', b: '#d97706', glow: '#fbbf24', ink: '#fff3c4', bg: '#2a1706' },
}

function Wrap({ children, glow }: { children: (k: ReturnType<typeof useUid>) => ReactNode; glow: string }) {
  const k = useUid()
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <Rad id={k.u('halo')} stops={[[0, glow, 0.55], [0.6, glow, 0.12], [1, glow, 0]]} />
      </defs>
      <circle cx="50" cy="50" r="48" fill={k.url('halo')} />
      {children(k)}
    </svg>
  )
}

const ART: Record<CurseId, (k: ReturnType<typeof useUid>) => ReactNode> = {
  semCaderno: ({ u, url }) => (
    <g>
      <defs>
        <Lin id={u('c')} stops={[[0, '#7cc4ff'], [1, '#2563eb']]} x2={1} />
        <Lin id={u('l')} stops={[[0, '#fde68a'], [1, '#d97706']]} />
      </defs>
      <rect x="24" y="20" width="46" height="60" rx="6" fill={url('c')} stroke="#1e3a8a" strokeOpacity=".5" />
      <rect x="30" y="20" width="4" height="60" fill="#1e40af" opacity=".5" />
      <path d="M40 34h22M40 42h22M40 50h16" stroke="#dbeafe" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      <path d="M14 44 L86 60 M14 60 L86 44" stroke="#9ca3af" strokeWidth="5" strokeLinecap="round" />
      <path d="M14 44 L86 60 M14 60 L86 44" stroke="#e5e7eb" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 5" />
      <path d="M46 62 v-6 a8 8 0 0 1 16 0 v6" fill="none" stroke="#b45309" strokeWidth="4" />
      <rect x="42" y="61" width="24" height="20" rx="4" fill={url('l')} stroke="#92400e" strokeOpacity=".6" />
      <circle cx="54" cy="70" r="2.6" fill="#78350f" />
      <Shine d="M28 26 v14" />
    </g>
  ),
  ferias: ({ u, url }) => (
    <g>
      <defs>
        <Lin id={u('s')} stops={[[0, '#fff7c2'], [1, '#f59e0b']]} />
        <Lin id={u('g')} stops={[[0, '#fde68a'], [1, '#d6a456']]} />
      </defs>
      <circle cx="72" cy="28" r="12" fill={url('s')} />
      <path d="M10 84 q40 -14 80 0 v6 h-80z" fill={url('g')} />
      <path d="M40 30 L52 84" stroke="#7c5a3a" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M14 42 Q38 12 66 30 Q52 30 46 38 Q38 30 30 38 Q22 34 14 42z" fill="#ef4444" stroke="#991b1b" strokeOpacity=".5" />
      <path d="M30 38 Q34 22 46 20 M46 38 Q48 26 58 24" stroke="#fff" strokeOpacity=".7" strokeWidth="2.5" fill="none" />
      <rect x="58" y="62" width="26" height="9" rx="3" fill="#60a5fa" transform="rotate(-8 71 66)" />
      <path d="M22 70 l6 -6 l6 6" stroke="#94a3b8" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <text x="28" y="62" fontSize="9" fontWeight="800" fill="#fca5a5">OFF</text>
    </g>
  ),
  semExemplos: ({ u, url }) => (
    <g>
      <defs>
        <Lin id={u('p')} stops={[[0, '#ffffff'], [1, '#cbd5e1']]} />
      </defs>
      <path d="M26 14 h36 l14 14 v58 h-50z" fill={url('p')} stroke="#64748b" strokeOpacity=".5" />
      <path d="M62 14 v14 h14" fill="#e2e8f0" stroke="#64748b" strokeOpacity=".5" />
      <path d="M34 38 h12 M34 52 h12 M34 66 h12" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
      <path d="M50 38 h6 l-3 -3 M50 38 l3 3 M50 52 h6 M50 66 h6" stroke="#94a3b8" strokeWidth="2.4" strokeLinecap="round" />
      <text x="60" y="42" fontSize="12" fontWeight="900" fill="#ef4444">?</text>
      <text x="60" y="56" fontSize="12" fontWeight="900" fill="#ef4444">?</text>
      <text x="60" y="70" fontSize="12" fontWeight="900" fill="#ef4444">?</text>
      <Shine d="M30 20 v16" />
    </g>
  ),
  tresRodadas: ({ u, url }) => (
    <g>
      <defs>
        <Lin id={u('b')} stops={[[0, '#86efac'], [1, '#16a34a']]} />
      </defs>
      <circle cx="50" cy="44" r="26" fill={url('b')} stroke="#14532d" strokeOpacity=".5" />
      <path d="M43 32 L62 44 L43 56z" fill="#fff" />
      <Shine d="M32 32 a22 22 0 0 1 12 -10" />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={36 + i * 14} cy="84" r="6" fill={i < 2 ? '#334155' : '#facc15'} stroke={i < 2 ? '#64748b' : '#a16207'} />
      ))}
      <path d="M33 81 l6 6 M39 81 l-6 6 M47 81 l6 6 M53 81 l-6 6" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  prazoCurto: ({ u, url }) => (
    <g>
      <defs>
        <Lin id={u('w')} stops={[[0, '#d6a671'], [1, '#7c4a1e']]} />
        <Lin id={u('s')} stops={[[0, '#fde68a'], [1, '#f59e0b']]} />
      </defs>
      <rect x="26" y="12" width="48" height="8" rx="3" fill={url('w')} />
      <rect x="26" y="80" width="48" height="8" rx="3" fill={url('w')} />
      <path d="M32 20 Q32 44 50 50 Q32 56 32 80 h36 Q68 56 50 50 Q68 44 68 20z" fill="#e0f2fe" fillOpacity=".35" stroke="#bae6fd" strokeWidth="2" />
      <path d="M40 34 Q50 42 60 34z" fill={url('s')} />
      <path d="M50 50 v14" stroke="#f59e0b" strokeWidth="2" />
      <path d="M36 80 Q50 64 64 80z" fill={url('s')} />
      <path d="M58 24 l-6 10 l5 2 l-6 10" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
      <text x="74" y="56" fontSize="13" fontWeight="900" fill="#fca5a5">½</text>
    </g>
  ),
  memoria: ({ u, url }) => (
    <g>
      <defs>
        <Lin id={u('b')} stops={[[0, '#fbcfe8'], [1, '#db2777']]} />
      </defs>
      <path d="M50 18 Q30 16 26 32 Q14 36 18 52 Q14 66 30 70 Q36 82 50 78z" fill={url('b')} stroke="#9d174d" strokeOpacity=".5" />
      <path d="M50 18 Q70 16 74 32 Q86 36 82 52 Q86 66 70 70 Q64 82 50 78z" fill={url('b')} opacity=".25" stroke="#f9a8d4" strokeDasharray="4 4" />
      <path d="M32 34 q8 4 4 12 M28 54 q10 -2 12 8 M42 26 q2 10 8 10" stroke="#9d174d" strokeOpacity=".55" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      {[[64, 40], [72, 54], [60, 62]].map(([x, y], i) => (
        <rect key={i} x={x} y={y} width="7" height="7" rx="1.5" fill="#f9a8d4" opacity={0.7 - i * 0.2} transform={`rotate(${i * 25} ${x} ${y})`} />
      ))}
      <Shine d="M30 28 q4 -6 12 -8" />
    </g>
  ),
  qaSeco: ({ u, url }) => (
    <g>
      <defs>
        <Lin id={u('h')} stops={[[0, '#94a3b8'], [1, '#334155']]} />
        <Rad id={u('g')} stops={[[0, '#e0f2fe', 0.9], [1, '#7dd3fc', 0.4]]} />
      </defs>
      <path d="M62 62 L82 82" stroke={url('h')} strokeWidth="10" strokeLinecap="round" />
      <circle cx="44" cy="44" r="26" fill={url('g')} stroke="#cbd5e1" strokeWidth="6" />
      <path d="M34 34 L54 54 M54 34 L34 54" stroke="#ef4444" strokeWidth="6" strokeLinecap="round" />
      <Shine d="M28 36 a18 18 0 0 1 10 -12" w={3} />
    </g>
  ),
  esquema: ({ u, url }) => (
    <g>
      <defs>
        <Lin id={u('t')} stops={[[0, '#7dd3fc'], [1, '#0369a1']]} />
        <Lin id={u('f')} stops={[[0, '#e2e8f0', 0], [0.4, '#e2e8f0', 0.9], [1, '#94a3b8', 0.95]]} />
      </defs>
      <rect x="18" y="20" width="64" height="60" rx="6" fill="#0f172a" stroke="#38bdf8" strokeOpacity=".6" />
      <rect x="18" y="20" width="64" height="14" rx="6" fill={url('t')} />
      <path d="M18 48 h64 M18 62 h64 M40 34 v46 M62 34 v46" stroke="#38bdf8" strokeOpacity=".4" />
      <rect x="16" y="40" width="68" height="42" rx="6" fill={url('f')} />
      <path d="M36 60 q14 -12 28 0 q-14 12 -28 0z" fill="none" stroke="#475569" strokeWidth="3" />
      <path d="M38 52 L62 70" stroke="#475569" strokeWidth="3" strokeLinecap="round" />
    </g>
  ),
  colega: ({ u, url }) => (
    <g>
      <defs>
        <Lin id={u('x')} stops={[[0, '#fca5a5'], [1, '#dc2626']]} />
        <Lin id={u('r')} stops={[[0, '#fde68a'], [1, '#eab308']]} />
      </defs>
      <rect x="20" y="44" width="60" height="38" rx="5" fill={url('x')} stroke="#7f1d1d" strokeOpacity=".5" />
      <rect x="16" y="36" width="68" height="12" rx="4" fill={url('x')} />
      <rect x="45" y="36" width="10" height="46" fill={url('r')} />
      <path d="M50 36 q-14 -16 -18 -4 q4 6 18 4 q14 -16 18 -4 q-4 6 -18 4" fill={url('r')} stroke="#a16207" strokeOpacity=".5" />
      <g transform="translate(50 64)">
        <ellipse rx="9" ry="11" fill="#1f2937" />
        <circle cy="-12" r="5" fill="#1f2937" />
        <path d="M-9 -4 h-7 M9 -4 h7 M-9 4 h-7 M9 4 h7 M-3 -16 l-4 -5 M3 -16 l4 -5" stroke="#1f2937" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M0 -10 v20" stroke="#6b7280" />
      </g>
    </g>
  ),
  urgente: ({ u, url }) => (
    <g>
      <defs>
        <Lin id={u('d')} stops={[[0, '#fecaca'], [0.5, '#ef4444'], [1, '#991b1b']]} />
        <Rad id={u('l')} stops={[[0, '#fff', 0.9], [1, '#ef4444', 0]]} />
      </defs>
      <circle cx="50" cy="44" r="34" fill={url('l')} className="curse-blink" />
      <path d="M30 70 V46 a20 20 0 0 1 40 0 V70z" fill={url('d')} stroke="#7f1d1d" strokeOpacity=".6" />
      <rect x="22" y="70" width="56" height="12" rx="4" fill="#334155" />
      <path d="M50 48 v10" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <circle cx="50" cy="64" r="2.8" fill="#fff" />
      <path d="M14 30 l8 5 M86 30 l-8 5 M50 8 v8" stroke="#fca5a5" strokeWidth="3" strokeLinecap="round" />
      <Shine d="M36 50 a14 14 0 0 1 8 -14" />
    </g>
  ),
  incidente18h: ({ u, url }) => (
    <g>
      <defs>
        <Lin id={u('c')} stops={[[0, '#f8fafc'], [1, '#cbd5e1']]} />
        <Lin id={u('f')} stops={[[0, '#fde047'], [0.5, '#f97316'], [1, '#dc2626']]} />
      </defs>
      <path d="M20 86 Q14 64 28 52 Q26 66 36 66 Q30 48 46 36 Q46 56 58 58 Q56 44 66 38 Q64 56 76 60 Q74 48 82 46 Q90 66 80 86z" fill={url('f')} className="curse-flame" />
      <circle cx="50" cy="46" r="24" fill={url('c')} stroke="#475569" strokeWidth="4" />
      <path d="M50 46 V30" stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M50 46 v12" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
      <circle cx="50" cy="46" r="2.6" fill="#ef4444" />
      <text x="50" y="66" fontSize="7" fontWeight="900" textAnchor="middle" fill="#ef4444">18:00</text>
      <Shine d="M32 40 a18 18 0 0 1 8 -10" />
    </g>
  ),
  bugVolta: ({ u, url }) => (
    <g>
      <defs>
        <Lin id={u('b')} stops={[[0, '#fdba74'], [1, '#c2410c']]} />
      </defs>
      <path d="M18 70 Q20 26 64 20 Q42 30 40 46 Q38 62 52 74 Q32 78 18 70z" fill={url('b')} stroke="#7c2d12" strokeOpacity=".5" />
      <Shine d="M24 60 Q26 36 52 26" />
      <path d="M70 46 q10 4 8 16" stroke="#fdba74" strokeWidth="3" fill="none" strokeDasharray="3 4" strokeLinecap="round" />
      <path d="M74 60 l4 4 l4 -5" stroke="#fdba74" strokeWidth="3" fill="none" strokeLinecap="round" />
      <g transform="translate(68 76) rotate(-20)">
        <ellipse rx="7" ry="9" fill="#14532d" />
        <circle cy="-10" r="4" fill="#14532d" />
        <path d="M-7 -3 h-6 M7 -3 h6 M-7 4 h-6 M7 4 h6" stroke="#14532d" strokeWidth="2" strokeLinecap="round" />
        <path d="M-2 -4 l4 4 M2 -4 l-4 4" stroke="#86efac" strokeWidth="1.6" />
      </g>
    </g>
  ),
  producao: ({ u, url }) => (
    <g>
      <defs>
        <Lin id={u('d')} stops={[[0, '#a5b4fc'], [1, '#3730a3']]} x2={1} />
        <Lin id={u('z')} stops={[[0, '#fef08a'], [1, '#f59e0b']]} />
      </defs>
      {[62, 44, 26].map((y, i) => (
        <g key={i}>
          <path d={`M24 ${y} v14 a26 8 0 0 0 52 0 v-14`} fill={url('d')} stroke="#1e1b4b" strokeOpacity=".5" />
          <ellipse cx="50" cy={y} rx="26" ry="8" fill="#c7d2fe" stroke="#1e1b4b" strokeOpacity=".4" />
          <circle cx="66" cy={y + 10} r="2" fill={i === 1 ? '#ef4444' : '#4ade80'} className={i === 1 ? 'curse-blink' : ''} />
        </g>
      ))}
      <path d="M58 10 L44 40 H54 L40 70 L66 34 H55 L66 10z" fill={url('z')} stroke="#b45309" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M30 48 l6 6 l-4 6 l6 6" stroke="#fecaca" strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  ),
}

export function CurseEmblem({ id, rarity }: { id: CurseId; rarity: CurseRarity }) {
  return <Wrap glow={RARITY_STYLE[rarity].glow}>{ART[id]}</Wrap>
}

/** Verso da carta: selo do olho com anéis. */
export function CurseBack() {
  const { u, url } = useUid()
  return (
    <svg viewBox="0 0 120 170" className="h-full w-full" aria-hidden="true">
      <defs>
        <Rad id={u('bg')} stops={[[0, '#4a1d5c'], [0.6, '#1d0b26'], [1, '#0c0612']]} />
        <Lin id={u('gd')} stops={[[0, '#fde68a'], [1, '#a16207']]} />
        <Rad id={u('eye')} stops={[[0, '#fecaca'], [0.5, '#ef4444'], [1, '#7f1d1d']]} />
      </defs>
      <rect width="120" height="170" fill={url('bg')} />
      <g fill="none" stroke={url('gd')} strokeOpacity=".55">
        <rect x="7" y="7" width="106" height="156" rx="9" strokeWidth="1.5" />
        <rect x="12" y="12" width="96" height="146" rx="6" strokeDasharray="2 3" />
        <circle cx="60" cy="85" r="38" />
        <circle cx="60" cy="85" r="30" strokeDasharray="1 4" strokeWidth="2" />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2
          return <path key={i} d={`M${60 + Math.cos(a) * 38} ${85 + Math.sin(a) * 38} L${60 + Math.cos(a) * 46} ${85 + Math.sin(a) * 46}`} strokeWidth="1.5" />
        })}
      </g>
      <path d="M32 85 Q60 58 88 85 Q60 112 32 85z" fill="#1a0a20" stroke={url('gd')} strokeWidth="2" />
      <circle cx="60" cy="85" r="11" fill={url('eye')} className="curse-pupil" />
      <circle cx="60" cy="85" r="4" fill="#0c0612" />
      <circle cx="56" cy="81" r="2" fill="#fff" opacity=".8" />
      {[[22, 26], [98, 26], [22, 144], [98, 144]].map(([x, y], i) => (
        <path key={i} d={`M${x} ${y - 5} L${x + 2} ${y} L${x} ${y + 5} L${x - 2} ${y}z`} fill={url('gd')} opacity=".7" />
      ))}
    </svg>
  )
}
