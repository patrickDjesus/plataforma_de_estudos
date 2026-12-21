import { useEffect, useMemo, useRef, useState } from 'react'
import { useActivityClock } from '../db/activity'
import { useSearchParams } from 'react-router-dom'
import { BookmarkPlus, Check, Loader2, MessageCircleQuestion, Send, Trash2 } from 'lucide-react'
import { db } from '../db/db'
import { useSettings, useSubjects, useTopics } from '../db/hooks'
import { createNote, updateNote } from '../db/repo'
import { AIError, getAI, noteText } from '../lib/ai'
import { markdownToHtml } from '../lib/markdown'
import { Capybara } from '../components/Capybara'
import { MathText } from '../components/MathText'
import { MicButton } from '../components/Voice'
import { PageHeader, inputCls } from '../components/ui'

type Msg = { role: 'user' | 'capi'; text: string; subjectId?: string; topicId?: string; saved?: boolean }
const KEY = 'mendonca-duvida'

const load = (): Msg[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}

/** Instruções da Mendi para dúvidas de qualquer matéria. */
function doubtPrompt(o: { subject?: string; topic?: string; exam?: string; note?: string; history: Msg[]; question: string }) {
  const hist = o.history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Aluno' : 'Mendi'}: ${m.text}`)
    .join('\n\n')
  return `Você é a Mendi, tutora de um estudante brasileiro${o.exam ? ` que se prepara para ${o.exam}` : ''}.
${o.subject ? `Matéria: ${o.subject}${o.topic ? ` · Tópico: ${o.topic}` : ''}.` : 'A dúvida pode ser de qualquer matéria.'}
${o.note ? `Anotação do aluno sobre esse tópico (use como contexto, corrija se tiver erro):\n"""${o.note}"""\n` : ''}
Regras:
- Responda em português do Brasil, direto e claro. Comece pela resposta, depois explique.
- Conta ou demonstração: passo a passo numerado, curto.
- Matemática em LaTeX entre $...$ (nunca $$).
- Sem markdown de título ou negrito (nada de # ou **). Listas com "1." ou "-" podem.
- Se a pergunta estiver vaga, responda o mais provável e diga o que faltou.
- Termine com UMA pergunta curta para ele checar se entendeu.
${hist ? `\nConversa até agora:\n${hist}\n` : ''}
Pergunta do aluno: ${o.question}`
}

/** Tirar dúvida de qualquer matéria com a Mendi. */
export function DuvidaPage() {
  const subjects = useSubjects()
  const topics = useTopics()
  const settings = useSettings()
  const [params] = useSearchParams()
  const [subjectId, setSubjectId] = useState(params.get('materia') ?? '')
  const [topicId, setTopicId] = useState(params.get('topico') ?? '')
  const [msgs, setMsgs] = useState<Msg[]>(load)
  const [q, setQ] = useState('')
  const [partial, setPartial] = useState('')
  const [busy, setBusy] = useState(false)
  const [live, setLive] = useState('')
  const end = useRef<HTMLDivElement>(null)
  // Programação e Banco aparecem mesmo sem matéria cadastrada (antes não dava para perguntar de código aqui)
  const area = subjectId === '@codigo' ? 'codigo' : subjectId === '@banco' ? 'banco' : null
  const realId = area === 'codigo' ? settings.codeSubjectId || '' : area === 'banco' ? settings.sqlSubjectId || '' : subjectId
  const subjectTopics = useMemo(() => topics.filter((t) => t.subjectId === realId), [topics, realId])
  const subject = subjects.find((s) => s.id === realId)
  const askName = area === 'codigo' ? 'Programação (Python e JavaScript)' : area === 'banco' ? 'Banco de dados (SQL)' : subject?.name
  const [savePick, setSavePick] = useState<number | null>(null)
  // tempo tirando dúvida conta (com ou sem matéria), com o mesmo detector "está aí?"
  useActivityClock('duvida', realId || undefined, msgs.length > 0 || busy)
  const topic = topics.find((t) => t.id === topicId)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(msgs.slice(-40)))
    } catch {
      /* ok */
    }
  }, [msgs])
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [msgs, live])

  const ask = async (text: string) => {
    const t = text.trim()
    if (!t || busy) return
    const history = msgs
    setMsgs([...history, { role: 'user', text: t, subjectId: realId || undefined, topicId: topicId || undefined }])
    setQ('')
    setBusy(true)
    setLive('')
    try {
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'A IA só funciona com o Mendonça aberto pelo claude.ai.')
      const note = topicId ? await db.notes.filter((n) => n.topicId === topicId).first() : undefined
      const out = await ai.text(doubtPrompt({ subject: askName, topic: topic?.name, exam: settings.targetExam, note: note?.content ? noteText(note.content, 2500) : undefined, history, question: t }), { fresh: true, onText: setLive })
      setMsgs((m) => [...m, { role: 'capi', text: out.trim(), subjectId: realId || undefined, topicId: topicId || undefined }])
    } catch (e) {
      setMsgs((m) => [...m, { role: 'capi', text: e instanceof AIError ? e.message : 'Ops, não consegui responder agora. Tenta de novo?' }])
    } finally {
      setBusy(false)
      setLive('')
    }
  }

  /** Guarda pergunta e resposta na nota do tópico (ou numa nota de dúvidas da matéria). */
  const saveToNote = async (i: number, pickedSubject?: string) => {
    const a = pickedSubject ? { ...msgs[i], subjectId: pickedSubject, topicId: undefined } : msgs[i]
    const question = [...msgs.slice(0, i)].reverse().find((m) => m.role === 'user')
    if (!a.subjectId) return
    setSavePick(null)
    let note = a.topicId ? await db.notes.filter((n) => n.topicId === a.topicId).first() : await db.notes.filter((n) => n.subjectId === a.subjectId && !n.topicId && n.title === 'Dúvidas').first()
    if (!note) {
      const title = a.topicId ? (topics.find((t) => t.id === a.topicId)?.name ?? 'Dúvidas') : 'Dúvidas'
      const id = await createNote(a.subjectId, a.topicId, title)
      note = await db.notes.get(id)
    }
    if (!note) return
    const block = `<h3>Dúvida: ${(question?.text ?? '').replace(/</g, '&lt;')}</h3>${markdownToHtml(a.text)}`
    await updateNote(note.id, { content: `${note.content || ''}${block}` })
    setMsgs((m) => m.map((x, k) => (k === i ? { ...x, subjectId: a.subjectId, saved: true } : x)))
  }

  const nameOf = (m: Msg) => [subjects.find((s) => s.id === m.subjectId)?.name, topics.find((t) => t.id === m.topicId)?.name].filter(Boolean).join(' · ')

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader icon={<MessageCircleQuestion size={24} />} title="Tirar dúvida" subtitle="Pergunte sobre qualquer matéria." />
      <div className="flex flex-col rounded-[22px] border border-line bg-white p-4 sm:p-5">
        <div className="mb-3 grid gap-2 sm:grid-cols-2">
          <select
            aria-label="Matéria"
            className={inputCls}
            value={subjectId}
            onChange={(e) => {
              setSubjectId(e.target.value)
              setTopicId('')
            }}
          >
            <option value="">Qualquer matéria</option>
            {!settings.codeSubjectId && <option value="@codigo">Programação</option>}
            {!settings.sqlSubjectId && <option value="@banco">Banco de dados (SQL)</option>}
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select aria-label="Tópico" className={inputCls} value={topicId} onChange={(e) => setTopicId(e.target.value)} disabled={!realId}>
            <option value="">{realId ? 'Tópico (opcional)' : area ? 'Sem tópicos' : 'Escolha a matéria'}</option>
            {subjectTopics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div className="thin-scroll min-h-[320px] flex-1 space-y-4 overflow-y-auto px-1 pb-4" style={{ maxHeight: 'max(480px, calc(100vh - 380px))' }}>
          {msgs.length === 0 && !busy && (
            <div className="flex flex-col items-center py-10 text-center">
              <Capybara pose="estudando" size={104} />
              <p className="mt-2 font-display text-lg font-bold">Qual é a dúvida?</p>
              <p className="text-sm text-muted">Escolha a matéria para a Mendi usar a sua nota como contexto.</p>
            </div>
          )}
          {msgs.map((m, i) =>
            m.role === 'user' ? (
              <div key={i} className="flex justify-end">
                <div className="max-w-[80%] rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-sm whitespace-pre-wrap text-white">{m.text}</div>
              </div>
            ) : (
              <div key={i} className="flex items-start gap-2">
                <Capybara pose="estudando" size={38} alive={false} />
                <div className="max-w-[85%] min-w-0">
                  <div className="rounded-2xl rounded-tl-md bg-[#f6f7f9] px-4 py-3">
                    <MathText text={m.text} className="text-sm leading-relaxed whitespace-pre-wrap" />
                  </div>
                  {!m.subjectId && i > 0 && subjects.length > 0 && (
                    <div className="mt-1 flex flex-wrap items-center gap-2 pl-1 text-[11px] text-muted">
                      {savePick === i ? (
                        <select autoFocus aria-label="Salvar em qual matéria" className="rounded-lg border border-line bg-white px-2 py-1 text-[11px] font-semibold" defaultValue="" onChange={(e) => e.target.value && void saveToNote(i, e.target.value)} onBlur={() => setSavePick(null)}>
                          <option value="">Salvar em qual matéria?</option>
                          {subjects.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <button onClick={() => setSavePick(i)} className="inline-flex items-center gap-1 font-bold text-brand hover:underline">
                          <BookmarkPlus size={12} /> Salvar na nota
                        </button>
                      )}
                    </div>
                  )}
                  {m.subjectId && (
                    <div className="mt-1 flex items-center gap-2 pl-1 text-[11px] text-muted">
                      <span className="truncate">{nameOf(m)}</span>
                      {m.saved ? (
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-600">
                          <Check size={12} /> Salvo na nota
                        </span>
                      ) : (
                        <button onClick={() => void saveToNote(i)} className="inline-flex items-center gap-1 font-bold text-brand hover:underline">
                          <BookmarkPlus size={12} /> Salvar na nota
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ),
          )}
          {busy && (
            <div className="flex items-start gap-2">
              <Capybara pose="pensando" size={38} alive={false} />
              <div className="max-w-[85%] min-w-0 rounded-2xl rounded-tl-md bg-[#f6f7f9] px-4 py-3">{live ? <MathText text={live} className="text-sm leading-relaxed whitespace-pre-wrap" /> : <Loader2 size={16} className="animate-spin text-muted" />}</div>
            </div>
          )}
          <div ref={end} />
        </div>
        {partial && <p className="mb-1 px-2 text-xs text-muted italic">{partial}…</p>}
        <div className="flex items-end gap-2 rounded-2xl border border-line bg-[#f7f8fb] p-2">
          {msgs.length > 0 && (
            <button onClick={() => setMsgs([])} className="rounded-xl p-2.5 text-muted hover:bg-white hover:text-ink" title="Limpar conversa" aria-label="Limpar conversa">
              <Trash2 size={17} />
            </button>
          )}
          <textarea
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                void ask(q)
              }
            }}
            rows={Math.min(6, Math.max(1, q.split('\n').length))}
            placeholder="Escreva ou fale sua dúvida…"
            className="thin-scroll max-h-40 flex-1 resize-none rounded-xl bg-transparent px-2 py-2.5 text-sm outline-none"
          />
          <MicButton onPartial={setPartial} onFinal={(t) => setQ((cur) => cur + (cur && !/\s$/.test(cur) ? ' ' : '') + t)} />
          <button onClick={() => void ask(q)} disabled={busy || !q.trim()} className="act-btn grid h-11 w-11 place-items-center rounded-xl bg-brand text-white disabled:opacity-50" aria-label="Enviar">
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  )
}
