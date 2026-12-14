import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, BookOpenText, ChevronDown, ChevronUp, Lock, PenLine, Search as SearchIcon, X } from 'lucide-react'
import { useNotes, useSettings, useSubjects } from '../db/hooks'
import { trackSubject } from '../db/activity'
import { useRush } from '../pages/rush/store'
import { noteText } from '../lib/recall'
import { fold, search, type SearchDoc } from '../lib/search'
import { useIsPhone } from '../lib/phone'
import type { Note } from '../db/types'

/**
 * Caderno rápido: painel lateral para ler as notas sem sair da questão.
 * Fica montado no Layout, então reabrir volta na mesma nota e no mesmo ponto.
 * Abre pelo botão do topo, por Ctrl/Cmd+J ou pelo evento `mendonca:caderno` (com `hint` = assunto do desafio).
 * Provas (promoção, entrevista, simulado, chefão, nivelamento) trancam com `useNoPeek`.
 */

export const PEEK_W = 430
const RECENT_KEY = 'mendonca-peek-recentes'

// Estado pequeno compartilhado: aberto e quantas provas estão trancando.
let open = false
let locks = 0
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
const subscribe = (f: () => void) => {
  subs.add(f)
  return () => subs.delete(f)
}
const setOpen = (v: boolean) => {
  if (open !== v) {
    open = v
    emit()
  }
}
export const usePeekOpen = () => useSyncExternalStore(subscribe, () => open)
export const usePeekLocked = () => useSyncExternalStore(subscribe, () => locks > 0)

/** Abre o Caderno rápido; `hint` (tópico/título do desafio) põe as notas parecidas no topo. */
export function openNotePeek(hint?: string) {
  window.dispatchEvent(new CustomEvent('mendonca:caderno', { detail: { hint } }))
}

/** Enquanto `active`, o caderno fica trancado (prova). */
export function useNoPeek(active: boolean) {
  useEffect(() => {
    if (!active) return
    locks++
    emit()
    return () => {
      locks--
      emit()
    }
  }, [active])
}

const readRecent = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
  } catch {
    return []
  }
}
const pushRecent = (id: string) => {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...readRecent().filter((x) => x !== id)].slice(0, 8)))
  } catch {
    /* sem armazenamento: tudo bem */
  }
}

export function NotePeekButton({ compact = false }: { compact?: boolean }) {
  const isOpen = usePeekOpen()
  return (
    <button
      onClick={() => (isOpen ? setOpen(false) : openNotePeek())}
      aria-label="Consultar caderno"
      aria-pressed={isOpen}
      title="Consultar caderno (Ctrl+J)"
      className={`grid shrink-0 place-items-center rounded-full transition ${isOpen ? 'bg-brand-soft text-brand' : 'text-slate-600 hover:bg-slate-100 hover:text-ink'} ${compact ? 'h-9 w-9' : 'h-10 w-10'}`}
    >
      <BookOpenText size={compact ? 19 : 20} />
    </button>
  )
}

/** Matéria do que está na tela agora (Código, Banco ou a questão do Rush). */
function useContextSubject(): string | undefined {
  const loc = useLocation()
  const subjects = useSubjects()
  const settings = useSettings()
  const S = useRush()
  if (!loc.pathname.startsWith('/questoes')) return undefined
  const aba = new URLSearchParams(loc.search).get('aba')
  if (aba === 'codigo') return trackSubject(subjects, 'codigo', settings.codeSubjectId)
  if (aba === 'banco') return trackSubject(subjects, 'banco', settings.sqlSubjectId)
  return S.current?.materia
}

export function NotePeekHost() {
  const isOpen = usePeekOpen()
  const locked = usePeekLocked()
  const phone = useIsPhone()
  const loc = useLocation()
  const [noteId, setNoteId] = useState<string | null>(null)
  const [hint, setHint] = useState('')
  const [q, setQ] = useState('')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'j') {
        e.preventDefault()
        setOpen(!open)
      } else if (e.key === 'Escape' && open && !document.querySelector('[role="dialog"]')) setOpen(false)
    }
    const onOpen = (e: Event) => {
      const h = (e as CustomEvent<{ hint?: string }>).detail?.hint
      if (h) {
        setHint(h)
        setNoteId(null)
      }
      setOpen(true)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mendonca:caderno', onOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mendonca:caderno', onOpen)
    }
  }, [])

  // Ir para o próprio Caderno fecha o painel (lá a nota já está inteira)
  useEffect(() => {
    if (loc.pathname.startsWith('/caderno')) setOpen(false)
  }, [loc.pathname])

  if (!isOpen) return null
  return (
    <>
      {phone && <div className="fixed inset-0 z-[85] bg-[#0b1026]/40" onClick={() => setOpen(false)} />}
      <aside
        role="complementary"
        aria-label="Caderno rápido"
        className={`peek-in peek-panel fixed z-[86] flex flex-col overflow-hidden bg-white ${
          phone ? 'inset-x-0 bottom-0 h-[86vh] rounded-t-[22px] shadow-[0_-20px_50px_-20px_rgba(0,0,0,.45)]' : 'top-[68px] right-0 bottom-0 border-l border-line shadow-[-24px_0_50px_-30px_rgba(16,24,40,.4)]'
        }`}
        style={phone ? undefined : { width: PEEK_W }}
      >
        {locked ? (
          <Locked />
        ) : noteId ? (
          <Reader key={noteId} id={noteId} find={q} onBack={() => setNoteId(null)} onOpen={setNoteId} />
        ) : (
          <Picker q={q} setQ={setQ} hint={hint} clearHint={() => setHint('')} onPick={setNoteId} />
        )}
      </aside>
    </>
  )
}

function Head({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
      {children}
      <button onClick={() => setOpen(false)} aria-label="Fechar" className="ml-auto grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-slate-100">
        <X size={18} />
      </button>
    </div>
  )
}

function Locked() {
  return (
    <>
      <Head>
        <BookOpenText size={18} className="text-brand" />
        <b className="text-sm">Caderno</b>
      </Head>
      <div className="grid flex-1 place-items-center p-8 text-center">
        <div>
          <span className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-500">
            <Lock size={24} />
          </span>
          <p className="font-bold">Fechado durante a prova</p>
        </div>
      </div>
    </>
  )
}

function Picker({ q, setQ, hint, clearHint, onPick }: { q: string; setQ: (s: string) => void; hint: string; clearHint: () => void; onPick: (id: string) => void }) {
  const notes = useNotes()
  const subjects = useSubjects()
  const ctx = useContextSubject()
  const input = useRef<HTMLInputElement>(null)
  const subName = useMemo(() => new Map(subjects.map((s) => [s.id, s.name])), [subjects])
  const docs = useMemo<SearchDoc[]>(() => notes.map((n) => ({ kind: 'nota', id: n.id, title: n.title, body: noteText(n.content).slice(0, 6000), sub: subName.get(n.subjectId), to: '' })), [notes, subName])
  const byId = useMemo(() => new Map(notes.map((n) => [n.id, n])), [notes])

  useEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) input.current?.focus()
  }, [])

  const hits = q.trim() ? search(docs, q, 40) : null
  // Notas parecidas com o desafio: qualquer palavra do assunto (4+ letras) no título ou no texto
  const near = useMemo(() => {
    if (!hint) return []
    const words = [...new Set(fold(hint).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !STOP.has(w)))].slice(0, 30)
    if (!words.length) return []
    return docs
      .map((d) => {
        const t = fold(d.title)
        const b = fold(d.body ?? '')
        return { d, s: words.reduce((acc, w) => acc + (t.includes(w) ? 4 : b.includes(w) ? 1 : 0), 0) }
      })
      .filter((x) => x.s >= 2)
      .sort((a, b) => b.s - a.s)
      .slice(0, 5)
      .map((x) => byId.get(x.d.id)!)
  }, [hint, docs, byId])
  const recent = readRecent()
    .map((id) => byId.get(id))
    .filter((n): n is Note => !!n)
    .slice(0, 5)
  const ofSubject = ctx ? notes.filter((n) => n.subjectId === ctx).sort((a, b) => b.updatedAt - a.updatedAt) : []

  return (
    <>
      <Head>
        <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl bg-[#f3f5f9] px-3">
          <SearchIcon size={16} className="shrink-0 text-muted" />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar nas notas"
            aria-label="Buscar nas notas"
            className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-slate-400"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && hits?.[0]) onPick(hits[0].id)
            }}
          />
          {q && (
            <button onClick={() => setQ('')} aria-label="Limpar" className="text-muted hover:text-ink">
              <X size={15} />
            </button>
          )}
        </div>
      </Head>
      <div className="thin-scroll flex-1 overflow-y-auto p-2">
        {hits ? (
          hits.length ? (
            hits.map((h) => <Row key={h.id} n={byId.get(h.id)!} sub={h.sub} snippet={h.snippet} onPick={onPick} />)
          ) : (
            <p className="p-4 text-sm text-muted">Nada com “{q}”.</p>
          )
        ) : !notes.length ? (
          <p className="p-4 text-sm text-muted">Seu caderno ainda está vazio.</p>
        ) : (
          <>
            {near.length > 0 && (
              <Group
                title="Do desafio"
                extra={
                  <button onClick={clearHint} aria-label="Tirar" className="text-muted hover:text-ink">
                    <X size={13} />
                  </button>
                }
              >
                {near.map((n) => (
                  <Row key={n.id} n={n} sub={subName.get(n.subjectId)} onPick={onPick} />
                ))}
              </Group>
            )}
            {recent.length > 0 && (
              <Group title="Recentes">
                {recent.map((n) => (
                  <Row key={n.id} n={n} sub={subName.get(n.subjectId)} onPick={onPick} />
                ))}
              </Group>
            )}
            {ofSubject.length > 0 && (
              <Group title={subName.get(ctx!) ?? 'Desta matéria'}>
                {ofSubject.slice(0, 30).map((n) => (
                  <Row key={n.id} n={n} onPick={onPick} />
                ))}
              </Group>
            )}
            {!near.length && !recent.length && !ofSubject.length && (
              <Group title="Últimas editadas">
                {[...notes]
                  .sort((a, b) => b.updatedAt - a.updatedAt)
                  .slice(0, 12)
                  .map((n) => (
                    <Row key={n.id} n={n} sub={subName.get(n.subjectId)} onPick={onPick} />
                  ))}
              </Group>
            )}
          </>
        )}
      </div>
    </>
  )
}

function Group({ title, extra, children }: { title: string; extra?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mb-2">
      <div className="flex items-center gap-2 px-2 pt-2 pb-1 text-[11px] font-bold tracking-wider text-muted uppercase">
        {title}
        {extra}
      </div>
      {children}
    </div>
  )
}

function Row({ n, sub, snippet, onPick }: { n: Note; sub?: string; snippet?: string; onPick: (id: string) => void }) {
  return (
    <button onClick={() => onPick(n.id)} className="flex w-full items-start gap-3 rounded-xl px-2 py-2 text-left hover:bg-slate-50">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-[#38bdf8] to-[#0284c7] text-white">
        <BookOpenText size={15} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{n.title}</span>
        {sub && <span className="block truncate text-xs text-muted">{sub}</span>}
        {snippet && <span className="mt-0.5 line-clamp-2 block text-xs text-slate-500">{snippet}</span>}
      </span>
    </button>
  )
}

/** Marca as palavras procuradas dentro da nota (só o texto, nunca as tags). */
function markMatches(root: HTMLElement, query: string): HTMLElement[] {
  const words = fold(query).split(/\s+/).filter((w) => w.length >= 2)
  if (!words.length) return []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  while (walker.nextNode()) nodes.push(walker.currentNode as Text)
  const marks: HTMLElement[] = []
  for (const node of nodes) {
    const text = node.data
    const f = fold(text) // mesmo tamanho do original (só tira acentos combinados de texto já composto)
    if (f.length !== text.length) continue
    const ranges: [number, number][] = []
    for (const w of words) {
      let i = f.indexOf(w)
      while (i >= 0) {
        ranges.push([i, i + w.length])
        i = f.indexOf(w, i + w.length)
      }
    }
    if (!ranges.length) continue
    ranges.sort((a, b) => a[0] - b[0])
    const frag = document.createDocumentFragment()
    let at = 0
    for (const [s, e] of ranges) {
      if (s < at) continue
      frag.append(text.slice(at, s))
      const m = document.createElement('mark')
      m.className = 'peek-mark'
      m.textContent = text.slice(s, e)
      frag.append(m)
      marks.push(m)
      at = e
    }
    frag.append(text.slice(at))
    node.replaceWith(frag)
  }
  return marks
}

const STOP = new Set('para pelo pela pelos pelas como mais menos cada esse essa esses essas este esta isso isto aqui onde quando quem qual quais todo toda todos todas cliente clientes preciso precisa favor voce voces nosso nossa tambem entao porque depois antes ainda agora sobre entre muito muita valor valores numero retorna devolva receba'.split(' '))

const scrollOf = new Map<string, number>()

function Reader({ id, find, onBack, onOpen }: { id: string; find: string; onBack: () => void; onOpen: (id: string) => void }) {
  const notes = useNotes()
  const subjects = useSubjects()
  const navigate = useNavigate()
  const note = notes.find((n) => n.id === id)
  const box = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const [term, setTerm] = useState(find)
  const [marks, setMarks] = useState<HTMLElement[]>([])
  const [cur, setCur] = useState(0)

  useEffect(() => pushRecent(id), [id])

  // Conteúdo + marcas (refeito quando a nota muda ou a palavra muda)
  useEffect(() => {
    if (!body.current || !note) return
    body.current.innerHTML = note.content
    const m = markMatches(body.current, term)
    setMarks(m)
    setCur(0)
  }, [note, term])

  useEffect(() => {
    marks.forEach((m, i) => m.classList.toggle('peek-mark-on', i === cur))
    marks[cur]?.scrollIntoView({ block: 'center' })
  }, [marks, cur])

  // Volta no ponto onde parou nesta nota
  useEffect(() => {
    const el = box.current
    if (!el) return
    if (!term.trim()) el.scrollTop = scrollOf.get(id) ?? 0
    const save = () => scrollOf.set(id, el.scrollTop)
    el.addEventListener('scroll', save, { passive: true })
    return () => el.removeEventListener('scroll', save)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, !!note])

  if (!note)
    return (
      <Head>
        <button onClick={onBack} aria-label="Voltar" className="grid h-8 w-8 place-items-center rounded-full hover:bg-slate-100">
          <ArrowLeft size={18} />
        </button>
      </Head>
    )

  const sub = subjects.find((s) => s.id === note.subjectId)
  const step = (d: number) => marks.length && setCur((c) => (c + d + marks.length) % marks.length)
  return (
    <>
      <Head>
        <button onClick={onBack} aria-label="Voltar" className="grid h-8 w-8 shrink-0 place-items-center rounded-full hover:bg-slate-100">
          <ArrowLeft size={18} />
        </button>
        <div className="min-w-0">
          <b className="block truncate text-sm">{note.title}</b>
          {sub && <span className="block truncate text-[11px] text-muted">{sub.name}</span>}
        </div>
        <button onClick={() => navigate(`/caderno/${note.id}`)} title="Editar no Caderno" aria-label="Editar no Caderno" className="ml-auto grid h-8 w-8 shrink-0 place-items-center rounded-full text-slate-600 hover:bg-slate-100">
          <PenLine size={16} />
        </button>
      </Head>
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <div className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg bg-[#f3f5f9] px-2.5">
          <SearchIcon size={14} className="shrink-0 text-muted" />
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                step(e.shiftKey ? -1 : 1)
              }
            }}
            placeholder="Achar na nota"
            aria-label="Achar na nota"
            className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-slate-400"
          />
        </div>
        {term.trim() && (
          <>
            <span className="text-xs font-semibold text-muted tabular-nums">{marks.length ? `${cur + 1}/${marks.length}` : '0'}</span>
            <button onClick={() => step(-1)} disabled={!marks.length} aria-label="Anterior" className="grid h-7 w-7 place-items-center rounded-md hover:bg-slate-100 disabled:opacity-30">
              <ChevronUp size={16} />
            </button>
            <button onClick={() => step(1)} disabled={!marks.length} aria-label="Próxima" className="grid h-7 w-7 place-items-center rounded-md hover:bg-slate-100 disabled:opacity-30">
              <ChevronDown size={16} />
            </button>
          </>
        )}
      </div>
      <div ref={box} className="thin-scroll flex-1 overflow-y-auto px-5 py-4">
        <div
          ref={body}
          className="prose-note peek-body text-[15px]"
          style={{ minHeight: 0 }}
          onClick={(e) => {
            // [[Ligação]] para outra nota abre aqui mesmo
            const link = (e.target as HTMLElement).closest<HTMLElement>('.wikilink')
            const t = link?.dataset.target?.trim().toLowerCase()
            const other = t && notes.find((n) => n.title.trim().toLowerCase() === t)
            if (other) onOpen(other.id)
          }}
        />
      </div>
    </>
  )
}
