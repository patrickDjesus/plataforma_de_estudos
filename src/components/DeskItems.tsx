import type { ReactNode } from 'react'
import { Ground, Lin, MAT, Rad, Shine, Sparkle, useUid } from './artKit'

/*
 * Itens da mesa (caixa 120×120, pé em y=108), versão detalhada: volume por degradê,
 * contorno fino do próprio tom, brilho nas quinas e sombra macia. As classes de animação
 * (shop-sway, shop-steam…) continuam as mesmas do index.css.
 */

const INK = '#23263a'

/** Folha apontando para cima a partir de (0,0). */
export const leafD = (len: number, w: number) => `M0 0 C${-w} ${-len * 0.25} ${-w * 0.75} ${-len * 0.8} 0 ${-len} C${w * 0.75} ${-len * 0.8} ${w} ${-len * 0.25} 0 0 Z`

/** Linhas de código coloridas (telas). */
export function CodeLines({ x, y, w, rows = 6, gap = 7, h = 3.2 }: { x: number; y: number; w: number; rows?: number; gap?: number; h?: number }) {
  const P = ['#ff7ab2', '#9cc7ff', '#7ef0b5', '#ffd866', '#c9cede', '#b79cff']
  const pattern = [
    [0, 0.22, 0, 0.26, 0.3, 1],
    [0.08, 0.46, 2],
    [0.08, 0.18, 3, 0.29, 0.28, 4],
    [0.16, 0.4, 1],
    [0.16, 0.2, 5, 0.39, 0.36, 2],
    [0.08, 0.12, 0],
    [0, 0.3, 4],
  ]
  return (
    <g>
      {Array.from({ length: rows }, (_, i) => {
        const p = pattern[i % pattern.length]
        const bars: ReactNode[] = []
        for (let k = 0; k < p.length; k += 3) bars.push(<rect key={k} x={x + p[k] * w} y={y + i * gap} width={p[k + 1] * w} height={h} rx={h / 2} fill={P[p[k + 2]]} opacity=".92" />)
        return <g key={i}>{bars}</g>
      })}
    </g>
  )
}

/* ---------------- Plantinha ---------------- */

export function Planta() {
  const { u, url } = useUid()
  const back: [number, number, number, number][] = [
    [-62, 30, 12, 0],
    [-30, 38, 13, 0],
    [22, 40, 13, 0],
    [56, 32, 12, 0],
  ]
  const front: [number, number, number, number][] = [
    [-44, 30, 11, 1],
    [-8, 42, 12, 1],
    [36, 34, 11, 1],
  ]
  return (
    <g>
      <defs>
        <Lin id={u('l0')} stops={[[0, '#36b56c'], [1, '#14713f']]} />
        <Lin id={u('l1')} stops={[[0, '#7be3a2'], [0.5, '#34c274'], [1, '#1a8a4c']]} />
        <Lin id={u('pot')} x2={1} y2={0} stops={[[0, '#f6a07a'], [0.35, '#e98258'], [1, '#b9532f']]} />
        <Lin id={u('rim')} stops={[[0, '#ffb58f'], [1, '#d86b42']]} />
        <Rad id={u('soil')} stops={[[0, '#7a4a2a'], [1, '#4a2a16']]} />
      </defs>
      <Ground rx={26} />
      <g className="shop-sway">
        {[...back, ...front].map(([rot, len, w, f], i) => (
          <g key={i} transform={`translate(60 74) rotate(${rot})`}>
            <path d={leafD(len, w)} fill={url(f ? 'l1' : 'l0')} stroke={f ? '#1a8a4c' : '#0f5c33'} strokeOpacity=".35" strokeWidth=".8" />
            <path d={`M0 -2 Q${w * 0.12} ${-len * 0.5} 0 ${-len + 3}`} fill="none" stroke="#e8fff0" strokeOpacity={f ? 0.6 : 0.3} strokeWidth="1.1" strokeLinecap="round" />
            {f === 1 && <path d={`M0 ${-len * 0.45} l${-w * 0.45} ${-len * 0.12} M0 ${-len * 0.62} l${w * 0.4} ${-len * 0.1}`} stroke="#e8fff0" strokeOpacity=".35" strokeWidth=".8" strokeLinecap="round" />}
          </g>
        ))}
      </g>
      <path d="M40 78 L80 78 L75.5 104 Q75 108 70 108 L50 108 Q45 108 44.5 104 Z" fill={url('pot')} />
      <path d="M41 84 L79 84 L78.4 88 L41.6 88 Z" fill="#c25e38" opacity=".55" />
      <path d="M41.6 88 L78.4 88" stroke="#ffc4a4" strokeOpacity=".5" strokeWidth=".8" />
      <rect x="36.5" y="71" width="47" height="9" rx="3.5" fill={url('rim')} />
      <ellipse cx="60" cy="72.4" rx="21" ry="2.6" fill={url('soil')} />
      <circle cx="52" cy="72.2" r="1" fill="#8c5a36" />
      <circle cx="67" cy="72.8" r=".8" fill="#8c5a36" />
      <Shine d="M39.5 74 L80 74" w={1.2} o={0.6} />
      <Shine d="M46 92 L47.8 103" w={3} o={0.28} />
      <path d="M40 78 L80 78 L75.5 104 Q75 108 70 108 L50 108 Q45 108 44.5 104 Z" fill="none" stroke="#9a4524" strokeOpacity=".35" strokeWidth=".8" />
    </g>
  )
}

/* ---------------- Pôster ---------------- */

export function Poster() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('fr')} x2={1} y2={1} stops={[[0, '#4a5064'], [1, '#1c1f29']]} />
        <Lin id={u('sky')} stops={[[0, '#2b1f6e'], [0.45, '#7a3cc8'], [0.75, '#ff6b8a'], [1, '#ffb86b']]} />
        <Lin id={u('sun')} stops={[[0, '#fff3a6'], [1, '#ff8a5c']]} />
        <Lin id={u('m1')} stops={[[0, '#5a3aa8'], [1, '#2a1a5e']]} />
        <Lin id={u('m2')} stops={[[0, '#3a2478'], [1, '#170d3a']]} />
        <Lin id={u('gl')} x2={1} y2={1} stops={[[0, '#fff', 0.35], [0.4, '#fff', 0], [1, '#fff', 0]]} />
        <clipPath id={u('c')}>
          <rect x="38" y="22" width="44" height="54" rx="1.5" />
        </clipPath>
      </defs>
      <rect x="27" y="11" width="66" height="91" rx="4" fill="#0b1026" opacity=".12" transform="translate(2 3)" />
      <rect x="27" y="11" width="66" height="91" rx="4" fill={url('fr')} />
      <rect x="32" y="16" width="56" height="81" rx="2" fill="#fbf6ee" />
      <g clipPath={`url(#${u('c')})`}>
        <rect x="38" y="22" width="44" height="54" fill={url('sky')} />
        {[
          [44, 27],
          [52, 31],
          [74, 26],
          [78, 34],
          [64, 29],
        ].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i % 2 ? 0.7 : 1} fill="#fff" opacity=".85" />
        ))}
        <circle cx="60" cy="56" r="13" fill={url('sun')} />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x="46" y={55 + i * 3.2} width="28" height={1 + i * 0.3} fill="#7a3cc8" opacity=".85" />
        ))}
        <path d="M38 76 L48 58 L56 66 L67 50 L82 76 Z" fill={url('m1')} />
        <path d="M67 50 L71 57 L68 56 L65 60 L63 55 Z" fill="#fff" opacity=".55" />
        <path d="M38 76 L44 68 L52 76 Z M60 76 L72 63 L82 72 L82 76 Z" fill={url('m2')} />
        {[0, 1, 2].map((i) => (
          <path key={i} d={`M38 ${70 + i * 2.4} L82 ${70 + i * 2.4}`} stroke="#ff6bd0" strokeOpacity={0.25 + i * 0.1} strokeWidth=".6" />
        ))}
      </g>
      <rect x="38" y="81" width="30" height="3.4" rx="1.7" fill={INK} opacity=".82" />
      <rect x="38" y="87" width="20" height="2.4" rx="1.2" fill={INK} opacity=".32" />
      <rect x="70" y="86" width="12" height="4" rx="2" fill="#ff6b8a" opacity=".85" />
      <rect x="32" y="16" width="56" height="81" rx="2" fill={url('gl')} />
      <Shine d="M29.5 14 L29.5 99" w={1} o={0.25} />
      <rect x="51" y="6" width="18" height="8" rx="1.5" fill="#fff3a6" opacity=".85" transform="rotate(-4 60 10)" />
    </g>
  )
}

/* ---------------- Quadro de post-its ---------------- */

export function Quadro() {
  const { u, url } = useUid()
  const notes: [number, number, number, string, string][] = [
    [22, 30, -6, '#ffe27a', '#f2c23c'],
    [50, 28, 4, '#ff9ec4', '#e8749f'],
    [79, 32, -3, '#9fd8ff', '#64b6ea'],
    [32, 58, 5, '#a8eec2', '#6fd396'],
    [63, 60, -5, '#ffe27a', '#f2c23c'],
  ]
  const dots = Array.from({ length: 46 }, (_, i) => [17 + ((i * 37) % 86), 27 + ((i * 53) % 62), (i % 3) * 0.25 + 0.5])
  return (
    <g>
      <defs>
        <Lin id={u('fr')} x2={1} y2={1} stops={MAT.wood} />
        <Lin id={u('cork')} x2={1} y2={1} stops={[[0, '#e3b47a'], [1, '#c99358']]} />
        <Rad id={u('pin')} cx={0.35} cy={0.3} stops={[[0, '#fff'], [0.3, 'currentColor'], [1, '#000', 0.4]]} />
      </defs>
      <rect x="10" y="20" width="100" height="80" rx="6" fill="#0b1026" opacity=".14" transform="translate(2 3)" />
      <rect x="10" y="20" width="100" height="80" rx="6" fill={url('fr')} />
      <rect x="10" y="20" width="100" height="80" rx="6" fill="none" stroke="#7e4f28" strokeOpacity=".5" strokeWidth="1" />
      <Shine d="M14 23 L106 23" w={1.4} o={0.45} />
      <rect x="16" y="26" width="88" height="68" rx="3" fill={url('cork')} />
      <rect x="16" y="26" width="88" height="68" rx="3" fill="none" stroke="#8a5a2b" strokeOpacity=".45" strokeWidth="1.4" />
      {dots.map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={i % 2 ? '#b07a42' : '#f0c890'} opacity=".7" />
      ))}
      <path d="M24 74 Q60 64 96 74" fill="none" stroke="#e24f55" strokeWidth=".9" opacity=".7" />
      {notes.map(([x, y, r, c, d], i) => (
        <g key={i} transform={`rotate(${r} ${x + 10} ${y + 10})`}>
          <path d={`M${x + 1} ${y + 2} h20 v20 h-20 z`} fill="#0b1026" opacity=".14" />
          <path d={`M${x} ${y} h20 v16 q-2 4 -6 4 h-14 z`} fill={c} />
          <path d={`M${x + 14} ${y + 20} q4 0 6 -4 q-5 0 -6 4 z`} fill={d} />
          <rect x={x} y={y} width="20" height="4" fill={d} opacity=".35" />
          <rect x={x + 3.5} y={y + 7} width="12" height="1.6" rx=".8" fill={INK} opacity=".4" />
          <rect x={x + 3.5} y={y + 10.5} width="9" height="1.6" rx=".8" fill={INK} opacity=".3" />
          <rect x={x + 3.5} y={y + 14} width="6" height="1.6" rx=".8" fill={INK} opacity=".22" />
          <g style={{ color: i % 2 ? '#3e63f2' : '#e24f55' }}>
            <ellipse cx={x + 10.6} cy={y + 2.6} rx="2.2" ry="1" fill="#0b1026" opacity=".25" />
            <circle cx={x + 10} cy={y + 1.6} r="2.4" fill={url('pin')} />
          </g>
        </g>
      ))}
      <g transform="rotate(4 88 76)">
        <rect x="79" y="64" width="20" height="23" rx="1" fill="#fff" />
        <rect x="81" y="66" width="16" height="13" fill="#7fb6ff" />
        <path d="M81 79 L86 72 L90 76 L93 73 L97 79 Z" fill="#2fbf71" />
        <circle cx="94" cy="69" r="1.8" fill="#ffe27a" />
      </g>
    </g>
  )
}

/* ---------------- Luminária ---------------- */

export function Luminaria() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('beam')} stops={[[0, '#fff3c4', 0.75], [1, '#fff3c4', 0]]} />
        <Lin id={u('shade')} x2={1} y2={1} stops={[[0, '#ffe58a'], [0.5, '#ffc93c'], [1, '#e0950f']]} />
        <Lin id={u('arm')} x2={1} y2={0} stops={[[0, '#5a6075'], [0.5, '#3a3f4d'], [1, '#262a36']]} />
        <Rad id={u('base')} cx={0.4} cy={0.3} stops={[[0, '#5d6478'], [1, '#22252f']]} />
        <Rad id={u('bulb')} stops={[[0, '#ffffff'], [0.5, '#fff6cc'], [1, '#ffe08a', 0]]} />
      </defs>
      <path className="shop-glow" d="M76 58 L108 108 L52 108 L68 58 Z" fill={url('beam')} />
      <Ground cx={34} rx={20} ry={4.5} />
      <path d="M16 106 Q16 97 34 96 Q52 97 52 106 Z" fill={url('base')} />
      <ellipse cx="34" cy="97.2" rx="12" ry="2" fill="#7a8196" opacity=".7" />
      <path d="M34 99 L43 62" stroke={url('arm')} strokeWidth="4.4" strokeLinecap="round" />
      <path d="M43 62 L72 46" stroke={url('arm')} strokeWidth="4.4" strokeLinecap="round" />
      <path d="M36.5 92 L41 72" stroke="#9aa2b4" strokeWidth="1.2" strokeDasharray="1.6 1.2" />
      <path d="M48 58 L66 49" stroke="#9aa2b4" strokeWidth="1.2" strokeDasharray="1.6 1.2" />
      {[
        [43, 62],
        [34, 99],
        [72, 46],
      ].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="4.6" fill="#f0a91c" />
          <circle cx={x} cy={y} r="2" fill="#fff3c4" />
        </g>
      ))}
      <g transform="rotate(30 76 47)">
        <path d="M61 41 Q76 28 91 41 L96 58 L56 58 Z" fill={url('shade')} />
        <path d="M61 41 Q76 28 91 41 L92 45 L60 45 Z" fill="#e0950f" opacity=".55" />
        <ellipse cx="76" cy="58" rx="20" ry="3.8" fill="#fff8de" />
        <circle cx="76" cy="59" r="7" fill={url('bulb')} />
        <Shine d="M64 46 Q70 38 80 37" w={2.2} o={0.7} />
        <path d="M61 41 Q76 28 91 41 L96 58 L56 58 Z" fill="none" stroke="#b56d06" strokeOpacity=".4" strokeWidth=".9" />
      </g>
    </g>
  )
}

/* ---------------- Teclado mecânico ---------------- */

export function Teclado() {
  const { u, url } = useUid()
  const keys: ReactNode[] = []
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 12; c++) {
      const x = 16.5 + c * 7.4 + r * 0.9
      const y = 79 + r * 5.6
      const accent = (r === 0 && c === 0 && ['#ff7a8a', '#d9465a']) || (r === 2 && c === 11 && ['#7f9bff', '#3e63f2']) || (r === 0 && c > 8 && ['#ffe08a', '#e0a51c']) || null
      const [top, side] = accent ?? ['#f6f7fb', '#c9cfdc']
      keys.push(
        <g key={`${r}-${c}`}>
          <rect x={x} y={y + 0.9} width="6.3" height="4.6" rx="1.3" fill={side} />
          <rect x={x + 0.5} y={y} width="5.3" height="3.8" rx="1.1" fill={top} />
        </g>,
      )
    }
  return (
    <g>
      <defs>
        <Lin id={u('case')} stops={[[0, '#3d4356'], [1, '#1d2029']]} />
        <Lin id={u('rgb')} x2={1} y2={0} stops={[[0, '#ff5d8f'], [0.33, '#ffd34d'], [0.66, '#7ef0b5'], [1, '#5b7cff']]} />
      </defs>
      <Ground rx={52} ry={4.5} />
      <path className="shop-rgb" d="M11 104 L109 104" stroke={url('rgb')} strokeWidth="5" strokeLinecap="round" opacity=".35" />
      <path d="M15 75 L105 75 Q108 75 108.6 78 L112 101 Q112.4 104 109 104 L11 104 Q7.6 104 8 101 L11.4 78 Q12 75 15 75 Z" fill={url('case')} />
      <path d="M8 101 L112 101 L112 104 Q112 106 109 106 L11 106 Q8 106 8 104 Z" fill="#14161d" />
      <Shine d="M14 76.4 L106 76.4" w={1} o={0.35} />
      {keys}
      <rect x="33" y="101.4" width="46" height="3.4" rx="1.4" fill="#c9cfdc" />
      <rect x="33.5" y="100.6" width="45" height="2.8" rx="1.2" fill="#f6f7fb" />
      <path className="shop-rgb" d="M12 105.3 L108 105.3" stroke={url('rgb')} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M60 75 Q60 66 70 62 Q82 58 84 48" fill="none" stroke="#2b2f3a" strokeWidth="2" strokeLinecap="round" />
    </g>
  )
}

/* ---------------- Cafeteira expresso ---------------- */

export function Cafeteira() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('body')} x2={1} y2={0} stops={[[0, '#7fe6d2'], [0.25, '#45cbb3'], [0.75, '#2aa893'], [1, '#1a7d6d']]} />
        <Lin id={u('chrome')} x2={1} y2={0} stops={MAT.silver} />
        <Lin id={u('top')} stops={[[0, '#eef1f6'], [1, '#b9c0ce']]} />
        <Rad id={u('dial')} cx={0.4} cy={0.35} stops={[[0, '#ffffff'], [1, '#d6dbe5']]} />
        <Lin id={u('cup')} x2={1} y2={0} stops={[[0, '#ffffff'], [1, '#d9dee8']]} />
      </defs>
      <Ground rx={34} />
      <rect x="29" y="30" width="62" height="76" rx="10" fill={url('body')} />
      <path d="M29 40 Q29 30 39 30 L81 30 Q91 30 91 40 L91 44 L29 44 Z" fill="#000" opacity=".08" />
      <rect x="26" y="23" width="68" height="10" rx="4" fill={url('top')} />
      {[0, 1, 2].map((i) => (
        <rect key={i} x={36 + i * 9} y="19" width="7" height="5" rx="1.5" fill="#fff" stroke="#c9cfdc" strokeWidth=".8" />
      ))}
      <rect x="37" y="38" width="46" height="18" rx="5" fill="#155f54" />
      <circle cx="47.5" cy="47" r="6.2" fill={url('dial')} />
      <circle cx="47.5" cy="47" r="6.2" fill="none" stroke="#9aa2b4" strokeWidth=".8" />
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d="M47.5 41.6 L47.5 42.8" stroke="#8a93a8" strokeWidth=".7" transform={`rotate(${-60 + i * 30} 47.5 47)`} />
      ))}
      <path d="M47.5 47 L50.8 43.6" stroke="#ff4d5e" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="47.5" cy="47" r="1.2" fill={INK} />
      <circle cx="64" cy="47" r="2.6" fill="#ffd34d" />
      <circle cx="64" cy="47" r="4.2" fill="#ffd34d" opacity=".25" />
      <circle cx="73" cy="47" r="2.6" fill="#7ef0b5" />
      <rect x="44" y="60" width="32" height="8" rx="3" fill={url('chrome')} />
      <rect x="57" y="68" width="6" height="5" rx="1.4" fill={url('chrome')} />
      <path d="M76 63 L94 60 Q97 60 96.6 63 L96 65 L76 66 Z" fill="#2b2f3a" />
      <rect x="34" y="96" width="52" height="7" rx="2.5" fill={url('chrome')} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <rect key={i} x={38 + i * 6} y="98" width="3" height="3" rx=".8" fill="#8a93a8" opacity=".6" />
      ))}
      <path d="M50 80 L70 80 L68 95 Q67 96.4 65.6 96.4 L54.4 96.4 Q53 96.4 52 95 Z" fill={url('cup')} />
      <path d="M70 83 Q77 83.4 76.4 88 Q75.8 92 69 92" fill="none" stroke="#e3e7ee" strokeWidth="2.4" />
      <ellipse cx="60" cy="80.6" rx="10" ry="1.8" fill="#6b3f22" />
      <ellipse cx="59" cy="80.4" rx="6" ry="1" fill="#c98b55" opacity=".8" />
      <path d="M60 73 L60 79" stroke="#6b3f22" strokeWidth="1.2" strokeDasharray="1.4 1.2" />
      <path className="shop-steam" d="M58 76 Q54 69 58 63 Q62 57 58 51" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity=".85" />
      <Shine d="M34 38 L34 98" w={3} o={0.3} />
      <rect x="29" y="30" width="62" height="76" rx="10" fill="none" stroke="#136b5d" strokeOpacity=".4" strokeWidth=".9" />
    </g>
  )
}

/* ---------------- Segundo monitor ---------------- */

export function Monitor() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('bz')} stops={[[0, '#3a3f4d'], [1, '#1d2029']]} />
        <Lin id={u('scr')} stops={[[0, '#1e2436'], [1, '#141826']]} />
        <Lin id={u('stand')} x2={1} y2={0} stops={MAT.silver} />
        <Lin id={u('gl')} x2={1} y2={1} stops={[[0, '#fff', 0.14], [0.45, '#fff', 0.02], [0.46, '#fff', 0], [1, '#fff', 0]]} />
      </defs>
      <Ground rx={34} />
      <path d="M53 78 L67 78 L69.5 99 L50.5 99 Z" fill={url('stand')} />
      <path d="M32 98 Q32 95.5 36 95.5 L84 95.5 Q88 95.5 88 98 L88 101 Q88 104 84 104 L36 104 Q32 104 32 101 Z" fill={url('stand')} />
      <rect x="5" y="11" width="110" height="70" rx="6" fill={url('bz')} />
      <rect x="9" y="15" width="102" height="60" rx="2.5" fill={url('scr')} />
      <rect x="9" y="15" width="102" height="6" rx="2.5" fill="#262d42" />
      {['#ff5f57', '#febc2e', '#28c840'].map((c, i) => (
        <circle key={c} cx={13 + i * 4} cy="18" r="1.2" fill={c} />
      ))}
      <rect x="26" y="15.6" width="20" height="5" rx="1.5" fill="#1e2436" />
      <rect x="9" y="21" width="18" height="54" fill="#1a1f30" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x="12" y={25 + i * 6} width={[11, 8, 12, 7, 10, 9][i]} height="2" rx="1" fill="#4a5470" />
      ))}
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <rect key={i} x="30" y={25 + i * 6.6} width="3" height="2" rx="1" fill="#3e4760" />
      ))}
      <CodeLines x={36} y={24.5} w={70} rows={7} gap={6.6} h={2.6} />
      <rect className="shop-blink" x="62" y="64.4" width="1.6" height="5" fill="#7ef0b5" />
      <rect x="9" y="15" width="102" height="60" rx="2.5" fill={url('gl')} />
      <rect x="5" y="11" width="110" height="70" rx="6" fill="none" stroke="#0e1017" strokeOpacity=".6" strokeWidth=".8" />
      <circle cx="60" cy="78.4" r="1.1" fill="#7ef0b5" />
      <Shine d="M8 13 L112 13" w={1} o={0.2} />
    </g>
  )
}

/* ---------------- Cadeira gamer ---------------- */

export function Cadeira() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('back')} x2={1} y2={0} stops={[[0, '#2c3246'], [0.5, '#1d2130'], [1, '#12151f']]} />
        <Lin id={u('side')} stops={[[0, '#6f8cff'], [1, '#2f4fd8']]} />
        <Lin id={u('seat')} stops={[[0, '#30364b'], [1, '#191c27']]} />
        <Lin id={u('base')} x2={1} y2={0} stops={MAT.steel} />
      </defs>
      <Ground cy={110} rx={38} ry={5} />
      <path d="M60 86 L60 100" stroke={url('base')} strokeWidth="5" strokeLinecap="round" />
      <path d="M60 100 L33 106 M60 100 L87 106 M60 100 L60 108 M60 100 L44 109 M60 100 L76 109" stroke="#2b2f3a" strokeWidth="3.6" strokeLinecap="round" />
      {[
        [33, 107],
        [87, 107],
        [60, 109.5],
        [44, 110],
        [76, 110],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.8" fill={INK} />
      ))}
      <path d="M35 9 Q60 -3 85 9 L87 70 Q60 77 33 70 Z" fill={url('back')} />
      <path d="M35 9 Q40 6.4 45 5 L47 70.5 L34 70 Z" fill={url('side')} />
      <path d="M85 9 Q80 6.4 75 5 L73 70.5 L86 70 Z" fill={url('side')} />
      <path d="M47 8 L49 70 M73 8 L71 70" stroke="#0c0e15" strokeOpacity=".5" strokeWidth=".8" strokeDasharray="1.6 1.2" />
      <rect x="47" y="12" width="26" height="13" rx="6.5" fill="#2c3246" stroke="#5b7cff" strokeOpacity=".5" strokeWidth=".8" />
      <path d="M55 18.5 L65 18.5" stroke="#5b7cff" strokeWidth="1.4" strokeLinecap="round" />
      {[34, 42, 50, 58].map((y) => (
        <path key={y} d={`M51 ${y} Q60 ${y + 2} 69 ${y}`} fill="none" stroke="#2c3246" strokeWidth="2" strokeLinecap="round" />
      ))}
      <path d="M25 72 Q60 63 95 72 L93 85 Q60 92 27 85 Z" fill={url('seat')} />
      <path d="M27 74 Q60 67 93 74" fill="none" stroke="#5b7cff" strokeWidth="1.6" opacity=".9" />
      <rect x="18" y="55" width="14" height="6" rx="3" fill="#2c3246" />
      <rect x="88" y="55" width="14" height="6" rx="3" fill="#2c3246" />
      <path d="M25 61 L27 73 M95 61 L93 73" stroke="#2c3246" strokeWidth="3.4" strokeLinecap="round" />
      <Shine d="M39 12 L41 62" w={2.4} o={0.25} />
      <Shine d="M38 76 Q60 70 82 76" w={1.2} o={0.18} />
    </g>
  )
}

/* ---------------- Globo ---------------- */

export function Globo() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <clipPath id={u('c')}>
          <circle cx="60" cy="50" r="29" />
        </clipPath>
        <Rad id={u('sea')} cx={0.35} cy={0.3} r={0.75} stops={[[0, '#a8e4ff'], [0.45, '#4aa8ee'], [1, '#1a5fb0']]} />
        <Lin id={u('land')} stops={[[0, '#7ee39a'], [1, '#2f9e5a']]} />
        <Rad id={u('shade')} cx={0.3} cy={0.25} r={0.85} stops={[[0, '#fff', 0], [0.6, '#000', 0], [1, '#001a40', 0.45]]} />
        <Lin id={u('brass')} x2={1} y2={1} stops={MAT.gold} />
        <Lin id={u('wood')} x2={1} y2={0} stops={MAT.wood} />
      </defs>
      <Ground rx={26} />
      <path d="M48 104 L72 104 L67 92 L53 92 Z" fill={url('wood')} />
      <rect x="38" y="101" width="44" height="7" rx="3.5" fill={url('wood')} />
      <Shine d="M41 102.6 L79 102.6" w={1} o={0.4} />
      <rect x="58" y="80" width="4" height="13" fill={url('brass')} />
      <circle cx="60" cy="50" r="29" fill={url('sea')} />
      <g clipPath={`url(#${u('c')})`}>
        <g className="shop-globe">
          {[0, 120].map((dx) => (
            <g key={dx} transform={`translate(${dx} 0)`} fill={url('land')}>
              <path d="M30 32 Q42 24 52 32 Q56 42 48 48 Q50 58 42 64 Q34 58 34 50 Q26 42 30 32 Z" />
              <path d="M64 42 Q74 36 84 42 Q90 54 82 60 Q74 68 68 58 Q60 52 64 42 Z" />
              <path d="M92 26 Q104 22 112 30 Q108 38 98 38 Q90 34 92 26 Z" />
              <path d="M100 56 Q110 52 116 60 Q112 72 102 70 Q96 64 100 56 Z" />
              <path d="M44 72 Q54 68 60 76 L50 80 Z" />
            </g>
          ))}
        </g>
        {[-14, 0, 14].map((dy) => (
          <ellipse key={dy} cx="60" cy={50 + dy} rx="29" ry={dy ? 4 : 5} fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth=".7" />
        ))}
        <ellipse cx="60" cy="50" rx="10" ry="29" fill="none" stroke="#fff" strokeOpacity=".18" strokeWidth=".7" />
        <circle cx="60" cy="50" r="29" fill={url('shade')} />
      </g>
      <path d="M27 50 A33 33 0 0 0 93 50" fill="none" stroke={url('brass')} strokeWidth="4" strokeLinecap="round" transform="rotate(-22 60 50)" />
      <circle cx="60" cy="17" r="2.4" fill={url('brass')} transform="rotate(-22 60 50)" />
      <ellipse cx="49" cy="37" rx="9" ry="5" fill="#fff" opacity=".45" transform="rotate(-32 49 37)" />
      <circle cx="44" cy="44" r="1.6" fill="#fff" opacity=".6" />
    </g>
  )
}

/* ---------------- Lâmpada de lava ---------------- */

export function Lava() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('liq')} stops={[[0, '#ffc2e2'], [0.5, '#e98aff'], [1, '#9a4bff']]} />
        <Lin id={u('chrome')} x2={1} y2={0} stops={MAT.silver} />
        <Rad id={u('blob')} cx={0.35} cy={0.3} stops={[[0, '#ffe08a'], [0.5, '#ff8a3d'], [1, '#e8452a']]} />
        <Rad id={u('halo')} stops={[[0, '#ff8ad8', 0.35], [1, '#ff8ad8', 0]]} />
        <clipPath id={u('c')}>
          <path d="M50 30 L70 30 L78 82 L42 82 Z" />
        </clipPath>
      </defs>
      <ellipse className="shop-glow" cx="60" cy="58" rx="38" ry="42" fill={url('halo')} />
      <Ground rx={22} />
      <path d="M47 21 Q47 17 51 17 L69 17 Q73 17 73 21 L71 30 L49 30 Z" fill={url('chrome')} />
      <path d="M50 30 L70 30 L78 82 L42 82 Z" fill={url('liq')} />
      <g clipPath={`url(#${u('c')})`}>
        <ellipse className="shop-lava" cx="58" cy="70" rx="9" ry="11" fill={url('blob')} />
        <ellipse className="shop-lava" style={{ animationDelay: '-2.4s', animationDuration: '6.5s' }} cx="64" cy="58" rx="6" ry="7.5" fill={url('blob')} />
        <ellipse className="shop-lava" style={{ animationDelay: '-4s', animationDuration: '7.5s' }} cx="54" cy="76" rx="5" ry="5" fill={url('blob')} />
        <rect x="42" y="78" width="36" height="4" fill="#ff8a3d" opacity=".5" />
      </g>
      <Shine d="M53 34 L48 78" w={3} o={0.45} />
      <Shine d="M67 36 L70 60" w={1} o={0.3} />
      <path d="M42 82 L78 82 L85 104 Q85.6 108 81 108 L39 108 Q34.4 108 35 104 Z" fill={url('chrome')} />
      <path d="M42 82 L78 82 L79.6 87 L40.4 87 Z" fill="#fff" opacity=".45" />
      <path d="M38 98 L82 98" stroke="#8a93a8" strokeOpacity=".5" strokeWidth=".8" />
    </g>
  )
}

/* ---------------- Aquário ---------------- */

export function Aquario() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('w')} stops={[[0, '#9ee6ff'], [0.6, '#3aa7e0'], [1, '#1f72b8']]} />
        <Lin id={u('ray')} stops={[[0, '#fff', 0.35], [1, '#fff', 0]]} />
        <Lin id={u('sand')} stops={[[0, '#ffe2a8'], [1, '#e0b46a']]} />
        <Lin id={u('fish')} x2={1} y2={0} stops={[[0, '#ffb46b'], [1, '#ff6b2a']]} />
        <Lin id={u('lid')} stops={MAT.steel} />
        <clipPath id={u('c')}>
          <rect x="14" y="40" width="92" height="64" rx="4" />
        </clipPath>
      </defs>
      <Ground rx={52} />
      <rect x="14" y="40" width="92" height="64" rx="4" fill="#e6f6ff" />
      <g clipPath={`url(#${u('c')})`}>
        <rect x="14" y="47" width="92" height="57" fill={url('w')} />
        <path d="M14 47 Q35 45 60 47 Q85 49 106 47" fill="none" stroke="#e6fbff" strokeWidth="1.2" opacity=".8" />
        {[30, 54, 80].map((x, i) => (
          <path key={x} d={`M${x} 47 L${x + 8} 47 L${x - 4 + i * 2} 104 L${x - 14 + i * 2} 104 Z`} fill={url('ray')} />
        ))}
        <path d="M14 95 Q40 87 60 93 Q84 99 106 91 L106 104 L14 104 Z" fill={url('sand')} />
        {[22, 40, 58, 76, 96].map((x, i) => (
          <circle key={x} cx={x} cy={98 + (i % 2) * 2} r=".8" fill="#c99a52" />
        ))}
        <ellipse cx="72" cy="96" rx="7" ry="4.6" fill="#8a93a8" />
        <ellipse cx="70" cy="94.6" rx="4" ry="1.8" fill="#c9cfdc" />
        <path className="shop-sway" d="M28 98 Q22 82 30 70 Q36 82 31 98" fill="#2fbf71" />
        <path className="shop-sway" d="M33 98 Q34 86 40 78 Q40 90 36 98" fill="#1f9a58" style={{ animationDelay: '-.6s' }} />
        <path className="shop-sway" style={{ animationDelay: '-1s' }} d="M90 98 Q84 78 94 64 Q98 80 94 98" fill="#27ad65" />
        <g className="shop-swim">
          <path d="M62 66 L72 59 L70 66 L72 73 Z" fill="#ff8a3d" />
          <path d="M42 66 Q52 56 64 66 Q52 76 42 66 Z" fill={url('fish')} />
          <path d="M50 60 Q54 56 58 61 Z" fill="#ff8a3d" />
          <path d="M51 62 L51 70 M55 61 L55 71" stroke="#fff" strokeOpacity=".7" strokeWidth="1.4" />
          <circle cx="46.6" cy="64.6" r="1.6" fill="#fff" />
          <circle cx="46.4" cy="64.8" r=".9" fill={INK} />
        </g>
        <g className="shop-swim" style={{ animationDelay: '-3s', animationDirection: 'reverse' }}>
          <path d="M70 82 Q77 75 86 82 Q77 89 70 82 Z" fill="#ffd34d" />
          <path d="M70 82 L63 77 L64.4 82 L63 87 Z" fill="#ffc21c" />
          <circle cx="81.4" cy="81" r="1.1" fill={INK} />
        </g>
        {[0, 1, 2].map((i) => (
          <circle key={i} className="shop-bubble" style={{ animationDelay: `${i * 0.7}s` }} cx={36 + i * 3} cy="90" r={1.6 + i * 0.4} fill="none" stroke="#fff" strokeWidth=".8" opacity=".9" />
        ))}
      </g>
      <rect x="14" y="40" width="92" height="64" rx="4" fill="none" stroke="#bfe6ff" strokeWidth="2" />
      <rect x="10" y="35" width="100" height="7" rx="3" fill={url('lid')} />
      <rect x="10" y="102" width="100" height="6" rx="2" fill={url('lid')} />
      <Shine d="M19 50 L19 96" w={3} o={0.45} />
      <Shine d="M24 50 L24 62" w={1.2} o={0.4} />
    </g>
  )
}

/* ---------------- Troféu ---------------- */

export function Trofeu() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('g')} x2={1} y2={0} stops={MAT.gold} />
        <Lin id={u('gv')} stops={[[0, '#ffe58a'], [1, '#d08a0a']]} />
        <Lin id={u('base')} stops={[[0, '#3a3f4d'], [1, '#1d2029']]} />
        <Lin id={u('plate')} x2={1} y2={0} stops={MAT.gold} />
      </defs>
      <Ground rx={28} />
      <path d="M36 96 L84 96 L86 106 Q86 108 84 108 L36 108 Q34 108 34 106 Z" fill={url('base')} />
      <rect x="40" y="89" width="40" height="9" rx="2" fill="#2b2f3a" />
      <rect x="47" y="99" width="26" height="6" rx="1.2" fill={url('plate')} />
      <path d="M50 102 L70 102" stroke="#8a5a0a" strokeOpacity=".5" strokeWidth=".8" />
      <path d="M53 76 L67 76 L71 89 L49 89 Z" fill={url('g')} />
      <ellipse cx="60" cy="76" rx="7" ry="2" fill="#c47a06" />
      <path d="M31 25 Q20 25 20 38 Q21 53 40 59" fill="none" stroke={url('gv')} strokeWidth="5.5" strokeLinecap="round" />
      <path d="M89 25 Q100 25 100 38 Q99 53 80 59" fill="none" stroke={url('gv')} strokeWidth="5.5" strokeLinecap="round" />
      <path d="M31 16 L89 16 Q89 64 60 74 Q31 64 31 16 Z" fill={url('g')} />
      <path d="M31 16 L89 16 L88.6 22 L31.4 22 Z" fill="#c47a06" opacity=".35" />
      <ellipse cx="60" cy="16" rx="29" ry="3.4" fill="#ffe58a" />
      <ellipse cx="60" cy="16" rx="25" ry="2" fill="#d99a14" />
      <circle cx="60" cy="40" r="11" fill="#d99a14" opacity=".55" />
      <path d="M60 30.5 L62.9 36.6 L69.5 37.3 L64.6 41.7 L66 48.3 L60 45 L54 48.3 L55.4 41.7 L50.5 37.3 L57.1 36.6 Z" fill="#fff6cf" />
      <path className="shop-glint" d="M39 22 Q39 46 50 60" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="3.2" strokeLinecap="round" />
      <Sparkle x={92} y={14} s={1.1} c="#fff3b0" className="shop-twinkle" />
      <Sparkle x={26} y={70} s={0.8} c="#fff3b0" className="shop-twinkle" delay={0.8} />
    </g>
  )
}

/* ---------------- Gato dormindo ---------------- */

export function Gato() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Rad id={u('fur')} cx={0.4} cy={0.3} r={0.75} stops={[[0, '#ffc58a'], [0.6, '#ff9f4a'], [1, '#e07a2a']]} />
        <Lin id={u('cush')} stops={[[0, '#b3a8ff'], [1, '#6a58f0']]} />
      </defs>
      <Ground rx={48} ry={5} />
      <ellipse cx="60" cy="100" rx="47" ry="10.5" fill={url('cush')} />
      <ellipse cx="60" cy="96.5" rx="43" ry="7.6" fill="#a99dff" />
      {[34, 60, 86].map((x) => (
        <circle key={x} cx={x} cy="97" r="1.6" fill="#6a58f0" opacity=".6" />
      ))}
      <path d="M20 101 Q60 108 100 101" fill="none" stroke="#5546d8" strokeOpacity=".5" strokeWidth=".8" strokeDasharray="2 1.6" />
      <g className="shop-breathe" style={{ transformOrigin: '60px 96px' }}>
        <path d="M86 92 Q105 96 101 80 Q97 71 88 77" fill="none" stroke="#e8802e" strokeWidth="7.5" strokeLinecap="round" />
        <path d="M99 84 Q100 80 98 77" fill="none" stroke="#c55f18" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="62" cy="80" rx="31" ry="16.5" fill={url('fur')} />
        <path d="M46 68 Q51 80 46 93 M59 64 Q64 78 59 95 M73 66 Q78 80 73 95" fill="none" stroke="#d26a1e" strokeWidth="3.2" strokeLinecap="round" opacity=".8" />
        <circle cx="36" cy="82" r="14.5" fill={url('fur')} />
        <path d="M25 74 L23 61 L34 70 Z M40 70 L47 59 L49 72 Z" fill="#ff9f4a" />
        <path d="M26 72 L25 64.5 L31.5 70 Z M42 69 L46 62.5 L47 70.5 Z" fill="#ffc6d8" />
        <path d="M27.5 84 Q31 86.6 34.4 84 M38 84 Q41.4 86.6 45 84" fill="none" stroke="#5a3214" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M34.6 88.4 L36.4 90 L38.2 88.4" fill="#ff8fa8" stroke="#5a3214" strokeWidth="1" strokeLinejoin="round" />
        <path d="M24 88 L16 87 M24 90 L17 91.5 M48 88 L56 87 M48 90 L55 91.5" stroke="#fff" strokeOpacity=".8" strokeWidth=".7" strokeLinecap="round" />
        <ellipse cx="40" cy="95" rx="6.6" ry="3.6" fill="#fff1e2" />
        <ellipse cx="29" cy="92" rx="3.4" ry="2" fill="#ffb3a0" opacity=".5" />
        <Shine d="M50 68 Q62 63 76 66" w={2.4} o={0.35} />
      </g>
      <g className="capi-z" fill="#6a58f0" fontFamily="Sora, sans-serif" fontWeight="800">
        <text x="20" y="55" fontSize="12">
          z
        </text>
        <text x="11" y="43" fontSize="9">
          z
        </text>
      </g>
    </g>
  )
}

/* ---------------- Toca-discos ---------------- */

export function Vinil() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('case')} stops={MAT.woodDark} />
        <Lin id={u('top')} stops={MAT.wood} />
        <Lin id={u('arm')} x2={1} y2={0} stops={MAT.silver} />
      </defs>
      <Ground rx={54} />
      <rect x="7" y="64" width="106" height="41" rx="6" fill={url('case')} />
      {[72, 80, 88, 96].map((y, i) => (
        <path key={y} d={`M12 ${y} Q40 ${y - 2 + i} 70 ${y + 1} T108 ${y}`} fill="none" stroke="#5a3418" strokeOpacity=".25" strokeWidth=".8" />
      ))}
      <rect x="7" y="58" width="106" height="13" rx="5" fill={url('top')} />
      <Shine d="M11 59.6 L109 59.6" w={1} o={0.5} />
      <ellipse cx="50" cy="63" rx="37" ry="9.4" fill="#0b0c10" />
      <g transform="translate(50 61.6) scale(1 0.25)">
        <g className="shop-spin" style={{ transformOrigin: '0px 0px' }}>
          <circle r="36" fill="#15171e" />
          {[30, 25, 20, 15].map((r) => (
            <circle key={r} r={r} fill="none" stroke="#2b2f3a" strokeWidth="1.2" />
          ))}
          <circle r="11" fill="#ff5d8f" />
          <circle r="7" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1" />
          <circle r="1.6" fill="#d6dbe5" />
          <path d="M-31 -14 A34 34 0 0 1 -10 -32" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="4" strokeLinecap="round" />
          <path d="M28 16 A33 33 0 0 1 12 30" fill="none" stroke="#fff" strokeOpacity=".14" strokeWidth="3" strokeLinecap="round" />
        </g>
      </g>
      <circle cx="98" cy="61" r="5" fill={url('arm')} />
      <circle cx="98" cy="61" r="2" fill="#6f7891" />
      <path d="M98 61 L82 50 L68 57" fill="none" stroke={url('arm')} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="64.6" y="55" width="5" height="4" rx="1" fill="#3a3f4d" transform="rotate(-20 67 57)" />
      {[
        [96, 85, '#ffd34d'],
        [84, 85, '#2fcf9b'],
      ].map(([x, y, c]) => (
        <g key={x as number}>
          <circle cx={x as number} cy={y as number} r="4.4" fill="#2b1a0c" opacity=".35" />
          <circle cx={x as number} cy={(y as number) - 0.6} r="3.8" fill={c as string} />
          <circle cx={(x as number) - 1.2} cy={(y as number) - 1.8} r="1.2" fill="#fff" opacity=".7" />
        </g>
      ))}
      <rect x="16" y="80" width="40" height="14" rx="3" fill="#2b1a0c" opacity=".25" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <rect key={i} x={19 + i * 5.2} y="83" width="2.6" height="8" rx="1.3" fill="#2b1a0c" opacity=".35" />
      ))}
      <g className="shop-note" fill="#7c6bff">
        <ellipse cx="100" cy="36" rx="4.4" ry="3.4" transform="rotate(-20 100 36)" />
        <rect x="103" y="18" width="2" height="18" />
        <path d="M103 18 Q112 20 110 28" fill="none" stroke="#7c6bff" strokeWidth="2" />
      </g>
    </g>
  )
}

/* ---------------- O que já vem na mesa ---------------- */

export function Notebook() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('lid')} stops={[[0, '#a7aebd'], [1, '#7d8496']]} />
        <Lin id={u('base')} stops={[[0, '#c3c8d3'], [1, '#8f96a6']]} />
        <Lin id={u('gl')} x2={1} y2={1} stops={[[0, '#fff', 0.12], [0.5, '#fff', 0], [1, '#fff', 0]]} />
      </defs>
      <Ground rx={54} />
      <rect x="14" y="30" width="92" height="64" rx="5" fill={url('lid')} />
      <rect x="18.5" y="34.5" width="83" height="54" rx="2" fill="#171b28" />
      <CodeLines x={25} y={40} w={70} rows={6} gap={7} />
      <rect className="shop-blink" x="46" y="78" width="2" height="5" fill="#7ef0b5" />
      <rect x="18.5" y="34.5" width="83" height="54" rx="2" fill={url('gl')} />
      <path d="M5 94 L115 94 L109 104 Q108 106 105 106 L15 106 Q12 106 11 104 Z" fill={url('base')} />
      <path d="M5 94 L115 94 L114 96 L6 96 Z" fill="#dde1e9" />
      <rect x="47" y="98" width="26" height="3.4" rx="1.7" fill="#7d8496" />
      <circle cx="96" cy="91" r="1.6" fill="#ffcf4d" />
    </g>
  )
}

export function Copinho() {
  return (
    <g>
      <Ground rx={13} ry={3} />
      <path d="M48.6 83 L71.4 83 L68.4 106 Q68.2 107 67 107 L53 107 Q51.8 107 51.6 106 Z" fill="#f7f8fb" />
      <path d="M48.6 83 L71.4 83 L71 86 L49 86 Z" fill="#e3e6ee" />
      <path d="M62 83 L71.4 83 L68.4 106 Q68.2 107 67 107 L64 107 Z" fill="#dfe2ea" opacity=".6" />
      {[89, 94, 99, 104].map((y) => (
        <path key={y} d={`M${50 + (y - 86) * 0.13} ${y} L${70 - (y - 86) * 0.13} ${y}`} stroke="#d3d7e0" strokeWidth=".6" />
      ))}
      <ellipse cx="60" cy="83" rx="11.4" ry="2.6" fill="#6b3f22" />
      <ellipse cx="58" cy="82.6" rx="6" ry="1.2" fill="#a86a3a" opacity=".7" />
      <path className="shop-steam" d="M58 79 Q55 73 58 68 Q61 63 58 58" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".75" />
    </g>
  )
}

export function CadeiraPlastico() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('p')} x2={1} y2={0} stops={[[0, '#ffffff'], [1, '#d8dce5']]} />
      </defs>
      <Ground cy={110} rx={36} />
      <path d="M33 38 Q60 29 87 38 L84.5 72 L35.5 72 Z" fill={url('p')} />
      {[43, 53, 63, 73].map((x) => (
        <rect key={x} x={x} y="44" width="4.4" height="21" rx="2.2" fill="#c9ced9" />
      ))}
      <path d="M27 70 L93 70 L91 80 Q60 84 29 80 Z" fill={url('p')} />
      <path d="M27 70 L93 70" stroke="#fff" strokeWidth="1.2" />
      <path d="M32 80 L28 108 M88 80 L92 108 M44 81 L42 106 M76 81 L78 106" stroke="#d3d7e0" strokeWidth="5" strokeLinecap="round" />
      <Shine d="M38 40 Q60 33 82 40" w={1.2} o={0.9} />
    </g>
  )
}

/* ---------------- Confortos ---------------- */

export function CafeArt() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('cup')} x2={1} y2={0} stops={[[0, '#ffb08f'], [0.4, '#ff8a5c'], [1, '#d9603a']]} />
        <Lin id={u('dish')} stops={[[0, '#f6f7fb'], [1, '#cfd5e0']]} />
        <Rad id={u('cof')} cx={0.4} cy={0.4} stops={[[0, '#c98b55'], [0.4, '#7a4a2a'], [1, '#4a2a16']]} />
      </defs>
      <Ground cy={104} rx={36} ry={6} />
      <ellipse cx="60" cy="100" rx="33" ry="7.6" fill={url('dish')} />
      <ellipse cx="60" cy="98.6" rx="24" ry="4.6" fill="#e3e7ee" />
      <path d="M82 60 Q99 60 97 74 Q95 87 79 87" fill="none" stroke="#d9603a" strokeWidth="6.4" strokeLinecap="round" />
      <path d="M37 52 L83 52 L79 92 Q78 98 70 98 L50 98 Q42 98 41 92 Z" fill={url('cup')} />
      <ellipse cx="60" cy="52" rx="23" ry="5.4" fill="#ffb08f" />
      <ellipse cx="60" cy="52.6" rx="20" ry="4" fill={url('cof')} />
      <path d="M54 52 Q60 49 66 52 Q60 55 54 52 Z" fill="#f3d2b0" opacity=".8" />
      <Shine d="M45 60 L47.4 88" w={4} o={0.35} />
      <path d="M52 72 C47 68 47 63 50.6 62 C53 61.4 54.6 63.2 54.6 64.4 C54.6 63.2 56.2 61.4 58.6 62 C62.2 63 62 68 52 72 Z" fill="#fff" opacity=".85" transform="translate(5 6)" />
      {[50, 60, 70].map((x, i) => (
        <path key={x} className="shop-steam" style={{ animationDelay: `${i * 0.5}s` }} d={`M${x} 44 Q${x - 4} 36 ${x} 28 Q${x + 4} 20 ${x} 12`} fill="none" stroke="#c9cede" strokeWidth="3" strokeLinecap="round" />
      ))}
    </g>
  )
}

export function TrocaArt() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('a')} stops={[[0, '#3e63f2'], [1, '#7f9bff']]} x2={1} y2={0} />
        <Lin id={u('b')} stops={[[0, '#ff8a5c'], [1, '#ffb08f']]} x2={1} y2={0} />
      </defs>
      <Ground rx={40} />
      <g transform="rotate(-8 46 62)">
        <rect x="18" y="27" width="50" height="66" rx="7" fill="#0b1026" opacity=".1" transform="translate(2 3)" />
        <rect x="18" y="27" width="50" height="66" rx="7" fill="#e6e9f0" />
        <rect x="18" y="27" width="50" height="12" rx="6" fill="#c9cfdc" />
        <rect x="26" y="46" width="30" height="4" rx="2" fill="#a9b1c4" />
        <rect x="26" y="55" width="22" height="3" rx="1.5" fill="#c5cbd8" />
        <rect x="26" y="63" width="26" height="3" rx="1.5" fill="#c5cbd8" />
      </g>
      <g transform="rotate(7 76 63)">
        <rect x="52" y="30" width="50" height="66" rx="7" fill="#0b1026" opacity=".14" transform="translate(2 3)" />
        <rect x="52" y="30" width="50" height="66" rx="7" fill="#fff" />
        <rect x="52" y="30" width="50" height="13" rx="6.5" fill="#2fcf9b" />
        <rect x="52" y="38" width="50" height="5" fill="#2fcf9b" />
        <circle cx="60" cy="36.6" r="2.4" fill="#fff" opacity=".8" />
        <rect x="60" y="51" width="30" height="4" rx="2" fill={INK} opacity=".75" />
        <rect x="60" y="61" width="24" height="3" rx="1.5" fill="#aab2c5" />
        <rect x="60" y="69" width="28" height="3" rx="1.5" fill="#aab2c5" />
        <path d="M60 81 l4 4 8 -8" fill="none" stroke="#2fcf9b" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <path d="M30 18 Q60 0 92 18" fill="none" stroke={url('a')} strokeWidth="5" strokeLinecap="round" />
      <path d="M85 8 L94 19 L80.6 22.4" fill="none" stroke="#7f9bff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M90 107 Q60 121 28 105" fill="none" stroke={url('b')} strokeWidth="5" strokeLinecap="round" />
      <path d="M34 115 L26 104 L38.6 100" fill="none" stroke="#ff8a5c" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  )
}

export function FolgaArt() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('top')} stops={[[0, '#ff7a86'], [1, '#e2414f']]} />
        <Rad id={u('sun')} cx={0.4} cy={0.35} stops={[[0, '#fff3a6'], [0.6, '#ffd34d'], [1, '#f0a91c']]} />
      </defs>
      <Ground rx={40} />
      <rect x="20" y="20" width="80" height="86" rx="11" fill="#0b1026" opacity=".12" transform="translate(2 3)" />
      <rect x="20" y="20" width="80" height="86" rx="11" fill="#fff" />
      <path d="M20 31 Q20 20 31 20 L89 20 Q100 20 100 31 L100 42 L20 42 Z" fill={url('top')} />
      <Shine d="M26 25 L94 25" w={1.4} o={0.5} />
      {[38, 60, 82].map((x) => (
        <g key={x}>
          <rect x={x - 3.4} y="12" width="6.8" height="15" rx="3.4" fill="#3a3f4d" />
          <rect x={x - 1.6} y="13.4" width="1.6" height="9" rx=".8" fill="#fff" opacity=".35" />
        </g>
      ))}
      <g className="shop-spin" style={{ transformOrigin: '60px 72px', animationDuration: '18s' }}>
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} d="M60 50 L63 57 L57 57 Z" fill="#ffb648" transform={`rotate(${i * 45} 60 72)`} />
        ))}
      </g>
      <circle cx="60" cy="72" r="13" fill={url('sun')} />
      <path d="M54 70 Q56 68 58 70 M62 70 Q64 68 66 70" fill="none" stroke="#8a5a0a" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M55 75 Q60 79 65 75" fill="none" stroke="#8a5a0a" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M48 96 Q60 90 72 96" fill="none" stroke="#2fcf9b" strokeWidth="3" strokeLinecap="round" />
      <rect x="20" y="20" width="80" height="86" rx="11" fill="none" stroke="#d6dbe5" strokeWidth="1" />
    </g>
  )
}

export { Rad }
