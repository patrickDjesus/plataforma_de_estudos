import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Highlight from '@tiptap/extension-highlight'
import { Placeholder } from '@tiptap/extensions'
import { TableKit } from '@tiptap/extension-table'
import { Bold, Check, Heading1, Heading2, Highlighter, Italic, List, ListOrdered, Loader2, Quote, ShieldCheck, SpellCheck, Strikethrough, WandSparkles, X } from 'lucide-react'
import { DOMSerializer } from '@tiptap/pm/model'
import { NoteIssues, issuesKey, findIssue, blockWith, checkPrompt, improvePrompt, factPrompt, cleanHtml, type NoteIssue, type IssueKind } from '../lib/noteCheck'
import { AIError, getAI, noteText } from '../lib/ai'
import { ToolBtn } from './ToolBtn'
import { uid } from '../db/db'
import { createNote, findNoteByTitle, updateNote } from '../db/repo'
import { db } from '../db/db'
import type { Note, Subject } from '../db/types'
import { WikiLink } from '../lib/wikilink'
import { tint } from '../lib/colors'
import { MicButton } from './Voice'
import { Fx } from './Fx'

const HIGHLIGHTS = ['#fde047', '#86efac', '#93c5fd', '#f9a8d4', '#fdba74', '#c4b5fd']
const AUTO_KEY = 'mendonca-note-autocheck'
const KIND_LABEL: Record<IssueKind, string> = { ortografia: 'Ortografia', gramática: 'Gramática', conteúdo: 'Conteúdo' }

export function NoteEditor({ note, subject, allTitles, reloadToken = 0 }: { note: Note; subject?: Subject; allTitles: Set<string>; reloadToken?: number }) {
  const navigate = useNavigate()
  const saveTimer = useRef<number | undefined>(undefined)
  const wrapRef = useRef<HTMLDivElement>(null)
  const areaRef = useRef<HTMLDivElement>(null)

  // ---------- Revisão automática (ao dar Enter) ----------
  const [autoCheck, setAutoCheck] = useState(() => {
    try {
      return localStorage.getItem(AUTO_KEY) !== '0'
    } catch {
      return true
    }
  })
  const autoRef = useRef(autoCheck)
  autoRef.current = autoCheck
  const [checking, setChecking] = useState(0)
  const [aiNote, setAiNote] = useState('')
  const checked = useRef(new Set<string>())
  const ignored = useRef(new Set<string>())
  const checkRef = useRef<(para: string) => void>(() => {})

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: false }),
      TableKit.configure({ table: { resizable: false } }),
      Highlight.configure({ multicolor: true }),
      WikiLink,
      NoteIssues,
      Placeholder.configure({ placeholder: 'Comece a escrever… use # para títulos e [[Nome]] para ligar outra nota.' }),
    ],
    content: note.content,
    editorProps: {
      attributes: { class: 'prose-note', spellcheck: 'false' },
      // Terminou um parágrafo (Enter): revisa ele em segundo plano
      handleKeyDown: (view, event) => {
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && view.state.selection.$from.parent.type.name !== 'codeBlock') {
          const para = view.state.selection.$from.parent.textContent
          window.setTimeout(() => checkRef.current(para), 30)
        }
        return false
      },
    },
    onUpdate: ({ editor }) => {
      window.clearTimeout(saveTimer.current)
      const html = editor.getHTML()
      saveTimer.current = window.setTimeout(() => {
        saveTimer.current = undefined // salvo: nada pendente
        updateNote(note.id, { content: html })
      }, 400)
    },
  })

  // Salva o que estiver pendente ao trocar de nota, ao trocar de aba ou ao fechar a página
  useEffect(() => {
    const flush = () => {
      if (saveTimer.current && editor) {
        window.clearTimeout(saveTimer.current)
        saveTimer.current = undefined
        updateNote(note.id, { content: editor.getHTML() })
      }
    }
    const onHide = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [editor, note.id])

  // Conteúdo alterado por fora (ex.: explicação inserida): recarrega do banco
  useEffect(() => {
    if (!reloadToken || !editor) return
    window.clearTimeout(saveTimer.current)
    saveTimer.current = undefined
    db.notes.get(note.id).then((n) => n && editor.commands.setContent(n.content, { emitUpdate: false }))
  }, [reloadToken, editor, note.id])

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h1: e?.isActive('heading', { level: 1 }),
      h2: e?.isActive('heading', { level: 2 }),
      bold: e?.isActive('bold'),
      italic: e?.isActive('italic'),
      strike: e?.isActive('strike'),
      bullet: e?.isActive('bulletList'),
      ordered: e?.isActive('orderedList'),
      quote: e?.isActive('blockquote'),
    }),
  })

  // Marca ligações para notas que ainda não existem
  const titlesKey = useMemo(() => [...allTitles].join('\u0000'), [allTitles])
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const mark = () =>
      el.querySelectorAll<HTMLElement>('.wikilink').forEach((a) => {
        a.classList.toggle('missing', !allTitles.has((a.dataset.target ?? '').toLowerCase()))
        a.title = allTitles.has((a.dataset.target ?? '').toLowerCase()) ? 'Abrir nota' : 'Clique para criar esta nota'
      })
    mark()
    editor?.on('update', mark)
    return () => {
      editor?.off('update', mark)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, titlesKey])

  const onClick = async (e: React.MouseEvent) => {
    const flag = (e.target as HTMLElement).closest<HTMLElement>('.note-issue')
    if (flag) return openIssue(flag)
    setPop(null)
    const link = (e.target as HTMLElement).closest<HTMLElement>('.wikilink')
    if (!link?.dataset.target) return
    e.preventDefault()
    const target = link.dataset.target
    const found = await findNoteByTitle(target)
    const id = found?.id ?? (await createNote(note.subjectId, note.topicId, target))
    navigate(`/caderno/${id}`)
  }

  checkRef.current = async (raw: string) => {
    const para = raw.trim()
    if (!editor || !autoRef.current || para.length < 20 || checked.current.has(para)) return
    checked.current.add(para)
    setChecking((n) => n + 1)
    try {
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'A revisão automática só funciona com o Claude (abra pelo claude.ai).')
      const all = editor.getText()
      const at = all.lastIndexOf(para)
      const context = (at > 0 ? all.slice(0, at) : all.replace(para, '')).slice(-1500).trim()
      const o = await ai.json<{ problemas?: { tipo?: string; trecho?: string; correcao?: string; motivo?: string }[] }>(checkPrompt(subject?.name ?? '', note.title, context, para))
      const found: NoteIssue[] = (o?.problemas ?? [])
        .filter((x) => x?.trecho && para.includes(x.trecho) && x.correcao !== undefined && x.correcao !== x.trecho && !ignored.current.has(`${x.trecho}|${para}`))
        .slice(0, 4)
        .map((x) => ({
          id: uid(),
          kind: x.tipo === 'conteúdo' || x.tipo === 'conteudo' ? 'conteúdo' : x.tipo === 'gramática' || x.tipo === 'gramatica' ? 'gramática' : 'ortografia',
          wrong: String(x.trecho),
          fix: String(x.correcao ?? ''),
          why: String(x.motivo ?? ''),
          para,
        }))
      if (found.length && !editor.isDestroyed) {
        const cur = issuesKey.getState(editor.state)?.issues ?? []
        editor.view.dispatch(editor.state.tr.setMeta(issuesKey, [...cur.filter((c) => c.para !== para), ...found]))
      }
    } catch (e) {
      checked.current.delete(para)
      if (e instanceof AIError && e.code === 'unavailable') setAiNote(e.message)
    } finally {
      setChecking((n) => n - 1)
    }
  }

  const issues = useEditorState({ editor, selector: ({ editor: e }) => (e ? (issuesKey.getState(e.state)?.issues ?? []) : []) }) ?? []
  const [pop, setPop] = useState<{ issue: NoteIssue; x: number; y: number } | null>(null)
  const openIssue = (el: HTMLElement) => {
    const it = issues.find((i) => i.id === el.dataset.issue)
    const box = areaRef.current?.getBoundingClientRect()
    if (!it || !box) return
    const r = el.getBoundingClientRect()
    setPop({ issue: it, x: Math.min(Math.max(0, r.left - box.left), box.width - 320), y: r.bottom - box.top + 8 })
  }
  const dropIssue = (id: string) => {
    if (!editor) return
    const cur = issuesKey.getState(editor.state)?.issues ?? []
    editor.view.dispatch(editor.state.tr.setMeta(issuesKey, cur.filter((c) => c.id !== id)))
  }
  const applyFix = (it: NoteIssue) => {
    if (!editor) return
    const r = findIssue(editor.state.doc, it)
    if (r) editor.view.dispatch(editor.state.tr.insertText(it.fix, r.from, r.to))
    dropIssue(it.id)
    setPop(null)
    editor.commands.focus()
  }
  const ignoreIssue = (it: NoteIssue) => {
    ignored.current.add(`${it.wrong}|${it.para}`)
    dropIssue(it.id)
    setPop(null)
  }
  const goToFirstIssue = () => {
    const el = wrapRef.current?.querySelector<HTMLElement>('.note-issue')
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    window.setTimeout(() => openIssue(el), 350)
  }
  const toggleAuto = () => {
    const v = !autoCheck
    setAutoCheck(v)
    try {
      localStorage.setItem(AUTO_KEY, v ? '1' : '0')
    } catch {
      /* sem armazenamento */
    }
    if (!v && editor) editor.view.dispatch(editor.state.tr.setMeta(issuesKey, []))
  }

  // ---------- Melhorar o texto ----------
  const [improve, setImprove] = useState<{ loading: boolean; html?: string; part?: { from: number; to: number } } | null>(null)
  const runImprove = async () => {
    if (!editor) return
    const { from, to, empty } = editor.state.selection
    const part = !empty && editor.state.doc.textBetween(from, to, ' ').trim().length > 20 ? { from, to } : undefined
    let html = editor.getHTML()
    if (part) {
      const div = document.createElement('div')
      div.appendChild(DOMSerializer.fromSchema(editor.schema).serializeFragment(editor.state.doc.slice(from, to).content))
      html = div.innerHTML
    }
    if (editor.getText().trim().length < 20) return setAiNote('Escreva um pouco mais antes de pedir pra melhorar.')
    setPop(null)
    setImprove({ loading: true, part })
    try {
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'Melhorar o texto só funciona com o Claude (abra pelo claude.ai).')
      const out = cleanHtml(await ai.text(improvePrompt(subject?.name ?? '', note.title, html, !!part), { fresh: true }))
      if (!out.trim()) throw new Error()
      setImprove({ loading: false, html: out, part })
    } catch (e) {
      setImprove(null)
      setAiNote(e instanceof AIError ? e.message : 'Não consegui melhorar agora. Tente de novo.')
    }
  }
  const useImproved = () => {
    if (!editor || !improve?.html) return
    if (improve.part) editor.chain().focus().insertContentAt(improve.part, improve.html).run()
    else editor.chain().focus().selectAll().insertContent(improve.html).run()
    editor.view.dispatch(editor.state.tr.setMeta(issuesKey, []))
    setImprove(null)
    setPop(null)
  }
  // ---------- Checar informações ----------
  type Fact = { issue: NoteIssue; level: 'errado' | 'impreciso' }
  const [facts, setFacts] = useState<{ loading: boolean; summary?: string; items?: Fact[] } | null>(null)
  const runFacts = async () => {
    if (!editor) return
    if (editor.getText().trim().length < 40) return setAiNote('Escreva um pouco mais antes de checar as informações.')
    setPop(null)
    setFacts({ loading: true })
    try {
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'Checar informações só funciona com o Claude (abra pelo claude.ai).')
      const o = await ai.json<{ resumo?: string; problemas?: { tipo?: string; trecho?: string; correcao?: string; motivo?: string }[] }>(
        factPrompt(subject?.name ?? '', note.title, noteText(editor.getHTML(), 12000)),
        { tier: 'complex', fresh: true },
      )
      const items: Fact[] = (o?.problemas ?? [])
        .filter((x) => x?.trecho && x.motivo)
        .slice(0, 10)
        .map((x) => {
          const level = x.tipo === 'impreciso' ? 'impreciso' : 'errado'
          const wrong = String(x.trecho)
          return {
            level,
            issue: {
              id: uid(),
              kind: 'conteúdo' as const,
              wrong,
              fix: String(x.correcao ?? ''),
              why: String(x.motivo ?? ''),
              para: blockWith(editor.state.doc, wrong),
              label: level === 'errado' ? 'Informação errada' : 'Informação imprecisa',
            },
          }
        })
      // Os que dá para achar no texto ficam sublinhados
      const marked = items.filter((f) => f.issue.para && f.issue.fix !== f.issue.wrong).map((f) => f.issue)
      if (!editor.isDestroyed) {
        const cur = issuesKey.getState(editor.state)?.issues ?? []
        editor.view.dispatch(editor.state.tr.setMeta(issuesKey, [...cur.filter((c) => !c.label), ...marked]))
      }
      setFacts({ loading: false, summary: String(o?.resumo ?? ''), items })
    } catch (e) {
      setFacts(null)
      setAiNote(e instanceof AIError ? e.message : 'Não consegui checar agora. Tente de novo.')
    }
  }
  const showInText = (it: NoteIssue) => {
    setFacts(null)
    window.setTimeout(() => {
      const el = wrapRef.current?.querySelector<HTMLElement>(`[data-issue="${it.id}"]`)
      if (!el) return
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      window.setTimeout(() => openIssue(el), 350)
    }, 50)
  }
  const fixFact = (f: Fact) => {
    applyFix(f.issue)
    setFacts((cur) => (cur ? { ...cur, items: cur.items?.filter((x) => x.issue.id !== f.issue.id) } : cur))
  }

  useEffect(() => {
    if (!aiNote) return
    const t = window.setTimeout(() => setAiNote(''), 5000)
    return () => window.clearTimeout(t)
  }, [aiNote])

  const [partial, setPartial] = useState('')
  if (!editor) return null
  const color = subject?.color ?? '#3e63f2'
  const btn = (active: boolean | undefined) =>
    `rounded-lg p-2 transition ${active ? 'text-white' : 'text-slate-600 hover:bg-slate-100'}`
  const activeStyle = (active: boolean | undefined) => (active ? { background: color } : undefined)

  return (
    <div ref={wrapRef}>
      <div className="sticky top-16 z-10 mb-4 flex flex-wrap items-center gap-1 rounded-2xl border border-line bg-white/95 p-1.5 backdrop-blur">
        <button className={btn(state?.h1)} style={activeStyle(state?.h1)} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} title="Título">
          <Heading1 size={17} />
        </button>
        <button className={btn(state?.h2)} style={activeStyle(state?.h2)} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} title="Subtítulo">
          <Heading2 size={17} />
        </button>
        <span className="mx-1 h-6 w-px bg-line" />
        <button className={btn(state?.bold)} style={activeStyle(state?.bold)} onClick={() => editor.chain().focus().toggleBold().run()} title="Negrito (Ctrl+B)">
          <Bold size={17} />
        </button>
        <button className={btn(state?.italic)} style={activeStyle(state?.italic)} onClick={() => editor.chain().focus().toggleItalic().run()} title="Itálico (Ctrl+I)">
          <Italic size={17} />
        </button>
        <button className={btn(state?.strike)} style={activeStyle(state?.strike)} onClick={() => editor.chain().focus().toggleStrike().run()} title="Riscado">
          <Strikethrough size={17} />
        </button>
        <span className="mx-1 h-6 w-px bg-line" />
        <button className={btn(state?.bullet)} style={activeStyle(state?.bullet)} onClick={() => editor.chain().focus().toggleBulletList().run()} title="Lista">
          <List size={17} />
        </button>
        <button className={btn(state?.ordered)} style={activeStyle(state?.ordered)} onClick={() => editor.chain().focus().toggleOrderedList().run()} title="Lista numerada">
          <ListOrdered size={17} />
        </button>
        <button className={btn(state?.quote)} style={activeStyle(state?.quote)} onClick={() => editor.chain().focus().toggleBlockquote().run()} title="Citação">
          <Quote size={17} />
        </button>
        <span className="mx-1 h-6 w-px bg-line" />
        <Highlighter size={16} className="mx-1 text-slate-400" />
        {[tint(color, 0.3), ...HIGHLIGHTS].map((c) => (
          <button
            key={c}
            onClick={() => editor.chain().focus().toggleHighlight({ color: c }).run()}
            className="h-6 w-6 rounded-full border-2 border-white shadow ring-1 ring-line transition hover:scale-110"
            style={{ background: c }}
            title="Destacar"
          />
        ))}
        <button onClick={() => editor.chain().focus().unsetHighlight().run()} className="ml-1 rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:bg-slate-100">
          Limpar
        </button>
        <span className="mx-1 h-6 w-px bg-line" />
        {/* revisão automática ao dar Enter */}
        <button
          onClick={toggleAuto}
          aria-pressed={autoCheck}
          title={autoCheck ? 'Revisão ligada: cada parágrafo é revisado quando você dá Enter' : 'Revisão desligada'}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${autoCheck ? 'bg-[#eef2ff] text-[#3e63f2]' : 'text-muted hover:bg-slate-100'}`}
        >
          {checking > 0 ? <Loader2 size={15} className="animate-spin" /> : <SpellCheck size={15} />}
          {checking > 0 ? 'Revisando…' : autoCheck ? 'Revisão ligada' : 'Revisão desligada'}
        </button>
        {issues.length > 0 && (
          <button onClick={goToFirstIssue} className="inline-flex items-center gap-1 rounded-lg bg-[#ffecef] px-2 py-1.5 text-xs font-bold text-[#c9273b] hover:brightness-95" title="Ver o primeiro aviso">
            {issues.length} {issues.length === 1 ? 'aviso' : 'avisos'}
          </button>
        )}
        <span className="flex items-center gap-1.5 pl-1">
          <ToolBtn size="sm" icon={WandSparkles} label="Melhorar texto" busy={improve?.loading} busyLabel="Organizando…" from="#a78bfa" to="#6233d6" onClick={() => void runImprove()} title="Deixar a nota (ou o trecho selecionado) organizada e fácil de reler" />
          <ToolBtn size="sm" icon={ShieldCheck} label="Checar informações" busy={facts?.loading} busyLabel="Checando…" from="#2fcf9b" to="#0f8a63" onClick={() => void runFacts()} title="O Claude confere se o que está escrito está certo" />
        </span>
        {/* falar em vez de digitar: o texto entra onde está o cursor */}
        <span className="ml-auto flex items-center gap-2 pr-1">
          <span className="hidden text-xs font-semibold text-muted sm:inline">Falar</span>
          <MicButton
            color={color}
            onPartial={setPartial}
            onFinal={(t) => {
              const before = editor.state.doc.textBetween(Math.max(0, editor.state.selection.from - 1), editor.state.selection.from)
              const text = (before && !/\s/.test(before) ? ' ' : '') + t.trim().replace(/^./, (c) => (before === '' || /[.!?]\s*$/.test(before) ? c.toUpperCase() : c)) + ' '
              editor.chain().focus().insertContent(text).run()
            }}
          />
        </span>
        {partial && (
          <div className="capi-pop basis-full px-2 pb-1 text-sm text-muted italic">
            <Fx name="mic" /> {partial}…
          </div>
        )}
      </div>
      {aiNote && <p className="capi-pop mb-3 rounded-xl bg-[#fff4dc] px-3.5 py-2 text-sm font-semibold text-[#8a5a00]">{aiNote}</p>}
      <div ref={areaRef} onClick={onClick} className="relative">
        <EditorContent editor={editor} />
        {pop && (
          <div className="capi-pop absolute z-20 w-[320px] max-w-full rounded-2xl border border-line bg-white p-3.5 shadow-[0_18px_40px_-16px_rgba(16,24,40,.45)]" style={{ left: pop.x, top: pop.y }} onClick={(e) => e.stopPropagation()}>
            <div className="mb-1.5 flex items-center gap-2">
              <span className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${pop.issue.kind === 'conteúdo' ? 'bg-[#fff1e0] text-[#b45309]' : 'bg-[#ffecef] text-[#c9273b]'}`}>{pop.issue.label ?? KIND_LABEL[pop.issue.kind]}</span>
              <button onClick={() => setPop(null)} className="ml-auto rounded-md p-1 text-muted hover:bg-slate-100" aria-label="Fechar">
                <X size={14} />
              </button>
            </div>
            {pop.issue.why && <p className="text-[13.5px] leading-snug text-slate-700">{pop.issue.why}</p>}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[13.5px]">
              <s className="text-slate-400">{pop.issue.wrong}</s>
              <span className="text-muted">→</span>
              <b className="text-[#0f8a63]">{pop.issue.fix || '(apagar)'}</b>
            </div>
            <div className="mt-3 flex gap-2">
              <button onClick={() => applyFix(pop.issue)} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-bold text-white" style={{ background: color }}>
                <Check size={14} /> Corrigir
              </button>
              <button onClick={() => ignoreIssue(pop.issue)} className="rounded-xl px-3 py-1.5 text-sm font-semibold text-muted hover:bg-slate-100">
                Ignorar
              </button>
            </div>
          </div>
        )}
      </div>

      {improve?.html && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-[#121826]/45 p-4 backdrop-blur-[2px]" onClick={() => setImprove(null)}>
          <div className="capi-pop flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-[22px] bg-white shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Texto melhorado">
            <div className="flex items-center gap-3 border-b border-line px-5 py-4">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#f3eeff] text-[#6233d6]">
                <WandSparkles size={18} />
              </span>
              <div>
                <div className="font-display text-lg font-bold">{improve.part ? 'Trecho organizado' : 'Nota organizada'}</div>
                <div className="text-xs text-muted">Confere se ficou do seu jeito. Depois de usar, Ctrl+Z desfaz.</div>
              </div>
            </div>
            <div className="thin-scroll overflow-y-auto px-6 py-4">
              <div className="prose-note" style={{ minHeight: 0 }} dangerouslySetInnerHTML={{ __html: improve.html }} />
            </div>
            <div className="flex justify-end gap-2 border-t border-line px-5 py-3.5">
              <button onClick={() => setImprove(null)} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-muted hover:bg-slate-100">
                Manter a minha
              </button>
              <button onClick={useImproved} className="inline-flex items-center gap-2 rounded-xl bg-[#6233d6] px-4 py-2.5 text-sm font-bold text-white hover:brightness-110">
                <Check size={15} /> Usar esta versão
              </button>
            </div>
          </div>
        </div>
      )}
      {facts && !facts.loading && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-[#121826]/45 p-4 backdrop-blur-[2px]" onClick={() => setFacts(null)}>
          <div className="capi-pop flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-[22px] bg-white shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Checagem das informações">
            <div className="flex items-center gap-3 border-b border-line px-5 py-4">
              <span className="grid h-10 w-10 place-items-center rounded-xl text-white" style={{ background: 'linear-gradient(145deg, #2fcf9b, #0f8a63)' }}>
                <ShieldCheck size={20} />
              </span>
              <div className="min-w-0">
                <div className="font-display text-lg font-bold">{facts.items?.length ? `${facts.items.length} ${facts.items.length === 1 ? 'ponto para revisar' : 'pontos para revisar'}` : 'Tudo confere'}</div>
                {facts.summary && <div className="text-[13px] text-muted">{facts.summary}</div>}
              </div>
              <button onClick={() => setFacts(null)} className="ml-auto rounded-lg p-1.5 text-muted hover:bg-slate-100" aria-label="Fechar">
                <X size={18} />
              </button>
            </div>
            <div className="thin-scroll space-y-3 overflow-y-auto px-5 py-4">
              {!facts.items?.length && <p className="py-4 text-center text-sm text-muted">Não achei nada errado no que você escreveu.</p>}
              {facts.items?.map((f) => {
                const found = !!f.issue.para
                return (
                  <div key={f.issue.id} className="rounded-2xl border border-line p-4">
                    <span className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${f.level === 'errado' ? 'bg-[#ffecef] text-[#c9273b]' : 'bg-[#fff1e0] text-[#b45309]'}`}>{f.level === 'errado' ? 'Errado' : 'Impreciso'}</span>
                    <p className="mt-2 text-[14px] text-slate-400 line-through decoration-slate-300">{f.issue.wrong}</p>
                    {f.issue.fix && <p className="mt-0.5 text-[14px] font-semibold text-[#0f8a63]">{f.issue.fix}</p>}
                    <p className="mt-2 text-[13.5px] leading-snug text-slate-700">{f.issue.why}</p>
                    {found && (
                      <div className="mt-3 flex gap-2">
                        {f.issue.fix && f.issue.fix !== f.issue.wrong && (
                          <button onClick={() => fixFact(f)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f8a63] px-3 py-1.5 text-sm font-bold text-white hover:brightness-110">
                            <Check size={14} /> Corrigir
                          </button>
                        )}
                        <button onClick={() => showInText(f.issue)} className="rounded-xl px-3 py-1.5 text-sm font-semibold text-muted hover:bg-slate-100">
                          Ver no texto
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
