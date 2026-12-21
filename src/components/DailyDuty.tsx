import { useEffect, useRef, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, ChevronRight, Lock } from 'lucide-react'
import { useDuty, useStreakFolgas } from '../db/daily'
import { DUTY_QUESTIONS, lightUsedThisWeek } from '../lib/dailyDuty'
import { toISODate } from '../lib/dates'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { showMascot } from '../lib/mascotBus'

/* Ícones desenhados de cada missão (mesmo estilo dos ícones das matérias). */
function Badge({ from, to, children }: { from: string; to: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 48 48" width="46" height="46" className="shrink-0" aria-hidden>
      <rect x="2" y="4" width="44" height="42" rx="13" fill={to} />
      <rect x="2" y="2" width="44" height="42" rx="13" fill={`url(#dd-${from.slice(1)})`} />
      <defs>
        <linearGradient id={`dd-${from.slice(1)}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <ellipse cx="17" cy="11" rx="11" ry="4.5" fill="#fff" opacity=".22" />
      {children}
    </svg>
  )
}
const CodeArt = (
  <Badge from="#3fdba5" to="#0f8a63">
    <rect x="10" y="12" width="28" height="22" rx="4" fill="#16181d" />
    <path d="M17 19 l-4 4 4 4 M31 19 l4 4 -4 4 M26 17 l-4 12" fill="none" stroke="#7ef0b5" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </Badge>
)
const SqlArt = (
  <Badge from="#5fcbff" to="#0b5cad">
    <path d="M13 15 v16 a11 4 0 0 0 22 0 v-16" fill="#c6f0ff" />
    <path d="M13 20.5 a11 4 0 0 0 22 0 M13 26 a11 4 0 0 0 22 0" fill="none" stroke="#0b5cad" strokeWidth="2.2" />
    <ellipse cx="24" cy="15" rx="11" ry="4" fill="#fff" />
  </Badge>
)
const QuestionsArt = (
  <Badge from="#ffb15e" to="#e2551b">
    <rect x="13" y="10" width="22" height="27" rx="3.5" fill="#fff" />
    <path d="M17 17 l2 2 3.5 -3.5 M17 24 l2 2 3.5 -3.5" fill="none" stroke="#22b573" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M25 17.5 h6 M25 24.5 h6 M17 31 h14" stroke="#e2551b" strokeWidth="2.2" strokeLinecap="round" />
  </Badge>
)
const EnglishArt = (
  <Badge from="#b38cff" to="#6a3fd6">
    <path d="M10 13 a5 5 0 0 1 5 -5 h18 a5 5 0 0 1 5 5 v12 a5 5 0 0 1 -5 5 h-11 l-6 5.5 v-5.5 h-1 a5 5 0 0 1 -5 -5 z" fill="#fff" />
    <text x="24" y="24.5" textAnchor="middle" fill="#6a3fd6" fontFamily="Sora, sans-serif" fontWeight="800" fontSize="11.5">EN</text>
    <circle cx="36" cy="33" r="5.5" fill="#ffd34d" />
    <path d="M33.6 33 l1.7 1.7 3.1 -3.2" fill="none" stroke="#6a3fd6" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </Badge>
)

/**
 * Missões obrigatórias do dia: 1 desafio de código, 1 de banco de dados, 10 questões e o treino de inglês.
 * O dia só fecha com todas.
 */
export function DailyDuty({ compact = false }: { compact?: boolean }) {
  const duty = useDuty()
  const { light } = useStreakFolgas()
  const navigate = useNavigate()
  const box = useRef<HTMLDivElement>(null)

  // Fechou o dia: comemora uma vez
  useEffect(() => {
    if (!duty?.done) return
    const key = 'mendonca-duty-day'
    const today = toISODate(new Date())
    let seen = ''
    try {
      seen = localStorage.getItem(key) ?? ''
      localStorage.setItem(key, today)
    } catch {
      /* ok */
    }
    if (seen === today) return
    playSfx('ok')
    const [x, y] = centerOf(box.current)
    confetti(x, y, 90, ['#22b573', '#38bdf8', '#ffd34d', '#ffffff'])
    showMascot({ pose: 'comemorando', title: 'Dia fechado!', text: duty.english === undefined ? 'Código, banco e questões: o obrigatório de hoje está feito.' : 'Código, banco, questões e inglês: o obrigatório de hoje está feito.', autoHideMs: 7000 })
  }, [duty?.done])

  if (!duty) return null
  const items = [
    { id: 'codigo', art: CodeArt, title: 'Missão de código', short: 'Código', sub: duty.code ? 'Resolvida hoje' : '1 desafio ou tarefa da empresa', ok: duty.code, color: '#0f8a63' },
    { id: 'banco', art: SqlArt, title: 'Banco de dados', short: 'Banco', sub: duty.sql ? 'Resolvido hoje' : '1 desafio de SQL', ok: duty.sql, color: '#0b5cad' },
    { id: 'rush', to: '/questoes?aba=rush&rapido=1', art: QuestionsArt, title: `${DUTY_QUESTIONS} questões`, sub: `${Math.min(duty.questions, DUTY_QUESTIONS)}/${DUTY_QUESTIONS} feitas`, ok: duty.questions >= DUTY_QUESTIONS, color: '#e2551b', progress: Math.min(1, duty.questions / DUTY_QUESTIONS) },
    ...(duty.english === undefined ? [] : [{ id: 'ingles', art: EnglishArt, title: 'Inglês', sub: duty.english ? 'Treino feito' : 'Treino de 10 min', ok: duty.english, color: '#6a3fd6', to: '/ingles' }]),
  ] as { id: string; art: ReactNode; title: string; short?: string; sub: string; ok: boolean; color: string; progress?: number; to?: string }[]
  const words = ['', '', '', 'três', 'quatro']

  return (
    <div ref={box} className={`duty-card relative overflow-hidden rounded-[22px] border-2 bg-white ${compact ? 'p-3.5' : 'p-4 sm:p-5'} ${duty.done ? 'border-[#9fe6cb]' : 'border-[#ffd7a3]'}`}>
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={`grid h-8 w-8 place-items-center rounded-xl text-white ${duty.done ? 'bg-[#22b573]' : 'bg-[#121826]'}`}>{duty.done ? <Check size={17} strokeWidth={3} /> : <Lock size={15} />}</span>
        <div className="leading-tight">
          <div className="font-display text-[15px] font-bold">{duty.done ? 'Dia fechado' : 'Obrigatório de hoje'}</div>
          <div className="text-xs text-muted">{duty.done ? 'Tudo feito. O resto do dia é lucro.' : light.has(toISODate(new Date())) ? 'Dia leve: o inglês segurou a sequência hoje.' : duty.english !== undefined && new Date().getDay() !== 0 && !lightUsedThisWeek(light, toISODate(new Date())) ? `O dia fecha com as ${words[duty.total]} missões. Sem tempo? Só o inglês segura a sequência (1×/semana).` : `O dia só fecha com as ${words[duty.total]} missões.`}</div>
        </div>
        <span className="ml-auto flex items-center gap-1" aria-label={`${duty.count} de ${duty.total}`}>
          {Array.from({ length: duty.total }, (_, i) => (
            <span key={i} className={`essential-motion h-2.5 w-7 rounded-full transition-colors duration-500 ${i < duty.count ? 'bg-[#22b573]' : 'bg-[#e6e8ee]'}`} />
          ))}
          <b className="ml-1.5 font-display text-sm tabular-nums">{duty.count}/{duty.total}</b>
        </span>
      </div>
      {/* No celular: quadradinhos lado a lado */}
      <div className={`grid gap-2 sm:gap-2.5 ${items.length === 4 ? 'grid-cols-4 sm:grid-cols-2 xl:grid-cols-4' : 'grid-cols-3'}`}>
        {items.map((it) => (
          <button
            key={it.id}
            onClick={() => navigate(it.to ?? `/questoes?aba=${it.id}`)}
            className={`duty-item group flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-2.5 text-center transition sm:flex-row sm:gap-3 sm:px-3 sm:text-left ${it.ok ? 'border-[#c9f0de] bg-[#f1fbf6]' : 'border-line bg-white hover:-translate-y-0.5 hover:shadow-[0_10px_20px_-14px_rgba(16,24,40,.45)]'}`}
          >
            <span className="relative">
              {it.art}
              {it.ok && (
                <span className="duty-check absolute -right-1.5 -bottom-1.5 grid h-5 w-5 place-items-center rounded-full border-2 border-white bg-[#22b573] text-white">
                  <Check size={11} strokeWidth={3.5} />
                </span>
              )}
            </span>
            <span className="w-full min-w-0 flex-1">
              <span className={`block text-xs leading-tight font-bold sm:text-sm ${it.ok ? 'text-[#0f8a63]' : ''}`}>
                {items.length === 4 && it.short ? (
                  <>
                    <span className="sm:hidden">{it.short}</span>
                    <span className="max-sm:hidden">{it.title}</span>
                  </>
                ) : (
                  it.title
                )}
              </span>
              <span className="hidden text-xs text-muted sm:block">{it.sub}</span>
              {/* celular: o número dentro do quadrinho (o texto de baixo não cabe) */}
              <span className={`block text-[11px] font-extrabold tabular-nums sm:hidden ${it.ok ? 'text-[#0f8a63]' : 'text-muted'}`}>{it.ok ? 'feito' : it.id === 'rush' ? `${Math.min(duty.questions, DUTY_QUESTIONS)}/${DUTY_QUESTIONS}` : '0/1'}</span>
              {it.progress !== undefined && !it.ok && (
                <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[#f1f2f5]">
                  <span className="essential-motion block h-full rounded-full transition-[width] duration-700" style={{ width: `${it.progress * 100}%`, background: it.color }} />
                </span>
              )}
            </span>
            {!it.ok && <ChevronRight size={16} className="hidden shrink-0 text-muted transition sm:block group-hover:translate-x-0.5" style={{ color: it.color }} />}
          </button>
        ))}
      </div>
    </div>
  )
}
