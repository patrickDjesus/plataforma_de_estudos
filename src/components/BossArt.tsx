/** O Chefão de domingo: o Monstro da Prova, um bicho roxo de chifres que carrega a semana nas costas. */
export function BossArt({ size = 160, hurt = false, defeated = false, className = '' }: { size?: number; hurt?: boolean; defeated?: boolean; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" className={`${defeated ? '' : 'boss-idle'} ${hurt ? 'boss-hurt' : ''} ${className}`} role="img" aria-label="Chefão de domingo">
      <defs>
        <radialGradient id="boss-body" cx="40%" cy="30%" r="80%">
          <stop offset="0" stopColor="#9b6dff" />
          <stop offset=".55" stopColor="#6c3ce0" />
          <stop offset="1" stopColor="#3f1f9a" />
        </radialGradient>
        <linearGradient id="boss-horn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff4d6" />
          <stop offset="1" stopColor="#e0b766" />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="186" rx="62" ry="7" fill="#0b1026" opacity=".18" />
      {/* pés */}
      <ellipse cx="70" cy="176" rx="20" ry="10" fill="#3f1f9a" />
      <ellipse cx="130" cy="176" rx="20" ry="10" fill="#3f1f9a" />
      {/* chifres */}
      <path d="M60 64 Q40 40 46 12 Q62 30 78 50 Z" fill="url(#boss-horn)" stroke="#c99a45" strokeWidth="2" />
      <path d="M140 64 Q160 40 154 12 Q138 30 122 50 Z" fill="url(#boss-horn)" stroke="#c99a45" strokeWidth="2" />
      {/* corpo */}
      <path d="M36 140 Q22 92 52 62 Q76 40 100 40 Q124 40 148 62 Q178 92 164 140 Q156 178 100 178 Q44 178 36 140 Z" fill="url(#boss-body)" />
      <path d="M56 70 Q72 54 92 50" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="5" strokeLinecap="round" />
      {/* barriga */}
      <ellipse cx="100" cy="146" rx="40" ry="26" fill="#b99cff" opacity=".45" />
      {/* braços */}
      <path d="M38 118 Q18 124 20 146 Q30 140 42 138 Z" fill="#5a30c8" />
      <path d="M162 118 Q182 124 180 146 Q170 140 158 138 Z" fill="#5a30c8" />
      {/* coroa */}
      <path d="M82 46 L86 28 L94 40 L100 24 L106 40 L114 28 L118 46 Z" fill="#ffcf4d" stroke="#d99a16" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="100" cy="36" r="3" fill="#ff5d8f" />
      {defeated ? (
        <g stroke="#1c1240" strokeWidth="6" strokeLinecap="round">
          <path d="M66 86 L84 102 M84 86 L66 102" />
          <path d="M116 86 L134 102 M134 86 L116 102" />
        </g>
      ) : (
        <g>
          {/* sobrancelhas bravas */}
          <path d="M58 76 L90 88" stroke="#1c1240" strokeWidth="7" strokeLinecap="round" />
          <path d="M142 76 L110 88" stroke="#1c1240" strokeWidth="7" strokeLinecap="round" />
          <ellipse cx="76" cy="98" rx="13" ry="11" fill="#fff" />
          <ellipse cx="124" cy="98" rx="13" ry="11" fill="#fff" />
          <circle cx={hurt ? 74 : 80} cy="100" r="6" fill="#1c1240" />
          <circle cx={hurt ? 122 : 120} cy="100" r="6" fill="#1c1240" />
          <circle cx={hurt ? 76 : 82} cy="98" r="2" fill="#fff" />
          <circle cx={hurt ? 124 : 122} cy="98" r="2" fill="#fff" />
        </g>
      )}
      {/* boca */}
      {defeated ? (
        <path d="M78 134 Q100 122 122 134" fill="none" stroke="#1c1240" strokeWidth="6" strokeLinecap="round" />
      ) : (
        <g>
          <path d="M66 124 Q100 152 134 124 Q100 136 66 124 Z" fill="#2a0f5c" />
          <path d="M72 126 L78 136 L84 129 Z M116 129 L122 136 L128 126 Z" fill="#fff" />
          <path d="M92 132 L96 140 L100 133 L104 140 L108 132 Z" fill="#fff" opacity=".9" />
        </g>
      )}
      {hurt && (
        <g fill="#ffcf4d">
          <path d="M160 52 l4 -10 4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 Z" />
          <path d="M34 50 l3 -7 3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 Z" />
        </g>
      )}
    </svg>
  )
}
