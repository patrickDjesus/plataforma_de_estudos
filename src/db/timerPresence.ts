import { useEffect } from 'react'
import { db } from './db'
import { heartbeat, isPresent, onPresenceInput, pauseAt, presenceEnd } from '../lib/presence'

/*
 * O cronômetro do bloco também só conta com você presente: saiu da aba por mais de 25 s,
 * ficou 1 min sem mexer ou fechou o navegador, ele pausa no momento em que você saiu
 * (o tempo fora não entra). Voltou e mexeu, ele continua sozinho.
 */

export function useTimerPresence() {
  useEffect(() => {
    let busy = false
    const check = async (fromInput = false) => {
      if (busy) return
      busy = true
      try {
        const now = Date.now()
        const beat = heartbeat(now)
        const t = await db.timer.get('timer')
        if (!t) return
        const stop = pauseAt(t.startedAt, now, presenceEnd(now), beat)
        if (stop != null && t.startedAt) {
          await db.timer.put({ ...t, accumulated: t.accumulated + (stop - t.startedAt) / 1000, startedAt: null, autoPaused: stop })
        } else if (!t.startedAt && t.autoPaused && fromInput && isPresent(now)) {
          await db.timer.put({ ...t, startedAt: now, autoPaused: undefined })
        }
      } finally {
        busy = false
      }
    }
    void check()
    const id = window.setInterval(() => void check(), 4000)
    const off = onPresenceInput(() => void check(true))
    return () => {
      window.clearInterval(id)
      off()
    }
  }, [])
}
