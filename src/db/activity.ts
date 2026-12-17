import { useEffect, useRef, useSyncExternalStore } from 'react'
import { db } from './db'
import type { ActivitySource, Subject } from './types'
import { toISODate } from '../lib/dates'
import { showMascot } from '../lib/mascotBus'
import { IDLE_MS, absence, holdStep, keepUntilInput, lastInputAt, presenceEnd } from '../lib/presence'

/*
 * Tempo de estudo contado sozinho: enquanto você usa o Rush, o Código, o Banco, o Simulado ou a
 * Recuperação e está presente (`lib/presence.ts`: fora da aba até 25 s, parado até 1 min), os
 * segundos viram uma sessão do dia.
 * Uma sessão por fonte, matéria e dia (não enche a nuvem). Com o cronômetro de um bloco rodando,
 * não conta de novo.
 */
const FLUSH_MS = 30_000

/** Matéria da Faculdade que o Código / o Banco alimentam (ajuste manual nos Ajustes ou pelo nome). */
export function trackSubject(subjects: Subject[], track: 'codigo' | 'banco', chosen?: string): string | undefined {
  if (chosen && subjects.some((s) => s.id === chosen)) return chosen
  const re = track === 'codigo' ? /(program|l[óo]gica|algoritm|python|c[óo]digo|desenvolv)/i : /(banco de dados|\bsql\b|dados)/i
  // a Trilha IA ("Desenvolvimento de IA") não rouba o tempo do Código
  return subjects.find((s) => s.id !== 'trilha-ia' && re.test(s.name))?.id
}

/**
 * A Trilha IA conta como Engenharia de Dados (o curso dele): o tempo vai para a matéria da Faculdade
 * com "engenharia" no nome; sem ela, para a de dados / banco.
 */
export function aiHostSubject(subjects: Subject[], sqlChosen?: string): string | undefined {
  const pool = subjects.filter((s) => s.id !== 'trilha-ia')
  const by = (re: RegExp) => pool.find((s) => s.areaId === 'faculdade' && re.test(s.name))?.id ?? pool.find((s) => re.test(s.name))?.id
  return by(/engenharia\s+de\s+dados/i) ?? by(/engenharia/i) ?? trackSubject(pool, 'banco', sqlChosen)
}

export const activityId = (source: ActivitySource, subjectId: string | undefined, day: string) => `auto-${source}-${day}-${subjectId ?? 'geral'}`

const SOURCE_NAME: Record<ActivitySource, string> = { rush: 'no Rush', simulado: 'no Simulado', codigo: 'no Código', banco: 'no Banco', recuperacao: 'na Recuperação', ingles: 'no Inglês' }

/** Junta os assuntos novos aos que a sessão já tinha (no máximo 8, os mais recentes). */
export const mergeTopics = (old: string[] | undefined, add: string[]) => {
  const out = [...(old ?? [])]
  for (const t of add.map((x) => x.trim()).filter(Boolean)) {
    const i = out.indexOf(t)
    if (i >= 0) out.splice(i, 1)
    out.push(t)
  }
  return out.slice(-8)
}

export async function addActivity(source: ActivitySource, subjectId: string | undefined, seconds: number, now = new Date(), topics: string[] = []) {
  if (seconds < 1) return
  const sec = Math.round(seconds)
  const day = toISODate(now)
  const id = activityId(source, subjectId, day)
  const closed = await db.transaction('rw', db.sessions, db.blocks, async () => {
    const cur = await db.sessions.get(id)
    if (cur) await db.sessions.update(id, { seconds: cur.seconds + sec, ...(topics.length ? { topics: mergeTopics(cur.topics, topics) } : {}) })
    else await db.sessions.add({ id, source, subjectId, startedAt: now.getTime() - sec * 1000, seconds: sec, ...(topics.length ? { topics: mergeTopics([], topics) } : {}) })
    return subjectId ? creditBlock(subjectId, day, sec) : undefined
  })
  if (closed) {
    const subject = await db.subjects.get(closed.subjectId!)
    showMascot({ pose: 'comemorando', title: 'Bloco completo', text: `O tempo ${SOURCE_NAME[source]} fechou o bloco de ${subject?.name ?? 'estudo'} de hoje.`, autoHideMs: 5000 })
  }
}

/** O tempo da matéria conta no bloco de estudo dela de hoje; quando enche, o bloco se completa sozinho. */
async function creditBlock(subjectId: string, day: string, seconds: number) {
  const blocks = (await db.blocks.where('date').equals(day).toArray())
    .filter((b) => b.subjectId === subjectId && b.kind === 'study' && !b.done && !b.missed)
    .sort((a, b) => a.start - b.start)
  const b = blocks[0]
  if (!b) return undefined
  const studied = b.studiedSeconds + seconds
  const full = studied >= Math.max(10, b.end - b.start) * 60
  await db.blocks.update(b.id, { studiedSeconds: studied, ...(full ? { done: true } : {}) })
  return full ? b : undefined
}

/* ---- Estado ao vivo (para a pílula do topo mostrar que está contando) ---- */

export interface LiveActivity {
  source?: ActivitySource
  /** Matéria que está contando agora (decide se é do plano ou extra). */
  subjectId?: string
  /** Contando agora (página visível, mexeu há pouco, sem cronômetro). */
  active: boolean
  /** Por que parou: fora da aba / do site, ou sem mexer. */
  why?: 'fora' | 'parado' | null
  /** Segundos ainda não gravados na sessão. */
  pending: number
  /** Quando `pending` foi medido. */
  at: number
}
let live: LiveActivity = { active: false, pending: 0, at: 0 }
const liveSubs = new Set<() => void>()
const setLive = (l: LiveActivity) => {
  live = l
  liveSubs.forEach((f) => f())
}
export const useLiveActivity = () =>
  useSyncExternalStore(
    (f) => {
      liveSubs.add(f)
      return () => liveSubs.delete(f)
    },
    () => live,
  )

/** Liga o relógio automático enquanto o componente está na tela. */
export function useActivityClock(source: ActivitySource, subjectId?: string, enabled = true, topic?: string) {
  const subj = useRef(subjectId)
  subj.current = subjectId
  const top = useRef(topic)
  top.current = topic
  useEffect(() => {
    if (!enabled) return
    let lastTick = Date.now()
    let acc = 0
    // Tempo segurado até você mexer de novo (1 min parado apaga; `holdStep`)
    let pend = 0
    let accSubj = subj.current
    let accTopics: string[] = []
    let timerRunning = false
    const flush = (leaving = false) => {
      if (leaving) {
        acc += keepUntilInput(pend, Date.now(), lastInputAt())
        pend = 0
      }
      const s = acc
      const t = accTopics
      acc = 0
      accTopics = []
      if (s >= 1) void addActivity(source, accSubj, s, new Date(), t).catch(() => {})
    }
    const tick = window.setInterval(async () => {
      const now = Date.now()
      const prev = lastTick
      const dt = (now - prev) / 1000
      lastTick = now
      timerRunning = !!(await db.timer.get('timer').catch(() => undefined))?.startedAt
      // Intervalo enorme = navegador fechado / computador dormindo: não conta
      if (timerRunning || dt > 30) {
        pend = 0
        setLive({ source, subjectId: subj.current, active: false, pending: acc, at: now })
        return
      }
      // Conta só até o momento em que você saiu (25 s fora); 1 min parado apaga o minuto
      const end = presenceEnd(now)
      const add = end == null ? dt : Math.max(0, Math.min(dt, (end - prev) / 1000))
      const idle = now - lastInputAt() > IDLE_MS
      // Trocou de matéria (Rush): fecha o que era da anterior
      if (add > 0 && subj.current !== accSubj) {
        acc += pend
        pend = 0
        flush()
        accSubj = subj.current
      }
      const h = holdStep({ acc, pend }, add, lastInputAt() > prev, idle)
      if (h.acc > acc && top.current && !accTopics.includes(top.current)) accTopics.push(top.current)
      acc = h.acc
      pend = h.pend
      if (acc >= FLUSH_MS / 1000) flush()
      setLive({ source, subjectId: subj.current, active: end == null, why: absence(now), pending: acc + pend, at: now })
    }, 5000)
    const onHide = () => document.visibilityState === 'hidden' && flush()
    const onLeave = () => flush(true)
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', onLeave)
    return () => {
      window.clearInterval(tick)
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', onLeave)
      flush(true)
      setLive({ active: false, pending: 0, at: Date.now() })
    }
  }, [source, enabled])
}
