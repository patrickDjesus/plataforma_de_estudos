import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { ArrowLeft, type LucideIcon } from 'lucide-react'
import { ARC_LEVELS, ARC_LEVEL_IDS, type ArcLevel } from '../lib/sqlArcade'
import { Capybara, type CapiPose } from './Capybara'

/** Botão no padrão do site: degradê, sombra da cor e sobe no hover. */
export function ArcBtn({ from, to, dark = false, size = 'md', children, className = '', ...rest }: { from: string; to: string; dark?: boolean; size?: 'sm' | 'md' | 'lg'; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const pad = size === 'lg' ? 'px-6 py-3.5 text-[15px] rounded-2xl' : size === 'sm' ? 'px-3 py-1.5 text-[13px] rounded-xl' : 'px-4.5 py-2.5 text-sm rounded-xl'
  return (
    <button
      {...rest}
      className={`act-btn inline-flex items-center justify-center gap-2 font-display font-bold disabled:pointer-events-none disabled:opacity-45 ${pad} ${dark ? 'text-[#3b2a00]' : 'text-white'} ${className}`}
      style={{ background: `linear-gradient(145deg, ${from}, ${to})`, boxShadow: `0 12px 20px -11px ${to}`, ...rest.style }}
    >
      {children}
    </button>
  )
}

/** Volta para o quadro do Banco. */
export function BackToHub({ onBack, label = 'Banco de dados' }: { onBack: () => void; label?: string }) {
  return (
    <button onClick={onBack} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 text-[13px] font-bold text-slate-600 transition hover:bg-slate-50">
      <ArrowLeft size={15} /> {label}
    </button>
  )
}

/** Escolha do nível: botões de vidro no banner, o escolhido vira branco. */
export function LevelPick({ value, onChange, color }: { value: ArcLevel; onChange: (l: ArcLevel) => void; color: string }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:flex">
      {ARC_LEVEL_IDS.map((id) => {
        const l = ARC_LEVELS[id]
        const on = id === value
        return (
          <button
            key={id}
            onClick={() => onChange(id)}
            title={LEVEL_HINT[id]}
            className={`act-btn inline-flex items-baseline justify-center gap-1.5 rounded-xl px-2.5 py-2 sm:px-4 font-display text-[14px] font-extrabold transition ${on ? 'bg-white shadow-[0_12px_20px_-12px_rgba(0,0,0,.6)]' : 'border border-white/20 bg-white/[.1] text-white hover:bg-white/[.18]'}`}
            style={on ? { color } : undefined}
          >
            {l.name}
            <span className={`text-[11px] font-bold ${on ? 'opacity-70' : 'text-white/60'}`}>×{String(l.mult).replace('.', ',')}</span>
          </button>
        )
      })}
    </div>
  )
}

export const LEVEL_HINT: Record<ArcLevel, string> = {
  facil: 'SELECT, WHERE, ORDER BY e contas simples.',
  medio: 'JOIN, GROUP BY, HAVING e CASE.',
  dificil: 'Subconsulta, CTE, datas e janela.',
}

export type ArcChip = { icon: LucideIcon; label: string }

/** Banner do menu de cada modo: título, chips curtos, nível e botão de começar. */
export function ArcHero({
  title,
  from,
  to,
  ink,
  pose,
  chips,
  level,
  setLevel,
  extra,
  err,
  action,
}: {
  title: string
  from: string
  to: string
  ink: string
  pose: CapiPose
  chips: ArcChip[]
  level: ArcLevel
  setLevel: (l: ArcLevel) => void
  extra?: ReactNode
  err?: string
  action: ReactNode
}) {
  return (
    <div className="relative overflow-hidden rounded-[28px] p-6 text-white sm:p-7" style={{ background: `linear-gradient(140deg, ${from}, ${to})`, boxShadow: `0 22px 40px -28px ${to}` }}>
      <div className="pointer-events-none absolute -top-16 -right-10 size-64 rounded-full bg-white/10" />
      <div className="pointer-events-none absolute -right-24 bottom-[-90px] size-72 rounded-full bg-black/10" />
      <div className="pointer-events-none absolute right-4 bottom-0 hidden sm:block">
        <div className="qm-float">
          <Capybara pose={pose} size={150} />
        </div>
      </div>
      <div className="relative sm:pr-44">
        <h2 className="font-display text-[30px] leading-none font-extrabold tracking-tight drop-shadow-sm">{title}</h2>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {chips.map(({ icon: I, label }) => (
            <span key={label} className="inline-flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1 text-[12.5px] font-bold">
              <I size={14} /> {label}
            </span>
          ))}
        </div>
        {extra && <div className="mt-4">{extra}</div>}
        <div className="mt-5 mb-2 text-[11px] font-extrabold tracking-[.14em] text-white/70 uppercase">Nível</div>
        <LevelPick value={level} onChange={setLevel} color={ink} />
        {err && <p className="mt-3 w-fit rounded-xl bg-white px-3 py-2 text-[13px] font-semibold text-rose-700">{err}</p>}
        <div className="mt-5">{action}</div>
      </div>
    </div>
  )
}

/** Botão amarelo de começar, o mesmo nos três modos. */
export const StartBtn = (props: { children: ReactNode; onClick: () => void; disabled?: boolean }) => (
  <ArcBtn from="#ffe066" to="#f59e0b" dark size="lg" {...props} />
)

/** Tela de espera enquanto a IA monta o banco. */
export function ArcLoading({ text, pose = 'focado', color }: { text: string; pose?: CapiPose; color: string }) {
  return (
    <div className="flex flex-col items-center rounded-[26px] border border-line bg-white px-6 py-12 text-center">
      <div className="qm-float">
        <Capybara pose={pose} size={130} />
      </div>
      <p className="mt-3 font-display text-lg font-extrabold" style={{ color }}>
        {text}
      </p>
      <div className="mt-4 h-2 w-56 overflow-hidden rounded-full bg-slate-100">
        <div className="arc-load h-full w-1/3 rounded-full" style={{ background: color }} />
      </div>
      <p className="mt-3 text-[12.5px] text-muted">A Mendi monta e testa tudo antes. Leva uns 30 s.</p>
    </div>
  )
}

export const fmtMs = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
