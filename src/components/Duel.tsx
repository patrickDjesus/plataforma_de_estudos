import { Swords } from 'lucide-react'
import { useDuel } from '../db/duel'
import { DUEL_METRICS, DUEL_PRIZE, DUEL_WIN } from '../lib/duel'
import { Capybara } from './Capybara'

/** Você contra você (média das 3 semanas anteriores), até o mesmo dia e hora. */
export function DuelCard() {
  const d = useDuel()
  if (!d) return null
  // Primeira semana: ainda não há rival (sem um quadro de 0 × 0)
  const noRival = DUEL_METRICS.every(({ id }) => d.past[id] === 0)
  if (noRival && d.wins === 0)
    return (
      <div className="flex items-center gap-3 rounded-[20px] border border-line bg-white p-4 sm:p-5">
        <Capybara pose="acenando" size={58} alive={false} />
        <div>
          <h3 className="flex items-center gap-2 font-sans text-sm font-semibold">
            <Swords size={16} className="text-brand" /> Duelo da semana
          </h3>
          <p className="mt-0.5 text-xs text-muted">Começa quando você tiver uma semana de estudo para vencer.</p>
        </div>
      </div>
    )
  const lead = d.wins > d.losses ? 'ganhando' : d.wins < d.losses ? 'perdendo' : 'empatado'
  return (
    <div className="rounded-[20px] border border-line bg-white p-4 sm:p-5">
      <div className="mb-3 flex items-center gap-2">
        <Swords size={18} className="text-brand" />
        <h3 className="font-sans text-sm font-semibold">Duelo da semana</h3>
        <span className={`ml-auto rounded-full px-2.5 py-0.5 text-[11px] font-bold ${lead === 'ganhando' ? 'bg-emerald-50 text-emerald-700' : lead === 'perdendo' ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>{lead}</span>
      </div>
      <div className="mb-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
        <div className="flex flex-col items-center">
          <Capybara pose={lead === 'perdendo' ? 'pensando' : 'comemorando'} size={58} alive={false} />
          <div className="text-xs font-bold">Você agora</div>
        </div>
        <div className="font-display text-3xl font-extrabold tabular-nums">
          <span className={d.wins >= d.losses ? 'text-brand' : 'text-slate-400'}>{d.wins}</span>
          <span className="mx-1 text-slate-300">×</span>
          <span className={d.losses > d.wins ? 'text-slate-700' : 'text-slate-400'}>{d.losses}</span>
        </div>
        <div className="flex flex-col items-center opacity-55 grayscale">
          <Capybara pose="relaxando" size={58} alive={false} />
          <div className="text-xs font-bold">Média de 3 semanas</div>
        </div>
      </div>
      <div className="space-y-2">
        {DUEL_METRICS.map(({ id, label }) => {
          const me = d.me[id]
          const past = d.past[id]
          const total = Math.max(1, Math.abs(me) + Math.abs(past))
          const win = me > past
          const lose = me < past
          return (
            <div key={id}>
              <div className="mb-0.5 flex items-baseline justify-between text-xs">
                <b className={`tabular-nums ${win ? 'text-brand' : 'text-slate-500'}`}>{me}</b>
                <span className="text-muted">{label}</span>
                <b className={`tabular-nums ${lose ? 'text-slate-700' : 'text-slate-400'}`}>{past}</b>
              </div>
              <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-[#eef0f4]">
                <div className="h-full rounded-l-full bg-brand transition-all" style={{ width: `${(Math.max(0, me) / total) * 100}%`, opacity: win ? 1 : 0.45 }} />
                <div className="ml-auto h-full rounded-r-full bg-slate-400 transition-all" style={{ width: `${(Math.max(0, past) / total) * 100}%`, opacity: lose ? 1 : 0.45 }} />
              </div>
            </div>
          )
        })}
      </div>
      <p className="mt-3 text-xs text-muted">
        Feche a semana vencendo {DUEL_WIN}+ e mais do que perdendo: <b className="text-emerald-700">+R$ {DUEL_PRIZE}</b> na segunda.
      </p>
    </div>
  )
}
