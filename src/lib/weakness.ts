/**
 * Pontos fracos: os temas em que você mais tropeça (precisou de várias tentativas,
 * ou largou sem resolver). O site sugere treinar exatamente isso.
 */
export function weakTopics(list: { topic?: string; solved: boolean; attempts: number }[], max = 3): { topic: string; misses: number; total: number }[] {
  const by = new Map<string, { misses: number; total: number }>()
  for (const c of list) {
    if (!c.topic || c.topic === 'Qualquer') continue
    const cur = by.get(c.topic) ?? { misses: 0, total: 0 }
    cur.total++
    // errou antes de acertar, ou desistiu depois de tentar
    if ((c.solved && c.attempts >= 2) || (!c.solved && c.attempts >= 1)) cur.misses += c.solved ? c.attempts - 1 : c.attempts
    by.set(c.topic, cur)
  }
  return [...by.entries()]
    .map(([topic, v]) => ({ topic, ...v }))
    .filter((x) => x.misses > 0)
    .sort((a, b) => b.misses / b.total - a.misses / a.total || b.misses - a.misses)
    .slice(0, max)
}
