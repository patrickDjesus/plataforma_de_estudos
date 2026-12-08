import type { Note } from '../db/types'

/** Texto puro da nota (o caderno guarda HTML). */
export function noteText(html: string): string {
  return html
    .replace(/<(br|\/p|\/h\d|\/li|\/blockquote|\/div)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n')
}

export const wordCount = (t: string) => (t.match(/\S+/g) ?? []).length

/** Nota curta: escreve direto. Grande: pode ler por até 1 minuto antes. */
export const LONG_WORDS = 120
/** Nota com menos que isso não entra (vazia ou só o título). */
export const MIN_WORDS = 15
export const PEEK_SECONDS = 60

/** Dias até lembrar de novo, pela última nota. */
export const recallGap = (score: number) => (score >= 8 ? 7 : score >= 5 ? 3 : 1)

export function recallDue(n: Note, now: number): boolean {
  const last = n.recalls?.at(-1)
  if (!last) return true
  return now - last.at >= recallGap(last.score) * 86_400_000
}

/** Ordem: nunca lembrada primeiro, depois a pior nota, depois a mais antiga. */
export function recallQueue(notes: Note[], now: number): Note[] {
  return notes
    .filter((n) => wordCount(noteText(n.content)) >= MIN_WORDS && recallDue(n, now))
    .sort((a, b) => {
      const la = a.recalls?.at(-1)
      const lb = b.recalls?.at(-1)
      if (!la !== !lb) return la ? 1 : -1
      if (la && lb && la.score !== lb.score) return la.score - lb.score
      return (la?.at ?? a.updatedAt) - (lb?.at ?? b.updatedAt)
    })
}

const norm = (w: string) =>
  w
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')

/** Nota sem IA: quanto das palavras importantes da nota apareceu no que você escreveu. */
export function localRecallScore(note: string, answer: string): number {
  const key = new Set(note.split(/\s+/).map(norm).filter((w) => w.length >= 5))
  if (!key.size) return 0
  const said = new Set(answer.split(/\s+/).map(norm))
  let hit = 0
  for (const w of key) if (said.has(w)) hit++
  return Math.round(Math.min(10, (hit / key.size) * 10 * 1.6) * 10) / 10
}

export const recallPrompt = (title: string, note: string, answer: string) => `Você corrige um exercício de memória. O aluno escreveu esta nota no caderno e agora tentou reescrever o conteúdo SEM olhar.
Título: ${title}
NOTA ORIGINAL:
"""
${note.slice(0, 6000)}
"""
O QUE ELE LEMBROU:
"""
${answer.slice(0, 4000)}
"""
Compare as IDEIAS, não as palavras exatas (pode estar com outras palavras, resumido, fora de ordem). Ignore erros de português.
Responda SOMENTE com JSON: {"nota":0,"lembrou":["ideias que ele lembrou, curtas"],"esqueceu":["ideias importantes da nota que faltaram, curtas"],"errado":["coisas que ele escreveu e estão erradas ou trocadas"],"fala":"1 frase de retorno, direta"}
"nota" de 0 a 10: quanto das ideias importantes ele lembrou certo (detalhe pequeno pesa pouco; erro de conceito pesa). No máximo 6 itens por lista.`
