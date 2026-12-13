import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Brain, Briefcase, CalendarCheck2, CircleCheckBig, Code2, Database, Flame, Footprints, GraduationCap, Languages, Link2, Lock, Moon, Mountain, PenLine, Sunrise, Target, Timer, Trophy, Wrench, Zap, type LucideIcon } from 'lucide-react'
import { loadAchievementExtras } from '../db/achievements'
import { db } from '../db/db'
import { achievements, computeStats, type AchievementIcon } from '../lib/achievements'
import { tint } from '../lib/colors'
import { fmtDuration } from '../lib/dates'

export const ACHIEVEMENT_ICONS: Record<AchievementIcon, LucideIcon> = {
  footprints: Footprints,
  timer: Timer,
  flame: Flame,
  calendar: CalendarCheck2,
  mountain: Mountain,
  graduation: GraduationCap,
  languages: Languages,
  brain: Brain,
  link: Link2,
  pen: PenLine,
  sunrise: Sunrise,
  moon: Moon,
  trophy: Trophy,
  zap: Zap,
  code: Code2,
  database: Database,
  briefcase: Briefcase,
  check: CircleCheckBig,
  target: Target,
  wrench: Wrench,
}

/** Lê tudo que a gamificação precisa. */
export function useStats() {
  return useLiveQuery(async () => {
    const [cards, sessions, blocks, reviews, notes, subjects, unlocked, extra] = await Promise.all([
      db.cards.toArray(),
      db.sessions.toArray(),
      db.blocks.toArray(),
      db.reviews.toArray(),
      db.notes.toArray(),
      db.subjects.toArray(),
      db.achievements.toArray(),
      loadAchievementExtras(),
    ])
    return { stats: computeStats({ sessions, blocks, reviews, notes, subjects, cards, extra }), unlocked: new Map(unlocked.map((u) => [u.id, u.unlockedAt])) }
  }, [])
}

export function AchievementsSection() {
  const data = useStats()
  const list = useMemo(() => (data ? achievements(data.stats) : []), [data])
  if (!data) return null
  const { stats } = data
  const got = list.filter((a) => a.unlocked).length

  return (
    <div className="space-y-5">
      {/* Seu histórico (sem nível nem XP: o progresso agora é só o rank) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          [fmtDuration(stats.totalSeconds), 'estudadas'],
          [String(stats.doneBlocks), 'blocos feitos'],
          [String(stats.reviewsDone), 'revisões'],
          [`${stats.longestStreak} dias`, 'maior sequência'],
        ].map(([v, l]) => (
          <div key={l} className="rounded-[18px] border border-line p-4">
            <div className="font-display text-2xl font-extrabold tabular-nums">{v}</div>
            <div className="text-xs text-muted">{l}</div>
          </div>
        ))}
      </div>

      {/* Conquistas */}
      <div className="rounded-[18px] border border-line p-5">
        <h3 className="mb-4 flex items-center gap-2 font-sans text-sm font-semibold">
          <Trophy size={18} /> Conquistas
          <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand">
            {got}/{list.length}
          </span>
        </h3>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-3">
          {list.map((a) => {
            const Icon = ACHIEVEMENT_ICONS[a.icon]
            const when = data.unlocked.get(a.id)
            return (
              <div key={a.id} className={`relative flex flex-col items-center rounded-2xl border p-4 text-center transition ${a.unlocked ? 'border-transparent' : 'border-line bg-[#fafbfc]'}`} style={a.unlocked ? { background: tint(a.color, 0.08), boxShadow: `inset 0 0 0 1.5px ${tint(a.color, 0.35)}` } : undefined}>
                <span
                  className={`subject-icon mb-2 h-14 w-14 rounded-[18px] ${a.unlocked ? '' : 'grayscale'}`}
                  style={{ background: a.unlocked ? `linear-gradient(145deg, ${a.color}, color-mix(in srgb, ${a.color} 70%, #000))` : 'linear-gradient(145deg,#cfd4de,#a9b0be)' }}
                >
                  {a.unlocked ? <Icon size={26} /> : <Lock size={22} />}
                </span>
                <div className="font-display text-sm font-bold">{a.title}</div>
                <div className="mt-0.5 text-xs text-muted">{a.description}</div>
                {a.unlocked ? (
                  <div className="mt-2 text-[11px] font-semibold" style={{ color: a.color }}>
                    Desbloqueada{when ? ` em ${new Date(when).toLocaleDateString('pt-BR')}` : ''}
                  </div>
                ) : (
                  <div className="mt-2 w-full">
                    <div className="h-1.5 overflow-hidden rounded-full bg-[#eceef3]">
                      <div className="h-full rounded-full" style={{ width: `${(a.value / a.target) * 100}%`, background: a.color }} />
                    </div>
                    <div className="mt-1 text-[11px] text-muted tabular-nums">
                      {a.value}/{a.target}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
