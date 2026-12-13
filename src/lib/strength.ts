/**
 * Força do tópico: um número só (0–100) que junta o domínio (questões, revisões, tempo)
 * e a memória (quanto ainda está fresco). Dominar e esquecer derruba a força pela metade.
 */
export function topicStrength(mastery: number | undefined, memory: number | undefined): number | undefined {
  if (mastery === undefined && memory === undefined) return undefined
  const dom = mastery ?? 50
  const mem = memory ?? 0.5
  return Math.round(dom * (0.5 + 0.5 * Math.max(0, Math.min(1, mem))))
}

export function strengthLabel(v: number | undefined): string {
  if (v === undefined) return 'Nunca estudado'
  if (v >= 80) return 'Forte'
  if (v >= 60) return 'Bom'
  if (v >= 40) return 'Fraco'
  return 'Muito fraco'
}
