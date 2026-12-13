import { useEffect, useRef } from 'react'
import { db } from './db'
import type { ActivitySource, Subject } from './types'
import { toISODate } from '../lib/dates'

/*
 * Tempo de estudo contado sozinho: enquanto você usa o Rush, o Código, o Banco, o Simulado ou a
 * Recuperação (página visível e mexendo nos últimos 90 s), os segundos viram uma sessão do dia.
 * Uma sessão por fonte, matéria e dia (não enche a nuvem). Com o cronômetro de um bloco rodando,
 * não conta de novo.
 */
const IDLE_MS = 90_000
const FLUSH_MS = 30_000

/** Matéria da Faculdade que o Código / o Banco alimentam (ajuste manual nos Ajustes ou pelo nome). */
export function trackSubject(subjects: Subject[], track: 'codigo' | 'banco', chosen?: string): string | undefined {
  if (chosen && subjects.some((s) => s.id === chosen)) return chosen
  const re = track === 'codigo' ? /(program|l[óo]gica|algoritm|python|c[óo]digo|desenvolv)/i : /(banco de dados|\bsql\b|dados)/i
  return subjects.find((s) => re.test(s.name))?.id
}

export const activityId = (source: ActivitySource, subjectId: string | undefined, day: string) => `auto-${source}-${day}-${subjectId ?? 'geral'}`

export async function addActivity(source: ActivitySource, subjectId: string | undefined, seconds: number, now = new Date()) {
  if (seconds < 1) return
  const id = activityId(source, subjectId, toISODate(now))
  await db.transaction('rw', db.sessions, async () => {
    const cur = await db.sessions.get(id)
    if (cur) await db.sessions.update(id, { seconds: cur.seconds + Math.round(seconds) })
    else await db.sessions.add({ id, source, subjectId, startedAt: now.getTime() - Math.round(seconds) * 1000, seconds: Math.round(seconds) })
  })
}

/** Liga o relógio automático enquanto o componente está na tela. */
export function useActivityClock(source: ActivitySource, subjectId?: string, enabled = true) {
  const subj = useRef(subjectId)
  subj.current = subjectId
  useEffect(() => {
    if (!enabled) return
    let lastInput = Date.now()
    let lastTick = Date.now()
    let acc = 0
    let accSubj = subj.current
    let timerRunning = false
    const onInput = () => (lastInput = Date.now())
    const evs = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    evs.forEach((e) => window.addEventListener(e, onInput, { passive: true }))
    const flush = () => {
      const s = acc
      acc = 0
      if (s >= 1) void addActivity(source, accSubj, s).catch(() => {})
    }
    const tick = window.setInterval(async () => {
      const now = Date.now()
      const dt = (now - lastTick) / 1000
      lastTick = now
      timerRunning = !!(await db.timer.get('timer').catch(() => undefined))?.startedAt
      if (document.visibilityState !== 'visible' || now - lastInput > IDLE_MS || timerRunning || dt > 30) return
      // Trocou de matéria (Rush): fecha o que era da anterior
      if (subj.current !== accSubj) {
        flush()
        accSubj = subj.current
      }
      acc += dt
      if (acc >= FLUSH_MS / 1000) flush()
    }, 5000)
    const onHide = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', flush)
    return () => {
      window.clearInterval(tick)
      evs.forEach((e) => window.removeEventListener(e, onInput))
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [source, enabled])
}
