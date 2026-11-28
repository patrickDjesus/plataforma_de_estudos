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
- Mantenha TODA a informação e o sentido. Não invente conteúdo novo nem exemplos que não estão lá.
- Corrija erros de português e de conteúdo evidentes.
- Organize ${part ? 'o trecho' : 'por assunto, com subtítulos (h2)'}, parágrafos curtos, listas quando houver enumeração ou passos, <strong> nos termos-chave (sem exagero).
- Mantenha o tom simples do estudante; frases diretas.
- Mantenha exatamente os trechos <span class="wikilink" data-target="...">...</span> e <mark ...>...</mark> que existirem.
- Use só estas tags: h1, h2, p, ul, ol, li, strong, em, s, blockquote, mark, span.
${part ? '' : '- Não repita o título da nota no começo.'}

${part ? 'Trecho' : 'Texto atual'} (HTML):
${html}

Responda SOMENTE com o HTML novo, sem explicação e sem \`\`\`.`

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
  mark: ['data-color', 'style'],
  span: ['class', 'data-target'],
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
