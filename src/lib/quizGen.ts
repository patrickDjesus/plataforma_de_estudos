import type { AIProvider } from './ai'
import { addBatch, defaultRushState, genPrompt, parseLoose, planBatch, rawList, type RushQ, type RushState } from './rush'

export interface GenOpts {
  subjects: { id: string; topicIds: string[] }[]
  /** Dificuldade de 0 a 10 (o mesmo nível do Rush). */
  level: number
  n: number
  /** Texto do nível para o prompt (ex.: "estilo ENEM, nível de prova"). */
  levelText: string
  subjName: (id: string) => string
  topicName: (id: string) => string | undefined
}

/** Uma leva de questões de múltipla escolha pelo motor do Rush (mesmo prompt, mesmas checagens). */
export async function genMultipla(ai: AIProvider, o: GenOpts): Promise<RushQ[]> {
  const S: RushState = defaultRushState()
  S.started = true
  S.cfg.subjects = o.subjects.map((f) => ({ id: f.id, focus: '', topicIds: f.topicIds }))
  S.cfg.format = 'multipla'
  S.cfg.level = o.levelText
  S.cfg.mix = 50
  S.stats.done = 999
  S.nextBoss = 1e9
  S.level = o.level
  const plan = planBatch(S, o.n, o.topicName)
  const text = await ai.text(genPrompt(S, plan, o.subjName), { tier: 'default', fresh: true })
  addBatch(S, plan, rawList(parseLoose(text)))
  return S.queue.filter((q) => q.formato === 'multipla' && q.correta !== null)
}
