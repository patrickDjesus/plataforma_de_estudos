/*
 * A IA quase sempre põe a certa em A ou C. O site embaralha as alternativas e conserta as
 * letras citadas no gabarito, nos erros e na resolução ("letra C", "alternativa B", "C) ...").
 */

const L = 'ABCDE'
// "D e E", "todas as anteriores": depende da posição, não embaralha
const FIXED = /anteriores|todas as alternativas|nenhuma das|ambas|\b[A-E]\s+e\s+[A-E]\b/i

/** Troca as letras citadas no texto pela posição nova (`map[velho] = novo`). */
export function relabel(text: string, map: number[]): string {
  if (!text) return text
  const to = (c: string) => {
    const i = L.indexOf(c.toUpperCase())
    return i >= 0 && i < map.length ? L[map[i]] : c
  }
  return text
    .replace(/\b(alternativas?|letras?|op[çc](?:[ãa]o|[õo]es)|itens?|resposta)(\s*:?\s*\(?)([A-E])(?![\wÀ-ú])/gi, (_, w, sp, c) => w + sp + to(c))
    .replace(/^(\s*\(?)([A-E])(\s*[).:–-])/gm, (_, a, c, b) => a + to(c) + b)
}

export function shuffleAlts<Q extends { alternativas: string[]; correta: number | null; erros?: string[]; gabarito?: string; resolucao?: string }>(q: Q, rnd: () => number = Math.random): Q {
  const n = q.alternativas.length
  if (q.correta == null || n < 2 || n > 5 || q.alternativas.some((a) => FIXED.test(a))) return q
  const order = q.alternativas.map((_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  // order[novo] = velho; map[velho] = novo
  const map: number[] = []
  order.forEach((old, k) => (map[old] = k))
  const erros = q.erros && q.erros.length === n ? order.map((o) => q.erros![o]) : q.erros?.map((e) => relabel(e, map))
  return {
    ...q,
    alternativas: order.map((o) => q.alternativas[o]),
    correta: map[q.correta],
    erros: erros?.map((e) => relabel(e, map)),
    gabarito: q.gabarito === undefined ? undefined : relabel(q.gabarito, map),
    resolucao: q.resolucao === undefined ? undefined : relabel(q.resolucao, map),
  }
}
