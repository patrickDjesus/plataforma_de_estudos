import { useEffect, useMemo } from 'react'
import { db } from './db'
import { useMastery, useMemory } from './mastery'
import { useKV, setKV } from './kv'
import { topicStrength } from '../lib/strength'
import { AI_COLOR, AI_STEPS, AI_SUBJECT_ID, AI_SUBJECT_NAME, aiTopicId, rushTopics, trackState } from '../lib/aiTrack'
import { showMascot } from '../lib/mascotBus'

/** Cria a matéria da trilha (ids fixos, igual em todo aparelho) e os tópicos que faltarem. */
export async function ensureAiSubject(): Promise<void> {
  await db.transaction('rw', [db.subjects, db.topics], async () => {
    if (!(await db.subjects.get(AI_SUBJECT_ID)))
      await db.subjects.add({ id: AI_SUBJECT_ID, areaId: 'faculdade', name: AI_SUBJECT_NAME, color: AI_COLOR, icon: 'brain', weight: 3, mandatory: false, createdAt: Date.now() })
    const all = AI_STEPS.flatMap((s) => s.topics)
    const have = await db.topics.bulkGet(all.map((t) => aiTopicId(t.slug)))
    const missing = all.map((t, order) => ({ t, order })).filter((_, i) => !have[i])
    if (missing.length) await db.topics.bulkAdd(missing.map(({ t, order }) => ({ id: aiTopicId(t.slug), subjectId: AI_SUBJECT_ID, name: t.name, order, done: false, studiedSeconds: 0 })))
  })
}

/** Situação da trilha ao vivo + tópicos para o Rush. */
export function useAiTrack() {
  const mastery = useMastery()
  const memory = useMemory()
  return useMemo(() => {
    const strength = (id: string) => topicStrength(mastery.topics.get(id)?.value, memory.get(id)?.value)
    const st = trackState(strength)
    return { ...st, topics: rushTopics(strength, st.current), strength }
  }, [mastery, memory])
}

/** A Mendi avisa quando um degrau novo abre (guarda o maior degrau já visto no kv `trilha-ia`). */
export function useAiStepWatch() {
  const track = useAiTrack()
  const seen = useKV<{ step: number }>('trilha-ia', { step: -1 })
  const started = track.steps.some((s) => s.studied > 0)
  useEffect(() => {
    if (!seen || !started) return
    if (seen.step < 0) void setKV('trilha-ia', { step: track.current })
    else if (track.current > seen.step) {
      void setKV('trilha-ia', { step: track.current })
      const st = AI_STEPS[track.current]
      showMascot({ pose: 'comemorando', title: `Degrau novo: ${st.name}`, text: `Você firmou "${AI_STEPS[track.current - 1].name}". Agora o Rush da Trilha IA puxa ${st.short.toLowerCase()}.`, autoHideMs: 9000 })
    }
  }, [seen, started, track.current])
}
