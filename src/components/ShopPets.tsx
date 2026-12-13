/*
 * Itens novos da mesa: bichos, itens vivos (planta da sequência e mural das promoções),
 * fita de LED e itens de época. Mesma regra do ShopArt: caixa 120×120, pé em y=108.
 */

const WOOD = '#c98b55'
const WOOD_D = '#a06536'
const WOOD_L = '#e0a86f'
const INK = '#23263a'

const Shadow = ({ rx = 30 }: { rx?: number }) => <ellipse cx="60" cy="108" rx={rx} ry="3.5" fill="#0b1026" opacity=".13" />

/* ---------------- Caneca ---------------- */

export function Caneca() {
  return (
    <g>
      <Shadow rx={26} />
      {[0, 1, 2].map((i) => (
        <path key={i} className="shop-steam" style={{ animationDelay: `${i * 0.8}s` }} d={`M${52 + i * 8} 44 Q${48 + i * 8} 34 ${54 + i * 8} 26 Q${59 + i * 8} 18 ${54 + i * 8} 10`} fill="none" stroke="#c9cede" strokeWidth="3" strokeLinecap="round" opacity=".7" />
      ))}
      <path d="M80 62 Q97 61 96 76 Q95 91 79 91" fill="none" stroke="#d94f37" strokeWidth="8" strokeLinecap="round" />
      <path d="M37 50 L83 50 L81 99 Q81 107 72 107 L48 107 Q39 107 39 99 Z" fill="#ff7a59" />
      <ellipse cx="60" cy="50" rx="23" ry="5.5" fill="#d94f37" />
      <ellipse cx="60" cy="51" rx="19" ry="3.6" fill="#6b3b1f" />
      <path d="M60 86 C52 80 50 72 55.5 70 C58.5 69 60 71.5 60 73 C60 71.5 61.5 69 64.5 70 C70 72 68 80 60 86 Z" fill="#fff" opacity=".92" />
      <path d="M45 58 L46.5 98" stroke="#fff" strokeOpacity=".35" strokeWidth="4" strokeLinecap="round" />
    </g>
  )
}

/* ---------------- Peixe-beta ---------------- */

export function Beta() {
  return (
    <g>
      <Shadow rx={30} />
      <defs>
        <clipPath id="beta-c">
          <path d="M34 58 Q26 74 30 88 Q36 106 60 106 Q84 106 90 88 Q94 74 86 58 Z" />
        </clipPath>
        <linearGradient id="beta-w" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfeaff" />
          <stop offset="1" stopColor="#5fbde8" />
        </linearGradient>
      </defs>
      <path d="M34 58 Q26 74 30 88 Q36 106 60 106 Q84 106 90 88 Q94 74 86 58 Z" fill="#eef9ff" />
      <g clipPath="url(#beta-c)">
        <rect x="20" y="64" width="80" height="50" fill="url(#beta-w)" />
        <path d="M24 100 Q44 94 60 98 Q78 102 96 96 L96 110 L24 110 Z" fill="#f2c98a" />
        <circle cx="44" cy="101" r="2.4" fill="#ff8a8a" />
        <circle cx="72" cy="100" r="2" fill="#8ab4ff" />
        <path className="shop-sway" d="M78 100 Q74 88 80 78 Q84 90 80 100" fill="#2fbf71" />
        <g className="shop-swim" style={{ animationDuration: '9s' }}>
          <path d="M58 78 Q46 66 40 74 Q38 84 48 88 Q40 94 46 98 Q54 92 58 84 Z" fill="#c13cff" opacity=".85" />
          <path d="M56 76 Q62 70 70 74 Q74 79 70 83 Q62 87 56 82 Z" fill="#7a2bd6" />
          <path d="M60 74 Q64 66 70 70 L66 76 Z M60 84 Q64 92 70 88 L66 82 Z" fill="#e05cff" opacity=".9" />
          <circle cx="66.5" cy="77.5" r="1.5" fill={INK} />
        </g>
        {[0, 1].map((i) => (
          <circle key={i} className="shop-bubble" style={{ animationDelay: `${i * 1.1}s` }} cx={70 + i * 2} cy="74" r={1.4 + i * 0.4} fill="#fff" opacity=".85" />
        ))}
      </g>
      <path d="M34 58 Q26 74 30 88 Q36 106 60 106 Q84 106 90 88 Q94 74 86 58" fill="none" stroke="#bfe6ff" strokeWidth="2" />
      <ellipse cx="60" cy="58" rx="26" ry="4" fill="none" stroke="#bfe6ff" strokeWidth="2.4" />
      <path d="M37 70 Q35 82 39 92" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="3" strokeLinecap="round" />
    </g>
  )
}

/* ---------------- Hamster na rodinha ---------------- */

export function Hamster() {
  return (
    <g>
      <Shadow rx={34} />
      <path d="M36 106 L60 62 L84 106" fill="none" stroke="#8a93a8" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="30" y="102" width="60" height="6" rx="3" fill="#6f7891" />
      <circle cx="60" cy="62" r="38" fill="#fff" opacity=".35" />
      <g className="shop-spin" style={{ transformOrigin: '60px 62px', animationDuration: '1.4s' }}>
        <circle cx="60" cy="62" r="38" fill="none" stroke="#5b7cff" strokeWidth="5" />
        <circle cx="60" cy="62" r="33" fill="none" stroke="#9fb0ff" strokeWidth="1.6" strokeDasharray="4 5" />
        {[0, 45, 90, 135].map((a) => (
          <line key={a} x1="60" y1="24" x2="60" y2="100" stroke="#9fb0ff" strokeWidth="1.6" transform={`rotate(${a} 60 62)`} />
        ))}
      </g>
      <circle cx="60" cy="62" r="5" fill="#3e63f2" />
      {/* hamster correndo no fundo da roda */}
      <g className="hamster-run">
        <ellipse cx="60" cy="86" rx="15" ry="11" fill="#f2a65a" />
        <ellipse cx="57" cy="90" rx="9" ry="6" fill="#fff4e2" />
        <circle cx="71" cy="81" r="8.5" fill="#f2a65a" />
        <circle cx="72" cy="74" r="3.6" fill="#f2a65a" />
        <circle cx="72.4" cy="74.4" r="2" fill="#ffc6d8" />
        <circle cx="74" cy="80" r="1.6" fill={INK} />
        <circle cx="79" cy="83" r="1.5" fill="#ff8fa8" />
        <ellipse cx="74" cy="85" rx="3" ry="2" fill="#fff4e2" />
        <ellipse className="hamster-leg" cx="52" cy="96" rx="3" ry="2" fill="#e08a3e" />
        <ellipse className="hamster-leg2" cx="66" cy="96" rx="3" ry="2" fill="#e08a3e" />
      </g>
    </g>
  )
}

/* ---------------- Papagaio ---------------- */

export function Papagaio() {
  return (
    <g>
      <line x1="60" y1="0" x2="60" y2="22" stroke="#8a93a8" strokeWidth="2" strokeDasharray="3 2" />
      <path d="M60 22 Q30 26 32 62 Q34 92 60 94 Q86 92 88 62 Q90 26 60 22 Z" fill="none" stroke="#c98b55" strokeWidth="4" />
      <line x1="34" y1="84" x2="86" y2="84" stroke={WOOD_D} strokeWidth="5" strokeLinecap="round" />
      <g className="parrot-bob">
        {/* cauda */}
        <path d="M60 78 Q58 96 52 110 Q60 104 64 110 Q66 94 66 78 Z" fill="#3e63f2" />
        <path d="M60 80 Q58 94 55 104 L60 100 Z" fill="#ff4d4d" />
        {/* corpo */}
        <ellipse cx="62" cy="66" rx="13" ry="17" fill="#2fbf71" />
        <path d="M66 54 Q78 62 74 80 Q68 84 64 78 Q70 66 66 54 Z" fill="#1f9a58" />
        <path d="M70 70 Q76 74 74 80" fill="none" stroke="#ffd34d" strokeWidth="2.4" strokeLinecap="round" />
        <ellipse cx="57" cy="70" rx="6" ry="9" fill="#7fe3a8" opacity=".55" />
        {/* cabeça */}
        <circle cx="58" cy="44" r="12" fill="#2fbf71" />
        <path d="M50 36 Q56 30 64 34 Q58 36 54 40 Z" fill="#ff4d4d" />
        <circle cx="55" cy="46" r="5.4" fill="#fff" />
        <circle cx="54" cy="46" r="2.6" fill={INK} />
        <circle cx="53.2" cy="45" r=".9" fill="#fff" />
        <path d="M47 44 Q40 44 40 52 Q42 57 47 54 Q45 50 49 49 Z" fill="#3a3f4d" />
        <path d="M47 44 Q42 45 42 50" fill="none" stroke="#6f7891" strokeWidth="1.4" />
        <ellipse cx="62" cy="50" rx="4" ry="2.4" fill="#ffd34d" opacity=".8" />
        {/* pés */}
        <path d="M58 82 L56 86 M64 82 L66 86" stroke="#8a5a2b" strokeWidth="2.6" strokeLinecap="round" />
      </g>
    </g>
  )
}

/* ---------------- Vira-lata caramelo ---------------- */

export function Cachorro() {
  return (
    <g>
      <Shadow rx={46} />
      {/* rabo abanando */}
      <g className="dog-wag" style={{ transformOrigin: '96px 84px' }}>
        <path d="M96 84 Q110 76 108 60" fill="none" stroke="#c97b35" strokeWidth="7" strokeLinecap="round" />
        <path d="M107 66 Q109 62 108 60" fill="none" stroke="#f3c78f" strokeWidth="6" strokeLinecap="round" />
      </g>
      {/* corpo deitado */}
      <ellipse cx="70" cy="88" rx="32" ry="16" fill="#d9904a" />
      <path d="M48 96 Q70 104 96 94 Q92 104 70 106 Q52 106 48 96 Z" fill="#f3c78f" />
      <ellipse cx="92" cy="98" rx="12" ry="8" fill="#c97b35" />
      <ellipse cx="96" cy="104" rx="8" ry="3.6" fill="#f3c78f" />
      {/* patas da frente */}
      <ellipse cx="30" cy="104" rx="11" ry="4.6" fill="#f3c78f" />
      <ellipse cx="44" cy="105" rx="10" ry="4.2" fill="#e9b06f" />
      {/* cabeça */}
      <g className="dog-head" style={{ transformOrigin: '40px 80px' }}>
        <circle cx="36" cy="70" r="17" fill="#d9904a" />
        <ellipse cx="22" cy="78" rx="11" ry="8.4" fill="#f3c78f" />
        <ellipse cx="14.5" cy="74.5" rx="4.2" ry="3.2" fill={INK} />
        <circle cx="13.6" cy="73.6" r="1.1" fill="#fff" opacity=".7" />
        <path d="M18 82 Q22 85 26 82" fill="none" stroke="#8a4f1e" strokeWidth="1.8" strokeLinecap="round" />
        <path className="dog-tongue" d="M21 83 Q21 92 25 92 Q29 92 28 83 Z" fill="#ff7aa0" />
        <circle cx="32" cy="66" r="2.8" fill={INK} />
        <circle cx="31.2" cy="65.2" r=".9" fill="#fff" />
        <path d="M27 60 Q31 58 35 60" fill="none" stroke="#a8652c" strokeWidth="1.6" strokeLinecap="round" />
        {/* orelha caída */}
        <path d="M42 56 Q56 54 56 70 Q54 80 48 78 Q46 66 40 60 Z" fill="#a8652c" />
        <path d="M30 56 Q26 50 22 56 Q24 60 28 60 Z" fill="#a8652c" />
        {/* coleira */}
        <path d="M44 82 Q50 72 52 62" fill="none" stroke="#e24f55" strokeWidth="5" strokeLinecap="round" />
        <circle cx="47" cy="80" r="3.4" fill="#ffcf4d" />
      </g>
      <path d="M58 76 Q70 72 84 76" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="3" strokeLinecap="round" />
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

const leaf = (x: number, y: number, rot: number, len: number, c: string) => (
  <path key={`${x}-${y}-${rot}`} transform={`rotate(${rot} ${x} ${y})`} d={`M${x} ${y} Q${x - len * 0.42} ${y - len * 0.5} ${x} ${y - len} Q${x + len * 0.42} ${y - len * 0.5} ${x} ${y} Z`} fill={c} />
)

export function PlantaViva({ stage = 1 }: { stage?: number }) {
  const dead = stage === 0
  const g1 = dead ? '#a08a5a' : '#2fbf71'
  const g2 = dead ? '#8a744a' : '#1f9a58'
  return (
    <g>
      <Shadow rx={22} />
      <g className={dead ? '' : 'shop-sway'}>
        {stage === 0 && (
          <g>
            <path d="M60 80 Q62 64 70 58 Q78 56 80 66" fill="none" stroke="#8a744a" strokeWidth="3" strokeLinecap="round" />
            {leaf(80, 66, 160, 16, g1)}
            {leaf(66, 62, -120, 14, g2)}
            <path d="M84 84 Q86 88 82 92" fill="none" stroke="#a08a5a" strokeWidth="2" opacity=".6" />
          </g>
        )}
        {stage === 1 && (
          <g>
            <path d="M60 80 L60 64" stroke={g2} strokeWidth="3" strokeLinecap="round" />
            {leaf(60, 66, -48, 16, g1)}
            {leaf(60, 66, 48, 16, g1)}
          </g>
        )}
        {stage === 2 && (
          <g>
            <path d="M60 80 L60 50" stroke={g2} strokeWidth="3.4" strokeLinecap="round" />
            {leaf(60, 70, -60, 18, g2)}
            {leaf(60, 70, 60, 18, g2)}
            {leaf(60, 54, -40, 18, g1)}
            {leaf(60, 54, 40, 18, g1)}
          </g>
        )}
        {(stage === 3 || stage === 4) && (
          <g>
            <path d="M60 80 Q58 56 60 30" fill="none" stroke={g2} strokeWidth="4" strokeLinecap="round" />
            {[
              [60, 74, -70, 22, g2],
              [60, 74, 70, 22, g2],
              [60, 60, -50, 24, g1],
              [60, 60, 50, 24, g1],
              [60, 46, -34, 22, g2],
              [60, 46, 34, 22, g2],
              [60, 34, 0, 18, g1],
            ].map(([x, y, r, l, c]) => leaf(x as number, y as number, r as number, l as number, c as string))}
            {stage === 4 &&
              [
                [44, 44],
                [78, 50],
                [60, 18],
              ].map(([x, y], i) => (
                <g key={i} className="shop-twinkle" style={{ transformBox: 'fill-box', transformOrigin: 'center', animationDelay: `${i * 0.6}s` }}>
                  {[0, 72, 144, 216, 288].map((a) => (
                    <ellipse key={a} cx={x} cy={y - 4} rx="3" ry="4.4" fill="#ff8fc0" transform={`rotate(${a} ${x} ${y})`} />
                  ))}
                  <circle cx={x} cy={y} r="2.6" fill="#ffd34d" />
                </g>
              ))}
          </g>
        )}
        {stage === 5 && (
          <g>
            <path d="M58 80 Q56 62 60 46 M60 60 Q66 52 72 50 M59 66 Q52 58 46 56" fill="none" stroke="#8a5a2b" strokeWidth="5" strokeLinecap="round" />
            <circle cx="60" cy="34" r="22" fill="#1f9a58" />
            <circle cx="42" cy="44" r="15" fill="#27ad65" />
            <circle cx="78" cy="44" r="15" fill="#27ad65" />
            <circle cx="60" cy="26" r="14" fill="#2fbf71" />
            {[
              [48, 36],
              [70, 30],
              [62, 48],
              [82, 46],
              [40, 48],
            ].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="3.6" fill="#ff8a3d" />
            ))}
            <path d="M50 20 Q56 14 64 14" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
          </g>
        )}
      </g>
      <path d="M42 80 L78 80 L74 107 Q60 110 46 107 Z" fill="#e07a4f" />
      <rect x="39" y="75" width="42" height="8" rx="3" fill="#ef8d61" />
      <rect x="48" y="88" width="24" height="12" rx="2" fill="#fff8ee" />
      <path d="M52 94 L68 94" stroke="#e07a4f" strokeWidth="2" strokeLinecap="round" strokeDasharray={`${Math.min(5, Math.max(1, stage)) * 3.2} 30`} />
    </g>
  )
}

/* ---------------- Mural das promoções ---------------- */

const SHORT: Record<string, string> = { Júnior: 'Júnior', 'Júnior+': 'Júnior+', Pleno: 'Pleno', Sênior: 'Sênior', 'Tech Lead': 'Lead' }

/** Quadro de cortiça com uma foto por promoção (track: c = código, b = banco). */
export function Mural({ promos = [] }: { promos?: { role: string; track: 'codigo' | 'banco' }[] }) {
  const shown = promos.slice(0, 6)
  return (
    <g>
      <rect x="8" y="12" width="104" height="80" rx="6" fill={WOOD_D} />
      <rect x="13" y="17" width="94" height="70" rx="3" fill="#d9a86c" />
      {Array.from({ length: 18 }, (_, i) => (
        <circle key={i} cx={18 + ((i * 37) % 88)} cy={22 + ((i * 23) % 62)} r="1" fill="#b98448" opacity=".6" />
      ))}
      {shown.length === 0 && (
        <g>
          <rect x="38" y="32" width="44" height="38" rx="2" fill="#fff8ee" transform="rotate(-4 60 51)" />
          <text x="60" y="54" textAnchor="middle" fontSize="11" fontFamily="Caveat, cursive" fontWeight="700" fill="#7a5200" transform="rotate(-4 60 51)">
            sua 1ª foto
          </text>
          <circle cx="60" cy="33" r="3" fill="#e24f55" />
        </g>
      )}
      {shown.map((p, i) => {
        const col = i % 3
        const row = Math.floor(i / 3)
        const x = 18 + col * 30
        const y = 22 + row * 34
        const rot = [-6, 4, -2, 5, -4, 3][i]
        const c = p.track === 'codigo' ? ['#5b7cff', '#9fb0ff'] : ['#0f9d63', '#7fe3b8']
        return (
          <g key={i} transform={`rotate(${rot} ${x + 13} ${y + 15})`}>
            <rect x={x} y={y} width="26" height="30" rx="1.5" fill="#fff" />
            <rect x={x + 3} y={y + 3} width="20" height="17" fill={c[0]} />
            <circle cx={x + 13} cy={y + 13} r="5" fill={c[1]} />
            <path d={`M${x + 3} ${y + 20} Q${x + 13} ${y + 12} ${x + 23} ${y + 20} Z`} fill={c[1]} opacity=".8" />
            <text x={x + 13} y={y + 27.5} textAnchor="middle" fontSize="6.6" fontFamily="Caveat, cursive" fontWeight="700" fill={INK}>
              {SHORT[p.role] ?? p.role}
            </text>
            <circle cx={x + 13} cy={y + 1} r="2.2" fill={['#e24f55', '#ffcf4d', '#3e63f2'][i % 3]} />
          </g>
        )
      })}
      {promos.length > 6 && (
        <text x="104" y="84" textAnchor="end" fontSize="9" fontFamily="Caveat, cursive" fontWeight="700" fill="#5a3214">
          +{promos.length - 6}
        </text>
      )}
    </g>
  )
}

/* ---------------- Fita de LED ---------------- */

export function LedArt() {
  return (
    <g>
      <Shadow rx={34} />
      <ellipse cx="60" cy="72" rx="44" ry="30" fill="#ff4fd8" opacity=".12" className="shop-rgb" />
      <circle cx="60" cy="74" r="30" fill="none" stroke="#2b2f3a" strokeWidth="10" />
      <circle className="shop-rgb" cx="60" cy="74" r="30" fill="none" stroke="#ff4fd8" strokeWidth="4" strokeDasharray="5 5" />
      <circle cx="60" cy="74" r="16" fill="#e6e9f2" />
      <circle cx="60" cy="74" r="7" fill="#c9cede" />
      <path className="shop-rgb" d="M88 84 Q100 96 104 106" fill="none" stroke="#ff4fd8" strokeWidth="5" strokeLinecap="round" />
    </g>
  )
}

/* ---------------- Época ---------------- */

const BULBS = ['#ff4d4d', '#ffd34d', '#2fcf9b', '#5b7cff', '#ff8fc0']

export function PiscaArt() {
  return (
    <g>
      <path d="M10 40 Q60 74 110 40" fill="none" stroke="#2f6b35" strokeWidth="2.4" />
      <path d="M10 70 Q60 104 110 70" fill="none" stroke="#2f6b35" strokeWidth="2.4" />
      {[0, 1].map((row) =>
        [0, 1, 2, 3, 4].map((i) => {
          const t = (i + 0.5) / 5
          const x = 10 + t * 100
          const y = (row ? 70 : 40) + 4 * 34 * t * (1 - t) * 0.5 + 6
          return <ellipse key={`${row}-${i}`} className={`bulb bulb-${(i + row) % 3}`} cx={x} cy={y} rx="4.4" ry="6.4" fill={BULBS[(i + row * 2) % BULBS.length]} />
        }),
      )}
    </g>
  )
}

/** Fio de luzinhas atravessando a parede da cena (800 de largura). */
export function PiscaWall() {
  const pts = Array.from({ length: 22 }, (_, i) => {
    const t = (i + 0.5) / 22
    const seg = (t * 3) % 1
    return { x: t * 800, y: 14 + Math.sin(seg * Math.PI) * 18 }
  })
  return (
    <g>
      <path d="M0 14 Q133 50 266 14 Q400 50 533 14 Q666 50 800 14" fill="none" stroke="#2f6b35" strokeWidth="2" />
      {pts.map((p, i) => (
        <g key={i}>
          <rect x={p.x - 2} y={p.y} width="4" height="4" fill="#2f6b35" />
          <ellipse className={`bulb bulb-${i % 3}`} cx={p.x} cy={p.y + 9} rx="4" ry="6" fill={BULBS[i % BULBS.length]} />
        </g>
      ))}
    </g>
  )
}

const FLAGS = ['#ff4d4d', '#ffd34d', '#3e63f2', '#2fcf9b', '#ff8a3d', '#c13cff']

export function BandeirinhasArt() {
  return (
    <g>
      {[0, 1].map((row) => (
        <g key={row}>
          <path d={`M8 ${30 + row * 40} Q60 ${46 + row * 40} 112 ${30 + row * 40}`} fill="none" stroke="#8a5a2b" strokeWidth="1.6" />
          {[0, 1, 2, 3, 4].map((i) => {
            const t = (i + 0.5) / 5
            const x = 8 + t * 104
            const y = 30 + row * 40 + 32 * t * (1 - t)
            return <path key={i} className="flag-wave" style={{ animationDelay: `${i * 0.2}s` }} d={`M${x - 8} ${y} L${x + 8} ${y} L${x + 8} ${y + 18} L${x} ${y + 12} L${x - 8} ${y + 18} Z`} fill={FLAGS[(i + row * 3) % FLAGS.length]} />
          })}
        </g>
      ))}
    </g>
  )
}

export function BandeirinhasWall() {
  return (
    <g>
      <path d="M0 10 Q200 46 400 10 Q600 46 800 10" fill="none" stroke="#8a5a2b" strokeWidth="1.6" />
      {Array.from({ length: 26 }, (_, i) => {
        const t = (i + 0.5) / 26
        const seg = (t * 2) % 1
        const x = t * 800
        const y = 10 + Math.sin(seg * Math.PI) * 18
        return <path key={i} className="flag-wave" style={{ animationDelay: `${(i % 5) * 0.2}s` }} d={`M${x - 11} ${y} L${x + 11} ${y} L${x + 11} ${y + 24} L${x} ${y + 16} L${x - 11} ${y + 24} Z`} fill={FLAGS[i % FLAGS.length]} />
      })}
    </g>
  )
}

export function Arvore() {
  return (
    <g>
      <Shadow rx={30} />
      <rect x="52" y="92" width="16" height="10" fill="#8a5a2b" />
      <path d="M42 98 L78 98 L74 108 L46 108 Z" fill="#e24f55" />
      <path d="M60 30 L88 66 L32 66 Z" fill="#1f9a58" />
      <path d="M60 46 L94 86 L26 86 Z" fill="#27ad65" />
      <path d="M60 62 L100 98 L20 98 Z" fill="#2fbf71" />
      <path d="M38 80 Q60 90 84 76 M30 94 Q60 104 92 90" fill="none" stroke="#ffcf4d" strokeWidth="2" opacity=".8" />
      {[
        [50, 58, 0],
        [70, 62, 1],
        [44, 78, 2],
        [64, 82, 0],
        [82, 82, 1],
        [36, 94, 2],
        [56, 96, 1],
        [78, 96, 0],
      ].map(([x, y, k], i) => (
        <circle key={i} className={`bulb bulb-${k}`} cx={x} cy={y} r="3.6" fill={BULBS[i % BULBS.length]} />
      ))}
      <path className="shop-twinkle" style={{ transformBox: 'fill-box', transformOrigin: 'center' }} d="M60 14 L63.5 22 L72 22.6 L65.4 28 L67.6 36.4 L60 31.6 L52.4 36.4 L54.6 28 L48 22.6 L56.5 22 Z" fill="#ffd34d" />
    </g>
  )
}

export function Abobora() {
  return (
    <g>
      <Shadow rx={30} />
      <path d="M58 52 Q56 42 62 36" fill="none" stroke="#5a7a2b" strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="42" cy="80" rx="18" ry="25" fill="#e8701f" />
      <ellipse cx="78" cy="80" rx="18" ry="25" fill="#e8701f" />
      <ellipse cx="60" cy="80" rx="20" ry="27" fill="#ff8a2a" />
      <path d="M46 72 L54 72 L50 64 Z M66 72 L74 72 L70 64 Z" fill="#ffd34d" className="pumpkin-glow" />
      <path d="M44 86 L50 92 L56 86 L62 92 L68 86 L74 92 L76 86 Q60 100 44 86 Z" fill="#ffd34d" className="pumpkin-glow" />
      <path d="M50 60 Q46 74 50 92" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="3" strokeLinecap="round" />
    </g>
  )
}

export { WOOD, WOOD_L }

/* ---------------- Épocas novas ---------------- */

export function Mascara({ hang = false }: { hang?: boolean }) {
  return (
    <g>
      {hang && (
        <g>
          <path d="M24 48 L60 14 L96 48" fill="none" stroke="#8a5a2b" strokeWidth="1.4" />
          <circle cx="60" cy="13" r="3" fill="#8a93a8" />
        </g>
      )}
      <path d="M84 42 Q96 18 104 4 Q100 26 90 44 Z" fill="#ff5d8f" />
      <path d="M88 44 Q104 26 116 16 Q106 34 94 46 Z" fill="#2fbf71" />
      <path d="M80 42 Q84 20 92 8 Q92 28 86 44 Z" fill="#ff9b3d" />
      <path d="M86 42 Q96 22 102 8" fill="none" stroke="#c9306a" strokeWidth="1.2" />
      <path d="M14 56 Q20 36 52 44 Q60 46 68 44 Q100 36 106 56 Q104 80 80 78 Q68 76 60 66 Q52 76 40 78 Q16 80 14 56 Z" fill="#6233d6" />
      <path d="M14 56 Q20 36 52 44 Q60 46 68 44 Q100 36 106 56 Q104 80 80 78 Q68 76 60 66 Q52 76 40 78 Q16 80 14 56 Z" fill="none" stroke="#ffcf4d" strokeWidth="2.6" />
      <ellipse cx="38" cy="58" rx="11" ry="7" fill="#24124f" />
      <ellipse cx="82" cy="58" rx="11" ry="7" fill="#24124f" />
      {[
        [26, 48],
        [50, 50],
        [70, 50],
        [94, 48],
        [30, 70],
        [90, 70],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} className="mendi-shine" cx={x} cy={y} r="2.2" fill="#ffcf4d" />
      ))}
      <path d="M22 50 Q30 42 44 44" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="2.4" strokeLinecap="round" />
      {!hang && <rect x="100" y="66" width="4" height="40" rx="2" fill="#c08a4a" transform="rotate(-14 102 66)" />}
    </g>
  )
}

export function OvoPascoa() {
  return (
    <g>
      <Shadow rx={26} />
      <ellipse cx="60" cy="66" rx="27" ry="36" fill="#7a4520" />
      <ellipse cx="60" cy="66" rx="27" ry="36" fill="none" stroke="#5c3214" strokeWidth="2" />
      <path d="M44 44 Q50 34 60 32" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
      <path d="M32 74 L36 104 Q60 110 84 104 L88 74 Q80 82 72 76 Q66 84 60 76 Q54 84 48 76 Q40 82 32 74 Z" fill="#3e63f2" />
      {[
        [44, 92],
        [60, 98],
        [76, 92],
        [52, 86],
        [68, 86],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="2.4" fill="#ffcf4d" />
      ))}
      <path d="M60 30 Q46 18 44 28 Q46 36 60 30 Z M60 30 Q74 18 76 28 Q74 36 60 30 Z" fill="#ff5d8f" />
      <circle cx="60" cy="30" r="4" fill="#e8336d" />
    </g>
  )
}

export function Mochila() {
  return (
    <g>
      <Shadow rx={30} />
      <path d="M48 36 Q60 18 72 36" fill="none" stroke="#c9383f" strokeWidth="5" strokeLinecap="round" />
      <rect x="74" y="16" width="7" height="30" rx="1.5" fill="#ffcf4d" transform="rotate(10 77 30)" />
      <path d="M74 16 L81 16 L77.5 8 Z" fill="#f2c59a" transform="rotate(10 77 30)" />
      <rect x="30" y="32" width="60" height="74" rx="20" fill="#ff6b6b" />
      <path d="M36 44 Q40 36 52 34" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
      <rect x="38" y="68" width="44" height="32" rx="10" fill="#e24f55" />
      <path d="M42 74 L78 74" stroke="#ffcf4d" strokeWidth="2.2" strokeLinecap="round" />
      <rect x="70" y="72" width="5" height="8" rx="1.5" fill="#ffcf4d" />
      <path d="M60 52 l3 6 6 1 -4.5 4 1 6 -5.5 -3 -5.5 3 1 -6 -4.5 -4 6 -1 Z" fill="#fff" opacity=".9" />
    </g>
  )
}
