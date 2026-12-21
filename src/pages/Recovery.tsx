import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BookX, Layers3, Mic, PenLine, RotateCcw, Sparkles, Swords } from 'lucide-react'
import { db } from '../db/db'
import { useActivityClock } from '../db/activity'
import { useSubjectMap, useTopics } from '../db/hooks'
import { rateCard, rateReview } from '../db/repo'
import { ratingFromScore } from '../lib/challenge'
import { ChallengeModal } from '../components/ChallengeModal'
import { ReviewTodayButton } from './ReviewToday'
import type { Flashcard, ReviewRating } from '../db/types'
import type { RecentItem } from '../lib/recent'
import { RATING_LABEL, backIn, scheduleNext } from '../lib/review'
import { tint } from '../lib/colors'
import { daysUntil, toISODate } from '../lib/dates'
import { Capybara } from '../components/Capybara'
import { MathText } from '../components/MathText'
import { SubjectIcon } from '../components/SubjectIcon'
import { Btn, Card, Tabs } from '../components/ui'
import { ErrorsPage } from './Errors'
import { NoteRecall, useRecallQueue } from '../components/NoteRecall'
import { ExplainMendi } from '../components/ExplainMendi'
import { useMemory } from '../db/mastery'
import { agoLabel, memoryColor } from '../lib/memory'
import { SceneBanner, recoveryScene } from '../components/Scenes'
import { FxText, Fx } from '../components/Fx'
import { RecentCard, RecentSession, useRecentQueue } from '../components/RecentReview'

type RecTab = 'hoje' | 'lembrar' | 'explicar' | 'erros' | 'cartoes'

/** Recuperação: revisões de hoje, o que está esquecendo, caderno de erros e cartões. */
export function RecoveryPage() {
  const navigate = useNavigate()
  useActivityClock('recuperacao')
  const today = toISODate(new Date())
  const cards = useLiveQuery(() => db.cards.toArray(), [], [])
  const subjects = useSubjectMap()
  const [filter, setFilter] = useState<string | null>(null)
  const [session, setSession] = useState<Flashcard[] | null>(null)
  const [params] = useSearchParams()
  const [tab, setTab] = useState<RecTab>(() => {
    const a = params.get('aba')
    return a === 'erros' || a === 'cartoes' || a === 'lembrar' || a === 'explicar' ? a : 'hoje'
  })
  const aba = params.get('aba')
  useEffect(() => {
    if (aba === 'erros' || aba === 'cartoes' || aba === 'lembrar' || aba === 'explicar' || aba === 'hoje') setTab(aba)
  }, [aba])
  const recall = useRecallQueue()
  const recent = useRecentQueue().queue.length
  const [recentRun, setRecentRun] = useState<RecentItem[] | null>(null)
  const errorsDue = useLiveQuery(() => db.errors.filter((e) => !e.resolved && e.due <= today).count(), [today], 0)
  const [modal, setModal] = useState<{ subjectId: string; topicId?: string; origin: 'revisao' | 'demanda' } | null>(null)

  const due = useMemo(() => cards.filter((c) => c.due <= today).sort((a, b) => a.due.localeCompare(b.due) || a.createdAt - b.createdAt), [cards, today])
  const bySubject = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of due) m.set(c.subjectId, (m.get(c.subjectId) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [due])
  const filtered = filter ? due.filter((c) => c.subjectId === filter) : due

  if (session) return <StudySession cards={session} onExit={() => setSession(null)} />
  if (recentRun) return <RecentSession items={recentRun} onExit={() => setRecentRun(null)} />

  const flash = (
    <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Layers3 size={20} /> Flashcards de hoje
            </h2>
            <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-bold text-brand">{due.length} para revisar</span>
          </div>
          {cards.length === 0 ? (
            <div className="flex flex-col items-center py-6 text-center">
              <Capybara pose="estudando" size={120} />
              <p className="mt-2 max-w-sm text-sm text-muted">Você ainda não tem flashcards. Abra uma nota no Caderno e peça para a Mendi criar os cartões a partir dela.</p>
              <Btn variant="primary" className="mt-4" onClick={() => navigate('/caderno')}>
                <Sparkles size={16} /> Ir para o Caderno
              </Btn>
            </div>
          ) : due.length === 0 ? (
            <div className="flex flex-col items-center py-6 text-center">
              <Capybara pose="relaxando" size={120} />
              <p className="mt-2 text-sm font-semibold text-emerald-700">Nenhum cartão para hoje. Memória em dia! <Fx name="sparkle" /></p>
            </div>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap gap-2">
                <button onClick={() => setFilter(null)} className={`rounded-full px-3 py-1 text-xs font-semibold ${filter ? 'bg-[#f1f2f5] text-slate-600' : 'bg-ink text-white'}`}>
                  Todas ({due.length})
                </button>
                {bySubject.map(([id, n]) => {
                  const s = subjects.get(id)
                  const on = filter === id
                  return (
                    <button key={id} onClick={() => setFilter(on ? null : id)} className="rounded-full border px-3 py-1 text-xs font-semibold" style={on ? { background: s?.color, borderColor: s?.color, color: '#fff' } : { borderColor: tint(s?.color ?? '#999', 0.4), color: s?.color }}>
                      {s?.name} ({n})
                    </button>
                  )
                })}
              </div>
              <button
                onClick={() => setSession(filtered.slice(0, 30))}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand py-4 font-display text-lg font-bold text-white shadow-[0_14px_30px_-14px_rgba(62,99,242,0.9)] transition hover:-translate-y-0.5"
              >
                <RotateCcw size={20} /> Revisar {Math.min(filtered.length, 30)} cartões
              </button>
              {filtered.length > 30 && <p className="mt-2 text-center text-xs text-muted">Sessões de até 30 cartões. Os outros ficam para a próxima rodada.</p>}
            </>
          )}
    </Card>
  )

  return (
    <>
      <SceneBanner title="Revisar" subtitle="Lembrar sem olhar é o que fixa. Aqui fica tudo que pede revisão." from="#3e63f2" to="#7d97ff" pose="pensando" scene={recoveryScene} />
      <div className="mb-5">
        <Tabs<RecTab>
          value={tab}
          onChange={setTab}
          items={[
            { id: 'hoje', label: recent ? `Hoje · ${recent}` : 'Hoje', icon: <RotateCcw size={15} /> },
            { id: 'lembrar', label: recall.length ? `Lembrar · ${recall.length}` : 'Lembrar', icon: <PenLine size={15} /> },
            { id: 'explicar', label: 'Explicar', icon: <Mic size={15} /> },
            { id: 'erros', label: errorsDue ? `Erros · ${errorsDue}` : 'Erros', icon: <BookX size={15} /> },
            { id: 'cartoes', label: due.length ? `Cartões · ${due.length}` : 'Cartões', icon: <Layers3 size={15} /> },
          ]}
        />
      </div>
      <div key={tab} className="page-in">
        {tab === 'hoje' && <div className="mb-5"><RecentCard onStart={setRecentRun} /></div>}
        {tab === 'hoje' && (
          <div className="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
            <div className="space-y-5">
              <ReviewTodayButton />
              <ReviewsToday onChallenge={(subjectId, topicId) => setModal({ subjectId, topicId, origin: 'revisao' })} />
            </div>
            <div className="space-y-5">
              {recall.length > 0 && (
                <button onClick={() => setTab('lembrar')} className="flex w-full items-center gap-3 rounded-[22px] border border-line bg-white p-5 text-left transition hover:-translate-y-0.5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white" style={{ background: 'linear-gradient(145deg, #7d97ff, #3e63f2)' }}>
                    <PenLine size={20} />
                  </span>
                  <span className="flex-1 font-bold">
                    {recall.length} {recall.length === 1 ? 'nota' : 'notas'} do caderno para lembrar
                  </span>
                </button>
              )}
              <Forgetting onChallenge={(subjectId, topicId) => setModal({ subjectId, topicId, origin: 'demanda' })} />
              <ErrorsCard onOpen={() => setTab('erros')} />
              {due.length > 0 && (
                <button onClick={() => setTab('cartoes')} className="flex w-full items-center gap-3 rounded-[22px] border border-line bg-white p-5 text-left transition hover:-translate-y-0.5">
                  <Layers3 size={22} className="text-brand" />
                  <span className="flex-1 font-bold">{due.length} flashcards para hoje</span>
                </button>
              )}
            </div>
          </div>
        )}
        {tab === 'lembrar' && <NoteRecall />}
        {tab === 'explicar' && <ExplainMendi />}
        {tab === 'erros' && <ErrorsPage embedded />}
        {tab === 'cartoes' && (
          <div className="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
            {flash}
            <CardsBySubject cards={cards} />
          </div>
        )}
      </div>
      {modal && (
        <ChallengeModal
          subjectId={modal.subjectId}
          topicId={modal.topicId}
          origin={modal.origin}
          onClose={() => setModal(null)}
          onFinish={(c) => {
            if (modal.origin === 'revisao' && modal.topicId) rateReview(modal.topicId, ratingFromScore(c.score))
          }}
        />
      )}
    </>
  )
}

/** Uma rodada de cartões: frente → mostrar resposta → como foi. */
export function StudySession({ cards, onExit }: { cards: Flashcard[]; onExit: () => void }) {
  const subjects = useSubjectMap()
  const topics = useTopics()
  const [i, setI] = useState(0)
  const [show, setShow] = useState(false)
  const [tally, setTally] = useState<Record<ReviewRating, number>>({ dificil: 0, ok: 0, facil: 0 })
  const card = cards[i]

  if (!card)
    return (
      <Card className="mx-auto mt-6 flex max-w-lg flex-col items-center p-8 text-center">
        <Capybara pose="comemorando" size={140} />
        <h2 className="mt-2 text-2xl font-bold">Rodada concluída!</h2>
        <p className="mt-1 text-sm text-muted">{cards.length} cartões revisados</p>
        <div className="mt-4 flex gap-3">
          {(['dificil', 'ok', 'facil'] as ReviewRating[]).map((r) => (
            <div key={r} className="rounded-2xl bg-[#f6f7f9] px-4 py-2 text-center">
              <div className="text-xl"><FxText text={RATING_LABEL[r].emoji} /></div>
              <div className="font-display text-lg font-bold">{tally[r]}</div>
              <div className="text-[11px] text-muted">{RATING_LABEL[r].label}</div>
            </div>
          ))}
        </div>
        <Btn variant="primary" className="mt-6" onClick={onExit}>
          Voltar
        </Btn>
      </Card>
    )

  const s = subjects.get(card.subjectId)
  const t = topics.find((x) => x.id === card.topicId)
  const rate = async (r: ReviewRating) => {
    await rateCard(card.id, r)
    setTally({ ...tally, [r]: tally[r] + 1 })
    setShow(false)
    setI(i + 1)
  }

  return (
    <div className="mx-auto mt-2 max-w-2xl">
      <div className="mb-4 flex items-center justify-between">
        <button onClick={onExit} className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-white">
          ← Sair
        </button>
        <span className="text-sm font-semibold text-muted tabular-nums">
          {i + 1} / {cards.length}
        </span>
      </div>
      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-[#e6e8ee]">
        <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(i / cards.length) * 100}%` }} />
      </div>
      <div key={card.id} className="capi-pop overflow-hidden rounded-[28px] border border-line bg-white shadow-[0_24px_50px_-28px_rgba(16,24,40,0.4)]">
        <div className="flex items-center gap-2 px-6 py-3 text-xs font-semibold" style={{ background: tint(s?.color ?? '#3e63f2', 0.1), color: s?.color }}>
          <SubjectIcon subject={s} size={22} /> {s?.name}
          {t ? ` · ${t.name}` : ''}
        </div>
        <div className="flex min-h-[160px] items-center justify-center px-6 py-8 text-center sm:px-8">
          <MathText text={card.front} className="font-display text-xl leading-snug font-bold whitespace-pre-wrap sm:text-2xl" />
        </div>
        {show ? (
          <div className="border-t border-dashed border-line bg-[#fafbfc] px-6 py-6 text-center sm:px-8">
            <MathText text={card.back} className="text-base leading-relaxed whitespace-pre-wrap sm:text-lg" />
          </div>
        ) : (
          <div className="border-t border-line p-4">
            <button onClick={() => setShow(true)} className="w-full rounded-2xl bg-ink py-3.5 font-bold text-white hover:bg-black">
              Mostrar resposta
            </button>
            <p className="mt-2 text-center text-xs text-muted">Tente responder de cabeça antes de virar.</p>
          </div>
        )}
      </div>
      {show && (
        <div className="mt-4 grid grid-cols-3 gap-3">
          {(['dificil', 'ok', 'facil'] as ReviewRating[]).map((r) => (
            <button
              key={r}
              onClick={() => rate(r)}
              className={`rounded-2xl border py-3 text-center transition hover:-translate-y-0.5 ${r === 'ok' ? 'border-brand/30 bg-brand-soft text-brand' : 'border-line bg-white'}`}
            >
              <div className="text-2xl"><FxText text={RATING_LABEL[r].emoji} /></div>
              <div className="text-sm font-bold">{RATING_LABEL[r].label}</div>
              <div className="text-[11px] font-semibold text-muted tabular-nums">{backIn(scheduleNext(card.history, r, toISODate(new Date())))}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Revisões espaçadas de tópicos que venceram: por desafio (recomendado) ou avaliação manual. */
function ReviewsToday({ onChallenge }: { onChallenge: (subjectId: string, topicId: string) => void }) {
  const today = toISODate(new Date())
  const reviews = useLiveQuery(() => db.reviews.where('due').belowOrEqual(today).toArray(), [today], [])
  const subjects = useSubjectMap()
  const topics = useTopics()
  return (
    <Card className="p-6">
      <div className="mb-1 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <RotateCcw size={20} /> Revisões de tópicos
        </h2>
        <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-bold text-brand">{reviews.length} para hoje</span>
      </div>
      <p className="mb-4 text-xs text-muted">O desafio testa sua memória e a nota define a próxima revisão. Sem tempo? Avalie direto.</p>
      {reviews.length === 0 && <p className="rounded-2xl bg-[#f6f7f9] px-4 py-3 text-sm text-muted">Nenhuma revisão de tópico vencendo hoje.</p>}
      <div className="divide-y divide-line">
        {reviews.map((r) => {
          const s = subjects.get(r.subjectId)
          const t = topics.find((x) => x.id === r.topicId)
          const late = -daysUntil(r.due)
          return (
            <div key={r.topicId} className="flex flex-wrap items-center gap-3 py-2.5">
              <SubjectIcon subject={s} size={38} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{t?.name ?? 'Tópico'}</div>
                <div className={`text-xs ${late > 0 ? 'font-semibold text-rose-600' : 'text-muted'}`}>
                  {s?.name} · {late > 0 ? `atrasada ${late}d` : 'vence hoje'}
                </div>
              </div>
              <button onClick={() => onChallenge(r.subjectId, r.topicId)} className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white" style={{ background: s?.color ?? '#3e63f2' }}>
                <Swords size={14} /> Desafio
              </button>
              <div className="flex gap-1">
                {(['dificil', 'ok', 'facil'] as ReviewRating[]).map((k) => (
                  <button key={k} onClick={() => rateReview(r.topicId, k)} className="rounded-lg bg-[#f1f2f5] px-2 py-1.5 text-xs" title={RATING_LABEL[k].label}>
                    <FxText text={RATING_LABEL[k].emoji} />
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}

function ErrorsCard({ onOpen }: { onOpen: () => void }) {
  const today = toISODate(new Date())
  const due = useLiveQuery(() => db.errors.filter((e) => !e.resolved && e.due <= today).count(), [today], 0)
  const open = useLiveQuery(() => db.errors.filter((e) => !e.resolved).count(), [], 0)
  return (
    <button onClick={onOpen} className="flex w-full items-center gap-4 rounded-[22px] border border-line bg-white p-5 text-left shadow-[0_8px_24px_-12px_rgba(16,24,40,0.08)] transition hover:-translate-y-0.5">
      <span className="subject-icon h-12 w-12 shrink-0 rounded-[14px] text-xl" style={{ background: 'linear-gradient(145deg,#ef4444,#b91c1c)' }}>
        <span className="relative z-10"><Fx name="book" size={26} /></span>
      </span>
      <div className="min-w-0 flex-1">
        <div className="font-display text-lg font-bold">Caderno de erros</div>
        <div className="text-xs text-muted">{open ? `${open} em aberto · revisa até acertar 2× seguidas` : 'Seus erros aparecem aqui para revisar'}</div>
      </div>
      {due > 0 && <span className="rounded-full bg-rose-500 px-2.5 py-1 text-xs font-bold text-white">{due} hoje</span>}
    </button>
  )
}

/** Cartões por matéria: quantos já estão firmes. */
function CardsBySubject({ cards }: { cards: Flashcard[] }) {
  const subjects = useSubjectMap()
  return (
    <Card className="p-6">
      <h2 className="mb-3 text-lg font-bold">Seus cartões por matéria</h2>
      {cards.length === 0 && <p className="text-sm text-muted">Nada por aqui ainda.</p>}
      <div className="space-y-2">
        {[...new Set(cards.map((c) => c.subjectId))].map((id) => {
          const s = subjects.get(id)
          const all = cards.filter((c) => c.subjectId === id)
          const learned = all.filter((c) => c.intervalDays >= 7).length
          return (
            <div key={id} className="flex items-center gap-3 rounded-xl px-2 py-1.5">
              <SubjectIcon subject={s} size={34} />
              <div className="min-w-0 flex-1">
                <div className="flex justify-between text-sm">
                  <span className="truncate font-semibold">{s?.name ?? 'Matéria'}</span>
                  <span className="text-muted tabular-nums">
                    {learned}/{all.length} firmes
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full" style={{ background: tint(s?.color ?? '#999', 0.12) }}>
                  <div className="h-full rounded-full" style={{ width: `${(learned / all.length) * 100}%`, background: s?.color }} />
                </div>
              </div>
            </div>
          )
        })}
      </div>
      {cards.length > 0 && <p className="mt-3 text-xs text-muted">"Firme" = cartão com intervalo de 7 dias ou mais.</p>}
    </Card>
  )
}

/** O que está esquecendo: tópicos estudados que ficaram vermelhos no mapa (memória baixa). */
function Forgetting({ onChallenge }: { onChallenge: (subjectId: string, topicId: string) => void }) {
  const memory = useMemory()
  const topics = useTopics()
  const subjects = useSubjectMap()
  const list = topics
    .map((t) => ({ t, m: memory.get(t.id) }))
    .filter((x): x is { t: (typeof topics)[number]; m: NonNullable<typeof x.m> } => !!x.m && x.m.value < 0.4)
    .sort((a, b) => a.m.value - b.m.value)
    .slice(0, 6)
  return (
    <Card className="p-6">
      <h2 className="mb-1 flex items-center gap-2 text-lg font-bold">
        <span className="h-3 w-3 rounded-full" style={{ background: memoryColor(0.1) }} /> Esquecendo
      </h2>
      <p className="mb-3 text-xs text-muted">Tópicos que você estudou e estão ficando vermelhos no mapa.</p>
      {list.length === 0 ? (
        <p className="rounded-2xl bg-[#f6f7f9] px-4 py-3 text-sm text-muted">Nada esquecendo por enquanto.</p>
      ) : (
        <div className="divide-y divide-line">
          {list.map(({ t, m }) => {
            const s = subjects.get(t.subjectId)
            return (
              <div key={t.id} className="flex items-center gap-3 py-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: memoryColor(m.value) }} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold">{t.name}</div>
                  <div className="text-xs text-muted">
                    {s?.name} · {agoLabel(m.last)}
                  </div>
                </div>
                <button onClick={() => onChallenge(t.subjectId, t.id)} className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white" style={{ background: s?.color ?? '#3e63f2' }}>
                  <Swords size={13} /> Revisar
                </button>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}
