import type { ReactNode } from 'react'
import { Capybara, type CapiPose } from './Capybara'
import { playSfx } from '../lib/sfx'
import { useKV } from '../db/kv'
import { AUDIT_KEY, CASO_KEY, TURNO_KEY, turnoRecord, type AuditRun, type CasoRun, type TurnoRun } from '../lib/sqlArcade'
import { auditStatus } from './SqlAudit'
import { brl } from '../lib/wallet'

export type HubDoor = 'treino' | 'turno' | 'caso' | 'auditoria'

/*
 * Cartões no mesmo molde das Questões (viewBox 260x520, ancorado embaixo).
 * Treino: academia de boxe. Turno: escritório à noite. Caso: cena do crime.
 */
const W = 260
const H = 520
const TOP = -70

const owl = (pose: CapiPose, x: number, y: number, size = 156, cls = '') => (
  <g transform={`translate(${x} ${y})`}>
    <g className={cls}>
      <Capybara pose={pose} size={size} />
    </g>
  </g>
)

/* ---------- Treino: Mendi no saco de pancada ---------- */
const treinoArt = (
  <>
    <defs>
      <linearGradient id="sh-t-wall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#c2321f" />
        <stop offset="1" stopColor="#ff7a59" />
      </linearGradient>
      <linearGradient id="sh-t-bag" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#5b1010" />
        <stop offset=".45" stopColor="#b91c1c" />
        <stop offset="1" stopColor="#6b1111" />
      </linearGradient>
      <radialGradient id="sh-t-glove" cx=".35" cy=".35" r=".7">
        <stop offset="0" stopColor="#ff8a8a" />
        <stop offset=".5" stopColor="#e11d2e" />
        <stop offset="1" stopColor="#8f0d17" />
      </radialGradient>
    </defs>
    <rect y={TOP} width={W} height={H - TOP} fill="url(#sh-t-wall)" />
    {/* tijolos */}
    {[120, 150, 180, 210, 240, 270, 300, 330].map((y, r) => (
      <g key={y} stroke="#fff" strokeOpacity=".07" strokeWidth="2">
        <path d={`M0 ${y} H${W}`} />
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <path key={k} d={`M${(r % 2 ? 22 : 0) + k * 44} ${y} v30`} />
        ))}
      </g>
    ))}
    {/* placa ROUND */}
    <g transform="translate(22 132) rotate(-4)">
      <rect width="86" height="40" rx="8" fill="#1c1917" />
      <rect x="4" y="4" width="78" height="32" rx="6" fill="none" stroke="#fbbf24" strokeWidth="2" strokeDasharray="3 4" />
      <text x="43" y="27" textAnchor="middle" fontFamily="Sora, sans-serif" fontWeight="800" fontSize="15" fill="#fbbf24">
        ROUND 1
      </text>
    </g>
    {/* luz do teto */}
    <path d="M196 70 L150 330 L250 330 Z" fill="#fff" opacity=".06" />
    {/* corrente e saco */}
    <path d="M196 70 V200" stroke="#3f3f46" strokeWidth="4" strokeDasharray="5 3" />
    <g className="tr-bag" style={{ transformOrigin: '196px 200px' }}>
     <g transform="translate(0 50)">
      <path d="M196 150 L180 172 M196 150 L212 172" stroke="#3f3f46" strokeWidth="3" />
      <rect x="170" y="170" width="52" height="150" rx="22" fill="url(#sh-t-bag)" />
      <rect x="170" y="196" width="52" height="7" fill="#1c1917" opacity=".55" />
      <rect x="170" y="290" width="52" height="7" fill="#1c1917" opacity=".55" />
      <rect x="179" y="214" width="8" height="64" rx="4" fill="#fff" opacity=".18" />
      <text x="196" y="252" textAnchor="middle" fontFamily="ui-monospace, monospace" fontWeight="800" fontSize="11" fill="#fecaca" transform="rotate(-90 196 252)">
        SELECT
      </text>
     </g>
    </g>
    {/* POW */}
    <g className="tr-pow" style={{ transformOrigin: '168px 340px' }}>
     <g transform="translate(0 40)">
      <path d="M168 276 L174 292 L190 286 L180 300 L194 310 L176 310 L172 326 L164 312 L148 318 L156 304 L142 294 L160 294 Z" fill="#fde047" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
     </g>
    </g>
    {/* ringue: chão e cordas */}
    <rect y="372" width={W} height="148" fill="#1d4ed8" />
    <rect y="372" width={W} height="10" fill="#1e40af" />
    <path d="M0 410 H260 M0 450 H260" stroke="#fff" strokeOpacity=".12" strokeWidth="2" />
  </>
)
const treinoFront = (
  <>
    {/* luva que soca */}
    <g className="tr-glove">
      <rect x="120" y="356" width="24" height="16" rx="5" fill="#f8fafc" />
      <ellipse cx="156" cy="362" rx="20" ry="17" fill="url(#sh-t-glove)" />
      <path d="M146 352 q8 -6 18 0" stroke="#fff" strokeOpacity=".45" strokeWidth="3" fill="none" strokeLinecap="round" />
    </g>
    {/* cordas na frente */}
    <path d="M0 392 H260" stroke="#ef4444" strokeWidth="6" />
    <path d="M0 418 H260" stroke="#f8fafc" strokeWidth="6" />
    <path d="M0 444 H260" stroke="#2563eb" strokeWidth="6" />
    <rect x="236" y="370" width="14" height="96" rx="4" fill="#d4d4d8" />
    <rect x="236" y="370" width="14" height="12" rx="4" fill="#ef4444" />
  </>
)

/* ---------- Turno: escritório à noite ---------- */
const NOTES: [number, number, string, number][] = [
  [128, 118, '#fde68a', 0],
  [176, 112, '#bbf7d0', 0.8],
  [150, 160, '#fbcfe8', 1.6],
  [198, 158, '#bfdbfe', 2.4],
]
const turnoArt = (
  <>
    <defs>
      <linearGradient id="sh-u-wall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3b1d8f" />
        <stop offset="1" stopColor="#8b5cf6" />
      </linearGradient>
      <linearGradient id="sh-u-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0f0a2e" />
        <stop offset="1" stopColor="#4c1d95" />
      </linearGradient>
    </defs>
    <rect y={TOP} width={W} height={H - TOP} fill="url(#sh-u-wall)" />
    <g transform="translate(0 50)">
    {/* janela com a cidade */}
    <rect x="14" y="108" width="96" height="128" rx="8" fill="#fff" opacity=".9" />
    <rect x="19" y="113" width="86" height="118" rx="5" fill="url(#sh-u-sky)" />
    <circle cx="88" cy="130" r="8" fill="#fef3c7" />
    {[
      [22, 170, 18, 61],
      [42, 150, 16, 81],
      [60, 182, 20, 49],
      [82, 162, 20, 69],
    ].map(([x, y, w, h]) => (
      <g key={x}>
        <rect x={x} y={y} width={w} height={h} fill="#1e1b4b" />
        {Array.from({ length: Math.floor(h / 12) }, (_, k) => (
          <rect key={k} className="qm-blink" style={{ animationDelay: `${(x + k * 7) % 23 / 10}s` }} x={x + 4} y={y + 5 + k * 12} width="4" height="5" fill="#fde68a" />
        ))}
      </g>
    ))}
    <path d="M62 113 V231 M19 172 H105" stroke="#fff" strokeOpacity=".9" strokeWidth="4" />
    {/* quadro de pedidos com post-its */}
    <rect x="120" y="100" width="128" height="104" rx="8" fill="#ede9fe" opacity=".95" />
    <text x="184" y="118" textAnchor="middle" fontFamily="Sora, sans-serif" fontWeight="800" fontSize="10" fill="#6d28d9">
      FILA
    </text>
    {NOTES.map(([x, y, c, d]) => (
      <g key={`${x}${y}`} className="tu-note" style={{ animationDelay: `${d}s`, transformOrigin: `${x + 18}px ${y + 16}px` }}>
        <rect x={x} y={y} width="36" height="34" rx="3" fill={c} />
        <path d={`M${x + 6} ${y + 11} h22 M${x + 6} ${y + 18} h16`} stroke="#57534e" strokeWidth="2.4" strokeLinecap="round" />
        <rect x={x + 5} y={y + 25} width="26" height="4" rx="2" fill="#fff" />
        <rect className="tu-bar" style={{ animationDelay: `${d}s` }} x={x + 5} y={y + 25} width="26" height="4" rx="2" fill="#ef4444" />
        <circle cx={x + 18} cy={y + 2} r="3" fill="#7c3aed" />
      </g>
    ))}
    </g>
    {/* relógio correndo */}
    <g transform="translate(232 284) scale(.85)">
      <circle r="20" fill="#fff" />
      <circle r="16" fill="#f5f3ff" />
      <path d="M0 -13v3M0 10v3M-13 0h3M10 0h3" stroke="#7c3aed" strokeWidth="2" strokeLinecap="round" />
      <g className="tu-hand">
        <path d="M0 0V-13" stroke="#ef4444" strokeWidth="2.4" strokeLinecap="round" />
      </g>
      <path d="M0 0L6 5" stroke="#1c1917" strokeWidth="2.6" strokeLinecap="round" />
      <circle r="2.4" fill="#1c1917" />
    </g>
    {/* chão */}
    <rect y="372" width={W} height="148" fill="#4c1d95" />
    <rect y="372" width={W} height="7" fill="#3b0f80" />
  </>
)
const turnoFront = (
  <>
    {/* mesa */}
    <rect x="10" y="398" width="240" height="13" rx="5" fill="#ddd6fe" />
    <rect x="20" y="411" width="220" height="42" rx="4" fill="#a78bfa" />
    <rect x="20" y="411" width="220" height="6" fill="#7c3aed" opacity=".45" />
    <rect x="32" y="453" width="10" height="26" rx="3" fill="#a78bfa" />
    <rect x="218" y="453" width="10" height="26" rx="3" fill="#a78bfa" />
    {/* monitor de lado com código */}
    <g>
      <rect x="166" y="318" width="80" height="58" rx="7" fill="#1f1b3a" />
      <rect x="171" y="323" width="70" height="48" rx="4" fill="#0f0d1f" />
      {[
        [333, '#7cc4ff', 34],
        [342, '#fde047', 46],
        [351, '#86efac', 26],
        [360, '#f9a8d4', 38],
      ].map(([y, c, w], i) => (
        <path key={String(y)} className="qm-write" style={{ animationDelay: `${i * 0.45}s` }} d={`M177 ${y} h${w}`} stroke={String(c)} strokeWidth="3.2" strokeLinecap="round" pathLength="100" strokeDasharray="100" />
      ))}
      <rect x="198" y="376" width="16" height="14" fill="#1f1b3a" />
      <rect x="186" y="388" width="40" height="10" rx="3" fill="#1f1b3a" />
    </g>
    {/* caneca de café */}
    <g>
      {[0, 0.7].map((d) => (
        <path key={d} className="tu-steam" style={{ animationDelay: `${d}s` }} d={`M${44 + d * 10} 372 q-5 -8 0 -16 q5 -8 0 -16`} stroke="#fff" strokeOpacity=".7" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      ))}
      <rect x="34" y="376" width="26" height="22" rx="5" fill="#fef3c7" />
      <path d="M60 381 q10 0 10 7 t-10 7" stroke="#fef3c7" strokeWidth="4" fill="none" />
      <rect x="34" y="376" width="26" height="5" rx="2" fill="#78350f" />
    </g>
    {/* balão de pedido novo */}
    <g className="qm-float">
      <rect x="88" y="196" width="78" height="30" rx="11" fill="#fff" />
      <path d="M104 226 l-3 9 10 -9Z" fill="#fff" />
      <text x="127" y="216" textAnchor="middle" fontFamily="Sora, sans-serif" fontWeight="800" fontSize="11.5" fill="#6d28d9">
        +1 pedido
      </text>
    </g>
  </>
)

/* ---------- Caso: cena do crime ---------- */
const casoArt = (
  <>
    <defs>
      <linearGradient id="sh-c-wall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0b1120" />
        <stop offset="1" stopColor="#334155" />
      </linearGradient>
      <radialGradient id="sh-c-spot" cx=".5" cy=".15" r=".85">
        <stop offset="0" stopColor="#fef9c3" stopOpacity=".38" />
        <stop offset="1" stopColor="#fef9c3" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="sh-c-lens" cx=".4" cy=".35" r=".7">
        <stop offset="0" stopColor="#e0f2fe" stopOpacity=".85" />
        <stop offset="1" stopColor="#7dd3fc" stopOpacity=".35" />
      </radialGradient>
    </defs>
    <rect y={TOP} width={W} height={H - TOP} fill="url(#sh-c-wall)" />
    {/* luz da lanterna */}
    <path className="cs-spot" d="M170 60 L60 520 L260 520 L260 300 Z" fill="url(#sh-c-spot)" />
    {/* fita de isolamento */}
    <g transform="rotate(-12 130 150)">
      <rect x="-40" y="140" width="340" height="22" fill="#facc15" />
      <g className="cs-tape">
        {[-40, 60, 160, 260].map((x) => (
          <text key={x} x={x} y="156" fontFamily="Sora, sans-serif" fontWeight="800" fontSize="11" fill="#1c1917" letterSpacing="1">
            NÃO ULTRAPASSE ▪
          </text>
        ))}
      </g>
    </g>
    <g transform="rotate(9 130 230)">
      <rect x="-40" y="222" width="340" height="18" fill="#eab308" />
      {[-30, 70, 170].map((x) => (
        <text key={x} x={x} y="235" fontFamily="Sora, sans-serif" fontWeight="800" fontSize="9.5" fill="#1c1917" letterSpacing="1">
          ÁREA DO CASO ▪
        </text>
      ))}
    </g>
    {/* chão */}
    <rect y="372" width={W} height="148" fill="#1e293b" />
    <path d="M0 400 H260 M0 436 H260 M0 478 H260" stroke="#fff" strokeOpacity=".05" strokeWidth="2" />
    {/* contorno de giz do corpo */}
    <g transform="translate(-8 -16)">
    <g className="cs-chalk" fill="none" stroke="#f8fafc" strokeWidth="3" strokeDasharray="7 5" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="204" cy="414" rx="17" ry="11" />
      <path d="M190 422 C176 428 168 438 162 452 L134 448 L128 456 L158 464 C150 478 140 490 126 500 L134 508 C150 498 164 488 176 474 C180 486 188 500 198 512 L208 506 C200 494 194 480 192 466 C204 464 222 470 240 482 L246 474 C228 460 212 452 200 446 C208 440 216 432 220 424" />
    </g>
    </g>
    {/* marcadores de prova */}
    {[
      [70, 470, '1'],
      [236, 432, '2'],
    ].map(([x, y, n]) => (
      <g key={String(n)} transform={`translate(${x} ${y})`}>
        <path d="M-9 12 L0 -10 L9 12 Z" fill="#facc15" stroke="#a16207" strokeWidth="1.5" />
        <text y="9" textAnchor="middle" fontFamily="Sora, sans-serif" fontWeight="800" fontSize="10" fill="#1c1917">
          {n}
        </text>
      </g>
    ))}
    {/* pegadas */}
    {[
      [96, 494],
      [110, 482],
      [100, 468],
    ].map(([x, y], i) => (
      <ellipse key={i} cx={x} cy={y} rx="3.5" ry="6" fill="#94a3b8" opacity=".35" transform={`rotate(-30 ${x} ${y})`} />
    ))}
  </>
)
const casoFront = (
  <g className="cs-scan">
    {/* lupa */}
    <path d="M128 380 L104 406" stroke="#7c2d12" strokeWidth="9" strokeLinecap="round" />
    <path d="M128 380 L104 406" stroke="#c2410c" strokeWidth="5" strokeLinecap="round" />
    <circle cx="146" cy="362" r="25" fill="url(#sh-c-lens)" stroke="#d6d3d1" strokeWidth="6" />
    <circle cx="146" cy="362" r="25" fill="none" stroke="#78716c" strokeWidth="1.5" />
    <path d="M132 352 q6 -9 16 -9" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".9" />
  </g>
)

type Door = { id: Exclude<HubDoor, 'auditoria'>; title: string; tag: string; sky: string; ink: string; back: ReactNode; front: ReactNode; owl: ReactNode }
const DOORS: Door[] = [
  { id: 'treino', title: 'Treino', tag: 'Desafios, Empresarial e Terminal livre.', sky: '#c2321f', ink: '#c2321f', back: treinoArt, front: treinoFront, owl: owl('focado', 8, 268, 150, 'tr-punch') },
  { id: 'turno', title: 'Turno', tag: 'Pedidos ao vivo, com prazo e combo.', sky: '#3b1d8f', ink: '#6d28d9', back: turnoArt, front: turnoFront, owl: owl('focado', 30, 262, 150) },
  { id: 'caso', title: 'Caso SQL', tag: 'Investigue o banco e ache o culpado.', sky: '#0b1120', ink: '#92400e', back: casoArt, front: casoFront, owl: owl('pensando', -4, 262, 150, 'cs-lean') },
]

export function SqlHub({ onPick }: { onPick: (d: HubDoor) => void }) {
  const turnos = useKV<TurnoRun[]>(TURNO_KEY, []) ?? []
  const casos = useKV<CasoRun[]>(CASO_KEY, []) ?? []
  const audits = useKV<AuditRun[]>(AUDIT_KEY, []) ?? []
  const rec = turnoRecord(turnos)
  const chip: Record<Door['id'], string> = {
    treino: 'Conta para o cargo',
    turno: rec ? `Recorde ${rec.toLocaleString('pt-BR')}` : 'Sem recorde ainda',
    caso: `${casos.filter((c) => c.solved).length} resolvidos`,
  }
  const st = auditStatus(audits)
  return (
    <div className="space-y-4">
      <div className="hub-row -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0">
        {DOORS.map((d, i) => (
          <button
            key={d.id}
            onClick={() => {
              playSfx('whoosh')
              onPick(d.id)
            }}
            onMouseEnter={() => playSfx('blip')}
            className="qm-card group relative flex h-[clamp(430px,calc(100vh-300px),600px)] w-[78%] shrink-0 snap-center flex-col justify-start overflow-hidden rounded-[26px] p-5 text-left text-white shadow-[0_18px_34px_-20px_rgba(16,24,40,0.65)] ring-1 ring-black/5 outline-none focus-visible:ring-4 focus-visible:ring-brand/40 sm:w-auto"
            style={{ animationDelay: `${i * 0.08}s`, background: d.sky }}
          >
            <svg viewBox={`0 30 ${W} ${H - 30}`} preserveAspectRatio="xMidYMax slice" className="essential-motion pointer-events-none absolute inset-x-0 bottom-0 top-[110px] h-[calc(100%-110px)] w-full" style={{ maskImage: 'linear-gradient(to bottom, transparent, #000 56px)', WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 56px)' }} aria-hidden>
              {d.back}
              <g className="qm-capi">{d.owl}</g>
              {d.front}
            </svg>
            <span className="qm-shine pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
            <div className="relative z-10 font-display text-[30px] leading-none font-extrabold tracking-tight uppercase drop-shadow-[0_2px_4px_rgba(0,0,0,.25)]">{d.title}</div>
            <div className="relative z-10 mt-2 text-[13px] leading-snug font-semibold text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,.2)]">{d.tag}</div>
            <span className="relative z-10 mt-2.5 w-fit rounded-full bg-black/25 px-2.5 py-1 text-[11px] font-extrabold backdrop-blur-sm">{chip[d.id]}</span>
            <span className="absolute inset-x-4 bottom-4 z-10 rounded-2xl bg-white py-2.5 text-center text-[13px] font-extrabold tracking-wide uppercase shadow-[0_8px_16px_-8px_rgba(0,0,0,.4)] transition group-hover:-translate-y-0.5" style={{ color: d.ink }}>
              Jogar ▸
            </span>
          </button>
        ))}
      </div>

      {/* Auditoria da semana */}
      <button
        onClick={() => {
          playSfx('whoosh')
          onPick('auditoria')
        }}
        className="qm-card group relative flex min-h-[170px] w-full overflow-hidden rounded-[26px] p-5 text-left text-white shadow-[0_18px_34px_-22px_rgba(127,29,29,0.8)]"
        style={{ background: 'linear-gradient(100deg, #450a0a, #b91c1c)', animationDelay: '.26s' }}
      >
        <svg viewBox="0 0 560 210" preserveAspectRatio="xMaxYMax meet" className="essential-motion pointer-events-none absolute right-0 bottom-0 h-full w-[560px] max-w-[62%]" style={{ maskImage: 'linear-gradient(to right, transparent, #000 30%)', WebkitMaskImage: 'linear-gradient(to right, transparent, #000 30%)' }} aria-hidden>
          {auditScene}
        </svg>
        <div className="relative z-10 flex max-w-[60%] flex-col gap-2 sm:max-w-[52%]">
          <span className="w-fit rounded-full bg-yellow-300 px-2.5 py-0.5 text-[10.5px] font-extrabold tracking-wider text-[#3b2a00] uppercase">Chefe da semana</span>
          <div className="font-display text-[26px] leading-none font-extrabold uppercase">Auditoria</div>
          <p className="text-[13px] leading-snug font-semibold text-white/85">Banco grande e sujo, 5 perguntas, 30 min.</p>
          <div className="flex flex-wrap gap-1.5 text-[11.5px] font-extrabold">
            <span className="rounded-full bg-black/25 px-2.5 py-1">{st.left} de 2 tentativas</span>
            {st.best && <span className="rounded-full bg-black/25 px-2.5 py-1">Melhor {st.best.hits}/{st.best.total} · {brl(st.best.pay)}</span>}
          </div>
        </div>
      </button>
    </div>
  )
}

const auditScene = (
  <>
    {/* pilhas de papel */}
    {[
      [250, 150, 8],
      [300, 132, 12],
      [470, 140, 10],
    ].map(([x, y, n]) => (
      <g key={x}>
        {Array.from({ length: n }, (_, k) => (
          <rect key={k} x={x + (k % 2 ? 2 : -2)} y={y + 60 - k * 5} width="60" height="6" rx="1.5" fill={k % 3 ? '#fef2f2' : '#fde68a'} stroke="#7f1d1d" strokeOpacity=".25" />
        ))}
      </g>
    ))}
    {/* folha com o carimbo */}
    <g transform="translate(470 40)">
      <rect width="72" height="92" rx="4" fill="#fff" />
      {[16, 26, 36, 46].map((y) => (
        <path key={y} d={`M10 ${y} h${y % 20 ? 44 : 52}`} stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
      ))}
      <g className="au-stamp" style={{ transformOrigin: '36px 70px' }}>
        <rect x="6" y="58" width="60" height="24" rx="4" fill="none" stroke="#dc2626" strokeWidth="3" />
        <text x="36" y="75" textAnchor="middle" fontFamily="Sora, sans-serif" fontWeight="800" fontSize="11" fill="#dc2626">
          AUDITADO
        </text>
      </g>
    </g>
    {owl('estudando', 340, 40, 150)}
  </>
)
