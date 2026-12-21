import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronDown, ChevronRight, FilePlus2, FileText, Link2, Search, Trash2 } from 'lucide-react'
import { AREAS, useNote, useNotes, useSubjects, useTopics } from '../db/hooks'
import { createNote, deleteNote, updateNote } from '../db/repo'
import { useIsPhone } from '../lib/phone'
import { db } from '../db/db'
import type { Note } from '../db/types'
import { AREA_COLOR, tint } from '../lib/colors'
import { linkedTitles, renameLinks } from '../lib/wikilink'
import { NoteEditor } from '../components/NoteEditor'
import { ToolBtn } from '../components/ToolBtn'
import { CardsPanel } from '../components/CardsPanel'
import { ChallengeModal, ExplainModal } from '../components/ChallengeModal'
import { SubjectIcon } from '../components/SubjectIcon'
import { NotebookScene } from '../components/Scenes'
import { askConfirm } from '../components/confirm'
import { Btn, Card, inputCls } from '../components/ui'

export function NotebookPage() {
  const { noteId } = useParams()
  const navigate = useNavigate()
  const phone = useIsPhone()
  const subjects = useSubjects()
  const topics = useTopics()
  const notes = useNotes()
  const note = useNote(noteId)
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState<'desafio' | 'explicar' | null>(null)
  const [editorVersion, setEditorVersion] = useState(0)
  // Matérias começam fechadas (são muitas); a da nota aberta abre sozinha
  const [toggled, setToggled] = useState<Set<string>>(new Set())

  const allTitles = useMemo(() => new Set(notes.map((n) => n.title.trim().toLowerCase())), [notes])
  const backlinks = useMemo(() => {
    if (!note) return []
    const t = note.title.trim().toLowerCase()
    return notes.filter((n) => n.id !== note.id && linkedTitles(n.content).some((x) => x.trim().toLowerCase() === t))
  }, [notes, note])
  const outgoing = useMemo(() => {
    if (!note) return []
    const titles = new Set(linkedTitles(note.content).map((x) => x.trim().toLowerCase()))
    return notes.filter((n) => n.id !== note.id && titles.has(n.title.trim().toLowerCase()))
  }, [notes, note])

  const filtered = query.trim()
    ? notes.filter((n) => (n.title + ' ' + n.content.replace(/<[^>]+>/g, ' ')).toLowerCase().includes(query.toLowerCase()))
    : null

  const newNote = async (subjectId: string, topicId?: string) => {
    const id = await createNote(subjectId, topicId, 'Nova nota')
    navigate(`/caderno/${id}`)
  }

  const toggle = (id: string) => {
    const next = new Set(toggled)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setToggled(next)
  }

  const rename = async (n: Note, title: string) => {
    const clean = title.trim()
    if (!clean || clean === n.title) return
    await db.transaction('rw', db.notes, async () => {
      await updateNote(n.id, { title: clean })
      for (const other of await db.notes.toArray()) {
        const html = renameLinks(other.content, n.title, clean)
        if (html !== other.content) await db.notes.update(other.id, { content: html })
      }
    })
  }

  const subject = note ? subjects.find((s) => s.id === note.subjectId) : undefined
  const NoteItem = ({ n }: { n: Note }) => (
    <Link
      to={`/caderno/${n.id}`}
      className={`flex items-center gap-2 truncate rounded-lg px-2 py-1 text-sm ${n.id === noteId ? 'bg-brand-soft font-semibold text-brand' : 'text-slate-600 hover:bg-slate-50'}`}
    >
      <FileText size={14} className="shrink-0 opacity-60" />
      <span className="truncate">{n.title}</span>
    </Link>
  )

  return (
    <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
      {/* No celular, com uma nota aberta, a lista dá lugar à nota */}
      {phone && note && (
        <Link to="/caderno" className="-mb-3 inline-flex w-fit items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-sm font-bold text-slate-600 shadow-sm">
          ← Notas
        </Link>
      )}
      {/* Árvore */}
      <Card className={`h-fit p-4 lg:sticky lg:top-24 ${phone && note ? 'hidden' : ''}`}>
        <div className="relative mb-3">
          <Search size={15} className="absolute top-2.5 left-3 text-muted" />
          <input className={`${inputCls} pl-9`} placeholder="Buscar nas notas…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="thin-scroll max-h-[68vh] space-y-3 overflow-y-auto pr-1">
          {filtered ? (
            filtered.length ? filtered.map((n) => <NoteItem key={n.id} n={n} />) : <p className="px-2 text-sm text-muted">Nada encontrado.</p>
          ) : subjects.length === 0 ? (
            <p className="px-2 text-sm text-muted">
              Cadastre matérias em{' '}
              <Link to="/materias" className="font-semibold text-brand">
                Matérias
              </Link>{' '}
              para começar o caderno.
            </p>
          ) : (
            AREAS.map((area) => {
              const list = subjects.filter((s) => s.areaId === area.id)
              if (!list.length) return null
              return (
                <div key={area.id}>
                  <div className="mb-1 flex items-center gap-2 px-2 text-xs font-bold tracking-wider text-muted uppercase">
                    <span className="h-2 w-2 rounded-full" style={{ background: AREA_COLOR[area.id] }} />
                    {area.name}
                  </div>
                  {list.map((s) => {
                    const sTopics = topics.filter((t) => t.subjectId === s.id)
                    const loose = notes.filter((n) => n.subjectId === s.id && !n.topicId)
                    const startsOpen = s.id === note?.subjectId
                    const open = toggled.has(s.id) ? !startsOpen : startsOpen
                    return (
                      <div key={s.id} className="mb-1">
                        <div className="group flex items-center gap-1 rounded-xl px-1.5 py-1.5" style={{ background: tint(s.color, 0.08) }}>
                          <button onClick={() => toggle(s.id)} className="flex min-w-0 flex-1 items-center gap-2 text-sm font-bold" style={{ color: `color-mix(in srgb, ${s.color} 85%, #000)` }}>
                            <SubjectIcon subject={s} size={24} />
                            <span className="truncate">{s.name}</span>
                            {open ? <ChevronDown size={14} className="ml-auto opacity-60" /> : <ChevronRight size={14} className="ml-auto opacity-60" />}
                          </button>
                          <button onClick={() => newNote(s.id)} className="rounded p-1 opacity-0 group-hover:opacity-100" style={{ color: s.color }} title="Nova nota na matéria">
                            <FilePlus2 size={15} />
                          </button>
                        </div>
                        {open && (
                          <div className="mt-1 ml-3 space-y-0.5 border-l-2 pl-2" style={{ borderColor: tint(s.color, 0.3) }}>
                            {sTopics.map((t) => {
                              const tNotes = notes.filter((n) => n.topicId === t.id)
                              // Tópico com um único documento de mesmo nome: mostra só o documento
                              if (tNotes.length === 1 && tNotes[0].title.startsWith(t.name)) return <NoteItem key={t.id} n={tNotes[0]} />
                              // Tópico sem nota: clicar cria a nota com o nome do tópico
                              if (tNotes.length === 0)
                                return (
                                  <button key={t.id} onClick={async () => navigate(`/caderno/${await createNote(s.id, t.id, t.name)}`)} className="block w-full truncate rounded-lg px-2 py-1 text-left text-[13px] text-slate-400 transition hover:bg-slate-50 hover:text-slate-700" title="Começar a nota deste tópico">
                                    {t.name}
                                  </button>
                                )
                              return (
                                <div key={t.id}>
                                  <div className="group flex items-center justify-between px-2 py-0.5 text-xs font-semibold text-slate-500">
                                    <span className="truncate">{t.name}</span>
                                    <button onClick={() => newNote(s.id, t.id)} className="opacity-0 group-hover:opacity-100" title="Nova nota no tópico">
                                      <FilePlus2 size={13} />
                                    </button>
                                  </div>
                                  {tNotes.map((n) => (
                                    <NoteItem key={n.id} n={n} />
                                  ))}
                                </div>
                              )
                            })}
                            {loose.map((n) => (
                              <NoteItem key={n.id} n={n} />
                            ))}
                            {sTopics.length === 0 && loose.length === 0 && (
                              <button onClick={() => newNote(s.id)} className="px-2 py-1 text-xs text-muted hover:text-brand">
                                + primeira nota
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )
            })
          )}
        </div>
      </Card>

      {/* Nota aberta */}
      {note ? (
        <div className="min-w-0">
          <Card className="relative overflow-clip px-6 py-6 sm:px-10">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span title={subject?.name}>
                <SubjectIcon subject={subject} size={34} />
              </span>
              <span className="ml-auto flex flex-wrap items-center gap-2">
                <ToolBtn tool="desafio" label="Desafie-me" onClick={() => setModal('desafio')} title="Teste o que você sabe sobre este tópico" />
                <ToolBtn tool="explicar" label="Explicar" onClick={() => setModal('explicar')} title="O Claude explica o tópico para você começar a anotar" />
                <ToolBtn tool="mapa" label="Ver no mapa" onClick={() => navigate(`/mapa?nota=${note.id}`)} title="Ver as conexões desta nota no mapa" />
                <button
                  onClick={async () => {
                    if (!(await askConfirm(`Excluir a nota "${note.title}"?`))) return
                    await deleteNote(note.id)
                    navigate('/caderno')
                  }}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  title="Excluir nota"
                >
                  <Trash2 size={16} />
                </button>
              </span>

            </div>
            {/* título quebra linha (no celular o input cortava "Características dos se") */}
            <textarea
              key={note.id + note.title}
              defaultValue={note.title}
              rows={1}
              ref={(el) => {
                if (el) (el.style.height = 'auto'), (el.style.height = `${el.scrollHeight}px`)
              }}
              onInput={(e) => {
                const el = e.currentTarget
                el.style.height = 'auto'
                el.style.height = `${el.scrollHeight}px`
              }}
              onBlur={(e) => rename(note, e.target.value.replace(/\s*\n\s*/g, ' '))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  ;(e.target as HTMLTextAreaElement).blur()
                }
              }}
              className="mb-4 block w-full resize-none overflow-hidden bg-transparent text-2xl leading-tight font-extrabold tracking-tight outline-none sm:text-3xl"
            />
            <NoteEditor key={note.id} note={note} subject={subject} allTitles={allTitles} reloadToken={editorVersion} />
          </Card>

          {modal === 'desafio' && <ChallengeModal subjectId={note.subjectId} topicId={note.topicId} origin="demanda" onClose={() => setModal(null)} />}
          {modal === 'explicar' && (
            <ExplainModal subjectId={note.subjectId} topicId={note.topicId} noteId={note.id} onClose={() => setModal(null)} onInserted={() => setEditorVersion((v) => v + 1)} />
          )}
          <CardsPanel key={`cards-${note.id}`} note={note} subject={subject} topic={topics.find((t) => t.id === note.topicId)} />

          {(backlinks.length > 0 || outgoing.length > 0) && (
            <Card className="mt-4">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
                <Link2 size={16} /> Conexões
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <ConnList title="Esta nota cita" notes={outgoing} subjects={subjects} />
                <ConnList title="Citada por" notes={backlinks} subjects={subjects} />
              </div>
            </Card>
          )}
        </div>
      ) : (
        <Card className="flex flex-col items-center justify-center px-6 py-10 text-center">
          <NotebookScene />
          <h2 className="mt-5 text-xl font-bold">Seu caderno</h2>
          <p className="mt-1 max-w-sm text-sm text-muted">Escolha uma nota à esquerda ou crie uma nova. Use [[Nome]] para conectar notas entre matérias.</p>
          {subjects[0] && (
            <Btn variant="primary" className="mt-5" onClick={() => newNote(subjects[0].id)}>
              <FilePlus2 size={16} /> Nova nota
            </Btn>
          )}
        </Card>
      )}
    </div>
  )
}

function ConnList({ title, notes, subjects }: { title: string; notes: Note[]; subjects: { id: string; color: string; name: string }[] }) {
  return (
    <div>
      <div className="mb-2 text-xs font-bold tracking-wider text-muted uppercase">{title}</div>
      {notes.length === 0 && <p className="text-sm text-muted">—</p>}
      <div className="flex flex-wrap gap-2">
        {notes.map((n) => {
          const s = subjects.find((x) => x.id === n.subjectId)
          return (
            <Link key={n.id} to={`/caderno/${n.id}`} className="rounded-full px-3 py-1 text-xs font-semibold" style={{ background: tint(s?.color ?? '#3e63f2'), color: s?.color }}>
              {n.title}
            </Link>
          )
        })}
      </div>
    </div>
  )
}
