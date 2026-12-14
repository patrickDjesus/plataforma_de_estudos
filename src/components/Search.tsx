import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, Brain, Code2, Database, FileText, Layers, Map as MapIcon, Search as SearchIcon, TriangleAlert, X } from 'lucide-react'
import { db } from '../db/db'
import { createNote } from '../db/repo'
import { noteText } from '../lib/recall'
import { search, type SearchDoc, type SearchHit, type SearchKind } from '../lib/search'

const PAGES: SearchDoc[] = [
  { kind: 'pagina', id: 'p-inicio', title: 'Início', to: '/' },
  { kind: 'pagina', id: 'p-semana', title: 'Semana', sub: 'Calendário e blocos', to: '/calendario' },
  { kind: 'pagina', id: 'p-rec', title: 'Recuperação', sub: 'Revisões, erros e cartões', to: '/recuperacao' },
  { kind: 'pagina', id: 'p-lembrar', title: 'Lembrar', sub: 'Reescrever nota de memória', to: '/recuperacao?aba=lembrar' },
  { kind: 'pagina', id: 'p-explicar', title: 'Explicar para a Mendi', sub: 'Explicar um tópico em voz alta', to: '/recuperacao?aba=explicar' },
  { kind: 'pagina', id: 'p-erros', title: 'Caderno de erros', to: '/recuperacao?aba=erros' },
  { kind: 'pagina', id: 'p-cartoes', title: 'Cartões', sub: 'Flashcards', to: '/recuperacao?aba=cartoes' },
  { kind: 'pagina', id: 'p-rush', title: 'Rush', sub: 'Questões em sequência', to: '/questoes?aba=rush' },
  { kind: 'pagina', id: 'p-sim', title: 'Simulado', to: '/questoes?aba=simulado' },
  { kind: 'pagina', id: 'p-cod', title: 'Código', sub: 'Treino, Empresarial, Pipeline, Entrevista', to: '/questoes?aba=codigo' },
  { kind: 'pagina', id: 'p-banco', title: 'Banco de dados', sub: 'Desafios SQL e Empresarial', to: '/questoes?aba=banco' },
  { kind: 'pagina', id: 'p-duvida', title: 'Tirar dúvida', sub: 'Perguntar à Mendi sobre qualquer matéria', to: '/duvida' },
  { kind: 'pagina', id: 'p-ingles', title: 'Inglês', sub: 'Treino, fala, frases e progresso', to: '/ingles' },
  { kind: 'pagina', id: 'p-ingles-treinos', title: 'Treinos de inglês', sub: 'Inglês', to: '/ingles?aba=treinos' },
  { kind: 'pagina', id: 'p-ingles-ponte', title: 'Como eu digo isso?', sub: 'Inglês', to: '/ingles?treino=ponte' },
  { kind: 'pagina', id: 'p-ingles-conversa', title: 'Conversa em inglês', sub: 'Inglês', to: '/ingles?treino=conversa' },
  { kind: 'pagina', id: 'p-ingles-eco', title: 'Repita comigo', sub: 'Inglês: pronúncia', to: '/ingles?treino=eco' },
  { kind: 'pagina', id: 'p-ingles-sons', title: 'Sons do inglês', sub: 'Inglês: pronúncia', to: '/ingles?treino=sons' },
  { kind: 'pagina', id: 'p-ingles-escuta', title: 'Escuta', sub: 'Inglês: ouvir', to: '/ingles?treino=escuta' },
  { kind: 'pagina', id: 'p-ingles-pedacos', title: 'Pedaços prontos', sub: 'Inglês: phrasal verbs e expressões', to: '/ingles?treino=pedacos' },
  { kind: 'pagina', id: 'p-ingles-reconto', title: 'Conte de novo', sub: 'Inglês: histórias em série', to: '/ingles?treino=reconto' },
  { kind: 'pagina', id: 'p-ingles-retrato', title: 'Retrato do mês', sub: 'Inglês: você contra você', to: '/ingles?treino=retrato' },
  { kind: 'pagina', id: 'p-ingles-codigo', title: 'Explique seu código', sub: 'Inglês: entrevista técnica', to: '/ingles?treino=codigo' },
  { kind: 'pagina', id: 'p-ingles-frases', title: 'Frases de inglês', sub: 'Banco de frases', to: '/ingles?aba=frases' },
  { kind: 'pagina', id: 'p-caderno', title: 'Caderno', to: '/caderno' },
  { kind: 'pagina', id: 'p-mapa', title: 'Mapa e matérias', to: '/mapa' },
  { kind: 'pagina', id: 'p-carteira', title: 'Carteira e loja', to: '/carteira' },
  { kind: 'pagina', id: 'p-portfolio', title: 'Portfólio', to: '/portfolio' },
  { kind: 'pagina', id: 'p-ajustes', title: 'Ajustes', to: '/config' },
]

const KIND: Record<SearchKind, { label: string; icon: typeof BookOpen; color: string }> = {
  pagina: { label: 'Página', icon: Layers, color: '#64748b' },
  materia: { label: 'Matéria', icon: MapIcon, color: '#3e63f2' },
  topico: { label: 'Tópico', icon: Brain, color: '#8b5cf6' },
  nota: { label: 'Nota', icon: BookOpen, color: '#0ea5e9' },
  erro: { label: 'Erro', icon: TriangleAlert, color: '#ef4444' },
  cartao: { label: 'Cartão', icon: FileText, color: '#f59e0b' },
  codigo: { label: 'Código', icon: Code2, color: '#16a34a' },
  banco: { label: 'Banco', icon: Database, color: '#0891b2' },
}

async function buildIndex(): Promise<SearchDoc[]> {
  const [subjects, topics, notes, errors, cards, code, sql] = await Promise.all([db.subjects.toArray(), db.topics.toArray(), db.notes.toArray(), db.errors.toArray(), db.cards.toArray(), db.code.toArray(), db.sql.toArray()])
  const subName = new Map(subjects.map((s) => [s.id, s.name]))
  const noteOfTopic = new Map(notes.filter((n) => n.topicId).map((n) => [n.topicId!, n.id]))
  return [
    ...PAGES,
    ...subjects.map((s): SearchDoc => ({ kind: 'materia', id: s.id, title: s.name, to: '/materias' })),
    ...topics.map(
      (t): SearchDoc => ({
        kind: 'topico',
        id: t.id,
        title: t.name,
        sub: subName.get(t.subjectId),
        to: noteOfTopic.has(t.id) ? `/caderno/${noteOfTopic.get(t.id)}` : '/caderno',
        create: noteOfTopic.has(t.id) ? undefined : { subjectId: t.subjectId, topicId: t.id, title: t.name },
      }),
    ),
    ...notes.map((n): SearchDoc => ({ kind: 'nota', id: n.id, title: n.title, body: noteText(n.content).slice(0, 4000), sub: subName.get(n.subjectId), to: `/caderno/${n.id}` })),
    ...errors.map((e): SearchDoc => ({ kind: 'erro', id: e.id, title: e.question.slice(0, 160), body: `${e.concept ?? ''} ${e.correctAnswer}`, sub: `${subName.get(e.subjectId ?? '') ?? 'Erro'}${e.resolved ? ' · resolvido' : ''}`, to: '/recuperacao?aba=erros' })),
    ...cards.map((c): SearchDoc => ({ kind: 'cartao', id: c.id, title: c.front.slice(0, 160), body: c.back, sub: subName.get(c.subjectId), to: '/recuperacao?aba=cartoes' })),
    ...code.map((c): SearchDoc => ({ kind: 'codigo', id: c.id, title: c.title, body: c.statement, sub: `${c.topic} · ${c.solved ? 'resolvido' : 'aberto'}`, to: '/questoes?aba=codigo' })),
    ...sql.map((c): SearchDoc => ({ kind: 'banco', id: c.id, title: c.title, body: c.statement, sub: `${c.topic} · ${c.solved ? 'resolvido' : 'aberto'}`, to: '/questoes?aba=banco' })),
  ]
}

/** Abre a busca: Ctrl+K (ou Cmd+K) em qualquer página, ou o botão da lupa. */
export function SearchButton({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    const onOpen = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('mendonca:busca', onOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mendonca:busca', onOpen)
    }
  }, [])
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Buscar" title="Buscar (Ctrl+K)" className={`grid shrink-0 place-items-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-ink ${compact ? 'h-9 w-9' : 'h-10 w-10'}`}>
        <SearchIcon size={compact ? 19 : 20} />
      </button>
      {open && <SearchPalette onClose={() => setOpen(false)} />}
    </>
  )
}

function SearchPalette({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const [docs, setDocs] = useState<SearchDoc[] | null>(null)
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    void buildIndex().then(setDocs)
    input.current?.focus()
  }, [])
  const hits: SearchHit[] = useMemo(() => (docs ? (q.trim() ? search(docs, q) : PAGES.slice(0, 8).map((p) => ({ ...p, score: 0 }))) : []), [docs, q])
  useEffect(() => setSel(0), [q])
  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-i="${sel}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [sel])

  const go = async (h: SearchHit) => {
    onClose()
    if (h.create) navigate(`/caderno/${await createNote(h.create.subjectId, h.create.topicId, h.create.title)}`)
    else navigate(h.to)
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-[#0b1026]/45 px-3 pt-[8vh] backdrop-blur-[2px]" onMouseDown={onClose}>
      <div className="slip-in w-full max-w-[620px] overflow-hidden rounded-[20px] bg-white shadow-[0_30px_70px_-20px_rgba(0,0,0,.5)]" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label="Busca geral">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <SearchIcon size={20} className="shrink-0 text-muted" />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
              else if (e.key === 'ArrowDown') {
                e.preventDefault()
                setSel((s) => Math.min(hits.length - 1, s + 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setSel((s) => Math.max(0, s - 1))
              } else if (e.key === 'Enter' && hits[sel]) void go(hits[sel])
            }}
            placeholder="Buscar tópico, nota, erro, desafio, página…"
            className="h-14 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-slate-400"
            aria-label="O que você procura"
          />
          <button onClick={onClose} aria-label="Fechar" className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>
        <div ref={list} className="max-h-[60vh] overflow-y-auto p-2">
          {!docs ? (
            <p className="p-4 text-sm text-muted">Carregando…</p>
          ) : q.trim() && !hits.length ? (
            <p className="p-4 text-sm text-muted">Nada com “{q}”.</p>
          ) : (
            <>
              {!q.trim() && <div className="px-3 pt-1 pb-2 text-[11px] font-bold tracking-wider text-muted uppercase">Ir para</div>}
              {hits.map((h, i) => {
                const k = KIND[h.kind]
                const Icon = k.icon
                return (
                  <button key={`${h.kind}-${h.id}`} data-i={i} onMouseEnter={() => setSel(i)} onClick={() => void go(h)} className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left ${i === sel ? 'bg-brand-soft' : ''}`}>
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white" style={{ background: k.color }}>
                      <Icon size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{h.title}</span>
                      <span className="block truncate text-xs text-muted">
                        {k.label}
                        {h.sub ? ` · ${h.sub}` : ''}
                      </span>
                      {h.snippet && <span className="mt-0.5 line-clamp-2 block text-xs text-slate-500">{h.snippet}</span>}
                    </span>
                  </button>
                )
              })}
            </>
          )}
        </div>
        <div className="hidden border-t border-line px-4 py-2 text-[11px] text-muted sm:block">↑ ↓ para escolher · Enter abre · Esc fecha</div>
      </div>
    </div>
  )
}
