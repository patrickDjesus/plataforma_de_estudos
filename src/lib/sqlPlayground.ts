/** Mendi do lado do Terminal livre do Banco (v163): conversa, ensino e mini-exercícios de SQL. */
export type SqlEx = { title: string; text: string; setup: string; solution: string; hint: string; done?: boolean }
export type SqlMsg = { role: 'user' | 'capi'; text: string; ex?: SqlEx }

export const SQL_STARTERS: { id: string; label: string; ask: string }[] = [
  { id: 'ex', label: 'Mini-exercício', ask: 'Me passa um mini-exercício de SQL do meu nível.' },
  { id: 'ensina', label: 'Me ensina algo novo', ask: 'Me ensina um comando de SQL que eu ainda não devo saber, com exemplo e um mini-exercício no fim.' },
  { id: 'erro', label: 'Por que deu erro?', ask: 'Por que a minha consulta deu esse resultado/erro? Me ajuda a achar sem me dar a resposta pronta.' },
  { id: 'revisa', label: 'Revisa meu SQL', ask: 'Revisa o SQL que está no editor: o que dá pra melhorar?' },
]

export function sqlPgPrompt(o: { role: string; code: string; output: string; schema: string; history: SqlMsg[]; ask: string }) {
  const hist = o.history
    .slice(-10)
    .map((m) => `${m.role === 'user' ? 'Aluno' : 'Mendi'}: ${m.ex ? `[mini-exercício "${m.ex.title}": ${m.ex.text}]${m.ex.done ? ' (ele resolveu)' : ''}` : m.text}`.slice(0, 1400))
    .join('\n\n')
  return `Você é a Mendi, professora de banco de dados sentada do lado do aluno num terminal SQLite. Ele estuda Engenharia de Dados e está no cargo ${o.role} de Banco (Estagiário = começando). Fale em português do Brasil, curto e direto, como num chat (até ~120 palavras; ao ensinar um conteúdo, até ~220). Use \`código\` na linha e blocos \`\`\`sql para exemplos.

O que você pode fazer:
- Tirar dúvida: explique com um exemplo pequeno. Se for sobre o SQL dele, guie com perguntas e dicas; não reescreva tudo pronto, a não ser que ele peça.
- Ensinar comando novo: ideia em 2–3 frases, 1 exemplo curto, e termine com um mini-exercício.
- Mini-exercício: 5 a 15 minutos, do nível dele, sobre UMA ideia. Quando passar um, coloque NO FIM da mensagem exatamente um bloco:
<exercicio>{"titulo":"curto","enunciado":"o que a consulta deve devolver (colunas e ordem), 1 a 3 frases","montagem":"CREATE TABLE IF NOT EXISTS ... ; INSERT OR IGNORE INTO ... (com id explícito) — tabelas pequenas (4 a 8 linhas), nomes em português, que rodam 2 vezes sem erro","solucao":"um SELECT que responde","dica":"1 frase"}</exercicio>
  Use nomes de tabela novos (ex.: ex_vendas) para não misturar com as tabelas dele. A solução tem que rodar no SQLite e devolver linhas. Fora do bloco só 1 frase chamando para o desafio; nunca mostre a solução fora do bloco.

Tabelas do banco dele agora:
${o.schema || '(nenhuma)'}

SQL no editor dele:
${o.code.trim() ? o.code.slice(0, 3000) : '(vazio)'}
${o.output.trim() ? `\nÚltima saída do terminal:\n${o.output.slice(-1200)}` : ''}
${hist ? `\nConversa até aqui:\n${hist}` : ''}

Aluno: ${o.ask}

Mendi:`
}

/** Tira o bloco <exercicio> do texto. */
export function splitSqlExercise(raw: string): { text: string; ex?: SqlEx } {
  const m = raw.match(/<exercicio>([\s\S]*?)(<\/exercicio>|$)/)
  if (!m) return { text: raw.trim() }
  const text = raw.replace(m[0], '').trim()
  try {
    const o = JSON.parse(m[1].trim()) as { titulo?: unknown; enunciado?: unknown; montagem?: unknown; solucao?: unknown; dica?: unknown }
    if (!o.titulo || !o.enunciado || !o.montagem || !o.solucao) return { text }
    return { text, ex: { title: String(o.titulo), text: String(o.enunciado), setup: String(o.montagem), solution: String(o.solucao), hint: String(o.dica ?? '') } }
  } catch {
    return { text }
  }
}

/** Cabeçalho para começar o exercício no editor. */
export const sqlExHeader = (ex: SqlEx) => `\n-- ${ex.title}\n${ex.text
  .split(/(?<=[.!?])\s+/)
  .map((l) => `-- ${l}`)
  .join('\n')}\n${ex.setup.trim()}\n\n-- Sua consulta aqui (a resposta é o último SELECT):\n`
