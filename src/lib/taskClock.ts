import { useEffect } from 'react'
import { IDLE_MS, holdStep, isPresent, lastInputAt } from './presence'

/*
 * Relógio de cada pedido do Empresarial: só anda com o pedido aberto na tela e você mexendo
 * (1 min parado apaga o minuto, igual ao tempo do site). Fica no aparelho (localStorage).
 */
const KEY = 'mendonca-tempo-tarefa'
const MAX = 80

function read(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, number>
  } catch {
    return {}
  }
}
function write(m: Record<string, number>) {
  try {
    const keys = Object.keys(m)
    if (keys.length > MAX) for (const k of keys.slice(0, keys.length - MAX)) delete m[k]
    localStorage.setItem(KEY, JSON.stringify(m))
  } catch {
    /* sem localStorage */
  }
}

/** Segundos trabalhados no pedido (0 se nunca contou aqui). */
export const taskSeconds = (id: string) => read()[id] ?? 0

export function useTaskClock(taskId: string | undefined, on: boolean) {
  useEffect(() => {
    if (!taskId || !on) return
    let prev = Date.now()
    let h = { acc: 0, pend: 0 }
    const save = () => {
      if (h.acc < 1) return
      const m = read()
      m[taskId] = (m[taskId] ?? 0) + h.acc
      write(m)
      h = { acc: 0, pend: h.pend }
    }
    const t = window.setInterval(() => {
      const now = Date.now()
      const dt = (now - prev) / 1000
      const last = prev
      prev = now
      const here = document.visibilityState === 'visible' && isPresent(now) && dt < 30
      h = holdStep(h, here ? dt : 0, lastInputAt() > last, now - lastInputAt() > IDLE_MS)
      save()
    }, 5000)
    return () => {
      window.clearInterval(t)
      // Saindo: vale só até a última mexida
      h = { acc: h.acc + Math.max(0, h.pend - Math.max(0, Date.now() - lastInputAt()) / 1000), pend: 0 }
      save()
    }
  }, [taskId, on])
}
