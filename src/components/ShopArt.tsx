import type { ReactNode } from 'react'
import { CafeArt, Cadeira, CadeiraPlastico, Cafeteira, Copinho, Globo, Gato, Aquario, Lava, Luminaria, Monitor, Notebook, Planta, Poster, Quadro, Teclado, TrocaArt, FolgaArt, Trofeu, Vinil } from './DeskItems'
export { CafeArt, Cadeira, Cafeteira, Globo, Gato, Aquario, Lava, Luminaria, Monitor, Planta, Poster, Quadro, Teclado, TrocaArt, FolgaArt, Trofeu, Vinil }
import { GlitchImage } from './GlitchArt'
import { BandeirinhasArt, BandeirinhasWall, Beta, Cachorro, Caneca, Hamster, LedArt, Mascara, Mochila, Mural, OvoPascoa, Papagaio, PiscaArt, PiscaWall, PlantaViva } from './ShopPets'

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
          <Place x={724} bottom={149} w={66}>
            <GlitchImage id="lava" />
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
          <Place x={14} bottom={432} w={150}>
            <GlitchImage id="arvore" />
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
            <GlitchImage id="luminaria" />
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
            <GlitchImage id="gato" />
          </Place>
        )}

        {has('cachorro') && (
          <Place x={388} bottom={436} w={124}>
            <Cachorro />
          </Place>
        )}
        {has('abobora') && (
          <Place x={540} bottom={434} w={58}>
            <GlitchImage id="abobora" />
          </Place>
        )}

        {/* bichos do Glitch */}
        {has('morcego') && (
          <Place x={366} bottom={104} w={66}>
            <GlitchImage id="morcego" />
          </Place>
        )}
        {has('galinha') && (
          <Place x={526} bottom={434} w={70}>
            <GlitchImage id="galinha" />
          </Place>
        )}
        {has('porquinho') && (
          <Place x={has('arvore') ? 150 : 70} bottom={440} w={82}>
            <GlitchImage id="porquinho" />
          </Place>
        )}
        {has('coelho') && (
          <Place x={368} bottom={434} w={40}>
            <GlitchImage id="coelho" />
          </Place>
        )}
        {has('raposa') && (
          <Place x={has('cachorro') ? 470 : 384} bottom={434} w={118}>
            <GlitchImage id="raposa" />
          </Place>
        )}
        {has('sapo') && (
          <Place x={has('hamster') || has('beta') ? 116 : 60} bottom={212} w={40}>
            <GlitchImage id="sapo" />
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
    arvore: <GlitchImage id="arvore" />,
    bandeirinhas: <BandeirinhasArt />,
    abobora: <GlitchImage id="abobora" />, mascara: <Mascara />, 'ovo-pascoa': <OvoPascoa />, mochila: <Mochila />, planta: <Planta />, poster: <Poster />, quadro: <Quadro />, luminaria: <GlitchImage id="luminaria" />, teclado: <Teclado />, cafeteira: <Cafeteira />, monitor: <Monitor />, cadeira: <Cadeira />, cafe: <CafeArt />, troca: <TrocaArt />, folga: <FolgaArt />, globo: <Globo />, lava: <GlitchImage id="lava" />, aquario: <Aquario />, trofeu: <Trofeu />, gato: <GlitchImage id="gato" />, vinil: <Vinil />, porquinho: <GlitchImage id="porquinho" />, sapo: <GlitchImage id="sapo" />, raposa: <GlitchImage id="raposa" />, galinha: <GlitchImage id="galinha" />, morcego: <GlitchImage id="morcego" />, coelho: <GlitchImage id="coelho" /> }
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
