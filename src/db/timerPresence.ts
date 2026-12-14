import { useEffect } from 'react'
import { db } from './db'

/*
 * O cronômetro do bloco NÃO usa o detector "está aí?": com o Play ligado você pode estar vendo
 * uma aula em outra aba ou no YouTube. O detector vale só para o tempo contado sozinho
 * (Questões, Código, Banco, Recuperação; `activity.ts`).
 * Cronômetro que ficou pausado sozinho por versões antigas volta a contar do ponto em que parou,
 * devolvendo o tempo que ficou fora.
 */
export function useTimerPresence() {
  useEffect(() => {
    void (async () => {
      const t = await db.timer.get('timer')
      if (t && !t.startedAt && t.autoPaused) await db.timer.put({ ...t, startedAt: t.autoPaused, autoPaused: undefined })
    })().catch(() => undefined)
  }, [])
}
