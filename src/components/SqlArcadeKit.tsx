import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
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

/** Escolha do nível dos comandos (não mexe no cargo). */
export function LevelPick({ value, onChange, color }: { value: ArcLevel; onChange: (l: ArcLevel) => void; color: string }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {ARC_LEVEL_IDS.map((id) => {
        const l = ARC_LEVELS[id]
        const on = id === value
        return (
          <button
            key={id}
            onClick={() => onChange(id)}
            className={`rounded-2xl border-2 px-3 py-2.5 text-left transition ${on ? 'bg-white shadow-[0_10px_20px_-14px_rgba(16,24,40,.6)]' : 'border-transparent bg-white/60 hover:bg-white'}`}
            style={on ? { borderColor: color } : undefined}
          >
            <div className="font-display text-[15px] font-extrabold" style={on ? { color } : undefined}>
              {l.name}
            </div>
            <div className="text-[11.5px] font-bold text-muted">pontos ×{String(l.mult).replace('.', ',')}</div>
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
