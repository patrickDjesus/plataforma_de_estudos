import { Ground, Lin, MAT, Rad, Shine, Sparkle, useUid } from './artKit'
import { leafD } from './DeskItems'

/*
 * Itens novos da mesa: bichos, itens vivos (planta da sequência e mural das promoções),
 * fita de LED e itens de época. Mesma regra do DeskItems: caixa 120×120, pé em y=108,
 * volume por degradê, contorno fino do próprio tom, brilho nas quinas e sombra macia.
 */

const INK = '#23263a'

/* ---------------- Caneca ---------------- */

const HEART = 'M60 87 C51.5 80.6 49.6 72.4 55.2 70.2 C58.4 69 60 71.6 60 73.2 C60 71.6 61.6 69 64.8 70.2 C70.4 72.4 68.5 80.6 60 87 Z'

export function Caneca() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('b')} x2={1} y2={0} stops={[[0, '#ffa184'], [0.38, '#ff7a59'], [1, '#c4452b']]} />
        <Lin id={u('h')} x2={1} y2={0} stops={[[0, '#f06a4c'], [1, '#a8361f']]} />
        <Rad id={u('cf')} cx={0.45} cy={0.4} r={0.6} stops={[[0, '#9a5a2c'], [0.7, '#5a2e12'], [1, '#3a1b08']]} />
        <Lin id={u('rim')} stops={[[0, '#ffc9b6'], [1, '#e3664a']]} />
      </defs>
      <Ground rx={28} />
      {[0, 1, 2].map((i) => (
        <path key={i} className="shop-steam" style={{ animationDelay: `${i * 0.8}s` }} d={`M${52 + i * 8} 44 Q${48 + i * 8} 34 ${54 + i * 8} 26 Q${59 + i * 8} 18 ${54 + i * 8} 10`} fill="none" stroke="#c9cede" strokeWidth="3" strokeLinecap="round" opacity=".7" />
      ))}
      <path d="M80 60 Q99 59 98 76 Q97 93 79 92" fill="none" stroke={url('h')} strokeWidth="9" strokeLinecap="round" />
      <path d="M82 63.5 Q94.5 63.5 94 76 Q93.5 88 81 88.5" fill="none" stroke="#ffb59c" strokeOpacity=".5" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M37 50 L83 50 L81 99 Q81 107 72 107 L48 107 Q39 107 39 99 Z" fill={url('b')} stroke="#b13f27" strokeWidth=".8" />
      <path d="M38.7 94 L81.3 94 L81 99 Q81 107 72 107 L48 107 Q39 107 39 99 Z" fill="#8f2c18" opacity=".18" />
      <ellipse cx="60" cy="50" rx="23" ry="5.6" fill={url('rim')} stroke="#c4452b" strokeWidth=".8" />
      <ellipse cx="60" cy="51" rx="19.5" ry="3.9" fill={url('cf')} />
      <path d="M50 50.4 Q56 48.6 64 49.6" stroke="#d9a070" strokeOpacity=".7" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <path d={HEART} transform="translate(.8 1.4)" fill="#8f2c18" opacity=".3" />
      <path d={HEART} fill="#fff" />
      <Shine d="M57 72.6 Q55 72.4 54.6 74.6" w={1.2} o={0.9} />
      <Shine d="M44.5 57 L46 98" w={3.6} o={0.4} />
      <Shine d="M76.6 58 L76 70" w={1.6} o={0.25} />
    </g>
  )
}

/* ---------------- Peixe-beta ---------------- */

const BOWL = 'M34 56 Q24 74 29 89 Q36 107 60 107 Q84 107 91 89 Q96 74 86 56 Z'

export function Beta() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <clipPath id={u('c')}>
          <path d={BOWL} />
        </clipPath>
        <Lin id={u('glass')} x2={1} y2={0} stops={[[0, '#dff4ff', 0.95], [0.45, '#f6fcff', 0.55], [1, '#c4e8fb', 0.95]]} />
        <Lin id={u('w')} stops={[[0, '#b6ebff'], [0.5, '#6cc8f0'], [1, '#2c93cc']]} />
        <Lin id={u('sand')} stops={[[0, '#f9dea8'], [1, '#d6a35a']]} />
        <Rad id={u('body')} cx={0.4} cy={0.35} r={0.7} stops={[[0, '#c9a6ff'], [0.55, '#7a3be6'], [1, '#3d1a8f']]} />
        <Lin id={u('tail')} x1={1} y1={0} x2={0} y2={0} stops={[[0, '#9c4dff'], [0.6, '#e05cff'], [1, '#ff8fd6', 0.85]]} />
        <Lin id={u('fin')} stops={[[0, '#ff8fd6'], [1, '#a84dff']]} />
        <Lin id={u('pl')} stops={[[0, '#6fe0a0'], [1, '#13834a']]} />
        <Lin id={u('rim')} x2={1} y2={0} stops={[[0, '#e6f6ff'], [0.5, '#a9dcf7'], [1, '#e6f6ff']]} />
      </defs>
      <Ground rx={32} />
      <path d={BOWL} fill={url('glass')} />
      <g clipPath={`url(#${u('c')})`}>
        <rect x="20" y="64" width="80" height="50" fill={url('w')} />
        <ellipse cx="60" cy="64.4" rx="30" ry="2.6" fill="#e2f7ff" opacity=".85" />
        <path d="M30 76 Q60 72 90 76" stroke="#fff" strokeOpacity=".22" strokeWidth="1.2" fill="none" />
        <path d="M24 99 Q44 93 60 97 Q78 101 96 95 L96 112 L24 112 Z" fill={url('sand')} />
        {[
          [40, 100, '#ff8a8a'],
          [47, 98.5, '#fff1d0'],
          [70, 99.5, '#8ab4ff'],
          [76, 98, '#ffd34d'],
          [54, 101.5, '#c9cede'],
        ].map(([x, y, c], i) => (
          <g key={i}>
            <ellipse cx={x as number} cy={y as number} rx="2.4" ry="1.7" fill={c as string} />
            <ellipse cx={(x as number) - 0.7} cy={(y as number) - 0.6} rx=".8" ry=".5" fill="#fff" opacity=".7" />
          </g>
        ))}
        <g className="shop-sway" style={{ transformOrigin: '80px 100px' }}>
          <path transform="translate(80 100) rotate(-8)" d={leafD(24, 4.4)} fill={url('pl')} />
          <path transform="translate(82 100) rotate(14)" d={leafD(17, 3.6)} fill={url('pl')} />
          <path transform="translate(78 100) rotate(-26)" d={leafD(14, 3.2)} fill={url('pl')} opacity=".85" />
        </g>
        <ellipse cx="38" cy="98" rx="6" ry="4.4" fill="#8a93a8" />
        <ellipse cx="44.6" cy="99.6" rx="4" ry="3" fill="#aab2c2" />
        <ellipse cx="36.4" cy="96.4" rx="2.4" ry="1.4" fill="#fff" opacity=".45" />
        <g className="shop-swim" style={{ animationDuration: '9s' }}>
          <path d="M56 79 Q42 64 36 72 Q33 82 44 86 Q34 92 40 99 Q50 94 56 85 Z" fill={url('tail')} opacity=".93" />
          <path d="M54 80 Q45 72 39 74 M54 82 Q43 81.5 37.5 83.5 M54 84 Q46 91 41.5 96" stroke="#fff" strokeOpacity=".35" strokeWidth=".7" fill="none" />
          <path d="M60 75 Q62 63 71.5 67.5 L67 75 Z" fill={url('fin')} opacity=".95" />
          <path d="M60 85 Q62 95 71.5 90.5 L67 84 Z" fill={url('fin')} opacity=".95" />
          <path d="M55 78 Q61 70 71 73.5 Q76.5 79 71 84.5 Q61 88 55 82 Z" fill={url('body')} />
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M${59 + i * 3} 77.5 q1.4 1.5 0 3`} stroke="#d9c2ff" strokeOpacity=".55" strokeWidth=".6" fill="none" />
          ))}
          <path d="M67.4 75.4 Q65.8 79 67.4 82.8" stroke="#2a0f6a" strokeOpacity=".6" strokeWidth=".7" fill="none" />
          <ellipse cx="64" cy="82.4" rx="3" ry="1.5" fill="#ff8fd6" opacity=".85" transform="rotate(24 64 82.4)" />
          <circle cx="69.8" cy="77.6" r="2" fill="#fff" />
          <circle cx="70.2" cy="77.8" r="1.15" fill={INK} />
          <circle cx="69.6" cy="77.1" r=".45" fill="#fff" />
          <Shine d="M58 76 Q63 72.4 69 73.2" w={1} o={0.5} />
        </g>
        {[0, 1, 2].map((i) => (
          <circle key={i} className="shop-bubble" style={{ animationDelay: `${i * 0.9}s` }} cx={72 + i * 2} cy="76" r={1.2 + i * 0.4} fill="#fff" fillOpacity=".25" stroke="#fff" strokeWidth=".6" />
        ))}
      </g>
      <path d={BOWL} fill="none" stroke="#9fd6f2" strokeWidth="1.4" />
      <ellipse cx="60" cy="56" rx="26" ry="4.2" fill="none" stroke={url('rim')} strokeWidth="3" />
      <ellipse cx="60" cy="55.4" rx="26" ry="4" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth=".8" />
      <Shine d="M36 68 Q33 80 37 92" w={3.2} o={0.7} />
      <Shine d="M40 96 Q42 99 45 100.5" w={1.6} o={0.5} />
      <Shine d="M86 66 Q88 70 88 74" w={1.6} o={0.6} />
    </g>
  )
}

/* ---------------- Hamster na rodinha ---------------- */

export function Hamster() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('leg')} x2={1} y2={0} stops={MAT.silver} />
        <Lin id={u('base')} stops={MAT.wood} />
        <Lin id={u('rim')} stops={[[0, '#9fb3ff'], [0.5, '#5b7cff'], [1, '#2e48c4']]} />
        <Rad id={u('hub')} cx={0.35} cy={0.35} r={0.7} stops={[[0, '#ffffff'], [0.5, '#c9cede'], [1, '#6f7891']]} />
        <Rad id={u('fur')} cx={0.4} cy={0.3} r={0.75} stops={[[0, '#ffd8a4'], [0.55, '#f2a65a'], [1, '#c4772d']]} />
        <Rad id={u('disk')} stops={[[0, '#eef2ff', 0.2], [1, '#c9d4ff', 0.55]]} />
      </defs>
      <Ground rx={38} />
      <path d="M37 106 L60 62 L83 106" fill="none" stroke="#6f7891" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M37 106 L60 62 L83 106" fill="none" stroke={url('leg')} strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="27" y="101" width="66" height="8" rx="4" fill={url('base')} stroke="#8a5a2b" strokeWidth=".7" />
      <Shine d="M31 102.6 L89 102.6" w={1} o={0.5} />
      <circle cx="60" cy="62" r="38" fill={url('disk')} />
      <g className="shop-spin" style={{ transformOrigin: '60px 62px', animationDuration: '1.4s' }}>
        <circle cx="60" cy="62" r="38" fill="none" stroke="#2a3fa8" strokeWidth="7" />
        <circle cx="60" cy="62" r="38" fill="none" stroke={url('rim')} strokeWidth="5.4" />
        <circle cx="60" cy="62" r="34.4" fill="none" stroke="#c9d4ff" strokeWidth="1.2" />
        {Array.from({ length: 30 }, (_, i) => (
          <line key={i} x1="60" y1="25.6" x2="60" y2="28.6" stroke="#2a3fa8" strokeOpacity=".55" strokeWidth="1.2" strokeLinecap="round" transform={`rotate(${i * 12} 60 62)`} />
        ))}
        {[0, 45, 90, 135].map((a) => (
          <line key={a} x1="60" y1="28" x2="60" y2="96" stroke="#8ea2f0" strokeWidth="1.8" transform={`rotate(${a} 60 62)`} />
        ))}
      </g>
      <circle cx="60" cy="62" r="6.4" fill={url('hub')} stroke="#6f7891" strokeWidth=".6" />
      <circle cx="60" cy="62" r="2.2" fill="#3a3f4d" />
      <path d="M26 48 A36 36 0 0 1 44 28" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="2" strokeLinecap="round" />
      <g className="hamster-run">
        <ellipse className="hamster-leg" cx="51" cy="96.5" rx="3.2" ry="2" fill="#e08a3e" />
        <ellipse cx="59" cy="86" rx="15.5" ry="11.4" fill={url('fur')} />
        <path d="M46 80 Q44 86 48 92" stroke="#fff" strokeOpacity=".3" strokeWidth="2" fill="none" strokeLinecap="round" />
        <ellipse cx="57" cy="91" rx="9.6" ry="5.6" fill="#fff4e2" />
        <path d="M44 84 Q40 82 41 79" stroke="#e8b0a0" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <circle cx="71" cy="81" r="9" fill={url('fur')} />
        <circle cx="71.5" cy="73.6" r="3.9" fill="#f2a65a" />
        <circle cx="71.9" cy="74" r="2.2" fill="#ffc6d8" />
        <ellipse cx="74.6" cy="86" rx="4.6" ry="3" fill="#fff4e2" />
        <circle cx="74.2" cy="79.6" r="1.8" fill={INK} />
        <circle cx="73.7" cy="79" r=".6" fill="#fff" />
        <ellipse cx="79.4" cy="83.2" rx="1.6" ry="1.2" fill="#ff8fa8" />
        <ellipse cx="72" cy="84" rx="2.2" ry="1.2" fill="#ff9aa8" opacity=".45" />
        <path d="M78 85 L84 84 M78 86.4 L83.6 87.4" stroke="#8a5a2b" strokeOpacity=".5" strokeWidth=".5" strokeLinecap="round" />
        <ellipse className="hamster-leg2" cx="67" cy="96.5" rx="3.2" ry="2" fill="#e08a3e" />
        <Shine d="M53 76 Q60 73.6 66 75.4" w={1.6} o={0.45} />
      </g>
    </g>
  )
}

/* ---------------- Papagaio ---------------- */

export function Papagaio() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('ring')} x2={1} y2={0} stops={MAT.gold} />
        <Lin id={u('perch')} stops={MAT.wood} />
        <Lin id={u('body')} x2={1} y2={0.4} stops={[[0, '#7ff0b0'], [0.45, '#34c274'], [1, '#14713f']]} />
        <Lin id={u('wing')} stops={[[0, '#2fbf71'], [0.7, '#14713f'], [1, '#2c46c9']]} />
        <Rad id={u('head')} cx={0.35} cy={0.3} r={0.75} stops={[[0, '#8af5b9'], [0.6, '#2fbf71'], [1, '#178a4c']]} />
        <Lin id={u('cap')} stops={[[0, '#ff7a7a'], [1, '#d9262f']]} />
        <Lin id={u('beak')} stops={[[0, '#6d7386'], [1, '#262a36']]} />
        <Lin id={u('t1')} stops={[[0, '#5b7cff'], [1, '#1f33a8']]} />
        <Lin id={u('t2')} stops={[[0, '#ff6b6b'], [1, '#b81f2a']]} />
      </defs>
      <line x1="60" y1="0" x2="60" y2="21" stroke="#9aa3b8" strokeWidth="2" strokeDasharray="3 2" />
      <path d="M60 22 Q30 26 32 62 Q34 92 60 94 Q86 92 88 62 Q90 26 60 22 Z" fill="none" stroke="#a96d10" strokeWidth="4.6" />
      <path d="M60 22 Q30 26 32 62 Q34 92 60 94 Q86 92 88 62 Q90 26 60 22 Z" fill="none" stroke={url('ring')} strokeWidth="3.2" />
      <circle cx="60" cy="21.5" r="3" fill={url('ring')} stroke="#a96d10" strokeWidth=".6" />
      <rect x="31" y="81" width="58" height="6.4" rx="3.2" fill={url('perch')} stroke="#7e4f28" strokeWidth=".6" />
      <circle cx="40" cy="84.2" r="1" fill="#7e4f28" opacity=".6" />
      <circle cx="80" cy="84.2" r="1.2" fill="#7e4f28" opacity=".6" />
      <Shine d="M34 82.4 L86 82.4" w={1} o={0.5} />
      <g className="parrot-bob">
        <path d="M61 76 Q60 98 53 112 Q58 108 61 111 Q66 96 67 77 Z" fill={url('t1')} />
        <path d="M59 77 Q55 94 47 106 Q53 104 56 105 Q61 92 63 78 Z" fill={url('t2')} />
        <path d="M60 80 Q57 95 51 104" stroke="#fff" strokeOpacity=".35" strokeWidth=".6" fill="none" />
        <path d="M63.4 80 Q63 96 57 109" stroke="#fff" strokeOpacity=".35" strokeWidth=".6" fill="none" />
        <ellipse cx="62" cy="66" rx="13.4" ry="17.4" fill={url('body')} />
        <ellipse cx="57" cy="70" rx="6.4" ry="9.6" fill="#c8f56b" opacity=".45" />
        {[64, 69, 74].map((y) => (
          <path key={y} d={`M53 ${y} q3 2 6 0`} stroke="#14713f" strokeOpacity=".35" strokeWidth=".6" fill="none" />
        ))}
        <path d="M65 52 Q80 60 76 80 Q70 86 64 80 Q70 66 65 52 Z" fill={url('wing')} stroke="#0f5a31" strokeWidth=".6" />
        {[60, 66, 72].map((y, i) => (
          <path key={y} d={`M${68 + i} ${y} Q${73 + i} ${y + 3} ${73 + i * 0.6} ${y + 8}`} stroke="#0f5a31" strokeOpacity=".5" strokeWidth=".7" fill="none" />
        ))}
        <path d="M71 71 Q77 75 75 81" fill="none" stroke="#ffd34d" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="58" cy="44" r="12.4" fill={url('head')} />
        <path d="M49.6 36.6 Q56 29 65.4 33.6 Q59 35.6 54.6 40.4 Z" fill={url('cap')} />
        <ellipse cx="55" cy="46" rx="5.8" ry="5.4" fill="#f4f6fb" />
        <circle cx="54.4" cy="46" r="3" fill="#ffcf4d" />
        <circle cx="54.2" cy="46" r="1.9" fill={INK} />
        <circle cx="53.4" cy="45.1" r=".75" fill="#fff" />
        <path d="M47.4 43.6 Q39.6 43.4 39.6 51.4 Q41.2 57 47 54.2 Q44.8 50.2 49 48.8 Z" fill={url('beak')} />
        <path d="M44.6 52.4 Q46 56.2 49.6 54" fill="#3a3f4d" />
        <path d="M46.6 44.6 Q42 45 41.6 50" fill="none" stroke="#9aa3b8" strokeWidth="1.1" strokeLinecap="round" />
        <ellipse cx="62.4" cy="50.4" rx="3.8" ry="2.2" fill="#ffd34d" opacity=".75" />
        <Shine d="M52 35.6 Q57 33 62 34" w={1.4} o={0.45} />
        <Shine d="M53 56 Q51.4 64 53.4 72" w={2} o={0.35} />
        <path d="M57 81 q-2 3 -1 5.6 M60 81 q-0.6 3 0.4 5.6 M64 81 q1.4 3 0.6 5.6 M67 81 q1.6 3 1.4 5.6" stroke="#5a6072" strokeWidth="2" strokeLinecap="round" fill="none" />
      </g>
    </g>
  )
}

/* ---------------- Vira-lata caramelo ---------------- */

export function Cachorro() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Rad id={u('fur')} cx={0.4} cy={0.3} r={0.8} stops={[[0, '#f6bd7c'], [0.55, '#d9904a'], [1, '#a8652c']]} />
        <Lin id={u('cream')} stops={[[0, '#fbe0b8'], [1, '#e9b06f']]} />
        <Lin id={u('ear')} stops={[[0, '#b8733a'], [1, '#7e4a1e']]} />
        <Rad id={u('nose')} cx={0.35} cy={0.3} r={0.7} stops={[[0, '#5a5f70'], [1, '#14161f']]} />
        <Lin id={u('tongue')} stops={[[0, '#ff9bbb'], [1, '#e2507c']]} />
        <Lin id={u('collar')} x2={1} y2={0} stops={[[0, '#ff6b70'], [1, '#c22d35']]} />
        <Rad id={u('tag')} cx={0.35} cy={0.35} r={0.7} stops={MAT.gold} />
        <Lin id={u('bed')} stops={[[0, '#9fb3ff'], [1, '#3e56d6']]} />
      </defs>
      <Ground rx={54} ry={5.4} />
      <ellipse cx="62" cy="101" rx="54" ry="8.6" fill={url('bed')} />
      <ellipse cx="62" cy="98" rx="50" ry="6" fill="#b9c7ff" />
      <path d="M14 101 Q62 110 110 101" fill="none" stroke="#2c46c9" strokeOpacity=".45" strokeWidth=".8" strokeDasharray="2 1.6" />
      <g className="dog-wag" style={{ transformOrigin: '96px 86px' }}>
        <path d="M96 86 Q111 78 108 61" fill="none" stroke="#a8652c" strokeWidth="8" strokeLinecap="round" />
        <path d="M96 86 Q109.6 78 107 62" fill="none" stroke="#d9904a" strokeWidth="5.6" strokeLinecap="round" />
        <path d="M107.4 67 Q109 63 107.6 60.6" fill="none" stroke="#fbe0b8" strokeWidth="5" strokeLinecap="round" />
      </g>
      <ellipse cx="70" cy="86" rx="33" ry="16.5" fill={url('fur')} />
      <path d="M48 94 Q70 103 97 92 Q93 103 70 104.5 Q52 104.5 48 94 Z" fill={url('cream')} />
      <ellipse cx="92" cy="95" rx="12.4" ry="8.6" fill={url('fur')} />
      <ellipse cx="97" cy="101.6" rx="8.6" ry="3.8" fill={url('cream')} />
      <path d="M93 101.2 L93.4 104 M97 101.4 L97 104.4 M101 101.2 L100.6 104" stroke="#b8733a" strokeOpacity=".6" strokeWidth=".7" strokeLinecap="round" />
      {[
        [62, 76],
        [74, 74],
        [84, 78],
      ].map(([x, y]) => (
        <path key={x} d={`M${x} ${y} q2 -1.6 4 0`} stroke="#a8652c" strokeOpacity=".55" strokeWidth=".9" fill="none" strokeLinecap="round" />
      ))}
      <Shine d="M56 74 Q70 69.4 86 73" w={2.6} o={0.32} />
      <ellipse cx="29" cy="102.4" rx="11.4" ry="4.8" fill={url('cream')} />
      <ellipse cx="44" cy="103.4" rx="10.4" ry="4.4" fill="#e9b06f" />
      <path d="M22 101.6 L22.2 104.6 M26.4 101.2 L26.4 104.8 M30.8 101.4 L30.6 104.8" stroke="#b8733a" strokeOpacity=".55" strokeWidth=".7" strokeLinecap="round" />
      <g className="dog-head" style={{ transformOrigin: '40px 80px' }}>
        <path d="M30 55 Q25 47 20 54 Q21 60 28 60.6 Z" fill={url('ear')} />
        <circle cx="36" cy="70" r="17.4" fill={url('fur')} />
        <ellipse cx="22" cy="78" rx="11.6" ry="8.8" fill={url('cream')} />
        <path d="M27 72 Q30 74 30 78" stroke="#fff" strokeOpacity=".4" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <ellipse cx="14.6" cy="74.4" rx="4.6" ry="3.5" fill={url('nose')} />
        <ellipse cx="13.4" cy="73.4" rx="1.4" ry=".9" fill="#fff" opacity=".7" />
        <path d="M15 77.6 L16.4 81 M18 82 Q22 85.4 26.4 82" fill="none" stroke="#7a4518" strokeWidth="1.6" strokeLinecap="round" />
        <path className="dog-tongue" d="M20.6 83 Q20.6 92.6 24.8 92.6 Q29 92.6 28.2 83 Z" fill={url('tongue')} />
        <path d="M24.6 84.6 L24.6 90" stroke="#c43a64" strokeOpacity=".6" strokeWidth=".7" />
        <ellipse cx="32" cy="66" rx="3" ry="3.3" fill={INK} />
        <circle cx="31" cy="64.9" r="1.1" fill="#fff" />
        <circle cx="33" cy="67.4" r=".45" fill="#fff" />
        <path d="M27 59.6 Q31 57.4 35.4 59.6" fill="none" stroke="#8a4f1e" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M42 55 Q57 52.6 57 70 Q55 81 48 79 Q46 66 40 60 Z" fill={url('ear')} />
        <path d="M46 59 Q53 61 52.6 72" stroke="#5e3412" strokeOpacity=".4" strokeWidth="1" fill="none" strokeLinecap="round" />
        <Shine d="M27 55.6 Q34 52.4 41 54" w={2} o={0.4} />
        <path d="M44.4 83 Q50.4 72.6 52.4 62" fill="none" stroke="#8e1d25" strokeWidth="6.4" strokeLinecap="round" />
        <path d="M44.4 83 Q50.4 72.6 52.4 62" fill="none" stroke={url('collar')} strokeWidth="5" strokeLinecap="round" />
        <circle cx="47.4" cy="80.6" r="3.8" fill={url('tag')} stroke="#a96d10" strokeWidth=".6" />
        <path d="M46.4 79.4 L47.4 80.6 L48.6 78.8" stroke="#a96d10" strokeWidth=".7" fill="none" strokeLinecap="round" />
      </g>
    </g>
  )
}

/* ---------------- Planta da sequência ---------------- */

/** Estágio da planta pela sequência do obrigatório: 0 murcha, 1 broto … 5 arvorezinha. */
export function plantStage(streak: number, everClosed: boolean): number {
  if (streak <= 0) return everClosed ? 0 : 1
  if (streak < 3) return 1
  if (streak < 7) return 2
  if (streak < 14) return 3
  if (streak < 30) return 4
  return 5
}
export const PLANT_STAGE_NAME = ['Murchou', 'Broto', 'Mudinha', 'Planta', 'Florida', 'Arvorezinha']

export function PlantaViva({ stage = 1 }: { stage?: number }) {
  const { u, url } = useUid()
  const dead = stage === 0
  const L = (x: number, y: number, rot: number, len: number, k: 1 | 2) => (
    <g key={`${x}-${y}-${rot}`} transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path d={leafD(len, len * 0.42)} fill={url(k === 1 ? 'l1' : 'l2')} />
      <path d={`M0 0 L0 ${-len * 0.84}`} stroke="#fff" strokeOpacity=".35" strokeWidth=".8" strokeLinecap="round" />
    </g>
  )
  const stem = dead ? '#8a744a' : '#1f8a4c'
  const filled = Math.max(0, Math.min(5, stage))
  return (
    <g>
      <defs>
        <Lin id={u('l1')} stops={dead ? [[0, '#cdb683'], [1, '#8a744a']] : [[0, '#8bebb0'], [0.5, '#34c274'], [1, '#1a8a4c']]} />
        <Lin id={u('l2')} stops={dead ? [[0, '#a99263'], [1, '#6e5a36']] : [[0, '#3cbf74'], [1, '#14713f']]} />
        <Lin id={u('pot')} x2={1} y2={0} stops={[[0, '#f6a07a'], [0.35, '#e98258'], [1, '#b9532f']]} />
        <Lin id={u('rim')} stops={[[0, '#ffb58f'], [1, '#d86b42']]} />
        <Rad id={u('soil')} stops={[[0, '#6b4226'], [1, '#3e2414']]} />
        <Rad id={u('crown')} cx={0.38} cy={0.3} r={0.75} stops={[[0, '#7be3a2'], [0.55, '#2fbf71'], [1, '#137040']]} />
        <Rad id={u('fruit')} cx={0.35} cy={0.3} r={0.7} stops={[[0, '#ffd2a0'], [0.5, '#ff8a3d'], [1, '#d4560f']]} />
        <Rad id={u('petal')} cx={0.5} cy={0.8} r={0.8} stops={[[0, '#fff0f6'], [1, '#ff7ab2']]} />
        <Lin id={u('trunk')} x2={1} y2={0} stops={MAT.woodDark} />
      </defs>
      <Ground rx={24} />
      <g className={dead ? '' : 'shop-sway'} style={{ transformOrigin: '60px 80px' }}>
        {stage === 0 && (
          <g>
            <path d="M60 80 Q62 64 70 58 Q78 56 80 66" fill="none" stroke={stem} strokeWidth="3" strokeLinecap="round" />
            {L(80, 66, 160, 16, 1)}
            {L(66, 62, -120, 14, 2)}
            <path d="M84 84 Q86 88 82 92" fill="none" stroke="#a08a5a" strokeWidth="2" opacity=".6" />
          </g>
        )}
        {stage === 1 && (
          <g>
            <path d="M60 80 L60 64" stroke={stem} strokeWidth="3" strokeLinecap="round" />
            {L(60, 66, -48, 17, 1)}
            {L(60, 66, 48, 17, 1)}
          </g>
        )}
        {stage === 2 && (
          <g>
            <path d="M60 80 L60 50" stroke={stem} strokeWidth="3.4" strokeLinecap="round" />
            {L(60, 70, -62, 19, 2)}
            {L(60, 70, 62, 19, 2)}
            {L(60, 54, -38, 19, 1)}
            {L(60, 54, 38, 19, 1)}
          </g>
        )}
        {(stage === 3 || stage === 4) && (
          <g>
            <path d="M60 80 Q58 56 60 30" fill="none" stroke={stem} strokeWidth="4" strokeLinecap="round" />
            {(
              [
                [60, 74, -70, 23, 2],
                [60, 74, 70, 23, 2],
                [60, 60, -50, 25, 1],
                [60, 60, 50, 25, 1],
                [60, 46, -34, 22, 2],
                [60, 46, 34, 22, 2],
                [60, 34, 0, 18, 1],
              ] as const
            ).map(([x, y, r, l, k]) => L(x, y, r, l, k))}
            {stage === 4 &&
              [
                [43, 44],
                [78, 50],
                [60, 17],
              ].map(([x, y], i) => (
                <g key={i} className="shop-twinkle" style={{ transformBox: 'fill-box', transformOrigin: 'center', animationDelay: `${i * 0.6}s` }}>
                  {[0, 72, 144, 216, 288].map((a) => (
                    <ellipse key={a} cx={x} cy={y - 4.2} rx="3.2" ry="4.6" fill={url('petal')} stroke="#e8609c" strokeWidth=".4" transform={`rotate(${a} ${x} ${y})`} />
                  ))}
                  <circle cx={x} cy={y} r="2.6" fill="#ffd34d" stroke="#e0a400" strokeWidth=".5" />
                </g>
              ))}
          </g>
        )}
        {stage === 5 && (
          <g>
            <path d="M58 80 Q56 62 60 46 M60 60 Q66 52 72 50 M59 66 Q52 58 46 56" fill="none" stroke="#5e3412" strokeWidth="6.4" strokeLinecap="round" />
            <path d="M58 80 Q56 62 60 46 M60 60 Q66 52 72 50 M59 66 Q52 58 46 56" fill="none" stroke={url('trunk')} strokeWidth="4.8" strokeLinecap="round" />
            <circle cx="60" cy="35" r="22" fill={url('crown')} />
            <circle cx="41" cy="45" r="15" fill={url('crown')} />
            <circle cx="79" cy="45" r="15" fill={url('crown')} />
            <circle cx="60" cy="25" r="14" fill={url('crown')} />
            <path d="M34 52 Q60 62 86 52" stroke="#0f5a31" strokeOpacity=".25" strokeWidth="2" fill="none" />
            {[
              [48, 36],
              [70, 30],
              [62, 48],
              [82, 46],
              [40, 48],
              [56, 22],
            ].map(([x, y], i) => (
              <g key={i}>
                <circle cx={x} cy={y} r="3.8" fill={url('fruit')} />
                <circle cx={x - 1.2} cy={y - 1.2} r="1" fill="#fff" opacity=".7" />
                <path d={`M${x} ${y - 3.6} l1.4 -1.8`} stroke="#14713f" strokeWidth="1" strokeLinecap="round" />
              </g>
            ))}
            <Shine d="M47 21 Q54 13 64 12.6" w={3} o={0.4} />
          </g>
        )}
      </g>
      <path d="M42 80 L78 80 L74.6 105 Q74 108 70 108 L50 108 Q46 108 45.4 105 Z" fill={url('pot')} stroke="#a9472a" strokeWidth=".7" />
      <rect x="38.6" y="74.6" width="42.8" height="8.6" rx="3" fill={url('rim')} stroke="#c25a34" strokeWidth=".7" />
      <ellipse cx="60" cy="75.4" rx="19.6" ry="2" fill={url('soil')} />
      <Shine d="M41 76.4 L79 76.4" w={1} o={0.55} />
      <rect x="48" y="87.6" width="24" height="12.6" rx="2.4" fill="#fffaf2" stroke="#d9c7b0" strokeWidth=".5" />
      {[0, 1, 2, 3, 4].map((i) => (
        <circle key={i} cx={51.6 + i * 4.2} cy="94" r="1.6" fill={i < filled ? '#2fbf71' : '#e6dccd'} />
      ))}
      <Shine d="M45.6 86 L47.6 102" w={2.6} o={0.35} />
    </g>
  )
}

/* ---------------- Mural das promoções ---------------- */

const SHORT: Record<string, string> = { Júnior: 'Júnior', 'Júnior+': 'Júnior+', Pleno: 'Pleno', Sênior: 'Sênior', 'Tech Lead': 'Lead' }
const SORA = 'Sora, system-ui, sans-serif'

/** Quadro de cortiça com uma foto por promoção (track: c = código, b = banco). */
export function Mural({ promos = [] }: { promos?: { role: string; track: 'codigo' | 'banco' }[] }) {
  const { u, url } = useUid()
  const shown = promos.slice(0, 6)
  return (
    <g>
      <defs>
        <Lin id={u('frame')} stops={MAT.woodDark} />
        <Rad id={u('cork')} cx={0.4} cy={0.35} r={0.8} stops={[[0, '#ecc189'], [0.6, '#d6a062'], [1, '#b8834a']]} />
        <Lin id={u('top')} stops={[[0, '#5a3418', 0.35], [1, '#5a3418', 0]]} />
        <Lin id={u('c')} stops={[[0, '#9fb3ff'], [1, '#3e56d6']]} />
        <Lin id={u('b')} stops={[[0, '#8ff0c8'], [1, '#0f9d63']]} />
        <Rad id={u('medal')} cx={0.35} cy={0.35} r={0.7} stops={MAT.gold} />
        <Rad id={u('pinR')} cx={0.35} cy={0.3} r={0.7} stops={[[0, '#ff9ea2'], [1, '#c22d35']]} />
        <Rad id={u('pinY')} cx={0.35} cy={0.3} r={0.7} stops={[[0, '#fff0a8'], [1, '#e0a400']]} />
        <Rad id={u('pinB')} cx={0.35} cy={0.3} r={0.7} stops={[[0, '#b6c4ff'], [1, '#2c46c9']]} />
      </defs>
      <Ground cx={60} cy={96} rx={50} ry={4} o={0.2} />
      <rect x="7" y="11" width="106" height="82" rx="6" fill={url('frame')} stroke="#5e3412" strokeWidth=".7" />
      <Shine d="M11 13.4 L109 13.4" w={1.2} o={0.4} />
      <rect x="13" y="17" width="94" height="70" rx="3" fill={url('cork')} />
      <rect x="13" y="17" width="94" height="6" fill={url('top')} />
      {Array.from({ length: 46 }, (_, i) => (
        <circle key={i} cx={16 + ((i * 37) % 89)} cy={20 + ((i * 23) % 64)} r={i % 3 ? 0.7 : 1.1} fill={i % 2 ? '#a8733c' : '#f2cf9c'} opacity=".6" />
      ))}
      {shown.length === 0 && (
        <g transform="rotate(-4 60 51)">
          <rect x="37" y="31" width="46" height="40" rx="2" fill="#5a3418" opacity=".18" transform="translate(1 1.6)" />
          <rect x="37" y="31" width="46" height="40" rx="2" fill="#fffaf2" />
          <rect x="41" y="35" width="38" height="22" rx="1.4" fill="none" stroke="#c9b8a0" strokeWidth=".8" strokeDasharray="2.4 1.8" />
          <path d="M57 46 l3 -3 l3 3 M60 43 v8" stroke="#c9b8a0" strokeWidth="1.2" fill="none" strokeLinecap="round" />
          <text x="60" y="66" textAnchor="middle" fontSize="6.4" fontFamily={SORA} fontWeight="700" fill="#7a5a32">
            Sua 1ª foto
          </text>
          <circle cx="60" cy="32" r="3" fill={url('pinR')} />
          <circle cx="59" cy="31" r=".9" fill="#fff" opacity=".8" />
        </g>
      )}
      {shown.map((p, i) => {
        const col = i % 3
        const row = Math.floor(i / 3)
        const x = 18 + col * 30
        const y = 22 + row * 34
        const rot = [-6, 4, -2, 5, -4, 3][i]
        const cx = x + 13
        const cy = y + 11.4
        return (
          <g key={i} transform={`rotate(${rot} ${x + 13} ${y + 15})`}>
            <rect x={x} y={y} width="26" height="30" rx="1.5" fill="#3e2414" opacity=".22" transform="translate(.8 1.4)" />
            <rect x={x} y={y} width="26" height="30" rx="1.5" fill="#fffdf8" />
            <rect x={x + 2.6} y={y + 2.6} width="20.8" height="17.6" rx=".8" fill={url(p.track === 'codigo' ? 'c' : 'b')} />
            <path d={`M${x + 2.6} ${y + 20.2} L${x + 9} ${y + 14} L${x + 13} ${y + 17} L${x + 18} ${y + 12.6} L${x + 23.4} ${y + 20.2} Z`} fill="#fff" opacity=".22" />
            <path d={`M${cx - 3} ${cy + 2} L${cx - 4.4} ${cy + 7.6} L${cx - 1.4} ${cy + 6} Z M${cx + 3} ${cy + 2} L${cx + 4.4} ${cy + 7.6} L${cx + 1.4} ${cy + 6} Z`} fill="#e24f55" />
            <circle cx={cx} cy={cy} r="4.6" fill={url('medal')} stroke="#a96d10" strokeWidth=".5" />
            <path d={`M${cx} ${cy - 2.6} l.8 1.7 1.8 .2 -1.4 1.2 .4 1.8 -1.6 -.9 -1.6 .9 .4 -1.8 -1.4 -1.2 1.8 -.2 Z`} fill="#fff7d6" />
            <text x={x + 13} y={y + 27} textAnchor="middle" fontSize="5" fontFamily={SORA} fontWeight="700" fill={INK}>
              {SHORT[p.role] ?? p.role}
            </text>
            <circle cx={x + 13} cy={y + 1} r="2.3" fill={url(['pinR', 'pinY', 'pinB'][i % 3])} />
            <circle cx={x + 12.2} cy={y + 0.3} r=".7" fill="#fff" opacity=".8" />
          </g>
        )
      })}
      {promos.length > 6 && (
        <g>
          <rect x="92" y="77" width="14" height="8" rx="4" fill="#fffaf2" />
          <text x="99" y="83" textAnchor="middle" fontSize="5.6" fontFamily={SORA} fontWeight="800" fill="#5a3214">
            +{promos.length - 6}
          </text>
        </g>
      )}
    </g>
  )
}

/* ---------------- Fita de LED ---------------- */

const LED_C = ['#ff4fd8', '#3df5ff', '#ffd34d', '#7cff6b', '#7c6bff']

export function LedArt() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Rad id={u('glow')} stops={[[0, '#ff4fd8', 0.35], [0.6, '#7c6bff', 0.12], [1, '#3df5ff', 0]]} />
        <Lin id={u('reel')} x2={1} y2={1} stops={[[0, '#ffffff'], [0.6, '#e1e5ee'], [1, '#aab2c2']]} />
        <Rad id={u('hub')} cx={0.4} cy={0.4} r={0.7} stops={[[0, '#ffffff'], [1, '#c9cede']]} />
      </defs>
      <Ground rx={36} />
      <circle className="shop-rgb" cx="58" cy="72" r="48" fill={url('glow')} />
      <circle cx="58" cy="72" r="33" fill={url('reel')} stroke="#9aa3b8" strokeWidth=".8" />
      <circle cx="58" cy="72" r="27" fill="none" stroke="#23263a" strokeWidth="10" />
      <circle cx="58" cy="72" r="27" fill="none" stroke="#3a3f4d" strokeWidth="1" strokeDasharray="1 3" />
      <g className="shop-rgb">
        {Array.from({ length: 24 }, (_, i) => {
          const a = (i / 24) * Math.PI * 2
          return <circle key={i} cx={58 + Math.cos(a) * 27} cy={72 + Math.sin(a) * 27} r="1.8" fill={LED_C[i % 5]} />
        })}
      </g>
      <circle cx="58" cy="72" r="15" fill={url('hub')} stroke="#9aa3b8" strokeWidth=".7" />
      {[0, 120, 240].map((a) => (
        <circle key={a} cx="58" cy="64.6" r="2.4" fill="#aab2c2" transform={`rotate(${a} 58 72)`} />
      ))}
      <circle cx="58" cy="72" r="4.6" fill="#4a5064" />
      <path d="M84 86 Q98 94 105 107" fill="none" stroke="#23263a" strokeWidth="6.4" strokeLinecap="round" />
      <g className="shop-rgb">
        {[
          [88.6, 88.4],
          [94, 92.4],
          [98.6, 97.4],
          [102.2, 102.6],
        ].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="1.6" fill={LED_C[(i + 2) % 5]} />
        ))}
      </g>
      <Shine d="M33 58 A28 28 0 0 1 48 43" w={2.2} o={0.75} />
    </g>
  )
}

/* ---------------- Época ---------------- */

const BULBS: [string, string][] = [
  ['#ff5a5a', '#b81f2a'],
  ['#ffd34d', '#d08a00'],
  ['#3be0a8', '#0f8a62'],
  ['#6d8bff', '#2238b8'],
  ['#ff9ac8', '#d6478a'],
]

function BulbDefs({ u }: { u: (n: string) => string }) {
  return (
    <>
      {BULBS.map(([c, d], i) => (
        <Rad key={i} id={u(`bulb${i}`)} cx={0.4} cy={0.35} r={0.7} stops={[[0, '#ffffff'], [0.3, c], [1, d]]} />
      ))}
      <Lin id={u('sock')} stops={[[0, '#4f8a55'], [1, '#1f4a25']]} />
    </>
  )
}

/** Lâmpada pendurada: soquete, vidro com brilho e halo. */
function Bulb({ x, y, i, k, url, s = 1 }: { x: number; y: number; i: number; k: number; url: (n: string) => string; s?: number }) {
  const [c] = BULBS[i % BULBS.length]
  return (
    <g className={`bulb bulb-${k}`}>
      <circle cx={x} cy={y + 8 * s} r={9 * s} fill={c} opacity=".18" />
      <rect x={x - 2.4 * s} y={y} width={4.8 * s} height={4.6 * s} rx={1 * s} fill={url('sock')} />
      <ellipse cx={x} cy={y + 9.6 * s} rx={4.4 * s} ry={6.4 * s} fill={url(`bulb${i % BULBS.length}`)} />
      <ellipse cx={x - 1.4 * s} cy={y + 7.6 * s} rx={1 * s} ry={1.8 * s} fill="#fff" opacity=".75" />
    </g>
  )
}

export function PiscaArt() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <BulbDefs u={u} />
      </defs>
      {[0, 1].map((row) => {
        const y0 = row ? 66 : 34
        return (
          <g key={row}>
            <path d={`M8 ${y0} Q60 ${y0 + 34} 112 ${y0}`} fill="none" stroke="#1f4a25" strokeWidth="2.4" />
            <path d={`M8 ${y0} Q60 ${y0 + 34} 112 ${y0}`} fill="none" stroke="#5fa565" strokeWidth=".8" transform="translate(0 -.6)" />
            {[0, 1, 2, 3, 4].map((i) => {
              const t = (i + 0.5) / 5
              const x = 8 + t * 104
              const y = y0 + 34 * 2 * t * (1 - t)
              return <Bulb key={i} x={x} y={y - 1} i={i + row * 2} k={(i + row) % 3} url={url} />
            })}
          </g>
        )
      })}
    </g>
  )
}

/** Fio de luzinhas atravessando a parede da cena (800 de largura). */
export function PiscaWall() {
  const { u, url } = useUid()
  const pts = Array.from({ length: 22 }, (_, i) => {
    const t = (i + 0.5) / 22
    const seg = (t * 3) % 1
    return { x: t * 800, y: 14 + Math.sin(seg * Math.PI) * 18 }
  })
  return (
    <g>
      <defs>
        <BulbDefs u={u} />
      </defs>
      <path d="M0 14 Q133 50 266 14 Q400 50 533 14 Q666 50 800 14" fill="none" stroke="#1f4a25" strokeWidth="2" />
      {pts.map((p, i) => (
        <Bulb key={i} x={p.x} y={p.y - 1} i={i} k={i % 3} url={url} s={0.95} />
      ))}
    </g>
  )
}

const FLAGS: [string, string][] = [
  ['#ff6b6b', '#c92a35'],
  ['#ffd34d', '#d99a0a'],
  ['#6d8bff', '#2c46c9'],
  ['#3be0a8', '#12906a'],
  ['#ffa057', '#d4600f'],
  ['#d07bff', '#8a2bd6'],
]

function FlagDefs({ u }: { u: (n: string) => string }) {
  return (
    <>
      {FLAGS.map(([c, d], i) => (
        <Lin key={i} id={u(`f${i}`)} x2={1} y2={1} stops={[[0, c], [1, d]]} />
      ))}
    </>
  )
}

function Flag({ x, y, i, url, w = 8, h = 18, delay }: { x: number; y: number; i: number; url: (n: string) => string; w?: number; h?: number; delay: number }) {
  const k = i % FLAGS.length
  const d = `M${x - w} ${y} L${x + w} ${y} L${x + w} ${y + h} L${x} ${y + h * 0.66} L${x - w} ${y + h} Z`
  return (
    <g className="flag-wave" style={{ animationDelay: `${delay}s` }}>
      <path d={d} fill={url(`f${k}`)} stroke={FLAGS[k][1]} strokeWidth=".5" />
      <rect x={x - w} y={y} width={w * 2} height={h * 0.12} fill="#000" opacity=".14" />
      {k % 2 === 0 ? (
        [-0.45, 0, 0.45].map((f) => <circle key={f} cx={x + f * w} cy={y + h * 0.4} r={w * 0.13} fill="#fff" opacity=".65" />)
      ) : (
        <path d={`M${x - w} ${y + h * 0.36} L${x + w} ${y + h * 0.36}`} stroke="#fff" strokeOpacity=".6" strokeWidth={h * 0.08} />
      )}
      <path d={`M${x - w + 1.4} ${y + h * 0.2} L${x - w + 1.4} ${y + h * 0.8}`} stroke="#fff" strokeOpacity=".4" strokeWidth="1.1" strokeLinecap="round" />
    </g>
  )
}

export function BandeirinhasArt() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <FlagDefs u={u} />
      </defs>
      {[0, 1].map((row) => (
        <g key={row}>
          <path d={`M8 ${30 + row * 40} Q60 ${46 + row * 40} 112 ${30 + row * 40}`} fill="none" stroke="#7e4f28" strokeWidth="1.8" />
          {[0, 1, 2, 3, 4].map((i) => {
            const t = (i + 0.5) / 5
            const x = 8 + t * 104
            const y = 30 + row * 40 + 32 * t * (1 - t)
            return <Flag key={i} x={x} y={y} i={i + row * 3} url={url} delay={i * 0.2} />
          })}
        </g>
      ))}
    </g>
  )
}

export function BandeirinhasWall() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <FlagDefs u={u} />
      </defs>
      <path d="M0 10 Q200 46 400 10 Q600 46 800 10" fill="none" stroke="#7e4f28" strokeWidth="1.8" />
      {Array.from({ length: 26 }, (_, i) => {
        const t = (i + 0.5) / 26
        const seg = (t * 2) % 1
        const x = t * 800
        const y = 10 + Math.sin(seg * Math.PI) * 18
        return <Flag key={i} x={x} y={y} i={i} url={url} w={11} h={24} delay={(i % 5) * 0.2} />
      })}
    </g>
  )
}

const tier = (ty: number, by: number, w: number) =>
  `M60 ${ty} L${60 + w} ${by} Q${60 + (2 * w) / 3} ${by + 5} ${60 + w / 3} ${by} Q60 ${by + 5} ${60 - w / 3} ${by} Q${60 - (2 * w) / 3} ${by + 5} ${60 - w} ${by} Z`

export function Arvore() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <BulbDefs u={u} />
        <Lin id={u('t')} x2={1} y2={0.3} stops={[[0, '#5fdc92'], [0.5, '#22a55e'], [1, '#0f6b38']]} />
        <Lin id={u('pot')} x2={1} y2={0} stops={[[0, '#ff7a80'], [0.5, '#e24f55'], [1, '#a8262d']]} />
        <Lin id={u('gold')} x2={1} y2={1} stops={MAT.gold} />
        <Lin id={u('trunk')} x2={1} y2={0} stops={MAT.woodDark} />
        <Lin id={u('g1')} stops={[[0, '#7f9bff'], [1, '#2c46c9']]} />
        <Lin id={u('g2')} stops={[[0, '#d07bff'], [1, '#8a2bd6']]} />
      </defs>
      <Ground rx={46} />
      <rect x="54" y="94" width="12" height="7" fill={url('trunk')} />
      <path d={tier(26, 60, 26)} fill={url('t')} stroke="#0d5a2f" strokeWidth=".7" />
      <path d={tier(40, 78, 32)} fill={url('t')} stroke="#0d5a2f" strokeWidth=".7" />
      <path d={tier(55, 95, 39)} fill={url('t')} stroke="#0d5a2f" strokeWidth=".7" />
      <path d="M50 40 Q46 50 40 58 M47 56 Q40 68 33 76 M44 73 Q36 84 26 93" stroke="#fff" strokeOpacity=".3" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M44 54 Q60 62 74 52 M36 72 Q60 82 84 70 M28 90 Q60 100 92 88" fill="none" stroke={url('gold')} strokeWidth="2" />
      {[
        [52, 50, 0],
        [69, 56, 1],
        [42, 68, 2],
        [62, 73, 0],
        [80, 70, 1],
        [34, 88, 2],
        [54, 91, 1],
        [76, 89, 0],
      ].map(([x, y, k], i) => (
        <g key={i} className={`bulb bulb-${k}`}>
          <circle cx={x} cy={y} r="6.4" fill={BULBS[i % BULBS.length][0]} opacity=".2" />
          <circle cx={x} cy={y} r="3.6" fill={url(`bulb${i % BULBS.length}`)} />
          <circle cx={x - 1.1} cy={y - 1.2} r=".9" fill="#fff" opacity=".8" />
        </g>
      ))}
      <path d="M42 100 L78 100 L75 108 L45 108 Z" fill={url('pot')} stroke="#8e1d25" strokeWidth=".6" />
      <rect x="41" y="98" width="38" height="4" rx="1.4" fill={url('gold')} />
      <rect x="12" y="95" width="17" height="13" rx="1.4" fill={url('g1')} />
      <rect x="19" y="95" width="3" height="13" fill={url('gold')} />
      <path d="M20.5 95 Q15 89 14 93 Q15 96 20.5 95 Q26 89 27 93 Q26 96 20.5 95" fill={url('gold')} />
      <rect x="92" y="99" width="16" height="9" rx="1.4" fill={url('g2')} />
      <rect x="98.6" y="99" width="2.8" height="9" fill={url('gold')} />
      <rect x="92" y="102.4" width="16" height="2.2" fill={url('gold')} />
      <g className="shop-twinkle" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
        <path d="M60 12 L63.8 20.4 L72.8 21 L65.8 26.8 L68.2 35.6 L60 30.6 L51.8 35.6 L54.2 26.8 L47.2 21 L56.2 20.4 Z" fill={url('gold')} stroke="#a96d10" strokeWidth=".7" strokeLinejoin="round" />
        <path d="M60 17 L61.6 21.8 L58 24 Z" fill="#fff" opacity=".6" />
      </g>
      <Sparkle x={78} y={18} s={0.6} c="#ffe58a" className="shop-twinkle" delay={0.7} />
      <Sparkle x={40} y={30} s={0.5} c="#ffe58a" className="shop-twinkle" delay={1.3} />
    </g>
  )
}

export function Abobora() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Rad id={u('side')} cx={0.4} cy={0.35} r={0.75} stops={[[0, '#ff9f4a'], [0.6, '#e66a12'], [1, '#a8410a']]} />
        <Rad id={u('mid')} cx={0.4} cy={0.3} r={0.8} stops={[[0, '#ffc07a'], [0.5, '#ff8a2a'], [1, '#c4500d']]} />
        <Lin id={u('stem')} stops={[[0, '#8fae4a'], [1, '#4a6a1f']]} />
        <Rad id={u('fire')} cx={0.5} cy={0.6} r={0.7} stops={[[0, '#fffbe0'], [0.5, '#ffd34d'], [1, '#ff8a1a']]} />
        <Lin id={u('leaf')} stops={[[0, '#7fd66b'], [1, '#3a8a2a']]} />
      </defs>
      <Ground rx={38} />
      <path d="M58 52 Q55 41 61 34 Q63 33 64 35 Q60 42 62 52 Z" fill={url('stem')} stroke="#3a5418" strokeWidth=".6" />
      <path d="M63 40 Q74 32 80 40 Q72 46 63 40 Z" fill={url('leaf')} />
      <path d="M64 40 Q72 38 78 40" stroke="#2a6a1f" strokeWidth=".6" fill="none" />
      <path d="M62 38 Q70 26 80 30 Q86 33 82 38" fill="none" stroke="#5a7a2b" strokeWidth="1.2" strokeLinecap="round" />
      <ellipse cx="38" cy="81" rx="19" ry="25.6" fill={url('side')} stroke="#a8410a" strokeWidth=".6" />
      <ellipse cx="82" cy="81" rx="19" ry="25.6" fill={url('side')} stroke="#a8410a" strokeWidth=".6" />
      <ellipse cx="60" cy="80.6" rx="21.4" ry="27.6" fill={url('mid')} stroke="#a8410a" strokeWidth=".6" />
      <path d="M49 58 Q45 80 50 104 M71 58 Q75 80 70 104" stroke="#a8410a" strokeOpacity=".35" strokeWidth="1.2" fill="none" />
      <path d="M45 71 L55 71 L50 62 Z M65 71 L75 71 L70 62 Z" fill="#5a1f05" />
      <path d="M46.4 70 L53.6 70 L50 63.6 Z M66.4 70 L73.6 70 L70 63.6 Z" fill={url('fire')} className="pumpkin-glow" />
      <path d="M56.6 76 L60 80.6 L63.4 76 Z" fill="#5a1f05" />
      <path d="M43 85 L49 91.4 L55 85.4 L60.6 91.4 L66 85.4 L71.6 91.4 L77 85 Q60 102 43 85 Z" fill="#5a1f05" />
      <path d="M45.4 86.6 L49 90 L55 85.8 L60.6 90 L66 85.8 L71.6 90 L74.8 86.6 Q60 99 45.4 86.6 Z" fill={url('fire')} className="pumpkin-glow" />
      <Shine d="M50 61 Q46 70 47 82" w={3} o={0.35} />
      <Shine d="M28 66 Q25 74 26 84" w={2} o={0.25} />
    </g>
  )
}

/* ---------------- Épocas novas ---------------- */

const MASK = 'M14 56 Q20 36 52 44 Q60 46 68 44 Q100 36 106 56 Q104 80 80 78 Q68 76 60 66 Q52 76 40 78 Q16 80 14 56 Z'

export function Mascara({ hang = false }: { hang?: boolean }) {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('m')} x2={1} y2={1} stops={[[0, '#a684ff'], [0.5, '#6233d6'], [1, '#34148f']]} />
        <Lin id={u('gold')} x2={1} y2={0} stops={MAT.gold} />
        <Rad id={u('eye')} stops={[[0, '#0d0626'], [1, '#2a1260']]} />
        <Lin id={u('f1')} stops={[[0, '#ff9ac0'], [1, '#d6336c']]} />
        <Lin id={u('f2')} stops={[[0, '#7cf0a8'], [1, '#13834a']]} />
        <Lin id={u('f3')} stops={[[0, '#ffc27a'], [1, '#e06a0f']]} />
        <Lin id={u('stick')} x2={1} y2={0} stops={MAT.gold} />
      </defs>
      {!hang && <Ground cx={60} cy={108} rx={26} ry={3.4} o={0.18} />}
      {hang && (
        <g>
          <path d="M24 48 L60 14 L96 48" fill="none" stroke="#7e4f28" strokeWidth="1.4" />
          <circle cx="60" cy="13" r="3" fill={url('gold')} stroke="#a96d10" strokeWidth=".5" />
        </g>
      )}
      <path d="M80 42 Q84 20 92 8 Q92 28 86 44 Z" fill={url('f3')} />
      <path d="M84 42 Q96 18 104 4 Q100 26 90 44 Z" fill={url('f1')} />
      <path d="M88 44 Q104 26 116 16 Q106 34 94 46 Z" fill={url('f2')} />
      <path d="M83 42 Q86 26 91 12 M86 42 Q96 22 102 8 M91 44 Q104 28 113 19" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth=".7" />
      {[14, 20, 26, 32].map((y, i) => (
        <path key={y} d={`M${97 - i * 2.4} ${y} l-3 -2.4 M${98 - i * 2.4} ${y + 2} l3 -2`} stroke="#fff" strokeOpacity=".35" strokeWidth=".5" />
      ))}
      <path d={MASK} fill={url('m')} />
      <path d={MASK} fill="none" stroke="#a96d10" strokeWidth="4" />
      <path d={MASK} fill="none" stroke={url('gold')} strokeWidth="2.6" />
      <path d="M26 56 Q38 47 50 56 Q38 65 26 56 Z M70 56 Q82 47 94 56 Q82 65 70 56 Z" fill={url('eye')} stroke="#ffcf4d" strokeWidth="1" />
      <path d="M22 66 Q30 72 40 70 M98 66 Q90 72 80 70" stroke="#ffcf4d" strokeOpacity=".6" strokeWidth=".8" fill="none" />
      {[
        [24, 48],
        [50, 50],
        [70, 50],
        [96, 48],
        [30, 70],
        [90, 70],
        [60, 58],
      ].map(([x, y], i) => (
        <g key={i} className="mendi-shine">
          <circle cx={x} cy={y} r="2.2" fill="#ffd34d" stroke="#a96d10" strokeWidth=".4" />
          <circle cx={x - 0.6} cy={y - 0.6} r=".7" fill="#fff" />
        </g>
      ))}
      <Shine d="M22 50 Q30 42 44 44" w={2.4} o={0.45} />
      {!hang && (
        <g transform="rotate(-14 102 66)">
          <rect x="100" y="66" width="4" height="42" rx="2" fill={url('stick')} stroke="#a96d10" strokeWidth=".4" />
          <path d="M100 74 L104 72 M100 84 L104 82 M100 94 L104 92" stroke="#a96d10" strokeOpacity=".5" strokeWidth=".6" />
        </g>
      )}
    </g>
  )
}

export function OvoPascoa() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Rad id={u('choc')} cx={0.38} cy={0.3} r={0.8} stops={[[0, '#b5763c'], [0.5, '#7a4520'], [1, '#43200a']]} />
        <Lin id={u('foil')} x2={1} y2={0} stops={[[0, '#9fb4ff'], [0.25, '#3e63f2'], [0.5, '#8aa2ff'], [0.75, '#2c46c9'], [1, '#6d8bff']]} />
        <Lin id={u('bow')} stops={[[0, '#ff9ac0'], [1, '#d6336c']]} />
      </defs>
      <Ground rx={30} />
      <ellipse cx="60" cy="66" rx="27.6" ry="36.6" fill={url('choc')} stroke="#3a1a06" strokeWidth=".8" />
      <path d="M38 56 Q46 60 52 54 Q58 60 66 54 Q72 60 82 56" stroke="#c98a54" strokeOpacity=".55" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M36 66 Q46 70 52 64 Q58 70 66 64 Q72 70 84 66" stroke="#c98a54" strokeOpacity=".4" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <Shine d="M43 44 Q49 33 60 31" w={3.4} o={0.4} />
      <path d="M31.6 74 L35.6 104 Q60 111 84.4 104 L88.4 74 Q80 82 72 76 Q66 84 60 76 Q54 84 48 76 Q40 82 31.6 74 Z" fill={url('foil')} stroke="#1f33a8" strokeWidth=".7" />
      {[40, 48, 56, 64, 72, 80].map((x, i) => (
        <path key={x} d={`M${x} ${80 + (i % 2) * 2} L${x + 1.4} 104`} stroke="#fff" strokeOpacity={i % 2 ? 0.25 : 0.45} strokeWidth=".8" />
      ))}
      {[
        [44, 92],
        [60, 97],
        [76, 92],
        [52, 86],
        [68, 86],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="2.4" fill="#ffd34d" stroke="#d08a00" strokeWidth=".4" />
          <circle cx={x - 0.6} cy={y - 0.6} r=".7" fill="#fff" opacity=".8" />
        </g>
      ))}
      <path d="M56 32 Q52 40 50 44 L54 42 L55 46 Q58 38 60 32 Z M64 32 Q68 40 70 44 L66 42 L65 46 Q62 38 60 32 Z" fill={url('bow')} />
      <path d="M60 30 Q45 16 42.6 27 Q44.6 37 60 30 Z M60 30 Q75 16 77.4 27 Q75.4 37 60 30 Z" fill={url('bow')} stroke="#b8265a" strokeWidth=".6" />
      <path d="M58 29 Q50 23 46 26 M62 29 Q70 23 74 26" stroke="#fff" strokeOpacity=".5" strokeWidth=".9" fill="none" strokeLinecap="round" />
      <circle cx="60" cy="30" r="4.2" fill="#e8336d" stroke="#b8265a" strokeWidth=".6" />
      <circle cx="59" cy="29" r="1.2" fill="#fff" opacity=".6" />
    </g>
  )
}

export function Mochila() {
  const { u, url } = useUid()
  return (
    <g>
      <defs>
        <Lin id={u('b')} x2={1} y2={0.3} stops={[[0, '#ff9a9a'], [0.4, '#ff6b6b'], [1, '#c9383f']]} />
        <Lin id={u('p')} stops={[[0, '#f05a62'], [1, '#b8262d']]} />
        <Lin id={u('pen')} x2={1} y2={0} stops={[[0, '#ffe27a'], [0.5, '#ffcf4d'], [1, '#d99a0a']]} />
        <Lin id={u('fer')} x2={1} y2={0} stops={MAT.silver} />
        <Lin id={u('zip')} x2={1} y2={1} stops={MAT.gold} />
      </defs>
      <Ground rx={32} />
      <path d="M47 38 Q60 16 73 38" fill="none" stroke="#8e1d25" strokeWidth="6.4" strokeLinecap="round" />
      <path d="M47 38 Q60 18 73 38" fill="none" stroke="#e24f55" strokeWidth="4.4" strokeLinecap="round" />
      <g transform="rotate(10 77 30)">
        <rect x="74" y="14" width="7" height="30" rx="1" fill={url('pen')} stroke="#c48a00" strokeWidth=".5" />
        <path d="M76.3 14 L76.3 44 M78.7 14 L78.7 44" stroke="#c48a00" strokeOpacity=".4" strokeWidth=".5" />
        <path d="M74 14 L81 14 L77.5 6 Z" fill="#f2c59a" />
        <path d="M76.4 8.6 L78.6 8.6 L77.5 6 Z" fill="#3a3f4d" />
        <rect x="74" y="42" width="7" height="3" fill={url('fer')} />
        <rect x="74" y="45" width="7" height="3.6" rx="1.2" fill="#ff9ab0" />
      </g>
      <rect x="30" y="32" width="60" height="75" rx="20" fill={url('b')} stroke="#a8262d" strokeWidth=".8" />
      <rect x="34.6" y="36.6" width="50.8" height="65.8" rx="16" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth=".8" strokeDasharray="2 1.6" />
      <Shine d="M36 46 Q39 37 51 34.6" w={3} o={0.45} />
      <path d="M36 54 Q60 48 84 54" stroke="#a8262d" strokeOpacity=".5" strokeWidth="1.2" fill="none" />
      <path d="M36 54 Q60 48 84 54" stroke="#ffd34d" strokeWidth="1" strokeDasharray="1 1.2" fill="none" transform="translate(0 -1.4)" />
      <rect x="37.6" y="67" width="44.8" height="34" rx="10.4" fill={url('p')} stroke="#8e1d25" strokeWidth=".7" />
      <path d="M41.6 73.4 L78.4 73.4" stroke="#8e1d25" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M41.6 73.4 L78.4 73.4" stroke={url('zip')} strokeWidth="1.2" strokeDasharray="1 1" />
      <rect x="69.6" y="72" width="5.2" height="9" rx="1.6" fill={url('zip')} stroke="#a96d10" strokeWidth=".5" />
      <circle cx="72.2" cy="78.6" r=".9" fill="#a96d10" />
      <Shine d="M41.6 79 Q42 92 46 97" w={1.6} o={0.3} />
      <circle cx="60" cy="88" r="7.4" fill="#fff" opacity=".95" />
      <path d="M60 82.6 l1.7 3.4 3.8 .5 -2.8 2.6 .7 3.8 -3.4 -1.8 -3.4 1.8 .7 -3.8 -2.8 -2.6 3.8 -.5 Z" fill="#ffcf4d" stroke="#d99a0a" strokeWidth=".5" strokeLinejoin="round" />
      <rect x="26.4" y="62" width="5" height="26" rx="2.4" fill="#c9383f" />
      <rect x="88.6" y="62" width="5" height="26" rx="2.4" fill="#a8262d" />
    </g>
  )
}
