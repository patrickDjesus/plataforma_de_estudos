import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { BookOpen, Check, ChevronDown, EyeOff, Loader2, Lock, NotebookPen, PenLine, X } from 'lucide-react'
import { db } from '../db/db'
import type { Note } from '../db/types'
import { useSubjectMap } from '../db/hooks'
import { rateReview } from '../db/repo'
import { ratingFromScore } from '../lib/challenge'
import { getAI } from '../lib/ai'
import { LONG_WORDS, MIN_WORDS, PEEK_SECONDS, localRecallScore, noteText, recallGap, recallPrompt, recallQueue, wordCount } from '../lib/recall'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { Capybara } from './Capybara'
import { GradeRing } from './CodeLab'
import { SubjectIcon } from './SubjectIcon'
import { Btn, Card } from './ui'

/** Notas do caderno que estão na hora de reescrever de memória. */
export function useRecallQueue() {
  const notes = useLiveQuery(() => db.notes.toArray(), [], [])
  return useMemo(() => recallQueue(notes, Date.now()), [notes])
}

/** Aba "Lembrar": você reescreve uma nota do caderno sem olhar e compara. */
export function NoteRecall() {
  const navigate = useNavigate()
  const notes = useLiveQuery(() => db.notes.toArray(), [], [])
  const subjects = useSubjectMap()
  const queue = useRecallQueue()
  const [openId, setOpenId] = useState<string | null>(null)
  const open = notes.find((n) => n.id === openId)
  const done = useMemo(
    () => notes.filter((n) => n.recalls?.length && !queue.some((q) => q.id === n.id)).sort((a, b) => (b.recalls!.at(-1)!.at ?? 0) - (a.recalls!.at(-1)!.at ?? 0)),
    [notes, queue],
  )
  const written = notes.filter((n) => wordCount(noteText(n.content)) >= MIN_WORDS).length

  if (open)
    return (
      <RecallSession
        key={open.id}
        note={open}
        onExit={() => setOpenId(null)}
        onNext={() => {
          const next = queue.find((n) => n.id !== open.id)
          setOpenId(next?.id ?? null)
        }}
      />
    )

  if (!written)
    return (
      <Card className="flex flex-col items-center py-10 text-center">
        <Capybara pose="estudando" size={120} />
        <p className="mt-2 max-w-sm text-sm text-muted">Escreva umas notas no Caderno e elas aparecem aqui para você reescrever de memória.</p>
        <Btn variant="primary" className="mt-4" onClick={() => navigate('/caderno')}>
          <NotebookPen size={16} /> Ir para o Caderno
        </Btn>
      </Card>
    )

  const row = (n: Note) => {
    const s = subjects.get(n.subjectId)
    const last = n.recalls?.at(-1)
    return (
      <button key={n.id} onClick={() => setOpenId(n.id)} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-[#f4f6fb]">
        <SubjectIcon subject={s} size={34} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{n.title || 'Sem título'}</span>
          <span className="block text-xs text-muted">{s?.name}</span>
        </span>
        {last ? (
          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${last.score >= 8 ? 'bg-emerald-50 text-emerald-700' : last.score >= 5 ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}`}>{String(last.score).replace('.', ',')}</span>
        ) : (
          <span className="rounded-full bg-[#eef2ff] px-2 py-0.5 text-xs font-bold text-brand">nova</span>
        )}
      </button>
    )
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
      <Card className="p-6">
        <div className="mb-4 flex items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-white shadow-[0_10px_20px_-10px_rgba(62,99,242,.8)]" style={{ background: 'linear-gradient(145deg, #7d97ff, #3e63f2)' }}>
            <PenLine size={26} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold">Lembrar do caderno</h2>
            <p className="text-sm text-muted">{queue.length ? `${queue.length} ${queue.length === 1 ? 'nota' : 'notas'} para reescrever sem olhar` : 'Tudo em dia'}</p>
          </div>
        </div>
        {queue.length > 0 ? (
          <>
            <button
              onClick={() => setOpenId(queue[0].id)}
              className="mb-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand py-4 font-display text-lg font-bold text-white shadow-[0_14px_30px_-14px_rgba(62,99,242,0.9)] transition hover:-translate-y-0.5"
            >
              <PenLine size={20} /> Começar
            </button>
            <div className="thin-scroll max-h-[420px] overflow-y-auto">{queue.map(row)}</div>
          </>
        ) : (
          <div className="flex flex-col items-center py-6 text-center">
            <Capybara pose="relaxando" size={110} />
          </div>
        )}
      </Card>
      {done.length > 0 && (
        <Card className="p-5">
          <h3 className="mb-2 text-sm font-bold text-muted">Já lembradas</h3>
          <div className="thin-scroll max-h-[460px] overflow-y-auto">{done.map(row)}</div>
        </Card>
      )}
    </div>
  )
}

type Result = { score: number; lembrou: string[]; esqueceu: string[]; errado: string[]; fala: string }

function RecallSession({ note, onExit, onNext }: { note: Note; onExit: () => void; onNext: () => void }) {
  const subjects = useSubjectMap()
  const s = subjects.get(note.subjectId)
  const text = useMemo(() => noteText(note.content), [note.content])
  const words = wordCount(text)
  const long = words >= LONG_WORDS
  const [stage, setStage] = useState<'inicio' | 'lendo' | 'escrevendo' | 'corrigindo' | 'resultado'>(long ? 'inicio' : 'escrevendo')
  const [left, setLeft] = useState(PEEK_SECONDS)
  const [answer, setAnswer] = useState('')
  const [res, setRes] = useState<Result | null>(null)
  const [showNote, setShowNote] = useState(false)

  // Leitura rápida: no máximo 1 minuto, depois tranca
  useEffect(() => {
    if (stage !== 'lendo') return
    const t = window.setInterval(() => setLeft((v) => v - 1), 1000)
    return () => window.clearInterval(t)
  }, [stage])
  useEffect(() => {
    if (stage === 'lendo' && left <= 0) setStage('escrevendo')
  }, [left, stage])

  const compare = async () => {
    setStage('corrigindo')
    let r: Result | null = null
    try {
      const ai = await getAI()
      if (ai) {
        const o = await ai.json<{ nota?: number; lembrou?: unknown[]; esqueceu?: unknown[]; errado?: unknown[]; fala?: string }>(recallPrompt(note.title, text, answer), { fresh: true })
        const list = (x?: unknown[]) => (Array.isArray(x) ? x.map(String).filter(Boolean).slice(0, 6) : [])
        if (typeof o?.nota === 'number') r = { score: Math.max(0, Math.min(10, Math.round(o.nota * 10) / 10)), lembrou: list(o.lembrou), esqueceu: list(o.esqueceu), errado: list(o.errado), fala: String(o.fala ?? '') }
      }
    } catch {
      /* sem IA: conta pelas palavras */
    }
    if (!r) r = { score: localRecallScore(text, answer), lembrou: [], esqueceu: [], errado: [], fala: 'Comparei pelas palavras-chave da nota (sem a Mendi agora).' }
    setRes(r)
    setStage('resultado')
    await db.notes.update(note.id, { recalls: [...(note.recalls ?? []), { at: Date.now(), score: r.score }].slice(-20) })
    if (note.topicId) await rateReview(note.topicId, ratingFromScore(r.score / 10))
    if (r.score >= 8) {
      playSfx('ok')
      const [x, y] = centerOf(document.getElementById('recall-ring'))
      confetti(x, y, 60, ['#3e63f2', '#ffd34d', '#ffffff', '#2fcf9b'])
    } else if (r.score < 5) playSfx('bad')
  }

  const head = (
    <div className="mb-4 flex items-center gap-3">
      <SubjectIcon subject={s} size={44} />
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold text-muted">{s?.name}</div>
        <h2 className="truncate font-display text-xl font-bold">{note.title || 'Sem título'}</h2>
      </div>
      <button onClick={onExit} className="rounded-xl p-2 text-muted hover:bg-[#f1f3f8] hover:text-ink" aria-label="Sair">
        <X size={18} />
      </button>
    </div>
  )

  if (stage === 'inicio')
    return (
      <Card className="mx-auto max-w-2xl p-6">
        {head}
        <div className="flex flex-col items-center py-4 text-center">
          <Capybara pose="pensando" size={110} />
          <p className="mt-2 font-bold">Nota grande, {words} palavras</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            <Btn variant="primary" onClick={() => setStage('lendo')}>
              <BookOpen size={16} /> Ler por 1 min
            </Btn>
            <Btn onClick={() => setStage('escrevendo')}>
              <EyeOff size={16} /> Escrever direto
            </Btn>
          </div>
        </div>
      </Card>
    )

  if (stage === 'lendo')
    return (
      <Card className="mx-auto max-w-3xl p-6">
        {head}
        <div className="mb-3 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#eef0f4]">
            <div className="h-full rounded-full bg-brand transition-all duration-1000 ease-linear" style={{ width: `${(left / PEEK_SECONDS) * 100}%` }} />
          </div>
          <span className={`font-mono text-sm font-bold ${left <= 10 ? 'text-rose-600' : 'text-ink'}`}>0:{String(Math.max(0, left)).padStart(2, '0')}</span>
          <Btn onClick={() => setStage('escrevendo')}>
            <Lock size={15} /> Já li
          </Btn>
        </div>
        <div className="prose-note thin-scroll max-h-[60vh] overflow-y-auto rounded-2xl bg-[#fafbfd] p-5 select-none" style={{ minHeight: 0 }} dangerouslySetInnerHTML={{ __html: note.content }} />
      </Card>
    )

  if (stage === 'escrevendo' || stage === 'corrigindo')
    return (
      <Card className="mx-auto max-w-3xl p-6">
        {head}
        <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-700">
          <Lock size={15} className="text-brand" /> Escreva tudo que você lembra dessa nota
        </div>
        <textarea
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          onPaste={(e) => e.preventDefault()}
          disabled={stage === 'corrigindo'}
          autoFocus
          rows={12}
          placeholder="Com as suas palavras, em qualquer ordem…"
          className="w-full resize-y rounded-2xl border border-line bg-white p-4 text-[15px] leading-relaxed outline-none focus:border-brand"
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-xs text-muted">{wordCount(answer)} palavras</span>
          <Btn variant="primary" onClick={compare} disabled={stage === 'corrigindo' || wordCount(answer) < 3}>
            {stage === 'corrigindo' ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} {stage === 'corrigindo' ? 'Comparando…' : 'Comparar com a nota'}
          </Btn>
        </div>
      </Card>
    )

  const r = res!
  const block = (title: string, items: string[], color: string) =>
    items.length > 0 && (
      <div>
        <div className="mb-1 text-xs font-bold tracking-wider uppercase" style={{ color }}>
          {title}
        </div>
        <ul className="space-y-1">
          {items.map((x, i) => (
            <li key={i} className="flex gap-2 text-sm text-slate-700">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} />
              {x}
            </li>
          ))}
        </ul>
      </div>
    )
  return (
    <Card className="mx-auto max-w-3xl p-6">
      {head}
      <div className="flex flex-wrap items-center gap-5">
        <span id="recall-ring">
          <GradeRing grade={Math.round(r.score)} size={92} />
        </span>
        <div className="min-w-0 flex-1">
          <div className={`font-display text-xl font-bold ${r.score >= 8 ? 'text-emerald-700' : r.score >= 5 ? 'text-amber-700' : 'text-rose-600'}`}>{r.score >= 8 ? 'Lembrou bem' : r.score >= 5 ? 'Lembrou metade' : 'Esqueceu muito'}</div>
          {r.fala && <p className="mt-0.5 text-sm text-slate-700">{r.fala}</p>}
          <span className="mt-1.5 inline-flex rounded-full bg-[#eef1f6] px-2.5 py-0.5 text-xs font-bold text-slate-600">{recallGap(r.score) === 1 ? 'Volta amanhã' : `Volta em ${recallGap(r.score)} dias`}</span>
        </div>
      </div>
      <div className="mt-5 space-y-4">
        {block('Esqueceu', r.esqueceu, '#e11d48')}
        {block('Escreveu errado', r.errado, '#d97706')}
        {block('Lembrou', r.lembrou, '#059669')}
      </div>
      <button onClick={() => setShowNote((v) => !v)} className="mt-5 flex items-center gap-1.5 text-sm font-bold text-brand">
        <ChevronDown size={16} className={`transition ${showNote ? 'rotate-180' : ''}`} /> {showNote ? 'Esconder a nota' : 'Ver a nota'}
      </button>
      {showNote && <div className="prose-note mt-2 rounded-2xl bg-[#fafbfd] p-5" style={{ minHeight: 0 }} dangerouslySetInnerHTML={{ __html: note.content }} />}
      <div className="mt-5 flex flex-wrap gap-2.5">
        <Btn variant="primary" onClick={onNext}>
          <PenLine size={16} /> Próxima nota
        </Btn>
        <Btn onClick={onExit}>Voltar</Btn>
      </div>
    </Card>
  )
}
