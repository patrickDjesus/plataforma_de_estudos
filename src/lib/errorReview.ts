import { shuffleAlts } from './shuffleAlts'
import type { ErrorEntry, StoredQ } from '../db/types'
import { RULES, parseLoose, rawList, type RushQ } from './rush'

export type { StoredQ }

const LETTERS = 'ABCDE'

/** Guarda a questão do Rush/Simulado inteira no erro (para revisar com alternativas de verdade). */
export function storeQ(q: RushQ): StoredQ {
  return {
    enunciado: q.enunciado,
    alternativas: q.formato === 'multipla' ? q.alternativas : [],
    correta: q.formato === 'multipla' ? q.correta : null,
    erros: q.formato === 'multipla' ? q.erros.slice(0, 5) : [],
    gabarito: q.gabarito,
    resolucao: q.resolucao,
    ideia: q.ideia,
    tipo: q.tipo,
    conceito: q.conceito,
    topico: q.topico,
    dificuldade: q.dificuldade,
  }
}

const ALT = /^\s*\(?([A-Ea-e])[).]\s+(.*)$/
const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

/** Questão do erro: a guardada ou, nos erros antigos, montada de volta do texto ("A) …" em linhas). */
export function questionOf(e: ErrorEntry): StoredQ {
  if (e.rq && e.rq.enunciado) return e.rq
  const lines = e.question.split(/\n/)
  const alts: string[] = []
  let k = lines.length
  while (k > 0 && ALT.test(lines[k - 1])) k--
  const tail = lines.slice(k)
  if (tail.length >= 2) tail.forEach((l) => alts.push(l.replace(ALT, '$2').trim()))
  const enunciado = (alts.length ? lines.slice(0, k) : lines).join('\n').trim()
  let correta: number | null = null
  if (alts.length) {
    const m = e.correctAnswer.match(/^\s*\(?([A-Ea-e])[).]/)
    if (m) correta = LETTERS.indexOf(m[1].toUpperCase())
    else {
      const c = norm(e.correctAnswer)
      const i = alts.findIndex((a) => norm(a) === c)
      if (i >= 0) correta = i
    }
    if (correta !== null && (correta < 0 || correta >= alts.length)) correta = null
  }
  const exp = (e.explanation || '').split(/\n/)
  const ideiaLine = exp.find((l) => /^\s*Ideia-chave:/i.test(l))
  return {
    enunciado,
    alternativas: correta === null ? [] : alts,
    correta,
    erros: [],
    gabarito: e.correctAnswer,
    resolucao: exp.filter((l) => l !== ideiaLine).join('\n').trim(),
    ideia: ideiaLine ? ideiaLine.replace(/^\s*Ideia-chave:\s*/i, '').trim() : '',
    conceito: e.concept,
  }
}

/** Dá para gerar uma questão nova da mesma ideia? (erro de questão de verdade, não de escrita). */
export const canVary = (e: ErrorEntry) => e.source === 'rush' || e.source === 'simulado' || e.source === 'questoes'

/** Pede 1 questão NOVA de múltipla escolha com a mesma ideia da que ele errou. */
export function reviewPrompt(q: StoredQ, e: ErrorEntry, materia: string) {
  const orig = q.enunciado + (q.alternativas.length ? '\n' + q.alternativas.map((a, i) => `${LETTERS[i]}) ${a}`).join('\n') : '')
  const teoria = q.tipo !== 'conta'
  return `Um aluno errou a questão abaixo dias atrás. Agora é a revisão: crie 1 questão NOVA de múltipla escolha que cobre a MESMA ideia, para ver se ele aprendeu de verdade (não é para decorar a resposta da antiga).

Matéria: ${materia}${q.conceito ? `; conceito: ${q.conceito}` : ''}${q.topico ? `; tópico: ${q.topico}` : ''}
Questão original:
${orig.slice(0, 1200)}
Gabarito: ${q.gabarito.slice(0, 200)}
O que ele respondeu: ${e.yourAnswer.slice(0, 200) || '(nada)'}
${q.ideia ? `Ideia-chave: ${q.ideia}\n` : ''}
Como fazer:
- Outra situação e outro exemplo${teoria ? '' : ' e outros números'}; não copie frases da original nem repita a resposta certa dela.
- Mire no erro dele: quem repetir o mesmo raciocínio errado cai num distrator.
- ${teoria ? 'TEORIA: nenhuma conta.' : 'CONTA, como a original, com valores novos.'}
- Dificuldade parecida com a original${q.dificuldade != null ? ` (${q.dificuldade} de 10)` : ''}.
- 5 alternativas, "correta" é o índice 0–4 sorteado (não deixe sempre na mesma letra).

${RULES}

Responda SOMENTE com um objeto JSON:
{"enunciado": string, "alternativas": 5 strings sem letra na frente, "correta": índice 0–4, "gabarito": a alternativa certa, "erros": 5 strings (o tipo e o detalhe do erro de cada alternativa; "" na correta), "resolucao": até 4 passos curtos separados por \\n, "ideia": ideia-chave numa frase}`
}

/** Lê a questão nova da IA; só vale com 5 alternativas e índice certo válido. */
export function parseReviewQ(text: string, base: StoredQ): StoredQ | null {
  const v = parseLoose(text)
  const x = (Array.isArray(v) ? v[0] : rawList(v)[0] ?? v) as Record<string, unknown> | undefined
  if (!x || typeof x !== 'object' || !x.enunciado) return null
  const alts = Array.isArray(x.alternativas) ? x.alternativas.map((a) => String(a).replace(/^\s*[A-Ea-e][).]\s+/, '').trim()).filter(Boolean) : []
  const ci = Number(x.correta)
  if (alts.length < 4 || !Number.isInteger(ci) || ci < 0 || ci >= alts.length) return null
  const erros = Array.isArray(x.erros) ? x.erros.map(String) : []
  return shuffleAlts<StoredQ>({
    enunciado: String(x.enunciado).trim(),
    alternativas: alts,
    correta: ci,
    erros,
    gabarito: String(x.gabarito || alts[ci]),
    resolucao: String(x.resolucao || ''),
    ideia: String(x.ideia || base.ideia || ''),
    tipo: base.tipo,
    conceito: base.conceito,
    topico: base.topico,
    dificuldade: base.dificuldade,
  })
}

/** Resolução em passos (sem a numeração que a IA às vezes escreve). */
export const stepsOf = (r: string) =>
  r
    .split(/\n+/)
    .map((l) => l.replace(/^\s*(?:passo\s*)?\d+\s*[).:–-]\s*/i, '').trim())
    .filter(Boolean)

/** "Extrapola: vai além…" → ["Extrapola", "vai além…"]. */
export function errTag(s: string): [string, string] | null {
  const m = s.match(/^\s*(Extrapola|Fora do contexto|Reduz|Errada)\s*[:–-]\s*(.+)$/i)
  return m ? [m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), m[2].trim()] : null
}
