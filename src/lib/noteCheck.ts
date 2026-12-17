import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import type { Node as PMNode } from '@tiptap/pm/model'

/*
 * Revisão automática do Caderno: os erros que a IA achou num parágrafo viram um sublinhado
 * ondulado no texto. Cada aviso guarda o trecho exato, então ele some sozinho quando você
 * reescreve aquele pedaço.
 */

export type IssueKind = 'ortografia' | 'gramática' | 'conteúdo'
export interface NoteIssue {
  id: string
  kind: IssueKind
  /** Cópia exata do pedaço errado. */
  wrong: string
  fix: string
  why: string
  /** Texto do parágrafo onde foi achado (para achar o lugar certo quando o trecho se repete). */
  para: string
  /** Rótulo no balão (ex.: "Informação errada"); sem ele, vale o tipo. */
  label?: string
}

export const issuesKey = new PluginKey<{ issues: NoteIssue[]; deco: DecorationSet }>('noteIssues')

/** Posição no documento de um deslocamento dentro do texto de um bloco. */
function offsetToPos(block: PMNode, blockPos: number, offset: number) {
  let pos = blockPos + 1
  let left = offset
  let done = false
  block.forEach((child) => {
    if (done) return
    if (child.isText) {
      const len = child.text!.length
      if (left <= len) {
        pos += left
        done = true
        return
      }
      left -= len
    }
    pos += child.nodeSize
  })
  return pos
}

/** Onde está o trecho do aviso agora (null se já foi reescrito). */
export function findIssue(doc: PMNode, issue: NoteIssue): { from: number; to: number } | null {
  let best: { from: number; to: number } | null = null
  let fallback: { from: number; to: number } | null = null
  const head = issue.para.slice(0, 24)
  doc.descendants((node, pos) => {
    if (best) return false
    if (!node.isTextblock) return true
    const text = node.textContent
    const idx = text.indexOf(issue.wrong)
    if (idx >= 0) {
      const r = { from: offsetToPos(node, pos, idx), to: offsetToPos(node, pos, idx + issue.wrong.length) }
      if (!head || text.startsWith(head) || issue.para.includes(text.slice(0, 24))) best = r
      else fallback ??= r
    }
    return false
  })
  return best ?? fallback
}

/** Texto do primeiro bloco que contém o trecho (vazio se não achar). */
export function blockWith(doc: PMNode, wrong: string) {
  let found = ''
  doc.descendants((node) => {
    if (found) return false
    if (!node.isTextblock) return true
    if (node.textContent.includes(wrong)) found = node.textContent
    return false
  })
  return found
}

function build(doc: PMNode, issues: NoteIssue[]) {
  const decos: Decoration[] = []
  for (const it of issues) {
    const r = findIssue(doc, it)
    if (r && r.to > r.from) decos.push(Decoration.inline(r.from, r.to, { class: `note-issue note-issue-${it.kind === 'conteúdo' ? 'conteudo' : 'lingua'}`, 'data-issue': it.id }))
  }
  return DecorationSet.create(doc, decos)
}

export const NoteIssues = Extension.create({
  name: 'noteIssues',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: issuesKey,
        state: {
          init: (_, state) => ({ issues: [] as NoteIssue[], deco: DecorationSet.create(state.doc, []) }),
          apply(tr, value) {
            const meta = tr.getMeta(issuesKey) as NoteIssue[] | undefined
            if (meta) return { issues: meta, deco: build(tr.doc, meta) }
            if (!tr.docChanged) return value
            // Texto mudou: some o aviso cujo trecho já não existe
            const alive = value.issues.filter((it) => findIssue(tr.doc, it))
            return { issues: alive, deco: build(tr.doc, alive) }
          },
        },
        props: {
          decorations: (state) => issuesKey.getState(state)?.deco,
        },
      }),
    ]
  },
})

/** Monta o pedido de revisão de um parágrafo. */
export const checkPrompt = (subject: string, title: string, context: string, para: string) => `Você revisa anotações de estudo de um estudante brasileiro.
Matéria: ${subject || 'não informada'}. Nota: "${title}".
${context ? `O que ele escreveu antes, só para você entender o assunto:\n"""\n${context}\n"""\n` : ''}
Parágrafo que ele acabou de escrever:
"""
${para}
"""

Aponte só ERROS REAIS neste parágrafo:
- ortografia: palavra escrita errada, acento faltando ou sobrando;
- gramática: concordância, crase, regência, pontuação que muda o sentido;
- conteúdo: informação errada sobre o assunto, ou que contradiz o que ele escreveu antes.
NÃO aponte estilo, gosto, gíria, abreviação de anotação (pq, vc, tb, setas, "ex:") nem frase incompleta de propósito. Na dúvida, não aponte. Tudo certo = lista vazia.
Para cada erro:
- "trecho": cópia EXATA do pedaço errado, igualzinho está no parágrafo (1 a 6 palavras);
- "correcao": como o trecho fica certo (vai substituir o trecho);
- "motivo": explicação curta em português simples, até 15 palavras.
Responda SOMENTE com JSON: {"problemas":[{"tipo":"ortografia","trecho":"","correcao":"","motivo":""}]}`

/** Monta o pedido para reorganizar a nota (ou só um trecho). */
export const improvePrompt = (subject: string, title: string, html: string, part: boolean) => `Reorganize ${part ? 'este trecho de uma anotação' : 'esta anotação'} de estudo para ficar clara e bonita de reler depois.
Matéria: ${subject || 'não informada'}. Título da nota: "${title}".
Regras:
- Mantenha TODA a informação e o sentido. Não invente conteúdo novo nem exemplos que não estão lá. Não faça checagem de fatos: só organize.
- Corrija erros de português evidentes.
- Organize ${part ? 'o trecho' : 'por assunto, com subtítulos (h2, e h3 se precisar)'}, parágrafos curtos, <strong> nos termos-chave (sem exagero).
- Mantenha o tom simples do estudante; frases diretas.
- JUNTE O MESMO ASSUNTO: ele escreve na ordem em que pensa e às vezes volta a um assunto muitas linhas depois (ex.: fala de mitocôndria no começo, passa por outras coisas e volta na mitocôndria no fim). Leve tudo o que ele escreveu sobre o mesmo assunto para um lugar só, onde o assunto aparece pela primeira vez, numa ordem que faça sentido. Não repita o mesmo fato: se ele escreveu duas vezes, fica a versão mais completa; se a parte nova corrige ou atualiza a antiga, vale a nova. Assuntos diferentes continuam separados.
- Se juntou algo, a PRIMEIRA linha da resposta é um comentário com os assuntos que juntou: <!--juntei: Mitocôndria; Ciclo de Krebs-->. Se não juntou nada, não escreva o comentário.
- Mantenha exatamente os trechos <span class="wikilink" data-target="...">...</span> e <mark ...>...</mark> que existirem.

Ferramentas de visualização: use as que deixarem a nota mais fácil de entender e revisar, só quando o conteúdo pedir (não force):
- <table> com <tr><th>…</th></tr> na primeira linha e <tr><td>…</td></tr> nas outras: para comparar coisas, listar itens com propriedades (ex.: comando | para que serve | exemplo), datas e eventos, prós e contras. Tabela curta e objetiva.
- <ol>: passos, ordem de execução, etapas de um processo. <ul>: itens soltos.
- <pre><code>…</code></pre>: código, comandos, consultas SQL, fórmulas longas escritas como texto. <code> para um comando ou nome curto dentro da frase.
- <blockquote>: uma caixa de destaque para regra importante, definição ou "cuidado com isso". Comece com <strong>Definição:</strong>, <strong>Regra:</strong>, <strong>Atenção:</strong> ou <strong>Dica:</strong>.
- <mark style="background-color: #fde047">…</mark>: só para a ideia mais importante de cada parte (no máximo uma por parte).
- <hr>: separar partes bem diferentes.
- Tags permitidas: h2, h3, p, ul, ol, li, strong, em, s, code, pre, blockquote, mark, span, table, tr, th, td, hr.
${part ? '' : '- Não repita o título da nota no começo.'}

${part ? 'Trecho' : 'Texto atual'} (HTML):
${html}

Responda SOMENTE com o HTML novo, sem explicação e sem \`\`\`.`

/** Monta o pedido para checar se as informações da nota estão certas. */
export const factPrompt = (subject: string, title: string, text: string) => `Você é um professor experiente checando as anotações de estudo de um estudante brasileiro.
Matéria: ${subject || 'não informada'}. Nota: "${title}".

Anotação:
"""
${text}
"""

Confira se cada informação está correta e tem fundamento. Aponte:
- "errado": afirmação falsa, conceito trocado, definição errada, data/número/fórmula errados, exemplo que não funciona;
- "impreciso": meio certo, mas incompleto ou generalizado de um jeito que vai confundir depois (ex.: "sempre" quando nem sempre).
NÃO aponte português, estilo, gíria, abreviação nem coisa que só falta (a nota não precisa ter tudo). Se a informação estiver certa, não aponte. Não invente erro.
Para cada problema:
- "trecho": cópia EXATA de um pedaço da anotação (2 a 14 palavras, dentro de uma frase só);
- "correcao": como esse trecho fica certo (vai substituir o trecho; mesmo tamanho aproximado);
- "motivo": por que está errado e qual é o certo, em português simples, até 35 palavras.
"resumo": uma frase curta dizendo o quanto a nota está confiável.
Responda SOMENTE com JSON: {"resumo":"","problemas":[{"tipo":"errado","trecho":"","correcao":"","motivo":""}]}`

const ALLOWED: Record<string, string[]> = {
  h1: [],
  h2: [],
  h3: [],
  p: [],
  ul: [],
  ol: [],
  li: [],
  strong: [],
  b: [],
  em: [],
  i: [],
  s: [],
  blockquote: [],
  br: [],
  code: [],
  pre: [],
  hr: [],
  table: [],
  thead: [],
  tbody: [],
  tr: [],
  th: ['colspan', 'rowspan'],
  td: ['colspan', 'rowspan'],
  mark: ['data-color', 'style'],
  span: ['class', 'data-target'],
}

/** Separa o aviso "juntei: A; B" que a IA põe no começo do HTML melhorado. */
export function splitMerged(raw: string): { html: string; merged: string[] } {
  const m = raw.match(/<!--\s*juntei:\s*([\s\S]*?)-->/i)
  if (!m) return { html: raw, merged: [] }
  const merged = m[1]
    .split(/[;\n]/)
    .map((t) => t.trim())
    .filter((t) => t && t.length <= 60)
    .slice(0, 8)
  return { html: raw.replace(m[0], '').trim(), merged }
}

/** Limpa o HTML da IA: só as tags e atributos que o editor usa. */
export function cleanHtml(html: string) {
  const src = html
    .replace(/^\s*```[a-z]*\s*/i, '')
    .replace(/```\s*$/, '')
    .trim()
  const doc = new DOMParser().parseFromString(`<div>${src}</div>`, 'text/html')
  const walk = (el: Element) => {
    for (const child of [...el.children]) {
      const tag = child.tagName.toLowerCase()
      const allowed = ALLOWED[tag]
      if (!allowed) {
        // tag desconhecida: fica só o conteúdo
        walk(child)
        child.replaceWith(...child.childNodes)
        continue
      }
      for (const a of [...child.attributes]) if (!allowed.includes(a.name)) child.removeAttribute(a.name)
      if (tag === 'span' && child.getAttribute('class') !== 'wikilink') child.removeAttribute('class')
      if (tag === 'mark') {
        const st = child.getAttribute('style') ?? ''
        const bg = /background-color:\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\))/i.exec(st)
        if (bg) child.setAttribute('style', `background-color: ${bg[1]}`)
        else child.removeAttribute('style')
      }
      walk(child)
    }
  }
  const root = doc.body.firstElementChild!
  walk(root)
  return root.innerHTML
}
