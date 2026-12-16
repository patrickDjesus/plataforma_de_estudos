import { Lin, Rad, useUid } from './artKit'
import { Box, Cyl, Shadow, ell, faceTop, faceY, iso, poly } from './IsoKit'

/*
 * Itens da mesa no padrão isométrico (teste v140): mesma luz, 3 tons por material,
 * detalhes colados nas faces. Ver regras em IsoKit.tsx.
 */

/* ---------------- Luminária ---------------- */
export function LuminariaIso() {
  const { u, url } = useUid()
  const p = iso(60, 100)
  const base = p(-14, 6, 6)
  const j1 = p(-8, 2, 46)
  const head = p(12, -8, 58)
  return (
    <g>
      <defs>
        <Rad id={u('pool')} stops={[[0, '#ffd98a', 0.55], [0.6, '#ffd98a', 0.18], [1, '#ffd98a', 0]]} />
        <Lin id={u('beam')} x1={0.5} y1={0} x2={0.5} y2={1} stops={[[0, '#fff1c2', 0.55], [1, '#fff1c2', 0]]} />
        <Lin id={u('bside')} x2={1} y2={0} stops={[[0, '#4d5a72'], [0.45, '#2f3a50'], [1, '#1b2232']]} />
        <Lin id={u('arm')} x2={1} y2={0} stops={[[0, '#9fb0c8'], [0.5, '#5d6c85'], [1, '#384459']]} />
        <Lin id={u('shade')} x1={0} y1={0} x2={1} y2={0.6} stops={[[0, '#5fe0cf'], [0.45, '#1fa597'], [1, '#0b5f5a']]} />
        <Rad id={u('in')} cx={0.5} cy={0.4} stops={[[0, '#fffbea'], [0.5, '#ffe7a3'], [1, '#f2b84b']]} />
        <Rad id={u('joint')} cx={0.35} cy={0.3} stops={[[0, '#ffffff'], [0.4, '#c9d3e2'], [1, '#56627a']]} />
      </defs>
      <Shadow p={p} x={-14} y={6} r={22} id={u('sh')} />
      <ellipse cx={p(16, 4, 0)[0]} cy={p(16, 4, 0)[1]} rx="34" ry="13" fill={url('pool')} />
      <path d={`M${head[0] - 6} ${head[1] + 12} L${p(22, 2, 0)[0] - 26} ${p(22, 2, 0)[1]} L${p(22, 2, 0)[0] + 22} ${p(22, 2, 0)[1] - 4} L${head[0] + 14} ${head[1] + 6} Z`} fill={url('beam')} className="shop-glow" />
      <Cyl p={p} x={-14} y={6} z={0} r={13} h={6} side={url('bside')} top="#56637c" />
      <ellipse cx={base[0]} cy={base[1]} rx="5" ry="2.8" fill="#2a3346" />
      <path d={`M${base[0]} ${base[1]} L${j1[0]} ${j1[1]}`} stroke={url('arm')} strokeWidth="4.2" strokeLinecap="round" />
      <path d={`M${j1[0]} ${j1[1]} L${head[0]} ${head[1]}`} stroke={url('arm')} strokeWidth="4.2" strokeLinecap="round" />
      <path d={`M${base[0] - 1.4} ${base[1] - 3} L${j1[0] - 1.4} ${j1[1] + 2}`} stroke="#fff" strokeOpacity=".45" strokeWidth=".9" strokeLinecap="round" />
      <path d={`M${j1[0] + 2} ${j1[1] - 1.4} L${head[0] - 2} ${head[1] - 1.4}`} stroke="#fff" strokeOpacity=".45" strokeWidth=".9" strokeLinecap="round" />
      <path d={`M${base[0] + 3} ${base[1] - 6} Q${j1[0] + 8} ${(base[1] + j1[1]) / 2} ${j1[0] + 3} ${j1[1] + 6}`} fill="none" stroke="#2b3346" strokeWidth=".8" opacity=".6" />
      <circle cx={j1[0]} cy={j1[1]} r="4" fill={url('joint')} />
      <g transform={`translate(${head[0]} ${head[1]}) rotate(28)`}>
        <path d="M-15 10 Q-15 -8 0 -9 Q15 -8 15 10 Z" fill={url('shade')} />
        <path d="M-9 -4 Q-4 -8 3 -8" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="1.4" strokeLinecap="round" />
        <ellipse cx="0" cy="10" rx="15" ry="4.6" fill="#0d4d49" />
        <ellipse cx="0" cy="10.6" rx="13" ry="3.6" fill={url('in')} />
        <circle cx="0" cy="9" r="5" fill="#fffdf2" />
        <circle cx="0" cy="-9.5" r="3" fill={url('joint')} />
      </g>
    </g>
  )
}

/* ---------------- Cafeteira ---------------- */
export function CafeteiraIso() {
  const { u, url } = useUid()
  const p = iso(60, 90)
  const cup = p(4, 21, 5)
  return (
    <g>
      <defs>
        <Lin id={u('cav')} stops={[[0, '#2a1d17'], [1, '#4b362b']]} />
        <Lin id={u('chrome')} x2={1} y2={0} stops={[[0, '#ffffff'], [0.35, '#d6dce6'], [0.7, '#8d98ab'], [1, '#c7cfdb']]} />
        <Lin id={u('cupS')} x2={1} y2={0} stops={[[0, '#ffffff'], [0.6, '#e8ebf1'], [1, '#b9c0cd']]} />
        <Rad id={u('gauge')} cx={0.4} cy={0.35} stops={[[0, '#ffffff'], [1, '#dfe3ea']]} />
        <Rad id={u('coffee')} cx={0.4} cy={0.4} stops={[[0, '#c58a5a'], [0.5, '#7a4a2a'], [1, '#4a2a17']]} />
      </defs>
      <Shadow p={p} x={0} y={4} r={30} id={u('sh')} />
      <Box p={p} x={-16} y={-14} z={0} w={34} d={30} h={8} t={{ top: '#f3e6d3', left: '#e2cdb2', right: '#b99a7a' }} />
      <Box p={p} x={-16} y={-14} z={8} w={34} d={16} h={50} t={{ top: '#fbf1e3', left: '#ead8c0', right: '#c4a685' }} />
      <Box p={p} x={-16} y={-14} z={48} w={34} d={30} h={10} t={{ top: '#fbf1e3', left: '#ead8c0', right: '#c4a685' }} />
      {/* fundo do vão */}
      <path d={poly([p(-16, 2, 8), p(18, 2, 8), p(18, 2, 48), p(-16, 2, 48)])} fill={url('cav')} opacity=".9" />
      <path d={poly([p(-16, 2, 8), p(18, 2, 8), p(18, 16, 8), p(-16, 16, 8)])} fill="#d8c3a6" />
      {/* bandeja */}
      <Box p={p} x={-10} y={10} z={8} w={24} d={14} h={2.4} t={{ top: '#dfe4ec', left: '#aeb7c6', right: '#7f8a9e' }} />
      <g transform={faceTop(p, -8, 12, 10.4)} opacity=".5">
        {[0, 1, 2, 3, 4].map((i) => (
          <rect key={i} x={i * 4.2} y="0" width="2" height="10" rx="1" fill="#7f8a9e" />
        ))}
      </g>
      {/* grupo e bico */}
      <Cyl p={p} x={4} y={8} z={40} r={6} h={6} side={url('chrome')} top="#eef1f6" rim={false} />
      <path d={`M${p(4, 8, 40)[0] - 1.4} ${p(4, 8, 40)[1]} L${p(4, 8, 40)[0] - 1.4} ${p(4, 8, 36)[1]} L${p(4, 8, 40)[0] + 1.4} ${p(4, 8, 36)[1]} L${p(4, 8, 40)[0] + 1.4} ${p(4, 8, 40)[1]} Z`} fill="#6b7488" />
      <path d={`M${p(4, 8, 40)[0] + 7} ${p(4, 8, 40)[1] - 2} L${p(4, 8, 40)[0] + 22} ${p(4, 8, 40)[1] + 5}`} stroke="#2b2f3a" strokeWidth="2.6" strokeLinecap="round" />
      <path d={`M${p(4, 8, 36)[0]} ${p(4, 8, 36)[1]} L${p(4, 8, 36)[0]} ${cup[1] - 13}`} stroke="#6b3f22" strokeWidth="1.1" strokeDasharray="1.6 1.4" />
      {/* xícara */}
      <Cyl p={p} x={4} y={21} z={5.5} r={5.4} h={8} side={url('cupS')} top="#f7f8fb" rim={false} />
      <ellipse cx={cup[0]} cy={cup[1] - 8.6} rx={ell(4.4).rx} ry={ell(4.4).ry} fill={url('coffee')} />
      <path d={`M${cup[0] + 6.4} ${cup[1] - 6} Q${cup[0] + 10.6} ${cup[1] - 5} ${cup[0] + 6.6} ${cup[1] - 1.4}`} fill="none" stroke="#d3d8e2" strokeWidth="1.8" />
      <path className="shop-steam" d={`M${cup[0] - 1} ${cup[1] - 12} Q${cup[0] - 5} ${cup[1] - 18} ${cup[0] - 1} ${cup[1] - 24} Q${cup[0] + 3} ${cup[1] - 30} ${cup[0] - 1} ${cup[1] - 36}`} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".8" />
      {/* painel na frente de cima */}
      <g transform={faceY(p, -16, 16, 58)}>
        <rect x="3" y="2.5" width="28" height="6" rx="2" fill="#3b2c24" />
        <circle cx="8" cy="5.5" r="1.4" fill="#7ef0b5" />
        <circle cx="13" cy="5.5" r="1.4" fill="#ffd34d" />
        <rect x="19" y="4.2" width="9" height="2.6" rx="1.3" fill="#6b564a" />
      </g>
      {/* manômetro no lado */}
      <g transform={`matrix(0.866 -0.5 0 1 ${p(18, -6, 40)[0]} ${p(18, -6, 40)[1]})`}>
        <circle cx="0" cy="0" r="5.4" fill="#8d98ab" />
        <circle cx="0" cy="0" r="4.4" fill={url('gauge')} />
        <path d="M0 0 L2.6 -2.4" stroke="#e5484d" strokeWidth="1" strokeLinecap="round" />
      </g>
      {/* xicrinhas em cima */}
      <Cyl p={p} x={-6} y={-4} z={58} r={3.6} h={4.4} side={url('cupS')} top="#f7f8fb" rim={false} />
      <Cyl p={p} x={4} y={-8} z={58} r={3.6} h={4.4} side={url('cupS')} top="#f7f8fb" rim={false} />
    </g>
  )
}

/* ---------------- Aquário ---------------- */
export function AquarioIso() {
  const { u, url } = useUid()
  const p = iso(60, 100)
  const X0 = -28,
    X1 = 26,
    Y0 = -14,
    Y1 = 14,
    W = 34
  const wl = poly([p(X0, Y1, 6), p(X1, Y1, 6), p(X1, Y1, W), p(X0, Y1, W)])
  const wr = poly([p(X1, Y0, 6), p(X1, Y1, 6), p(X1, Y1, W), p(X1, Y0, W)])
  const wt = poly([p(X0, Y0, W), p(X1, Y0, W), p(X1, Y1, W), p(X0, Y1, W)])
  return (
    <g>
      <defs>
        <Lin id={u('wl')} stops={[[0, '#5fc8f0', 0.85], [1, '#1d6fb5', 0.95]]} />
        <Lin id={u('wr')} stops={[[0, '#3a9bd6', 0.9], [1, '#145691', 0.95]]} />
        <Lin id={u('back')} stops={[[0, '#bfe7ff'], [1, '#7cc3ea']]} />
        <Lin id={u('fish')} x2={1} y2={0} stops={[[0, '#ffc27a'], [1, '#ff6a2b']]} />
        <Lin id={u('ray')} stops={[[0, '#fff', 0.35], [1, '#fff', 0]]} />
      </defs>
      <Shadow p={p} x={-1} y={0} r={36} id={u('sh')} />
      {/* base preta */}
      <Box p={p} x={X0 - 2} y={Y0 - 2} z={0} w={X1 - X0 + 4} d={Y1 - Y0 + 4} h={6} t={{ top: '#3e4556', left: '#2a3040', right: '#1a1f2b' }} />
      {/* fundo (paredes de trás) */}
      <path d={poly([p(X0, Y0, 6), p(X1, Y0, 6), p(X1, Y0, 42), p(X0, Y0, 42)])} fill={url('back')} />
      <path d={poly([p(X0, Y0, 6), p(X0, Y1, 6), p(X0, Y1, 42), p(X0, Y0, 42)])} fill="#a6d8f3" />
      {/* areia */}
      <Box p={p} x={X0} y={Y0} z={6} w={X1 - X0} d={Y1 - Y0} h={6} t={{ top: '#f2d39a', left: '#dcb371', right: '#b88d4e' }} edge={false} />
      {/* pedra e plantas */}
      <ellipse cx={p(10, -4, 12)[0]} cy={p(10, -4, 12)[1] - 2} rx="8" ry="5" fill="#7d8799" />
      <ellipse cx={p(10, -4, 12)[0] - 2} cy={p(10, -4, 12)[1] - 4} rx="5" ry="2.4" fill="#b7c0cf" />
      {[
        [-20, -6, 22, '#2fbf71'],
        [-14, -10, 16, '#1f9a58'],
        [16, -10, 26, '#27ad65'],
        [20, 4, 14, '#36c97a'],
      ].map(([x, y, h, c], i) => {
        const [a, b] = p(x as number, y as number, 12)
        return <path key={i} className="shop-sway" style={{ animationDelay: `${-i * 0.5}s` }} d={`M${a - 2} ${b} Q${a - 7} ${b - (h as number) * 0.5} ${a} ${b - (h as number)} Q${a + 4} ${b - (h as number) * 0.5} ${a + 2} ${b} Z`} fill={c as string} />
      })}
      {/* água */}
      <path d={wr} fill={url('wr')} />
      <path d={wl} fill={url('wl')} />
      <path d={wt} fill="#a9e6ff" opacity=".75" />
      <path d={`M${p(X0 + 8, Y0 + 6, W).join(' ')} Q${p(X0 + 20, Y0 + 2, W)[0]} ${p(X0 + 20, Y0 + 2, W)[1] + 2} ${p(X0 + 30, Y0 + 8, W).join(' ')}`} fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth=".9" />
      {/* raios de luz na frente */}
      <g transform={faceY(p, X0, Y1, W)}>
        {[8, 24, 40].map((x, i) => (
          <path key={x} d={`M${x} 0 L${x + 6} 0 L${x - 2 + i} 28 L${x - 9 + i} 28 Z`} fill={url('ray')} />
        ))}
        <g className="shop-swim">
          <path d="M26 12 Q33 5 41 12 Q33 19 26 12 Z" fill={url('fish')} />
          <path d="M40 12 L47 7 L46 12 L47 17 Z" fill="#ff8a3d" />
          <path d="M32 8.5 L32 15.5" stroke="#fff" strokeOpacity=".7" strokeWidth="1.2" />
          <circle cx="29" cy="11" r="1" fill="#1b2232" />
        </g>
        <g className="shop-swim" style={{ animationDelay: '-3s', animationDirection: 'reverse' }}>
          <path d="M8 20 Q13 15 19 20 Q13 25 8 20 Z" fill="#ffd34d" />
          <path d="M8 20 L3 16.5 L4 20 L3 23.5 Z" fill="#ffb21c" />
          <circle cx="16" cy="19.4" r=".8" fill="#1b2232" />
        </g>
        {[0, 1, 2].map((i) => (
          <circle key={i} className="shop-bubble" style={{ animationDelay: `${i * 0.7}s` }} cx={48 + i * 2} cy="24" r={1.2 + i * 0.3} fill="none" stroke="#fff" strokeWidth=".7" />
        ))}
      </g>
      {/* vidro acima da água e quinas */}
      <path d={poly([p(X0, Y1, W), p(X1, Y1, W), p(X1, Y1, 42), p(X0, Y1, 42)])} fill="#e9f8ff" opacity=".35" />
      <path d={poly([p(X1, Y0, W), p(X1, Y1, W), p(X1, Y1, 42), p(X1, Y0, 42)])} fill="#d8f1ff" opacity=".3" />
      <path d={`M${p(X0, Y1, 6).join(' ')} L${p(X0, Y1, 42).join(' ')} L${p(X1, Y1, 42).join(' ')} L${p(X1, Y1, 6).join(' ')} M${p(X1, Y1, 42).join(' ')} L${p(X1, Y0, 42).join(' ')} L${p(X1, Y0, 6).join(' ')} M${p(X0, Y1, 42).join(' ')} L${p(X0, Y0, 42).join(' ')} L${p(X1, Y0, 42).join(' ')}`} fill="none" stroke="#e8f7ff" strokeWidth="1.1" strokeLinejoin="round" opacity=".9" />
      <g transform={faceY(p, X0, Y1, 42)}>
        <path d="M5 5 L5 30" stroke="#fff" strokeOpacity=".55" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M9 5 L9 12" stroke="#fff" strokeOpacity=".45" strokeWidth="1" strokeLinecap="round" />
      </g>
    </g>
  )
}

/* ---------------- Gato dorminhoco ---------------- */
export function GatoIso() {
  const { u, url } = useUid()
  const p = iso(60, 92)
  const [cx, cy] = p(0, 0, 9)
  return (
    <g>
      <defs>
        <Lin id={u('cs')} x2={1} y2={0} stops={[[0, '#8f80ff'], [0.5, '#6a58e8'], [1, '#4334b8']]} />
        <Rad id={u('ct')} cx={0.4} cy={0.35} r={0.7} stops={[[0, '#c9c0ff'], [1, '#8f80ff']]} />
        <Rad id={u('fur')} cx={0.32} cy={0.25} r={0.85} stops={[[0, '#ffd3a1'], [0.45, '#f7a259'], [1, '#c8661f']]} />
        <Rad id={u('ao')} stops={[[0, '#2a1f7a', 0.45], [1, '#2a1f7a', 0]]} />
        <clipPath id={u('clip')}>
          <ellipse cx={cx + 3} cy={cy - 12} rx="27" ry="15" />
        </clipPath>
      </defs>
      <Shadow p={p} r={34} id={u('sh')} />
      <Cyl p={p} x={0} y={0} z={0} r={28} h={9} side={url('cs')} top={url('ct')} rim={false} />
      <path d={`M${cx - 34.3} ${cy} Q${cx} ${cy + 24} ${cx + 34.3} ${cy}`} fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth=".8" strokeDasharray="2 1.6" />
      <ellipse cx={cx + 3} cy={cy - 1} rx="30" ry="8" fill={url('ao')} />
      <g className="shop-breathe" style={{ transformOrigin: `${cx}px ${cy}px` }}>
        <ellipse cx={cx + 3} cy={cy - 12} rx="27" ry="15" fill={url('fur')} />
        <g clipPath={`url(#${u('clip')})`} fill="none" stroke="#b4561a" strokeWidth="2.6" strokeLinecap="round" opacity=".55">
          <path d={`M${cx - 4} ${cy - 28} Q${cx + 1} ${cy - 14} ${cx - 3} ${cy}`} />
          <path d={`M${cx + 8} ${cy - 28} Q${cx + 13} ${cy - 14} ${cx + 9} ${cy}`} />
          <path d={`M${cx + 19} ${cy - 25} Q${cx + 23} ${cy - 13} ${cx + 20} ${cy - 2}`} />
        </g>
        <path d={`M${cx - 6} ${cy - 25} Q${cx + 6} ${cy - 29} ${cx + 18} ${cy - 25}`} fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1.8" strokeLinecap="round" />
        {/* rabo na frente */}
        <path d={`M${cx + 27} ${cy - 8} Q${cx + 24} ${cy + 6} ${cx + 2} ${cy + 3} Q${cx - 12} ${cy + 2} ${cx - 16} ${cy - 2}`} fill="none" stroke="#e98a3c" strokeWidth="6.5" strokeLinecap="round" />
        <path d={`M${cx + 22} ${cy - 2} Q${cx + 14} ${cy + 3} ${cx + 4} ${cy + 1.6}`} fill="none" stroke="#ffd3a1" strokeOpacity=".7" strokeWidth="1.6" strokeLinecap="round" />
        {/* cabeça */}
        <circle cx={cx - 20} cy={cy - 10} r="12.5" fill={url('fur')} />
        <path d={`M${cx - 30} ${cy - 17} L${cx - 31} ${cy - 29} L${cx - 22} ${cy - 21} Z`} fill="#f39a4d" />
        <path d={`M${cx - 18} ${cy - 21.5} L${cx - 11} ${cy - 30} L${cx - 10.5} ${cy - 18} Z`} fill="#d97a2e" />
        <path d={`M${cx - 29.5} ${cy - 19} L${cx - 30} ${cy - 25.5} L${cx - 25} ${cy - 21} Z`} fill="#ffc1cf" />
        <path d={`M${cx - 29} ${cy - 9} Q${cx - 26} ${cy - 7} ${cx - 23} ${cy - 9} M${cx - 18} ${cy - 9} Q${cx - 15} ${cy - 7} ${cx - 12} ${cy - 9}`} fill="none" stroke="#5a2e10" strokeWidth="1.4" strokeLinecap="round" />
        <path d={`M${cx - 21.6} ${cy - 5} L${cx - 20} ${cy - 3.6} L${cx - 18.4} ${cy - 5} Z`} fill="#ff8fa8" />
        <ellipse cx={cx - 20} cy={cy - 1.5} rx="6" ry="3" fill="#fff2e2" />
        <path d={`M${cx - 28} ${cy - 18} Q${cx - 24} ${cy - 22} ${cx - 18} ${cy - 21}`} fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.3" strokeLinecap="round" />
      </g>
    </g>
  )
}

/* ---------------- Toca-discos ---------------- */
export function VinilIso() {
  const { u, url } = useUid()
  const p = iso(62, 86)
  const X0 = -30,
    Y0 = -22,
    H = 14
  return (
    <g>
      <defs>
        <Lin id={u('lid')} stops={[[0, '#cfd8ea', 0.28], [1, '#8b95ab', 0.18]]} />
        <Lin id={u('gold')} x2={1} y2={1} stops={[[0, '#fff1b0'], [0.4, '#ffcf4a'], [0.7, '#d99a12'], [1, '#ffe08a']]} />
        <Lin id={u('arm')} x2={1} y2={0} stops={[[0, '#ffffff'], [0.5, '#c5ccd8'], [1, '#7d879a']]} />
      </defs>
      <Shadow p={p} x={0} y={0} r={42} id={u('sh')} />
      {/* tampa de acrílico aberta atrás */}
      <path d={poly([p(X0, Y0, H), p(30, Y0, H), p(30, Y0 - 8, H + 34), p(X0, Y0 - 8, H + 34)])} fill={url('lid')} stroke="#e8eef8" strokeOpacity=".7" strokeWidth=".9" />
      <path d={`M${p(X0 + 6, Y0 - 1, H + 6).join(' ')} L${p(X0 + 14, Y0 - 6, H + 30).join(' ')}`} stroke="#fff" strokeOpacity=".5" strokeWidth="2" strokeLinecap="round" />
      {/* móvel de nogueira */}
      <Box p={p} x={X0} y={Y0} z={0} w={60} d={44} h={H} t={{ top: '#c98a52', left: '#a8693a', right: '#7a4824' }} />
      <g transform={faceY(p, X0, 22, H)} opacity=".35" fill="none" stroke="#5a3214" strokeWidth=".7">
        <path d="M2 4 Q20 2 36 5 T60 4" />
        <path d="M2 8 Q24 7 40 10 T60 9" />
        <path d="M2 11.5 Q18 10 34 12.5 T60 12" />
      </g>
      {/* botões dourados na frente */}
      <g transform={faceY(p, X0, 22, H)}>
        <circle cx="44" cy="7" r="3.2" fill={url('gold')} />
        <circle cx="53" cy="7" r="3.2" fill={url('gold')} />
        <rect x="6" y="5.6" width="18" height="2.8" rx="1.4" fill="#5a3214" opacity=".55" />
      </g>
      {/* tampo: prato, disco e braço */}
      <g transform={faceTop(p, X0, Y0, H)}>
        <rect x="2" y="2" width="56" height="40" rx="3" fill="#b9793f" opacity=".35" />
        <circle cx="22" cy="22" r="19" fill="#2b2f3a" />
        <circle cx="22" cy="22" r="17.4" fill="#121419" />
        <g className="shop-spin" style={{ transformOrigin: '22px 22px' }}>
          {[15, 12.5, 10, 7.5].map((r) => (
            <circle key={r} cx="22" cy="22" r={r} fill="none" stroke="#2a2e38" strokeWidth=".7" />
          ))}
          <circle cx="22" cy="22" r="5.2" fill={url('gold')} />
          <path d="M9 13 A16 16 0 0 1 18 6.6" fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="2.2" strokeLinecap="round" />
        </g>
        <circle cx="22" cy="22" r="1" fill="#e9edf3" />
        <circle cx="50" cy="8" r="4.4" fill="#4a5064" />
        <circle cx="50" cy="8" r="2.6" fill={url('arm')} />
        <path d="M50 8 L47 30 L35 33" fill="none" stroke={url('arm')} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="31.5" y="31" width="5" height="3.6" rx=".8" fill="#2b2f3a" transform="rotate(-12 34 33)" />
        <rect x="45" y="34" width="10" height="5" rx="1.4" fill="#3a2414" opacity=".6" />
      </g>
      <g className="shop-note" fill="#ffcf4a">
        <ellipse cx="104" cy="26" rx="3.6" ry="2.8" transform="rotate(-20 104 26)" />
        <rect x="106.6" y="11" width="1.6" height="15" />
      </g>
    </g>
  )
}

/* ---------------- Árvore de Natal ---------------- */
export function ArvoreIso() {
  const { u, url } = useUid()
  const p = iso(60, 104)
  const [cx, cy] = p(0, 0, 0)
  const tier = (base: number, top: number, r: number) => {
    const rx = r * 1.2247,
      ry = r * 0.7071
    return `M${cx} ${cy - top} L${cx + rx} ${cy - base} A${rx} ${ry} 0 0 1 ${cx - rx} ${cy - base} Z`
  }
  const baubles: [number, number, string][] = [
    [-8, 30, 'r'],
    [9, 34, 'g'],
    [-12, 48, 'b'],
    [6, 52, 'r'],
    [-4, 66, 'g'],
    [9, 70, 'b'],
    [-2, 84, 'r'],
  ]
  return (
    <g transform="translate(8.2 13.2) scale(0.864)">
      <defs>
        <Lin id={u('t')} x2={1} y2={0} stops={[[0, '#5fd98d'], [0.45, '#239f5c'], [1, '#0f5b37']]} />
        <Lin id={u('pot')} x2={1} y2={0} stops={[[0, '#f2766c'], [0.5, '#c9403c'], [1, '#86231f']]} />
        <Lin id={u('gold')} x2={1} y2={1} stops={[[0, '#fff1b0'], [0.4, '#ffcf4a'], [0.7, '#d99a12'], [1, '#ffe08a']]} />
        <Rad id={u('r')} cx={0.35} cy={0.3} stops={[[0, '#ffb3b3'], [0.4, '#e5484d'], [1, '#8a1a1f']]} />
        <Rad id={u('g')} cx={0.35} cy={0.3} stops={[[0, '#fff3b8'], [0.4, '#ffc533'], [1, '#a86a06']]} />
        <Rad id={u('b')} cx={0.35} cy={0.3} stops={[[0, '#c9d6ff'], [0.4, '#4f6cf5'], [1, '#1c2b8f']]} />
        <Rad id={u('glow')} stops={[[0, '#fff3c4', 0.9], [1, '#fff3c4', 0]]} />
      </defs>
      <Shadow p={p} r={30} id={u('sh')} />
      {/* vaso */}
      <Cyl p={p} x={0} y={0} z={0} r={11} h={14} side={url('pot')} top="#5a2a1a" rim={false} />
      <path d={`M${cx - 13.5} ${cy - 10} A13.5 7.8 0 0 0 ${cx + 13.5} ${cy - 10}`} fill="none" stroke={url('gold')} strokeWidth="2.4" />
      <rect x={cx - 2.6} y={cy - 28} width="5.2" height="14" fill="#6b4022" />
      {/* camadas */}
      <path d={tier(24, 64, 20)} fill={url('t')} />
      <path d={`M${cx - 24.5} ${cy - 24} A24.5 14.1 0 0 0 ${cx + 24.5} ${cy - 24}`} fill="none" stroke="#0b4a2c" strokeWidth="1.6" opacity=".5" />
      <path d={tier(46, 84, 16)} fill={url('t')} />
      <path d={`M${cx - 19.6} ${cy - 46} A19.6 11.3 0 0 0 ${cx + 19.6} ${cy - 46}`} fill="none" stroke="#0b4a2c" strokeWidth="1.6" opacity=".5" />
      <path d={tier(66, 100, 11)} fill={url('t')} />
      <path d={`M${cx - 13.5} ${cy - 66} A13.5 7.8 0 0 0 ${cx + 13.5} ${cy - 66}`} fill="none" stroke="#0b4a2c" strokeWidth="1.6" opacity=".5" />
      <path d={`M${cx - 4} ${cy - 92} L${cx - 22} ${cy - 22} M${cx - 3} ${cy - 76} L${cx - 15} ${cy - 46}`} stroke="#fff" strokeOpacity=".25" strokeWidth="2" strokeLinecap="round" />
      {/* fio de luzes */}
      <path d={`M${cx - 20} ${cy - 30} Q${cx} ${cy - 18} ${cx + 22} ${cy - 34} M${cx - 15} ${cy - 52} Q${cx} ${cy - 42} ${cx + 16} ${cy - 56} M${cx - 9} ${cy - 72} Q${cx} ${cy - 65} ${cx + 10} ${cy - 75}`} fill="none" stroke={url('gold')} strokeWidth="1.3" />
      {[
        [-14, 27, 0],
        [4, 22, 1],
        [18, 30, 2],
        [-9, 48, 1],
        [11, 50, 0],
        [-5, 69, 2],
        [7, 72, 0],
      ].map(([x, y, k], i) => (
        <g key={i} className={`bulb bulb-${k}`}>
          <circle cx={cx + x} cy={cy - y} r="4" fill={url('glow')} />
          <circle cx={cx + x} cy={cy - y} r="1.3" fill="#fffbe6" />
        </g>
      ))}
      {baubles.map(([x, y, c], i) => (
        <g key={i}>
          <circle cx={cx + x} cy={cy - y + 1.5} r="3.6" fill="#08341f" opacity=".35" />
          <circle cx={cx + x} cy={cy - y} r="3.6" fill={url(c)} />
          <circle cx={cx + x - 1.2} cy={cy - y - 1.3} r=".9" fill="#fff" opacity=".85" />
        </g>
      ))}
      {/* presentes */}
      <Box p={p} x={8} y={14} z={0} w={12} d={12} h={10} t={{ top: '#8f80ff', left: '#6a58e8', right: '#4334b8' }} />
      <path d={poly([p(13, 14, 10), p(15, 14, 10), p(15, 26, 10), p(13, 26, 10)])} fill={url('gold')} />
      <path d={poly([p(13, 26, 0), p(15, 26, 0), p(15, 26, 10), p(13, 26, 10)])} fill="#d99a12" />
      {/* estrela */}
      <g className="shop-twinkle" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
        <circle cx={cx} cy={cy - 101} r="10" fill={url('glow')} opacity=".7" />
        <path d={`M${cx} ${cy - 110} L${cx + 2.9} ${cy - 103.6} L${cx + 9.7} ${cy - 103} L${cx + 4.6} ${cy - 98.6} L${cx + 6.2} ${cy - 92} L${cx} ${cy - 95.6} Z`} fill="#d99a12" />
        <path d={`M${cx} ${cy - 110} L${cx - 2.9} ${cy - 103.6} L${cx - 9.7} ${cy - 103} L${cx - 4.6} ${cy - 98.6} L${cx - 6.2} ${cy - 92} L${cx} ${cy - 95.6} Z`} fill="#ffe08a" />
      </g>
    </g>
  )
}
