/** Busca geral: tudo que tem texto no site num índice só, com pontuação simples (título vale mais). */
export type SearchKind = 'pagina' | 'materia' | 'topico' | 'nota' | 'erro' | 'cartao' | 'codigo' | 'banco'

export interface SearchDoc {
  kind: SearchKind
  id: string
  title: string
  /** Texto extra (conteúdo da nota, resposta do cartão...). */
  body?: string
  /** Linha pequena embaixo do título (matéria, onde fica). */
  sub?: string
  /** Para onde ir. */
  to: string
  /** Tópico sem nota: cria a nota ao abrir. */
  create?: { subjectId: string; topicId: string; title: string }
}

export interface SearchHit extends SearchDoc {
  score: number
  snippet?: string
}

/** Minúsculas e sem acento. */
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

const KIND_WEIGHT: Record<SearchKind, number> = { pagina: 3, materia: 3, topico: 2.5, nota: 2, erro: 1, cartao: 1, codigo: 1, banco: 1 }

function snippetOf(body: string, words: string[]): string | undefined {
  const f = fold(body)
  const at = Math.min(...words.map((w) => f.indexOf(w)).filter((i) => i >= 0))
  if (!Number.isFinite(at)) return undefined
  const from = Math.max(0, at - 40)
  const to = Math.min(body.length, at + 90)
  return `${from > 0 ? '…' : ''}${body.slice(from, to).replace(/\s+/g, ' ').trim()}${to < body.length ? '…' : ''}`
}

/** Todas as palavras precisam aparecer (no título ou no texto). */
export function search(docs: SearchDoc[], query: string, limit = 30): SearchHit[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const out: SearchHit[] = []
  for (const d of docs) {
    const t = fold(d.title)
    const b = d.body ? fold(d.body) : ''
    let score = 0
    let ok = true
    for (const w of words) {
      if (t.startsWith(w)) score += 6
      else if (new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(t)) score += 4
      else if (t.includes(w)) score += 3
      else if (b.includes(w)) score += 1
      else {
        ok = false
        break
      }
    }
    if (!ok) continue
    if (t === words.join(' ')) score += 5
    score *= KIND_WEIGHT[d.kind]
    const inTitle = words.every((w) => t.includes(w))
    out.push({ ...d, score, snippet: !inTitle && d.body ? snippetOf(d.body, words) : undefined })
  }
  return out.sort((a, b) => b.score - a.score || a.title.length - b.title.length).slice(0, limit)
}
