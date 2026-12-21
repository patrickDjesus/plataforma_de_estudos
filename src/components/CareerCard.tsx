import { useEffect, useState } from 'react'
import { HeatChip, HeatFx, heatColors } from './Heat'
import { heatOf } from '../lib/heat'
import { useLiveQuery } from 'dexie-react-hooks'
import { BriefcaseBusiness, Check, Lock, Medal } from 'lucide-react'
import { db } from '../db/db'
import { ROLES, careerMarks, careerProjects, computeCareer, type Career, type Track } from '../lib/career'
import { confetti, playSfx } from '../lib/sfx'
import { showMascot } from '../lib/mascotBus'
import { Capybara } from './Capybara'
import { PromotionExam } from './PromotionExam'

/** Carreira de um lado (Código ou Banco), lida direto das entregas, projetos e provas. */
export function useCareer(track: Track): Career | undefined {
  return useLiveQuery(async () => {
    const [code, sql, projects, sqlProjects, exams] = await Promise.all([db.code.toArray(), db.sql.toArray(), db.projects.toArray(), db.sqlProjects.toArray(), db.exams.toArray()])
    return computeCareer(
      careerMarks(track, code, sql, projects, sqlProjects),
      careerProjects(track, projects, sqlProjects),
      exams.filter((e) => e.track === track),
    )
  }, [track])
}

const SEEN = (t: Track) => `mendonca-cargo-${t}`
const NAME: Record<Track, string> = { codigo: 'Código', banco: 'Banco de dados' }
const fmt = (n: number) => String(n).replace('.', ',')

/** O que falta para a prova, em frases curtas, e para onde ir. */
function missing(c: Career, themes: string[] = []) {
  const out: { text: string; go?: 'treino' | 'empresa' }[] = []
  for (const r of c.reqs) {
    if (r.ok) continue
    const n = Math.max(0, Math.ceil(r.need - r.have))
    if (r.id === 'entregas') out.push({ text: `${n} ${n === 1 ? 'entrega' : 'entregas'}`, go: 'treino' })
    if (r.id === 'media') out.push({ text: `média ${fmt(r.need)} (${c.reqs.find((x) => x.id === 'entregas')?.have ? `está ${fmt(r.have)}` : 'sem entregas ainda'}): entregue sem dica e sem devolução`, go: 'treino' })
    if (r.id === 'dias') out.push({ text: `${n} ${n === 1 ? 'dia' : 'dias'} diferentes` })
    if (r.id === 'temas') {
      const left = themes.filter((t) => t !== 'Qualquer' && !c.topicsDone.includes(t)).slice(0, 3)
      out.push({ text: `${n} ${n === 1 ? 'tema novo' : 'temas novos'}${left.length ? ` (ex.: ${left.join(', ')})` : ''}`, go: 'treino' })
    }
    if (r.id === 'projetos') out.push({ text: `${n} ${n === 1 ? 'projeto' : 'projetos'} no Empresarial`, go: 'empresa' })
  }
  return out
}

export function CareerCard({ track, color, themes, onGo }: { track: Track; color: string; themes?: string[]; onGo?: (where: 'treino' | 'empresa') => void }) {
  const c = useCareer(track)
  const [exam, setExam] = useState<Career | null>(null)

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
  const wait = c.retryAt ? Math.ceil((c.retryAt - Date.now()) / 86_400_000) : 0
  return (
    <div className="rounded-[22px] border border-line bg-white px-4 py-3.5 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-white shadow-[0_8px_16px_-8px_rgba(16,24,40,.5)]" style={{ background: `linear-gradient(145deg, ${color}cc, ${color})` }}>
          <BriefcaseBusiness size={22} />
        </span>
        <div className="min-w-0">
          <div className="text-[11px] font-bold tracking-wider text-muted uppercase">Seu cargo · {NAME[track]}</div>
          <div className="font-display text-xl font-extrabold">{c.role}</div>
        </div>
        <div className="flex flex-wrap items-center gap-1" aria-label="Plano de carreira">
          {ROLES.map((r, i) => (
            <span key={r} className="flex items-center gap-1">
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${i === c.index ? 'text-white' : i < c.index ? 'bg-[#eef2f7] text-slate-500' : 'bg-[#f3f4f7] text-slate-400'}`} style={i === c.index ? { background: color } : undefined}>
                {r}
              </span>
              {i < ROLES.length - 1 && <span className="h-px w-2 bg-[#dfe3ea]" />}
            </span>
          ))}
        </div>
        {c.next ? (
          <button
            onClick={() => setExam(c)}
            disabled={!c.ready || !!c.retryAt}
            className={`ml-auto inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold ${c.ready && !c.retryAt ? 'act-btn text-white' : 'cursor-not-allowed bg-[#f3f4f7] text-slate-400'}`}
            style={c.ready && !c.retryAt ? { background: color } : undefined}
          >
            {c.ready && !c.retryAt ? <Medal size={16} /> : <Lock size={15} />}
            {c.retryAt ? `Prova em ${wait} ${wait === 1 ? 'dia' : 'dias'}` : `Prova para ${c.next}`}
          </button>
        ) : (
          <span className="ml-auto text-sm font-semibold text-muted">Topo do plano. Média {c.avg === null ? '—' : fmt(Math.round(c.avg * 10) / 10)}</span>
        )}
      </div>
      {c.next && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {c.reqs.map((r) => {
            const pct = Math.min(100, Math.round((r.have / r.need) * 100))
            return (
              <div key={r.id} className={`rounded-xl px-3 py-2 ${r.ok ? 'bg-[#e9f9f1]' : 'bg-[#f6f7fa]'}`}>
                <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-muted">
                  <span className="truncate">{r.label}</span>
                  {r.ok && <Check size={13} className="shrink-0 text-[#0f8a63]" />}
                </div>
                <div className={`font-display text-base font-extrabold tabular-nums ${r.ok ? 'text-[#0f8a63]' : 'text-slate-800'}`}>
                  {r.id === 'media' && !c.reqs.find((x) => x.id === 'entregas')?.have ? '—' : fmt(r.have)}
                  <span className="text-xs font-bold text-muted">/{fmt(r.need)}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white">
                  <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: r.ok ? '#2fcf9b' : color }} />
                </div>
              </div>
            )
          })}
        </div>
      )}
      {c.next && !c.ready && (() => {
        const list = missing(c, themes)
        const go = list.find((x) => x.go)?.go
        return (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px] text-slate-600">
            <span className="font-bold text-ink">Falta:</span>
            <span className="min-w-0 flex-1">{list.map((x) => x.text).join(' · ')}{c.pending ? ` · ${c.pending} ${c.pending === 1 ? 'entrega espera' : 'entregas esperam'} a nota do projeto` : ''}</span>
            {go && onGo && (
              <button onClick={() => onGo(go)} className="act-btn inline-flex items-center rounded-xl px-3.5 py-1.5 font-display text-xs font-bold text-white" style={{ background: `linear-gradient(145deg, color-mix(in srgb, ${color} 70%, white), ${color})`, boxShadow: `0 10px 18px -10px ${color}` }}>
                {go === 'empresa' ? 'Ir ao Empresarial' : 'Ir ao Treino'}
              </button>
            )}
          </div>
        )
      })()}
      {exam && <PromotionExam track={track} career={exam} color={color} onClose={() => setExam(null)} />}
    </div>
  )
}

/** Banner do cargo no Empresarial: só o cargo e um crachá balançando. */
export function RoleBanner({ role, from: f0, to: t0, heat }: { role: string; from: string; to: string; heat?: number }) {
  const { from, to } = heatColors(heat, f0, t0)
  const lv = heatOf(heat).lv
  return (
    <div className={`relative mb-5 flex h-[150px] items-center overflow-hidden rounded-[22px] px-6 transition-[background] duration-500 ${lv >= 5 ? 'heat-shake' : ''}`} key={lv >= 5 ? 'h5' : 'h'} style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}>
      <HeatFx heat={heat} />
      {[
        [12, 22, 0],
        [38, 70, 0.8],
        [58, 18, 1.6],
        [70, 76, 2.2],
      ].map(([l, t, d], i) => (
        <span key={i} className="rb-float pointer-events-none absolute h-2 w-2 rounded-full bg-white/50" style={{ left: `${l}%`, top: `${t}%`, animationDelay: `${d}s` }} />
      ))}
      <span className="pointer-events-none absolute -right-10 -bottom-16 h-52 w-52 rounded-full bg-white/10" />
      <div className="relative">
        <div className="font-display text-4xl font-extrabold text-white drop-shadow-[0_2px_0_rgba(0,0,0,.12)] sm:text-5xl">{role}</div>
        {lv > 1 && <div className="mt-1.5"><HeatChip heat={heat} dark /></div>}
      </div>
      <div className="absolute top-0 right-6 sm:right-14">
        <div className="rb-swing flex flex-col items-center">
          <span className="h-10 w-3 rounded-b-sm" style={{ background: `repeating-linear-gradient(180deg, #ffffff 0 6px, ${to} 6px 12px)` }} />
          <span className="-mt-0.5 h-3 w-5 rounded-sm bg-slate-300" />
          <div className="relative -mt-0.5 w-[92px] overflow-hidden rounded-xl bg-white pb-2 shadow-[0_14px_24px_-10px_rgba(0,0,0,.45)]">
            <div className="flex h-4 items-center justify-center" style={{ background: to }}>
              <span className="h-1.5 w-6 rounded-full bg-white/70" />
            </div>
            <div className="mx-auto mt-1.5 grid h-[52px] w-[52px] place-items-center overflow-hidden rounded-lg bg-[#eef2f7]">
              <Capybara pose={lv >= 5 ? 'chorando' : lv >= 4 ? 'pensando' : 'focado'} size={50} />
            </div>
            <div className="mt-1 truncate px-1 text-center text-[10px] font-extrabold tracking-wide uppercase" style={{ color: to }}>
              {role}
            </div>
            <span className="rb-shine pointer-events-none absolute inset-y-0 left-0 w-8 bg-white/60" />
          </div>
        </div>
      </div>
    </div>
  )
}
