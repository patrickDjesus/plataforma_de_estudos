/**
 * Terminal livre do Código: editor + conversa com a Mendi ao lado.
 * A Mendi tira dúvida, ensina conteúdo novo e cria mini-exercícios que são conferidos de verdade
 * (a solução dela tem que passar nos próprios testes; teste que ela errou sai).
 */
export type PgLang = 'python' | 'javascript'
export type PgMsg = { role: 'user' | 'capi'; text: string; ex?: MiniEx; note?: boolean }
export type MiniTest = { args: unknown[]; expected: unknown }
export type MiniEx = {
  id: string
  title: string
  text: string
  fn: string
  tests: MiniTest[]
  hint?: string
  solution?: string
  /** Conferido: a solução da Mendi passou em todos os testes que ficaram. */
  checked?: boolean
  done?: boolean
}

const LANG: Record<PgLang, string> = { python: 'Python', javascript: 'JavaScript' }

const numbered = (code: string) =>
  code
    .split('\n')
    .slice(0, 150)
    .map((l, i) => `${String(i + 1).padStart(3, ' ')}| ${l}`)
    .join('\n')

export const PG_STARTERS: { id: string; label: string; ask: string }[] = [
  { id: 'ex', label: 'Mini-exercício', ask: 'Me passa um mini-exercício do meu nível.' },
  { id: 'ensina', label: 'Me ensina algo novo', ask: 'Me ensina um conteúdo novo que eu ainda não devo saber, com exemplo e um mini-exercício no fim.' },
  { id: 'erro', label: 'Por que deu erro?', ask: 'Por que o meu código deu esse resultado/erro? Me ajuda a achar sem me dar a resposta pronta.' },
  { id: 'revisa', label: 'Revisa meu código', ask: 'Revisa o código que está no editor: o que dá pra melhorar?' },
]

export function pgPrompt(o: { lang: PgLang; role: string; code: string; output: string; history: PgMsg[]; ask: string; extra?: string }) {
  const hist = o.history
    .slice(-10)
    .map((m) => `${m.role === 'user' ? 'Aluno' : 'Mendi'}: ${m.ex ? `[mini-exercício "${m.ex.title}": ${m.ex.text}]${m.ex.done ? ' (ele resolveu)' : ''}` : m.text}`.slice(0, 1400))
    .join('\n\n')
  return `Você é a Mendi, professora de programação sentada do lado do aluno num editor de ${LANG[o.lang]}. Ele estuda Engenharia de Dados e está no cargo ${o.role} (Estagiário = começando). Fale em português do Brasil, curto e direto, como num chat (até ~120 palavras, salvo quando ensinar um conteúdo: aí até ~220). Use \`código\` na linha e blocos \`\`\`${o.lang} para exemplos.
${o.extra ? `${o.extra}\n` : ''}
O que você pode fazer:
- Tirar dúvida: explique com um exemplo pequeno. Se a dúvida for sobre o código dele, guie com perguntas e dicas; não reescreva tudo pronto, a não ser que ele peça a resposta.
- Ensinar conteúdo novo: ideia em 2–3 frases, 1 exemplo curto comentado, e termine com um mini-exercício.
- Mini-exercício: algo de 5 a 15 minutos, do nível dele, sobre UMA ideia. Quando passar um, coloque NO FIM da mensagem exatamente um bloco:
<exercicio>{"titulo":"curto","enunciado":"o que a função recebe e devolve, 1 a 3 frases","funcao":"nome_da_funcao","testes":[{"args":[...],"esperado":...}],"dica":"1 frase","solucao":"a função completa em ${LANG[o.lang]}"}</exercicio>
  Regras do exercício: 4 a 6 testes com valores pequenos em JSON (args é a lista de argumentos), incluindo um caso de borda; a solução tem que passar em todos. Não escreva o enunciado de novo fora do bloco: fora dele só 1 frase chamando para o desafio. Nunca mostre a solução fora do bloco.
${o.lang === 'python' ? "- O Python daqui é leve (MicroPython): só Python básico, sem import (no máximo math, json e random), sem input()." : '- O JavaScript roda no navegador, sem import e sem DOM; saída com console.log.'}

Código no editor dele agora:
${o.code.trim() ? numbered(o.code) : '(vazio)'}
${o.output.trim() ? `\nÚltima saída do terminal:\n${o.output.slice(-1200)}` : ''}
${hist ? `\nConversa até aqui:\n${hist}` : ''}

Aluno: ${o.ask}

Mendi:`
}

const asTests = (v: unknown): MiniTest[] =>
  Array.isArray(v)
    ? v
        .filter((t): t is Record<string, unknown> => !!t && typeof t === 'object')
        .filter((t) => Array.isArray(t.args) && ('esperado' in t || 'expected' in t))
        .map((t) => ({ args: t.args as unknown[], expected: 'esperado' in t ? t.esperado : t.expected }))
        .slice(0, 8)
    : []

/** Separa o texto da conversa do bloco <exercicio>{…}</exercicio> (se vier). */
export function splitExercise(raw: string): { text: string; ex?: MiniEx } {
  const m = raw.match(/<exercicio>\s*([\s\S]*?)\s*(?:<\/exercicio>|$)/i)
  if (!m) return { text: raw.trim() }
  const text = raw.replace(m[0], '').trim()
  let body = m[1].replace(/^```(?:json)?\s*|```\s*$/g, '').trim()
  const a = body.indexOf('{')
  const b = body.lastIndexOf('}')
  if (a < 0 || b <= a) return { text }
  body = body.slice(a, b + 1)
  try {
    const j = JSON.parse(body) as Record<string, unknown>
    const fn = String(j.funcao ?? j.function ?? '').trim()
    const tests = asTests(j.testes ?? j.tests)
    if (!/^[A-Za-z_$][\w$]*$/.test(fn) || tests.length === 0) return { text }
    return {
      text,
      ex: {
        id: Math.random().toString(36).slice(2, 10),
        title: String(j.titulo ?? 'Mini-exercício').slice(0, 80),
        text: String(j.enunciado ?? '').trim(),
        fn,
        tests,
        hint: j.dica ? String(j.dica) : undefined,
        solution: typeof j.solucao === 'string' ? j.solucao : undefined,
      },
    }
  } catch {
    return { text }
  }
}

/** Mantém só os testes em que a solução da Mendi passou. Sem solução que rode, o exercício fica sem conferência. */
export function keepPassing(ex: MiniEx, results: { ok: boolean }[] | null): MiniEx {
  if (!results || results.length !== ex.tests.length) return { ...ex, checked: false }
  const tests = ex.tests.filter((_, i) => results[i]?.ok)
  if (tests.length < 2) return { ...ex, checked: false }
  return { ...ex, tests, checked: true }
}

/** Mostra um valor do teste do jeito da linguagem (None/True em Python). */
export function showVal(v: unknown, lang: PgLang): string {
  const s = JSON.stringify(v) ?? String(v)
  if (lang !== 'python') return s
  return s.replace(/\bnull\b/g, 'None').replace(/\btrue\b/g, 'True').replace(/\bfalse\b/g, 'False')
}

/** Comentário de cabeçalho para começar o exercício no editor (ele escreve a função do zero). */
export function exHeader(ex: MiniEx, lang: PgLang): string {
  const c = lang === 'python' ? '#' : '//'
  const words = ex.text.split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > 72) {
      lines.push(cur.trim())
      cur = w
    } else cur += ' ' + w
  }
  if (cur.trim()) lines.push(cur.trim())
  const call = `${ex.fn}(${ex.tests[0].args.map((a) => showVal(a, lang)).join(', ')})`
  return [`${c} ${ex.title}`, ...lines.map((l) => `${c} ${l}`), `${c} Ex.: ${call} → ${showVal(ex.tests[0].expected, lang)}`, '', ''].join('\n')
}
