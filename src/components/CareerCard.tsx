import { useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BriefcaseBusiness } from 'lucide-react'
import { db } from '../db/db'
import { MIN_AVG, ROLES, careerMarks, computeCareer, type Career, type Track } from '../lib/career'
import { confetti, playSfx } from '../lib/sfx'
import { showMascot } from '../lib/mascotBus'

/** Carreira de um lado (Código ou Banco), lida direto das entregas. */
export function useCareer(track: Track): Career | undefined {
  return useLiveQuery(async () => {
    const [code, sql, projects, sqlProjects] = await Promise.all([db.code.toArray(), db.sql.toArray(), db.projects.toArray(), db.sqlProjects.toArray()])
    return computeCareer(careerMarks(track, code, sql, projects, sqlProjects))
  }, [track])
}

const SEEN = (t: Track) => `mendonca-cargo-${t}`
const NAME: Record<Track, string> = { codigo: 'Código', banco: 'Banco de dados' }

export function CareerCard({ track, color }: { track: Track; color: string }) {
  const c = useCareer(track)

  // Promoção: festa uma vez (só se aconteceu agora há pouco, para não comemorar ao abrir em outro aparelho)
  useEffect(() => {
    if (!c) return
    let seen = -1
    try {
      seen = Number(localStorage.getItem(SEEN(track)) ?? -1)
      localStorage.setItem(SEEN(track), String(c.index))
    } catch {
      /* sem armazenamento */
    }
    const last = c.promotions.at(-1)
    if (seen >= 0 && c.index > seen && last && Date.now() - last.at < 15 * 60_000) {
      playSfx('ok')
      confetti(window.innerWidth / 2, window.innerHeight / 3, 120, [color, '#ffd34d', '#ffffff', '#2fcf9b'])
      showMascot({ pose: 'formado', title: `Promovido a ${c.role}!`, text: `No ${NAME[track]}, a partir de agora as tarefas são de ${c.role}.`, autoHideMs: 9000 })
    }
  }, [c, track, color])

  if (!c) return null
  const pct = c.need ? Math.round((c.done / c.need) * 100) : 100
  const avgOk = c.avg === null || c.avg >= MIN_AVG
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[22px] border border-line bg-white px-4 py-3.5 sm:px-5">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-white shadow-[0_8px_16px_-8px_rgba(16,24,40,.5)]" style={{ background: `linear-gradient(145deg, ${color}cc, ${color})` }}>
        <BriefcaseBusiness size={22} />
      </span>
      <div className="min-w-0">
        <div className="text-[11px] font-bold tracking-wider text-muted uppercase">Seu cargo · {NAME[track]}</div>
        <div className="font-display text-xl font-extrabold">{c.role}</div>
      </div>
      <div className="flex items-center gap-1" aria-label="Plano de carreira">
        {ROLES.map((r, i) => (
          <span key={r} className="flex items-center gap-1">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${i === c.index ? 'text-white' : i < c.index ? 'bg-[#eef2f7] text-slate-500' : 'bg-[#f3f4f7] text-slate-400'}`} style={i === c.index ? { background: color } : undefined}>
              {r}
            </span>
            {i < ROLES.length - 1 && <span className="h-px w-2 bg-[#dfe3ea]" />}
          </span>
        ))}
      </div>
      <div className="min-w-[220px] flex-1">
        {c.next ? (
          <>
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <span className="font-bold text-slate-700">
                {c.done}/{c.need} entregas para {c.next}
              </span>
              <span className={`font-bold ${avgOk ? 'text-muted' : 'text-rose-600'}`}>
                média {c.avg === null ? '—' : c.avg.toFixed(1).replace('.', ',')} {!avgOk && `(precisa ${MIN_AVG})`}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#eef0f4]">
              <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
            </div>
          </>
        ) : (
          <p className="text-sm font-semibold text-slate-700">Topo do plano de carreira. Média {c.avg === null ? '—' : c.avg.toFixed(1).replace('.', ',')}.</p>
        )}
      </div>
    </div>
  )
}
