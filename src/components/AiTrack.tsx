import { BrainCircuit, Check, Code2, Lock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AI_STEPS, STEP_PASS } from '../lib/aiTrack'
import { useAiTrack } from '../db/aiTrack'

/** Porta da Trilha IA no Rush: degrau atual, força e a escada dos 5 degraus. */
export function AiTrackDoor({ on, onPick }: { on: boolean; onPick: (topics: string[], el: HTMLElement) => void }) {
  const track = useAiTrack()
  const cur = track.steps[track.current]
  const pct = Math.min(100, Math.round((cur.avg / STEP_PASS) * 100))
  return (
    <div className="mb-4">
    <button
      type="button"
      aria-pressed={on}
      onClick={(e) => onPick(track.topics, e.currentTarget)}
      className={`ai-door block w-full overflow-hidden rounded-2xl border-2 text-left transition hover:-translate-y-0.5 ${on ? 'border-[#7c4dff] shadow-[0_8px_20px_-10px_rgba(124,77,255,.6)]' : 'border-[#e4dcff]'}`}
      style={{ background: 'linear-gradient(135deg,#f6f2ff,#ffffff 70%)' }}
    >
      <span className="flex items-center gap-3 px-4 pt-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-white shadow-[0_4px_10px_-4px_rgba(98,51,214,.7)]" style={{ background: 'linear-gradient(135deg,#a77bff,#5b2ee0)' }}>
          <BrainCircuit size={22} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="font-display font-bold text-[#4c1d95]">Trilha IA</span>
            <span className="rounded-full bg-[#ede5ff] px-2 py-0.5 text-[10px] font-bold text-[#6233d6]">
              Degrau {track.current + 1} de {AI_STEPS.length}
            </span>
          </span>
          <span className="block truncate text-xs text-[#6b5a9a]">
            {cur.step.name}: {cur.step.short}
          </span>
        </span>
        {on && (
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#7c4dff] text-white">
            <Check size={14} strokeWidth={3} />
          </span>
        )}
      </span>
      <span className="mt-3 flex gap-1 px-4">
        {track.steps.map((s) => (
          <span key={s.step.id} className="relative h-7 flex-1 overflow-hidden rounded-lg" title={`${s.step.name}: força ${s.avg}`} style={{ background: s.open ? '#ede5ff' : '#f1f2f5' }}>
            <span className="absolute inset-y-0 left-0 rounded-lg" style={{ width: `${s.passed ? 100 : Math.min(100, (s.avg / STEP_PASS) * 100)}%`, background: s.passed ? 'linear-gradient(90deg,#34d399,#10b981)' : 'linear-gradient(90deg,#b69bff,#7c4dff)' }} />
            <span className={`relative flex h-full items-center justify-center gap-1 px-1 text-[10px] font-bold ${s.passed || (s.open && s.avg > 25) ? 'text-white' : s.open ? 'text-[#6233d6]' : 'text-slate-400'}`}>
              {s.passed ? <Check size={11} strokeWidth={3} /> : !s.open ? <Lock size={10} /> : null}
              <span className="hidden truncate sm:inline">{s.step.name}</span>
              <span className="sm:hidden">{s.index + 1}</span>
            </span>
          </span>
        ))}
      </span>
      <span className="flex items-center justify-between gap-2 px-4 pt-2 pb-3 text-[11px] text-[#6b5a9a]">
        <span>
          Força do degrau <b className="text-[#4c1d95]">{cur.avg}</b>/{STEP_PASS} · {cur.studied}/{cur.step.topics.length} tópicos vistos
        </span>
        <span className="font-bold text-[#6233d6]">{pct}%</span>
      </span>
    </button>
    <Link to={`/questoes?aba=codigo&tema=${encodeURIComponent('IA do zero')}`} className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold text-[#6233d6] hover:bg-[#f3eeff]">
      <Code2 size={14} /> Construir as peças no Código: tema IA do zero
    </Link>
    </div>
  )
}
