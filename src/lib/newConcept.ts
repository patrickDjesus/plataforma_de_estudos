/** Cartão "Novo: COMANDO" (v163): comandos que ele já viu, por área, para abrir o cartão sozinho na 1ª vez. */
export type ConceptArea = 'sql' | 'code'
export interface Concept {
  name: string
  text: string
  example: string
}

const KEY = 'mendonca-comandos-vistos'
const norm = (s: string) => s.trim().toUpperCase().replace(/\s+/g, ' ')

function load(): Record<ConceptArea, string[]> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Record<ConceptArea, string[]>>
    return { sql: v.sql ?? [], code: v.code ?? [] }
  } catch {
    return { sql: [], code: [] }
  }
}

export const seenConcepts = (area: ConceptArea): string[] => load()[area]
export const conceptSeen = (area: ConceptArea, name: string) => load()[area].includes(norm(name))

export function markConcept(area: ConceptArea, name: string) {
  const all = load()
  const n = norm(name)
  if (all[area].includes(n)) return
  all[area] = [...all[area], n].slice(-200)
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    /* sem armazenamento: o cartão só não lembra */
  }
}

/** Cargos que ganham o cartão (iniciante). */
export const CONCEPT_ROLES = ['Estagiário', 'Júnior']

/** Pedaço do prompt: a IA explica o comando novo que o pedido exige. */
export function conceptRule(area: ConceptArea, seen: string[]): string {
  const what = area === 'sql' ? 'comando SQL (além de SELECT e FROM)' : 'recurso de programação (ex.: for, while, dicionário, .split(), f-string, list comprehension)'
  return `\n\nCARTÃO "NOVO": o estudante é iniciante. Acrescente ao JSON o campo "conceito". Se a solução usa um ${what} que NÃO está nesta lista de coisas que ele já viu: [${seen.join(', ') || 'nenhuma ainda'}], explique o principal: {"nome":"GROUP BY","explicacao":"1 ou 2 frases bem simples, como para quem nunca viu","exemplo":"1 ou 2 linhas usando dados INVENTADOS (produtos, alunos...), NÃO a resposta do desafio"}. Se tudo já está na lista, "conceito": null.`
}

export function parseConcept(o: unknown): Concept | undefined {
  const c = o as { nome?: unknown; explicacao?: unknown; exemplo?: unknown } | null
  if (!c || !c.nome || !c.explicacao) return undefined
  return { name: String(c.nome).slice(0, 40), text: String(c.explicacao), example: String(c.exemplo ?? '') }
}
