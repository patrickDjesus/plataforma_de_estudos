import { useEffect, useRef, useState } from 'react'
import { Check, Pause, Play, Square, Timer } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { useTimer } from '../db/hooks'
import { currentWeekId, elapsedOf, pauseTimer, resumeTimer, stopTimer } from '../db/repo'
import { useLiveActivity } from '../db/activity'
import { inPlan, planProgress, plannedSubjects, splitStudy } from '../lib/studyPlan'
import { showMascot } from '../lib/mascotBus'
import { toISODate } from '../lib/dates'
import { fmtClock, fmtDuration } from '../lib/dates'
import { askConfirm } from './confirm'
import type { ActivitySource, Block } from '../db/types'

/** Acima disso, o cronômetro provavelmente ficou ligado sem querer. */
const suspiciousAfter = (block?: Block) => Math.max(3 * 3600, block ? (block.end - block.start) * 60 * 2 : 0)

/** Para o cronômetro; se ele ficou ligado tempo demais, pergunta antes de contar tudo. */
async function stopChecked(markDone: boolean, elapsed: number, block?: Block) {
  const limit = suspiciousAfter(block)
  if (elapsed <= limit) return stopTimer(markDone)
  const fair = block ? (block.end - block.start) * 60 : 3600
  const all = await askConfirm(
    `O cronômetro ficou ligado por ${fmtDuration(elapsed)}. Você estudou esse tempo todo? Se não, eu salvo só ${fmtDuration(fair)}.`,
    false,
    { title: 'Cronômetro esquecido?', yes: `Sim, salvar ${fmtDuration(elapsed)}`, no: `Salvar só ${fmtDuration(fair)}` },
  )
  return stopTimer(markDone, false, all ? undefined : fair)
}

const LIVE_NAME: Record<ActivitySource, string> = { rush: 'Rush', simulado: 'Simulado', codigo: 'Código', banco: 'Banco', recuperacao: 'Recuperação', ingles: 'Inglês', duvida: 'Dúvida' }

/** Tempo estudado hoje (sessões + o que o relógio automático ainda não gravou) e a meta do dia. */
function useToday(extra: number, timer?: { blockId?: string; subjectId?: string }) {
  const live = useLiveActivity()
  const today = toISODate(new Date())
  const data = useLiveQuery(async () => {
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    const [sessions, week, blocks] = await Promise.all([
      db.sessions.where('startedAt').aboveOrEqual(start.getTime()).toArray().catch(async () => (await db.sessions.toArray()).filter((x) => x.startedAt >= start.getTime())),
      db.weeks.get(currentWeekId()),
      db.blocks.where('date').equals(today).toArray(),
    ])
    // Só o que está no calendário de hoje enche a meta; o resto é estudo extra
    const split = splitStudy(sessions, blocks)
    const dayIdx = (new Date().getDay() + 6) % 7
    const goal = week?.dailyMinutes ? (week.dailyMinutes[dayIdx] ?? 0) * 60 : blocks.filter((b) => b.kind === 'study' || b.kind === 'revisao').reduce((a, b) => a + (b.end - b.start) * 60, 0)
    return { sessions, blocks, extra: split.extra, goal, planned: plannedSubjects(blocks, today) }
  }, [today])
  const running = live.active ? Math.min(6, (Date.now() - live.at) / 1000) : 0
  const liveExtra = !!data && !inPlan({ subjectId: live.subjectId }, data.planned)
  const now = live.pending + running
  // Mesma conta do calendário: bloco marcado vale inteiro, cronometrado vale o que passou
  const withTimer = data && extra > 0 ? [...data.sessions, { blockId: timer?.blockId ?? 'cronometro', subjectId: timer?.subjectId, seconds: extra, startedAt: Date.now() }] : (data?.sessions ?? [])
  const done = data ? planProgress(withTimer, data.blocks, today, liveExtra ? undefined : { subjectId: live.subjectId, seconds: now }) : 0
  return { done, extra: (data?.extra ?? 0) + (liveExtra ? now : 0), liveExtra, goal: data?.goal ?? 0, live }
}

/** Pílula escura do cronômetro, com anel mostrando o progresso do bloco. */
export function TimerPill() {
  const timer = useTimer()
  const block = useLiveQuery(() => (timer?.blockId ? db.blocks.get(timer.blockId) : undefined), [timer?.blockId])
  const [, tick] = useState(0)
  useEffect(() => {
    const i = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(i)
  }, [])

  const elapsed = timer ? elapsedOf(timer) : 0
  const goal = block ? (block.end - block.start) * 60 : 0
  const progress = goal ? Math.min(1, (elapsed + (block?.studiedSeconds ?? 0)) / goal) : timer ? 1 : 0
  const running = !!timer?.startedAt
  const today = useToday(timer ? elapsed : 0, timer ?? undefined)
  const counting = !timer && today.live.active
  const dayProgress = today.goal ? Math.min(1, today.done / today.goal) : 0

  // Bateu a meta do dia: a Mendi avisa uma vez
  useEffect(() => {
    if (!today.goal || today.done < today.goal) return
    const key = 'mendonca-meta-dia'
    const day = toISODate(new Date())
    try {
      if (localStorage.getItem(key) === day) return
      localStorage.setItem(key, day)
    } catch {
      return
    }
    showMascot({ pose: 'comemorando', title: 'Meta do dia batida', text: `Você chegou em ${fmtDuration(today.goal)} de estudo hoje.`, autoHideMs: 6000 })
  }, [today.done, today.goal])

  // Bateu o tempo do bloco: conclui sozinho (você estudou o combinado)
  const autoDone = useRef<string | null>(null)
  useEffect(() => {
    if (!running || !block || block.done || !goal || progress < 1 || autoDone.current === block.id) return
    autoDone.current = block.id
    stopTimer(true)
  }, [running, block, goal, progress])

  return (
    <div className="flex items-center gap-1 rounded-full bg-[#16181d] py-1 pr-1 pl-1 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgba(0,0,0,0.6)]">
      {timer ? (
        <span
          className="grid h-8 w-8 place-items-center rounded-full"
          style={{ background: `conic-gradient(#7c8cff ${progress * 360}deg, #3a3d46 0deg)` }}
          title={goal ? `${Math.round(progress * 100)}% do bloco` : undefined}
        >
          <span className={`h-5 w-5 rounded-full bg-[#16181d] ${running ? 'animate-pulse' : ''}`} />
        </span>
      ) : (
        <span
          className="grid h-8 w-8 place-items-center rounded-full"
          style={{ background: `conic-gradient(${dayProgress >= 1 ? '#ffd34d' : '#2fcf9b'} ${dayProgress * 360}deg, #3a3d46 0deg)` }}
          title={today.goal ? `Hoje: ${fmtDuration(Math.floor(today.done))} de ${fmtDuration(today.goal)}` : `Hoje: ${fmtDuration(Math.floor(today.done))}`}
        >
          <span className="grid h-5 w-5 place-items-center rounded-full bg-[#16181d]">
            {dayProgress >= 1 ? <Check size={12} className="text-[#ffd34d]" strokeWidth={3} /> : counting ? <span className={`live-dot h-2 w-2 rounded-full ${today.liveExtra ? 'bg-[#8fd3ff]' : 'bg-[#2fcf9b]'}`} /> : null}
          </span>
        </span>
      )}
      {counting && today.live.source && (
        <span
          className={`hidden pl-1.5 text-xs font-semibold md:inline ${today.liveExtra ? 'text-[#8fd3ff]' : 'text-[#7ef0b5]'}`}
          title={today.liveExtra ? 'Essa matéria não está no calendário de hoje: conta como estudo extra, fora da meta' : 'Contando sozinho enquanto você mexe'}
        >
          {LIVE_NAME[today.live.source]}
          {today.liveExtra ? ' · extra' : ''}
        </span>
      )}
      {!timer && !counting && today.live.source && today.live.why && (
        <span className="hidden pl-1.5 text-xs font-semibold text-[#ffcf6b] md:inline" title="Volta a contar quando você mexer">
          {today.live.why === 'fora' ? 'Fora do site' : 'Parado'}
        </span>
      )}
      {timer &&
        (timer.autoPaused ? (
          <span className="pl-1.5 text-xs font-semibold text-[#ffcf6b]" title="Pausei porque você saiu. Mexa no site para continuar.">
            Pausado
          </span>
        ) : (
          <span className="hidden max-w-36 truncate pl-1.5 text-xs font-medium text-slate-400 md:inline" title={timer.label}>
            {timer.label}
          </span>
        ))}
      {timer ? (
        <span className="flex items-center gap-1.5 rounded-full px-2.5 py-1 tabular-nums">
          <Timer size={15} className="text-slate-400" />
          {fmtClock(elapsed)}
        </span>
      ) : (
        <span
          className="hidden items-center gap-1 rounded-full px-2.5 py-1 tabular-nums sm:flex"
          title={`Hoje, do plano: ${fmtDuration(Math.floor(today.done))}${today.extra >= 60 ? ` · extra: ${fmtDuration(Math.floor(today.extra))}` : ''}`}
        >
          <Timer size={15} className={counting ? 'text-[#7ef0b5]' : 'text-slate-400'} />
          {fmtClock(Math.floor(today.done))}
          {today.goal > 0 && <span className="text-xs font-medium text-slate-500">/ {fmtDuration(today.goal)}</span>}
          {today.extra >= 60 && <span className="text-xs font-semibold text-[#8fd3ff]">+{fmtDuration(Math.floor(today.extra))}</span>}
        </span>
      )}
      {timer && (
        <>
          <button onClick={() => (running ? pauseTimer() : resumeTimer())} className="rounded-full p-1.5 hover:bg-white/10" title={running ? 'Pausar' : 'Continuar'}>
            {running ? <Pause size={15} /> : <Play size={15} />}
          </button>
          <button onClick={() => stopChecked(false, elapsed, block)} className="rounded-full p-1.5 hover:bg-white/10" title="Parar e salvar">
            <Square size={14} />
          </button>
          {timer.blockId && (
            <button onClick={() => stopChecked(true, elapsed, block)} className="rounded-full bg-emerald-500 p-1.5 hover:bg-emerald-400" title="Concluir bloco">
              <Check size={15} />
            </button>
          )}
        </>
      )}
    </div>
  )
}

/**
 * Celular (v165): o topo não tem a pílula, então fica um anel pequeno com os minutos de hoje ao lado do saldo.
 * Verde contando, amarelo parado/fora do site; tocar mostra o resumo.
 */
export function PhoneTodayRing() {
  const timer = useTimer()
  const [, tick] = useState(0)
  useEffect(() => {
    const i = setInterval(() => tick((n) => n + 1), 5000)
    return () => clearInterval(i)
  }, [])
  const elapsed = timer ? elapsedOf(timer) : 0
  const today = useToday(timer ? elapsed : 0, timer ?? undefined)
  const p = today.goal ? Math.min(1, today.done / today.goal) : 0
  const mins = Math.floor(today.done / 60)
  const counting = !!timer?.startedAt || today.live.active
  const stopped = !counting && !!today.live.source && !!today.live.why
  const color = p >= 1 ? '#e8a800' : stopped ? '#f59e0b' : '#22b573'
  const label = mins >= 60 ? `${Math.floor(mins / 60)}h` : `${mins}`
  const status = timer ? 'cronômetro ligado' : counting ? `contando (${today.live.source ? LIVE_NAME[today.live.source] : ''})` : stopped ? (today.live.why === 'fora' ? 'fora do site' : 'parado') : ''
  return (
    <button
      type="button"
      onClick={() => showMascot({ pose: p >= 1 ? 'comemorando' : 'acenando', title: 'Hoje', text: `${fmtDuration(Math.floor(today.done))}${today.goal ? ` de ${fmtDuration(today.goal)}` : ''}${today.extra >= 60 ? ` · +${fmtDuration(Math.floor(today.extra))} extra` : ''}${status ? ` · ${status}` : ''}.`, autoHideMs: 4500 })}
      className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full"
      style={{ background: `conic-gradient(${color} ${p * 360}deg, #e6e8ee 0deg)` }}
      aria-label={`Hoje: ${mins} minutos`}
    >
      <span className="grid h-[27px] w-[27px] place-items-center rounded-full bg-white font-display text-[11px] font-extrabold text-ink tabular-nums">{label}</span>
      {(counting || stopped) && <span className={`absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white ${stopped ? 'bg-[#f59e0b]' : 'live-dot bg-[#22b573]'}`} />}
    </button>
  )
}
