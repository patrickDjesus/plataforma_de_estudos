import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { RankMoldura, TitleBadge } from '../components/CosmeticArt'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Crown, Gem, Layers, Settings, ArrowRight, BarChart3, BookOpen, RotateCcw, CalendarCheck2, Check, ChevronRight, Clock3, Flame, Globe2, History, Play, Target, Trophy, Zap } from 'lucide-react'
import { useRecentQueue } from '../components/RecentReview'
import { db } from '../db/db'
import { noteText } from '../lib/ai'
import { AREAS, useSessions, useSettings, useSubjectMap, useTimer, useTopics, useWeekBlocks } from '../db/hooks'
import { blockWhen } from '../lib/blockTime'
import { GRACE_MS, blockEndMs, currentWeekId, isPending, markBlockMissed, rateReview, setBlockDone } from '../db/repo'
import { RATING_LABEL, backIn, reviewGap } from '../lib/review'
import type { ReviewRating, Subject } from '../db/types'
import type { Block } from '../db/types'
import { AREA_COLOR, tint } from '../lib/colors'
import { DAY_SHORT, addDays, daysUntil, fmtDuration, fmtTime, minutesNow, toISODate, weekDates } from '../lib/dates'
import { SubjectIcon } from '../components/SubjectIcon'
import { Capybara } from '../components/Capybara'
import { AchievementsSection } from '../components/Achievements'
import { DuelCard } from '../components/Duel'
import { SundayBossCard } from '../components/SundayBoss'
import { MaestriaSection } from '../components/Maestria'
import { QuestionsSummary } from '../components/QuestionStats'
import { ReviewTodayButton } from './ReviewToday'
import { useIsPhone } from '../lib/phone'
import { RankEmblem, RankFrame, RankLine, RankSection, setRankPreview, useRankPreview, useRankWatcher, withPreview } from '../components/Rank'
import { loadRank } from '../db/rank'
import { ChallengeModal } from '../components/ChallengeModal'
import { useMastery } from '../db/mastery'
import { masteryColor, masteryLabel } from '../lib/mastery'
import { ratingFromScore } from '../lib/challenge'
import { Card, Tabs } from '../components/ui'
import { StreakIcon, StudyDaysIcon } from '../components/StatIcons'
import { FxText, Fx } from '../components/Fx'
import { DailyDuty } from '../components/DailyDuty'
import { useDutyDays, useStreakFolgas } from '../db/daily'
import { dutyStreak } from '../lib/dailyDuty'

type Section = 'geral' | 'resultados' | 'metas' | 'conquistas' | 'rank' | 'maestria'
const SECTIONS: Section[] = ['geral', 'resultados', 'metas', 'conquistas', 'rank', 'maestria']
type Scope = 'hoje' | 'semana'

export function HomePage() {
  const navigate = useNavigate()
  const weekId = currentWeekId()
  const blocks = useWeekBlocks(weekId)
  const subjects = useSubjectMap()
  const topics = useTopics()
  const sessions = useSessions()
  const settings = useSettings()
  const timer = useTimer()
  const doneBlocksAll = useLiveQuery(() => db.blocks.filter((b) => b.done).toArray(), [], [])
  const reviews = useLiveQuery(() => db.reviews.toArray(), [], [])
  const [params] = useSearchParams()
  const [section, setSection] = useState<Section>(() => {
    const p = params.get('secao') as Section | null
    return p && SECTIONS.includes(p) ? p : 'geral'
  })
  const secao = params.get('secao') as Section | null
  useEffect(() => {
    if (secao && SECTIONS.includes(secao)) setSection(secao)
  }, [secao])
  const phone = useIsPhone()
  const [scope, setScope] = useState<Scope>('hoje')
  const rankState = useLiveQuery(() => loadRank(), [])
  useRankWatcher(rankState ?? { pos: 0, points: 0, best: { pos: 0, points: 0 }, log: [] }, !!rankState)
  // Prévia de rank (aba Rank): só visual; sai ao deixar o início
  const preview = useRankPreview()
  const shownRank = rankState ? withPreview(rankState, preview) : undefined
  useEffect(() => () => setRankPreview(null), [])

  const todayIso = toISODate(new Date())
  const topicMap = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics])
  const study = blocks.filter((b) => (b.kind === 'study' || b.kind === 'revisao') && !(b.missed && !b.done))
  const scoped = (scope === 'hoje' ? study.filter((b) => b.date === todayIso) : study).sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start)
  const startOf = (iso: string) => new Date(iso + 'T00:00:00').getTime()
  const scopeStart = scope === 'hoje' ? startOf(todayIso) : startOf(weekId)
  const scopeSessions = sessions.filter((s) => s.startedAt >= scopeStart)
  const scopeSeconds = scopeSessions.reduce((a, s) => a + s.seconds, 0)

  // Dias estudados e sequência (dias seguidos fechando o obrigatório; domingo é folga)
  const studyDays = useMemo(
    () =>
      new Set(
        [...sessions.map((s) => toISODate(new Date(s.startedAt))), ...doneBlocksAll.map((b) => b.date), ...reviews.flatMap((r) => r.history.map((h) => h.date))].filter((d) => d <= todayIso),
      ),
    [sessions, doneBlocksAll, reviews, todayIso],
  )
  const dutyDays = useDutyDays()
  const { folgas } = useStreakFolgas()
  const streak = dutyStreak(dutyDays, todayIso, folgas)

  // Bloco com o cronômetro rodando vem primeiro; sem hora marcada, o bloco de hoje vale o dia todo
  const runningBlock = timer?.blockId ? study.find((b) => b.id === timer.blockId) : undefined
  const nextBlock =
    runningBlock ??
    study
      .filter((b) => !b.done && (b.date > todayIso || (b.date === todayIso && (b.flex || b.end > minutesNow()))))
      .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start)[0]
  const startBlock = (b?: Block) => {
    if (!b) return navigate('/calendario')
    navigate(`/foco/${b.id}`) // sessão guiada
  }

  const name = settings.userName?.trim() || 'estudante'

  return (
    <div className="space-y-5">
      {/* Cabeçalho */}
      <Card className="flex flex-wrap items-center gap-x-6 gap-y-4 px-4 py-4 sm:gap-y-5 sm:px-6 sm:py-5">
        <div className="flex min-w-0 flex-1 basis-56 items-center gap-3">
          <button onClick={() => setSection('rank')} title="Ver seu rank" className="transition hover:-translate-y-0.5 hover:scale-105">
            <RankMoldura id={settings.equip?.moldura} size={74}>
              <RankFrame pos={shownRank?.pos ?? 0} size={74}>
                <RankEmblem pos={shownRank?.pos ?? 0} size={62} />
              </RankFrame>
            </RankMoldura>
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold">Olá, {name}! <Fx name="wave" /></h1>
            {settings.equip?.titulo && (
              <div className="my-0.5">
                <TitleBadge id={settings.equip.titulo} />
              </div>
            )}
            <p className="text-xs text-muted">{shownRank ? <RankLine rank={shownRank} /> : '…'}</p>
            <p className="text-[11px] text-muted first-letter:uppercase">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}</p>
          </div>
        </div>

        {/* No celular os dois números ficam lado a lado */}
        <div className="flex w-full gap-4 sm:contents">
          <Stat tile={<StudyDaysIcon count={studyDays.size} />} value={`${studyDays.size}`} accent="#3e63f2" label={studyDays.size === 1 ? 'dia estudado' : 'dias estudados'} />
          <Stat tile={<StreakIcon streak={streak} />} value={`${streak}`} accent="#ff8a1f" label={streak === 1 ? 'dia fechado' : 'dias fechados'} caption={phone ? undefined : 'obrigatório em sequência'} />
        </div>
        <button onClick={() => startBlock(nextBlock)} className="group hidden items-center gap-3 text-left sm:flex">
          <TileIcon color="#ef2b3f">
            <span className="h-5 w-5 rounded-full bg-gradient-to-b from-white/90 to-white/40 shadow transition group-hover:scale-110" />
          </TileIcon>
          <div>
            <div className="text-sm font-bold">{timer ? 'Estudando agora' : 'Comece por aqui'}</div>
            <div className="text-xs text-muted">{nextBlock ? 'Aperte o botão' : 'Monte sua semana'}</div>
          </div>
        </button>
      </Card>

      {subjects.size > 0 && ![...subjects.values()].some((s) => s.areaId === 'faculdade') && (
        <Card className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm text-amber-900 sm:px-5" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
          <Capybara pose="pensando" size={44} />
          <span className="min-w-[11rem] flex-1">
            <b>A Faculdade está sem matérias.</b> Cadastre as do semestre: elas ficam com 2/3 do tempo.
          </span>
          <button onClick={() => navigate('/materias')} className="act-btn inline-flex items-center rounded-xl px-3.5 py-2 font-display text-xs font-bold text-white" style={{ background: 'linear-gradient(145deg,#fbbf24,#d97706)', boxShadow: '0 10px 18px -10px #d97706' }}>
            Cadastrar matérias
          </button>
        </Card>
      )}
      {/* Painel com barra lateral escura */}
      {/* Altura fixa: a barra escura não muda de tamanho ao trocar de seção; o conteúdo rola por dentro */}
      {phone && (
        <div className="thin-scroll -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {(
            [
              ['geral', 'Geral'],
              ['resultados', 'Resultados'],
              ['metas', 'Metas'],
              ['conquistas', 'Conquistas'],
              ['rank', 'Rank'],
              ['maestria', 'Maestria'],
            ] as [Section, string][]
          ).map(([id, label]) => (
            <button key={id} onClick={() => setSection(id)} className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold ${section === id ? 'bg-brand text-white' : 'bg-white text-slate-600'}`}>
              {label}
            </button>
          ))}
        </div>
      )}
      <div
        className="flex overflow-hidden rounded-[22px] border border-line bg-white shadow-[0_8px_24px_-12px_rgba(16,24,40,0.08)]"
        style={phone ? undefined : { height: 'max(620px, calc(100vh - 290px))' }}
      >
        <aside className="thin-scroll hidden w-[84px] shrink-0 flex-col items-center gap-1 overflow-y-auto bg-[#1c1d22] py-4 sm:flex">
          <SideItem active={section === 'geral'} onClick={() => setSection('geral')} icon={<Globe2 size={22} />} label="Geral" />
          <SideItem active={section === 'resultados'} onClick={() => setSection('resultados')} icon={<BarChart3 size={22} />} label="Resultados" />
          <SideItem active={section === 'metas'} onClick={() => setSection('metas')} icon={<Target size={22} />} label="Metas" />
          <SideItem active={section === 'conquistas'} onClick={() => setSection('conquistas')} icon={<Trophy size={22} />} label="Conquistas" />
          <SideItem active={section === 'rank'} onClick={() => setSection('rank')} icon={<Crown size={22} />} label="Rank" />
          <SideItem active={section === 'maestria'} onClick={() => setSection('maestria')} icon={<Gem size={22} />} label="Maestria" />
          {/* Atalhos para páginas que saíram do topo */}
          <div className="mt-auto flex w-full flex-col items-center gap-1 border-t border-white/10 pt-3">
            <SideItem active={false} onClick={() => navigate('/materias')} icon={<Layers size={20} />} label="Matérias" />
            <SideItem active={false} onClick={() => navigate('/config')} icon={<Settings size={20} />} label="Ajustes" />
          </div>
        </aside>

        <div key={section} className={`home-panel thin-scroll min-w-0 flex-1 p-4 sm:p-5 ${phone ? '' : 'overflow-y-auto'}`}>
          {section === 'geral' && (
            <>
              <div className="mb-5">
                <Tabs<Scope>
                  value={scope}
                  onChange={setScope}
                  items={[
                    { id: 'hoje', label: 'Hoje', icon: <Zap size={15} /> },
                    { id: 'semana', label: 'Semana', icon: <CalendarCheck2 size={15} /> },
                  ]}
                />
              </div>
              <div className="mb-5">
                <DailyDuty />
              </div>
              <PendingBlocks blocks={blocks} />
              {!phone && (
                <div className="mb-5">
                  <ReviewTodayButton />
                </div>
              )}
              <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
                <NextBlockCard block={nextBlock} running={!!runningBlock} subjects={subjects} onStart={() => startBlock(nextBlock)} done={scoped.filter((b) => b.done).length} total={scoped.length} seconds={scopeSeconds} scope={scope} />
                {/* Tarefas (no celular, dia sem blocos não mostra o quadro vazio) */}
                {!(phone && scoped.length === 0) && (
                <Panel title={scope === 'hoje' ? 'Tarefas do dia' : 'Tarefas da semana'} icon={<CalendarCheck2 size={18} />}>
                  <div className="thin-scroll -mx-1 max-h-[300px] flex-1 divide-y divide-line overflow-y-auto px-1">
                    {scoped.length === 0 && (
                      <div className="flex flex-col items-center py-4 text-center">
                        <Capybara pose="relaxando" size={96} />
                        <p className="mt-1 text-sm text-muted">Nenhum bloco de estudo {scope === 'hoje' ? 'hoje' : 'nesta semana'}. Dia de descanso. <Fx name="moon" /></p>
                      </div>
                    )}
                    {scoped.map((b) => {
                      const s = b.subjectId ? subjects.get(b.subjectId) : undefined
                      const t = b.topicId ? topicMap.get(b.topicId) : undefined
                      const running = timer?.blockId === b.id
                      return (
                        <div key={b.id} className="group flex items-center gap-3 py-2.5">
                          <SubjectIcon subject={s} size={46} />
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-semibold" style={{ color: s?.color }}>
                              {b.kind === 'revisao' ? `Revisão · ${s?.name}` : t ? s?.name : 'Estudo livre'}
                              {scope === 'semana' && <span className="text-muted"> · {DAY_SHORT[weekDates(weekId).indexOf(b.date)].toLowerCase()}</span>}
                            </div>
                            <div className={`truncate text-sm font-bold ${b.done ? 'text-muted line-through' : ''}`}>{t?.name ?? s?.name}</div>
                            <div className="text-xs text-muted">
                              {b.flex ? fmtDuration((b.end - b.start) * 60) : `${fmtTime(b.start)} · ${fmtDuration((b.end - b.start) * 60)}`}
                            </div>
                          </div>
                          {b.done ? (
                            <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                              <Check size={16} />
                            </span>
                          ) : running ? (
                            <span className="text-xs font-bold text-emerald-600">● agora</span>
                          ) : (
                            <button onClick={() => startBlock(b)} className="hidden h-8 w-8 place-items-center rounded-full bg-brand-soft text-brand opacity-70 transition group-hover:opacity-100 sm:grid" title="Começar">
                              <Play size={14} />
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                  <ActionBox label="Ir para a semana" onClick={() => navigate('/calendario')} />
                </Panel>
                )}

              </div>
              <div className="mt-5 grid gap-5 lg:grid-cols-2">
                <DuelCard />
                <SundayBossCard />
              </div>
            </>
          )}

          {section === 'geral' && !phone && (
            <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <ReviewsPanel />
              <RecentNotes />
            </div>
          )}

          {section === 'resultados' && <Results weekId={weekId} />}
          {section === 'metas' && <WeekGoals weekId={weekId} />}
          {section === 'conquistas' && <AchievementsSection />}
          {section === 'rank' && <RankSection />}
          {section === 'maestria' && <MaestriaSection />}
        </div>
      </div>
    </div>
  )
}

function TileIcon({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className="subject-icon h-12 w-12 rounded-[14px]" style={{ background: `linear-gradient(145deg, ${color}, color-mix(in srgb, ${color} 72%, #000))` }}>
      <span className="relative z-10 flex">{children}</span>
    </span>
  )
}

function Stat({ tile, value, label, caption, accent }: { tile: ReactNode; value: string; label?: string; caption?: string; accent?: string }) {
  return (
    <div className="flex items-center gap-3">
      {tile}
      <div className="leading-tight">
        {caption && <div className="text-xs text-muted">{caption}</div>}
        <div className="font-display text-lg font-bold" style={accent ? { color: accent } : undefined}>
          {value}
          {label && <span className="ml-1.5 font-sans text-sm font-medium text-ink">{label.split(' ')[0]}</span>}
        </div>
        {label && <div className="text-xs text-muted">{label.split(' ').slice(1).join(' ') || ' '}</div>}
      </div>
    </div>
  )
}

function SideItem({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: ReactNode; label: string }) {
  return (
    <button onClick={onClick} className={`flex w-full flex-col items-center gap-1 py-1.5 text-[11px] font-semibold transition ${active ? 'text-white' : 'text-slate-500 hover:text-slate-300'}`}>
      <span className={`grid h-10 w-10 place-items-center rounded-full transition ${active ? 'bg-gradient-to-br from-[#5b7cff] to-[#3e63f2] shadow-[0_0_18px_rgba(91,124,255,0.6)]' : 'bg-white/5'}`}>{icon}</span>
      {label}
    </button>
  )
}

/** O que fazer agora: o próximo bloco com um botão grande, e o resumo do dia logo abaixo. */
function NextBlockCard({ block, running, subjects, onStart, done, total, seconds, scope }: { block?: Block; running: boolean; subjects: Map<string, Subject>; onStart: () => void; done: number; total: number; seconds: number; scope: Scope }) {
  const s = block?.subjectId ? subjects.get(block.subjectId) : undefined
  const color = s?.color ?? '#3e63f2'
  return (
    <div className="relative flex flex-col overflow-hidden rounded-[18px] p-5 text-white sm:min-h-[300px]" style={{ background: `linear-gradient(145deg, ${color}, color-mix(in srgb, ${color} 62%, #000))` }}>
      <span className="pointer-events-none absolute -top-12 -right-12 h-44 w-44 rounded-full bg-white/10" />
      <span className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-white/5" />
      <div className="relative text-xs font-bold tracking-wider text-white/75 uppercase">{running ? 'Estudando agora' : 'Próximo bloco'}</div>
      {block && s ? (
        <div className="relative mt-3 flex items-center gap-3">
          <SubjectIcon subject={s} size={56} />
          <div className="min-w-0">
            <div className="truncate font-display text-2xl font-extrabold">{s.name}</div>
            <div className="text-sm text-white/80">
              {block.kind === 'revisao' ? 'Revisão · ' : ''}
              {block.flex ? fmtDuration((block.end - block.start) * 60) : `${fmtTime(block.start)} · ${fmtDuration((block.end - block.start) * 60)}`}
              {block.date !== toISODate(new Date()) ? ` · ${new Date(block.date + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long' })}` : ''}
            </div>
          </div>
        </div>
      ) : (
        <div className="relative mt-3 font-display text-xl font-bold">Nada planejado pela frente.</div>
      )}
      <button onClick={onStart} className="relative mt-5 inline-flex w-fit items-center gap-2 rounded-2xl bg-white px-5 py-3 font-display text-base font-extrabold shadow-[0_10px_20px_-10px_rgba(0,0,0,.5)] transition hover:-translate-y-0.5" style={{ color }}>
        <Play size={18} fill="currentColor" /> {block ? (running ? 'Voltar ao foco' : 'Começar agora') : 'Ir para a semana'}
      </button>
      <div className="relative mt-auto grid grid-cols-2 gap-2 pt-6 text-center text-xs">
        <div className="rounded-xl bg-white/12 py-2" style={{ background: 'rgba(255,255,255,.12)' }}>
          <div className="font-display text-lg font-bold tabular-nums">
            {done}/{total}
          </div>
          blocos {scope === 'hoje' ? 'hoje' : 'na semana'}
        </div>
        <div className="rounded-xl py-2" style={{ background: 'rgba(255,255,255,.12)' }}>
          <div className="font-display text-lg font-bold tabular-nums">{fmtDuration(seconds)}</div>
          estudados
        </div>
      </div>
    </div>
  )
}

function Panel({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col rounded-[18px] border border-line p-5 sm:min-h-[440px]">
      <h3 className="mb-4 flex items-center gap-2 font-sans text-sm font-semibold">
        {icon} {title}
      </h3>
      {children}
    </div>
  )
}

function ActionBox({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group mt-5 flex items-center justify-between rounded-2xl bg-brand-soft px-4 py-3.5 text-left text-sm font-bold text-ink transition hover:brightness-95">
      {label}
      <span className="grid h-8 w-8 place-items-center rounded-full bg-brand text-white transition group-hover:translate-x-0.5">
        <ArrowRight size={16} />
      </span>
    </button>
  )
}


/** Tempo estudado por matéria na semana. */
function Results({ weekId }: { weekId: string }) {
  const sessions = useSessions()
  const subjects = useSubjectMap()
  const start = new Date(weekId + 'T00:00:00').getTime()
  const bySubject = new Map<string, number>()
  for (const s of sessions) if (s.startedAt >= start && s.subjectId) bySubject.set(s.subjectId, (bySubject.get(s.subjectId) ?? 0) + s.seconds)
  const rows = [...subjects.values()].map((s) => ({ s, secs: bySubject.get(s.id) ?? 0 })).sort((a, b) => b.secs - a.secs)
  const max = Math.max(1, ...rows.map((r) => r.secs))
  const dates = weekDates(weekId)
  const perDay = dates.map((d) => sessions.filter((s) => toISODate(new Date(s.startedAt)) === d).reduce((a, s) => a + s.seconds, 0))
  const maxDay = Math.max(1, ...perDay)
  return (
    <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
      <QuestionsSummary />
      <div className="rounded-[18px] border border-line p-5">
        <h3 className="mb-4 flex items-center gap-2 font-sans text-sm font-semibold">
          <BarChart3 size={18} /> Tempo por matéria nesta semana
        </h3>
        <p className="-mt-3 mb-3 text-[11px] text-muted">Todo o tempo contado: cronômetro e atividades (Rush, Código…).</p>
        {rows.length === 0 && <p className="text-sm text-muted">Cadastre matérias para ver resultados.</p>}
        <div className="space-y-3">
          {rows.map(({ s, secs }) => (
            <div key={s.id} className="flex items-center gap-3">
              <SubjectIcon subject={s} size={34} />
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex justify-between text-sm">
                  <span className="truncate font-semibold">{s.name}</span>
                  <span className="text-muted tabular-nums">{fmtDuration(secs)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full" style={{ background: tint(s.color, 0.12) }}>
                  <div className="h-full rounded-full" style={{ width: `${(secs / max) * 100}%`, background: s.color }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-[18px] border border-line p-5">
        <h3 className="mb-4 flex items-center gap-2 font-sans text-sm font-semibold">
          <Clock3 size={18} /> Constância da semana
        </h3>
        <div className="flex h-48 items-end gap-2">
          {perDay.map((secs, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-2">
              <span className="text-[10px] text-muted tabular-nums">{secs ? fmtDuration(secs) : ''}</span>
              <div className="w-full rounded-lg bg-[#eef0f4]" style={{ height: 140 }}>
                <div className="w-full rounded-lg bg-gradient-to-t from-[#3e63f2] to-[#7c8cff]" style={{ height: `${(secs / maxDay) * 100}%`, marginTop: `${140 - (secs / maxDay) * 140}px` }} />
              </div>
              <span className="text-[11px] font-bold text-muted">{DAY_SHORT[i]}</span>
            </div>
          ))}
        </div>
      </div>
      <YearHeatmap />
    </div>
  )
}

/** Plano × feito por área, e tópicos concluídos por matéria. */
function WeekGoals({ weekId }: { weekId: string }) {
  const blocks = useWeekBlocks(weekId)
  const subjects = useSubjectMap()
  const topics = useTopics()
  const study = blocks.filter((b) => b.kind === 'study')
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <WeakPoints />
      <div className="rounded-[18px] border border-line p-5">
        <h3 className="mb-4 flex items-center gap-2 font-sans text-sm font-semibold">
          <Target size={18} /> Plano da semana por área
        </h3>
        <p className="-mt-3 mb-3 text-[11px] text-muted">Conta só os blocos marcados como feitos.</p>
        <div className="space-y-5">
          {AREAS.map((a) => {
            const list = study.filter((b) => b.subjectId && subjects.get(b.subjectId)?.areaId === a.id)
            const planned = list.reduce((acc, b) => acc + b.end - b.start, 0)
            const done = list.filter((b) => b.done).reduce((acc, b) => acc + b.end - b.start, 0)
            return (
              <div key={a.id}>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="font-semibold">{a.name}</span>
                  <span className="text-muted tabular-nums">
                    {fmtDuration(done * 60)} / {fmtDuration(planned * 60)}
                  </span>
                </div>
                <div className="h-3 overflow-hidden rounded-full" style={{ background: tint(AREA_COLOR[a.id], 0.12) }}>
                  <div className="h-full rounded-full" style={{ width: `${planned ? (done / planned) * 100 : 0}%`, background: AREA_COLOR[a.id] }} />
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <div className="rounded-[18px] border border-line p-5">
        <h3 className="mb-4 flex items-center gap-2 font-sans text-sm font-semibold">
          <Trophy size={18} /> Tópicos concluídos
        </h3>
        <div className="space-y-2">
          {[...subjects.values()].map((s) => {
            const ts = topics.filter((t) => t.subjectId === s.id)
            const d = ts.filter((t) => t.done).length
            return (
              <div key={s.id} className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-slate-50">
                <SubjectIcon subject={s} size={30} />
                <span className="flex-1 truncate text-sm font-semibold">{s.name}</span>
                <span className="text-sm text-muted tabular-nums">
                  {d}/{ts.length}
                </span>
                <ChevronRight size={14} className="text-slate-300" />
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/** Revisões vencidas (ou de hoje), com avaliação rápida. */
function ReviewsPanel() {
  const navigate = useNavigate()
  const today = toISODate(new Date())
  const reviews = useLiveQuery(() => db.reviews.orderBy('due').toArray(), [], [])
  const cardsDue = useLiveQuery(() => db.cards.where('due').belowOrEqual(today).count(), [today], 0)
  const topics = useTopics()
  const subjects = useSubjectMap()
  const due = reviews.filter((r) => r.due <= today)
  const recent = useRecentQueue().queue.length
  const upcoming = reviews.filter((r) => r.due > today).slice(0, 3)
  const [challenge, setChallenge] = useState<(typeof reviews)[number] | null>(null)
  const topicName = (id: string) => topics.find((t) => t.id === id)?.name ?? 'Tópico'
  return (
    <div className="min-w-0 rounded-[18px] border border-line p-5">
      <h3 className="mb-1 flex items-center gap-2 font-sans text-sm font-semibold">
        <RotateCcw size={18} /> Revisões pendentes
        {due.length > 0 && <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white">{due.length}</span>}
      </h3>
      <p className="mb-3 text-xs text-muted">Revise o tópico e diga como foi. Difícil volta logo; fácil espaça mais.</p>
      {cardsDue > 0 && (
        <button onClick={() => navigate('/recuperacao')} className="mb-3 flex w-full items-center justify-between rounded-2xl bg-brand-soft px-4 py-2.5 text-left text-sm font-bold text-brand hover:brightness-95">
          <span className="inline-flex items-center gap-2"><Layers size={16} /> {cardsDue} flashcard{cardsDue === 1 ? '' : 's'} para revisar hoje</span>
          <span className="text-xs">Revisar →</span>
        </button>
      )}
      {recent > 0 && (
        <button onClick={() => navigate('/recuperacao')} className="mb-3 flex w-full items-center justify-between gap-2 rounded-2xl bg-[#f1ecff] px-4 py-2.5 text-left text-sm font-bold text-[#6a3fd6] hover:brightness-95">
          <span className="flex items-center gap-2">
            <History size={16} strokeWidth={2.5} /> {recent} {recent === 1 ? 'coisa que você fez' : 'coisas que você fez'} para revisar
          </span>
          <span className="shrink-0 text-xs">Revisar →</span>
        </button>
      )}
      {reviews.length === 0 && (
        <div className="flex items-center gap-3 rounded-2xl bg-[#f6f7f9] p-4 text-sm text-muted">
          <span className="shrink-0">
            <Capybara pose="estudando" size={64} />
          </span>
          Quando você concluir um tópico, as revisões aparecem aqui (amanhã, em 7 dias e em 30 dias).
        </div>
      )}
      {reviews.length > 0 && due.length === 0 && <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">Tudo revisado por hoje! <Fx name="sparkle" /></p>}
      <div className="divide-y divide-line">
        {due.map((r) => {
          const s = subjects.get(r.subjectId)
          const late = -daysUntil(r.due)
          return (
            <div key={r.topicId} className="flex flex-wrap items-center gap-3 py-2.5">
              <SubjectIcon subject={s} size={40} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{topicName(r.topicId)}</div>
                <div className={`text-xs ${late > 0 ? 'font-semibold text-rose-600' : 'text-muted'}`}>
                  {s?.name} · {late > 0 ? `atrasada ${late} ${late === 1 ? 'dia' : 'dias'}` : 'vence hoje'} · {r.count}ª revisão feita
                </div>
              </div>
              <div className="flex gap-1.5">
                <button onClick={() => setChallenge(r)} className="hidden rounded-xl px-2.5 py-1.5 text-xs font-bold text-white sm:block" style={{ background: s?.color ?? '#3e63f2' }} title="Teste sua memória: a nota define a próxima revisão">
                  <Fx name="swords" /> Desafio
                </button>
                {(['dificil', 'ok', 'facil'] as ReviewRating[]).map((k) => (
                  <button
                    key={k}
                    onClick={() => rateReview(r.topicId, k)}
                    className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${k === 'ok' ? 'bg-brand-soft text-brand' : 'bg-[#f1f2f5] text-ink'} hover:brightness-95`}
                    title={`${RATING_LABEL[k].label}: ${backIn(reviewGap(r, k, toISODate(new Date())))}`}
                  >
                    <FxText text={RATING_LABEL[k].emoji} /> {RATING_LABEL[k].label}
                    <span className="ml-1 font-semibold opacity-60 tabular-nums">{reviewGap(r, k, toISODate(new Date()))} d</span>
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      {upcoming.length > 0 && (
        <div className="mt-3 border-t border-line pt-3">
          <div className="mb-1.5 text-xs font-semibold text-muted">Próximas</div>
          <div className="flex flex-wrap gap-2">
            {upcoming.map((r) => (
              <button key={r.topicId} onClick={() => navigate('/calendario')} className="rounded-full bg-[#f6f7f9] px-3 py-1 text-xs font-semibold text-slate-600">
                {topicName(r.topicId)} · em {daysUntil(r.due)}d
              </button>
            ))}
          </div>
        </div>
      )}
      {challenge && (
        <ChallengeModal
          subjectId={challenge.subjectId}
          topicId={challenge.topicId}
          origin="revisao"
          onClose={() => setChallenge(null)}
          onFinish={(c) => rateReview(challenge.topicId, ratingFromScore(c.score))}
        />
      )}
    </div>
  )
}

function RecentNotes() {
  const navigate = useNavigate()
  const notes = useLiveQuery(() => db.notes.orderBy('updatedAt').reverse().limit(5).toArray(), [], [])
  const subjects = useSubjectMap()
  return (
    <div className="min-w-0 rounded-[18px] border border-line p-5">
      <h3 className="mb-3 flex items-center gap-2 font-sans text-sm font-semibold">
        <BookOpen size={18} /> Notas recentes
      </h3>
      {notes.length === 0 && <p className="rounded-2xl bg-[#f6f7f9] px-4 py-3 text-sm text-muted">Nenhuma nota ainda. Anote o que aprendeu depois de cada bloco.</p>}
      <div className="space-y-1">
        {notes.map((n) => {
          const s = subjects.get(n.subjectId)
          const text = noteText(n.content, 240).replace(/\s+/g, ' ')
          return (
            <button key={n.id} onClick={() => navigate(`/caderno/${n.id}`)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-slate-50">
              <SubjectIcon subject={s} size={32} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{n.title}</div>
                <div className="truncate text-xs text-muted">{text || 'Nota vazia'}</div>
              </div>
              <span className="shrink-0 text-[11px] text-muted">{new Date(n.updatedAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Mapa de calor do último ano (um quadradinho por dia). */
function YearHeatmap() {
  const sessions = useSessions()
  const today = new Date()
  const perDay = new Map<string, number>()
  for (const s of sessions) {
    const d = toISODate(new Date(s.startedAt))
    perDay.set(d, (perDay.get(d) ?? 0) + s.seconds)
  }
  const end = toISODate(today)
  const firstMonday = addDays(weekDates(currentWeekId())[0], -52 * 7)
  const weeks = Array.from({ length: 53 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(firstMonday, w * 7 + d)))
  const level = (secs: number) => (secs === 0 ? 0 : secs < 30 * 60 ? 1 : secs < 60 * 60 ? 2 : secs < 2 * 3600 ? 3 : 4)
  const COLORS = ['#eef0f4', '#c7d3ff', '#8ea6ff', '#5b7cff', '#3e63f2']
  const totalDays = [...perDay.keys()].filter((d) => d >= firstMonday).length
  const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
  return (
    <div className="rounded-[18px] border border-line p-5 lg:col-span-2">
      <h3 className="mb-1 flex items-center gap-2 font-sans text-sm font-semibold">
        <Flame size={18} /> Seu ano de estudos
      </h3>
      <p className="mb-4 text-xs text-muted">{totalDays} dias com estudo nos últimos 12 meses</p>
      <div className="thin-scroll overflow-x-auto pb-1">
        <div className="flex min-w-max gap-[3px]">
          {weeks.map((days, w) => (
            <div key={w} className="flex flex-col gap-[3px]">
              <div className="h-3 text-[9px] leading-3 text-muted">{days[0].slice(8) <= '07' ? months[Number(days[0].slice(5, 7)) - 1] : ''}</div>
              {days.map((d) => (
                <div
                  key={d}
                  className="h-3 w-3 rounded-[3px]"
                  style={{ background: d > end ? 'transparent' : COLORS[level(perDay.get(d) ?? 0)] }}
                  title={d > end ? '' : `${d.split('-').reverse().join('/')}: ${fmtDuration(perDay.get(d) ?? 0)}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-end gap-1 text-[10px] text-muted">
        menos
        {COLORS.map((c) => (
          <span key={c} className="h-3 w-3 rounded-[3px]" style={{ background: c }} />
        ))}
        mais
      </div>
    </div>
  )
}

/** Tópicos com menor domínio: onde vale a pena reforçar. */
function WeakPoints() {
  const navigate = useNavigate()
  const mastery = useMastery()
  const subjects = useSubjectMap()
  const topics = useTopics()
  const weak = [...mastery.topics.entries()].sort((a, b) => a[1].value - b[1].value).slice(0, 6)
  const subjectAvgs = [...mastery.subjects.entries()].sort((a, b) => a[1] - b[1])
  return (
    <div className="rounded-[18px] border border-line p-5 lg:col-span-2">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-sans text-sm font-semibold">
          <Target size={18} /> Pontos fracos
        </h3>
      </div>
      <p className="mb-4 text-xs text-muted">O planejador já dá prioridade a esses tópicos. Um desafio rápido ajuda a subir o domínio.</p>
      {weak.length === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl bg-[#f6f7f9] p-4 text-sm text-muted">
          <Capybara pose="pensando" size={60} />
          Ainda não há dados de domínio. Faça desafios, revisões e use o modo foco: o domínio de cada tópico aparece aqui.
        </div>
      ) : (
        <div className="grid gap-2 md:grid-cols-2">
          {weak.map(([id, m]) => {
            const t = topics.find((x) => x.id === id)
            const s = t ? subjects.get(t.subjectId) : undefined
            const c = masteryColor(m.value)
            return (
              <div key={id} className="flex items-center gap-3 rounded-2xl border border-line p-2.5">
                <SubjectIcon subject={s} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-bold">{t?.name}</span>
                    <span className="text-xs font-extrabold" style={{ color: c }}>
                      {m.value}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#eef0f4]">
                    <div className="h-full rounded-full" style={{ width: `${Math.max(4, m.value)}%`, background: c }} />
                  </div>
                  <div className="mt-0.5 text-[10px] text-muted">
                    {s?.name} · {masteryLabel(m.value)}
                  </div>
                </div>
                <button onClick={() => navigate(`/desafio?materia=${t?.subjectId}&topico=${id}`)} className="hidden shrink-0 rounded-xl px-2.5 py-1.5 text-xs font-bold text-white sm:block" style={{ background: s?.color ?? '#3e63f2' }}>
                  <Fx name="swords" /> Desafio
                </button>
              </div>
            )
          })}
        </div>
      )}
      {subjectAvgs.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-3">
          {subjectAvgs.map(([id, v]) => (
            <span key={id} className="rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ background: tint(masteryColor(v), 0.14), color: `color-mix(in srgb, ${masteryColor(v)} 75%, #000)` }}>
              {subjects.get(id)?.name}: {v}%
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

/** Blocos que já acabaram e ainda não foram marcados: 24h para dizer se fez. */
function PendingBlocks({ blocks }: { blocks: Block[] }) {
  const subjects = useSubjectMap()
  const topics = useTopics()
  const [, tick] = useState(0)
  useEffect(() => {
    const i = window.setInterval(() => tick((n) => n + 1), 60000)
    return () => window.clearInterval(i)
  }, [])
  const now = Date.now()
  const pending = blocks.filter((b) => isPending(b, now)).sort((a, b) => blockEndMs(a) - blockEndMs(b))
  if (!pending.length) return null
  return (
    <div className="mb-5 rounded-[18px] border border-amber-200 bg-amber-50/70 p-4">
      <div className="mb-2 flex items-center gap-2 text-sm font-bold text-amber-900">
        <Clock3 size={16} /> Ficou pendente: você fez?
        <span className="font-normal text-amber-800/80">Você tem 24h depois do fim de cada bloco para marcar.</span>
      </div>
      <div className="space-y-1.5">
        {pending.map((b) => {
          const s = b.subjectId ? subjects.get(b.subjectId) : undefined
          const t = b.topicId ? topics.find((x) => x.id === b.topicId) : undefined
          const left = Math.max(0, GRACE_MS - (now - blockEndMs(b)))
          const h = Math.floor(left / 3600000)
          const m = Math.floor((left % 3600000) / 60000)
          const day = b.date === toISODate(new Date(now)) ? 'hoje' : `de ${new Date(b.date + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long' })}`
          return (
            <div key={b.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-white px-3 py-2">
              <SubjectIcon subject={s} size={34} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{t?.name ?? s?.name ?? 'Bloco'}</div>
                <div className="text-xs text-muted">
                  {day}, {blockWhen(b)} · {b.kind === 'revisao' ? 'revisão · ' : ''}falta{h || m !== 1 ? 'm' : ''} {h ? `${h}h` : ''}
                  {h && m ? ' ' : ''}
                  {m || !h ? `${m}min` : ''}
                </div>
              </div>
              <button onClick={() => setBlockDone(b.id, true)} className="act-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 font-display text-xs font-bold text-white" style={{ background: 'linear-gradient(145deg, #34d399, #059669)', boxShadow: '0 10px 18px -10px #059669' }}>
                <Check size={14} /> Fiz
              </button>
              <button onClick={() => markBlockMissed(b.id)} className="rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50">
                Não fiz
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
