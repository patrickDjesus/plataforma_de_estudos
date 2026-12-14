import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { X } from 'lucide-react'
import { db } from '../db/db'
import { loadAchievementExtras } from '../db/achievements'
import { loadMaestria } from '../db/maestria'
import { MAESTRIA } from '../lib/maestria'
import { currentWeekId, replanMissed, setBlockDone } from '../db/repo'
import { addDays, minutesNow, toISODate, weekIdOf } from '../lib/dates'
import { capiQuestion, capiWelcome, type CapiContext } from '../lib/capiTalk'
import { onCapiMood, onMascot, showMascot, type MascotMessage } from '../lib/mascotBus'
import { useLocation } from 'react-router-dom'
import { DUTY_QUESTIONS } from '../lib/dailyDuty'
import { loadDuty } from '../db/daily'
import { achievements, computeStats } from '../lib/achievements'
import { Capybara } from './Capybara'
import { useSyncStatus } from '../lib/cloud'
import { FxText } from './Fx'
import { currentDance } from '../lib/cosmetics'
import { getEnglishState } from '../db/english'
import { IMMERSION_LEVEL } from '../lib/english'

/**
 * Onde a Mendi mora: o botão no canto da tela, o balão de fala,
 * as boas-vindas ao abrir o site e o aviso de nível novo.
 */
export function MascotHost() {
  const navigate = useNavigate()
  const [msg, setMsg] = useState<MascotMessage | null>(null)
  // Humor passageiro (pose sem balão) e humor pela hora/rota
  const [mood, setMood] = useState<MascotMessage['pose'] | null>(null)
  const moodTimer = useRef<number | undefined>(undefined)
  useEffect(
    () =>
      onCapiMood((pose, ms) => {
        window.clearTimeout(moodTimer.current)
        setMood(pose)
        moodTimer.current = window.setTimeout(() => setMood(null), ms)
      }),
    [],
  )
  // Dança da vitória (comprada na loja): toca quando sai confete
  const [dance, setDance] = useState<{ id: string; n: number } | null>(null)
  useEffect(() => {
    let t = 0
    const on = () => {
      const id = currentDance()
      if (!id) return
      window.clearTimeout(t)
      setDance((d) => ({ id, n: (d?.n ?? 0) + 1 }))
      t = window.setTimeout(() => setDance(null), 1900)
    }
    window.addEventListener('mendi:vitoria', on)
    return () => {
      window.removeEventListener('mendi:vitoria', on)
      window.clearTimeout(t)
    }
  }, [])
  const location = useLocation()
  const hour = new Date().getHours()
  const idlePose: MascotMessage['pose'] = hour >= 23 || hour < 6 ? 'dormindo' : location.pathname.startsWith('/desafio') || location.pathname.startsWith('/questoes') ? 'focado' : location.pathname.startsWith('/caderno') ? 'estudando' : 'relaxando'
  const [key, setKey] = useState(0)
  const asked = useRef(0)
  const welcomed = useRef(false)
  const hideTimer = useRef<number | undefined>(undefined)

  const sync = useSyncStatus()
  const data = useLiveQuery(async () => {
    const weekId = currentWeekId()
    const todayIso = toISODate(new Date())
    const [unlocked, cards, allBlocks, notes, reviews, settings, subjectsCount, week, todayBlocks, notesCount, timer, sessions, doneBlocks, topics, subjects] = await Promise.all([
      db.achievements.toArray(),
      db.cards.toArray(),
      db.blocks.toArray(),
      db.notes.toArray(),
      db.reviews.toArray(),
      db.settings.get('main'),
      db.subjects.count(),
      db.weeks.get(weekId),
      db.blocks.where('date').equals(todayIso).toArray(),
      db.notes.count(),
      db.timer.get('timer'),
      db.sessions.toArray(),
      db.blocks.filter((b) => b.done).toArray(),
      db.topics.toArray(),
      db.subjects.toArray(),
    ])
    const practice = await db.practice.where('date').aboveOrEqual(addDays(todayIso, -8)).toArray().catch(() => [])
    const en = await getEnglishState().catch(() => null)
    const immersion = !!en?.imersao && (en?.level ?? 0) >= IMMERSION_LEVEL
    return { unlocked, cards, allBlocks, notes, reviews, settings, subjectsCount, week, todayBlocks, notesCount, timer, sessions, doneBlocks, topics, subjects, todayIso, practice, immersion }
  }, [])

  const say = useCallback((m: MascotMessage) => {
    window.clearTimeout(hideTimer.current)
    setMsg(m)
    setKey((k) => k + 1)
    if (m.autoHideMs) hideTimer.current = window.setTimeout(() => setMsg(null), m.autoHideMs)
  }, [])

  useEffect(() => onMascot(say), [say])

  // Replanejamento automático de blocos perdidos: ao abrir, a cada 5 min e ao voltar para a aba
  useEffect(() => {
    let first = true
    const run = async () => {
      const n = await replanMissed()
      if (!n) return
      const m: MascotMessage = {
        pose: 'pensando',
        title: 'Reorganizei sua semana',
        text: `${n === 1 ? '1 bloco ficou' : `${n} blocos ficaram`} pra trás, então remarquei o conteúdo nos próximos horários livres. Se você estudou mesmo assim, é só marcar como feito.`,
        actions: [{ label: 'Ver semana', primary: true, to: '/calendario' }, { label: 'Ok!' }],
      }
      // Na abertura, espera as boas-vindas passarem
      if (first) window.setTimeout(() => showMascot(m), 9000)
      else showMascot(m)
    }
    run().finally(() => (first = false))
    const i = window.setInterval(run, 5 * 60 * 1000)
    const onFocus = () => run()
    window.addEventListener('focus', onFocus)
    return () => {
      window.clearInterval(i)
      window.removeEventListener('focus', onFocus)
    }
  }, [])

  const ctx = useMemo<CapiContext | null>(() => {
    if (!data) return null
    const now = new Date()
    const nm = minutesNow(now)
    const label = (topicId?: string, subjectId?: string) => data.topics.find((t) => t.id === topicId)?.name ?? data.subjects.find((s) => s.id === subjectId)?.name ?? 'estudo'
    const study = data.todayBlocks.filter((b) => (b.kind === 'study' || b.kind === 'revisao') && !b.done).sort((a, b) => a.start - b.start)
    const flexLeft = study.filter((b) => b.flex).reduce((a, b) => a + (b.end - b.start), 0)
    const toCapi = (b: (typeof study)[number]) => ({ id: b.id, label: label(b.topicId, b.subjectId), start: b.start, end: b.end, ...(b.flex ? { flexLeft } : {}) })
    const days = new Set(
      [...data.sessions.map((s) => toISODate(new Date(s.startedAt))), ...data.doneBlocks.map((b) => b.date), ...data.reviews.flatMap((r) => r.history.map((h) => h.date))].filter((x) => x <= data.todayIso),
    )
    let d = days.has(data.todayIso) ? data.todayIso : addDays(data.todayIso, -1)
    let streak = 0
    while (days.has(d)) {
      streak++
      d = addDays(d, -1)
    }
    return {
      name: data.settings?.userName?.trim() || 'estudante',
      now,
      hasSubjects: data.subjectsCount > 0,
      hasWeek: !!data.week,
      // Sem hora marcada, o bloco vale o dia todo: nunca "passou do horário" antes de o dia acabar
      nextToday: study.filter((b) => b.flex || b.end > nm).map(toCapi)[0],
      missedToday: study.filter((b) => !b.flex && b.end <= nm && b.studiedSeconds === 0).map(toCapi),
      notesCount: data.notesCount,
      reviewsDue: data.reviews.filter((r) => r.due <= data.todayIso).map((r) => data.topics.find((t) => t.id === r.topicId)?.name).filter((x): x is string => !!x),
      streak,
      numbers: (() => {
        const y = addDays(data.todayIso, -1)
        const dayOf = (ms: number) => toISODate(new Date(ms))
        const minOn = (pred: (d: string) => boolean) => Math.round(data.sessions.filter((s) => pred(dayOf(s.startedAt))).reduce((a, s) => a + s.seconds, 0) / 60)
        const yp = data.practice.filter((p) => p.date === y)
        const yQ = yp.reduce((a, p) => a + p.done, 0)
        const withAcc = yp.filter((p) => p.correct !== undefined)
        const accDone = withAcc.reduce((a, p) => a + p.done, 0)
        const monday = weekIdOf(now)
        const lastMonday = addDays(monday, -7)
        const lastSame = addDays(data.todayIso, -7)
        return {
          yMin: minOn((d) => d === y),
          yQ,
          yAcc: accDone ? Math.round((100 * withAcc.reduce((a, p) => a + (p.correct ?? 0), 0)) / accDone) : null,
          weekMin: minOn((d) => d >= monday && d <= data.todayIso),
          lastWeekMin: minOn((d) => d >= lastMonday && d <= lastSame),
        }
      })(),
      timerRunning: !!data.timer,
      immersion: data.immersion,
      startBlock: (id: string) => {
        // Abre a sessão guiada (modo foco) do bloco
        if (data.todayBlocks.some((x) => x.id === id)) navigate(`/foco/${id}`)
      },
      markDone: (id: string) => setBlockDone(id, true),
    }
  }, [data])

  // Boas-vindas ao abrir o site
  useEffect(() => {
    if (!ctx || !data || welcomed.current || sync === 'carregando') return
    welcomed.current = true
    if (data.settings?.mascotWelcome === false) return
    // Uma vez por dia só, e some sozinha: a Mendi não fica no meio do caminho
    try {
      if (localStorage.getItem('mendonca-welcome-day') === data.todayIso) return
      localStorage.setItem('mendonca-welcome-day', data.todayIso)
    } catch {
      /* sem armazenamento: mostra mesmo assim */
    }
    // Sem limpar o timeout: os dados mudam logo após abrir e cancelariam as boas-vindas
    window.setTimeout(() => say({ autoHideMs: 12000, ...capiWelcome(ctx) }), 700)
  }, [ctx, data, say, sync])

  // À noite, se o obrigatório do dia não fechou, a Mendi lembra (uma vez por dia)
  useEffect(() => {
    if (!data) return
    const now = new Date()
    if (now.getHours() < 19) return
    let alive = true
    void loadDuty(now).then((d) => {
      if (!alive || d.done) return
      const key = 'mendonca-duty-nudge'
      try {
        if (localStorage.getItem(key) === data.todayIso) return
        localStorage.setItem(key, data.todayIso)
      } catch {
        return
      }
      const falta = [!d.code && 'a missão de código', !d.sql && 'o desafio de banco', d.questions < DUTY_QUESTIONS && `${DUTY_QUESTIONS - d.questions} questões`, d.english === false && 'o treino de inglês'].filter(Boolean) as string[]
      const list = falta.length > 1 ? `${falta.slice(0, -1).join(', ')} e ${falta.at(-1)}` : falta[0]
      window.setTimeout(() => showMascot({ pose: 'pensando', title: 'Falta pouco pra fechar o dia', text: `Ainda falta ${list}. Bora?`, autoHideMs: 9000 }), 4000)
    })
    return () => {
      alive = false
    }
  }, [data])

  // Conquistas novas: a Mendi comemora (na primeira vez, registra sem alarde)
  useEffect(() => {
    if (!data) return
    let alive = true
    void loadAchievementExtras().then((extra) => {
      if (!alive) return
      const list = achievements(computeStats({ sessions: data.sessions, blocks: data.allBlocks, reviews: data.reviews, notes: data.notes, subjects: data.subjects, cards: data.cards, extra }))
      const known = new Set(data.unlocked.map((u) => u.id))
      const fresh = list.filter((a) => a.unlocked && !known.has(a.id))
      if (!fresh.length) return
      db.achievements.bulkPut(fresh.map((a) => ({ id: a.id, unlockedAt: Date.now() })))
      // Estado já existente (primeira vez ou conquistas novas que já estavam batidas): registra sem alarde
      if (fresh.length > 2) return
      const a = fresh[0]
      window.setTimeout(
        () =>
          showMascot({
            pose: 'comemorando',
            title: `Conquista: ${a.title}`,
            text: `${a.description} Desbloqueada!${fresh.length > 1 ? ` E mais ${fresh.length - 1}.` : ''}`,
            actions: [{ label: 'Ver conquistas', primary: true, to: '/' }, { label: 'Uhuul!' }],
          }),
        7000,
      )
    })
    return () => {
      alive = false
    }
  }, [data])

  // Matéria subiu de maestria: a Mendi avisa (na primeira vez, só registra)
  useEffect(() => {
    if (!data) return
    const t = window.setTimeout(() => {
      void loadMaestria().then((states) => {
        const key = 'mendonca-maestria-visto'
        let seen: Record<string, number> | null = null
        try {
          seen = JSON.parse(localStorage.getItem(key) ?? 'null')
        } catch {
          seen = null
        }
        const now: Record<string, number> = {}
        states.forEach((st, id) => (now[id] = st.tier))
        try {
          localStorage.setItem(key, JSON.stringify(now))
        } catch {
          return
        }
        if (!seen) return
        const ups = [...states].filter(([id, st]) => seen![id] !== undefined && st.tier > seen![id])
        if (!ups.length || ups.length > 2) return
        const [id, st] = ups[0]
        const name = data.subjects.find((s) => s.id === id)?.name ?? 'Uma matéria'
        showMascot({
          pose: 'comemorando',
          title: `Maestria: ${MAESTRIA[st.tier].name}!`,
          text: `${name} subiu para ${MAESTRIA[st.tier].name}.${ups.length > 1 ? ' E mais uma matéria subiu.' : ''}`,
          actions: [{ label: 'Ver maestria', primary: true, to: '/?secao=maestria' }, { label: 'Uhuul!' }],
        })
      })
    }, 9000)
    return () => window.clearTimeout(t)
  }, [data])

  const ask = () => {
    if (!ctx) return
    if (msg) return setMsg(null)
    say(capiQuestion(ctx, asked.current++))
  }

  const runAction = async (a: NonNullable<MascotMessage['actions']>[number]) => {
    setMsg(null)
    if (a.to) navigate(a.to)
    if (a.run) await a.run()
  }

  // No celular a Mendi fica menor, para não cobrir o conteúdo
  const phone = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 640px)').matches
  if (phone) return null
  return (
    <div
      className="pointer-events-none fixed right-0 bottom-0 z-50 flex items-end gap-2"
      style={{ paddingRight: `max(${phone ? 8 : 16}px, env(safe-area-inset-right, 0px))`, paddingBottom: `max(${phone ? 8 : 16}px, env(safe-area-inset-bottom, 0px))` }}
    >
      {msg && (
        <div key={key} className="capi-pop pointer-events-auto relative mb-16 w-[min(340px,calc(100vw-96px))] rounded-[20px] border border-line bg-white p-4 shadow-[0_18px_40px_-14px_rgba(16,24,40,0.35)]">
          <span className="absolute -right-2 bottom-6 h-4 w-4 rotate-45 border-t border-r border-line bg-white" />
          <button onClick={() => setMsg(null)} className="absolute top-2.5 right-2.5 rounded-full p-1 text-muted hover:bg-slate-100" aria-label="Fechar">
            <X size={15} />
          </button>
          {msg.title && <div className="mb-1 pr-6 font-display text-[15px] font-bold"><FxText text={msg.title} /></div>}
          <p className="text-sm leading-relaxed text-slate-600"><FxText text={msg.text} /></p>
          {msg.actions && msg.actions.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {msg.actions.map((a) => (
                <button
                  key={a.label}
                  onClick={() => runAction(a)}
                  className={`rounded-xl px-3 py-2 text-xs font-bold transition ${a.primary ? 'bg-brand text-white hover:brightness-110' : 'bg-[#f1f2f5] text-ink hover:bg-[#e8e9ee]'}`}
                >
                  <FxText text={a.label} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <button
        onClick={ask}
        className="pointer-events-auto group relative grid place-items-center rounded-full transition hover:-translate-y-1"
        aria-label="Conversar com a Mendi"
        title="Conversar com a Mendi"
      >
        <span className="absolute inset-x-3 bottom-1 h-16 rounded-full bg-brand/15 blur-xl transition group-hover:bg-brand/25" />
        <span key={dance ? `d${dance.n}` : 'nd'} className={`relative inline-block ${dance ? `mendi-dance-${dance.id.replace('dan-', '')}` : ''}`}>
          <Capybara key={msg ? `p-${key}` : 'idle'} pose={dance ? 'comemorando' : (msg?.pose ?? mood ?? idlePose)} size={phone ? (msg ? 72 : 46) : msg ? 104 : 78} className="relative transition-all" />
        </span>
      </button>
    </div>
  )
}
