import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BookOpen, Briefcase, MessageCircleQuestion, Store, Brain, ChevronDown, FileQuestion, CalendarRange, House, Languages, LayoutGrid, Settings, Waypoints } from 'lucide-react'
import { db } from '../db/db'
import { clearPlannedTopics, currentWeekId, removeEmptySeedNotes, dropAiTrack } from '../db/repo'
import { addDays } from '../lib/dates'
import { isPhoneRoute, useIsPhone } from '../lib/phone'
import { PhoneTodayRing, TimerPill } from './TimerPill'
import { useTimerPresence } from '../db/timerPresence'
import { Logo } from './Logo'
import { SyncBadge } from './SyncBadge'
import { cloudLoaded, useSyncStatus } from '../lib/cloud'
import { useTimer } from '../db/hooks'
import { MascotHost } from './MascotHost'
import { PaydayHost, WalletPill, WalletSync } from './Wallet'
import { SearchButton } from './Search'
import { NotePeekButton, NotePeekHost, PEEK_W, usePeekOpen } from './NotePeek'

/** Nome da aba: com o cronômetro ligado (ou sem espaço) fica só o ícone e o nome abre ao passar o mouse.
 * A coluna da grade vai de 0fr a 1fr, então a abertura acompanha a largura exata do nome.
 * essential-motion: anima mesmo com "reduzir animações" ligado no Windows (foi pedido). */
function NavLabel({ text, compact }: { text: string; compact: boolean }) {
  const open = 'group-hover:ml-1.5 group-hover:grid-cols-[1fr] group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:ml-1.5 group-focus-visible:grid-cols-[1fr] group-focus-visible:opacity-100 group-focus-visible:translate-x-0'
  const wide = compact ? '' : '@min-[680px]:ml-1.5 @min-[680px]:grid-cols-[1fr] @min-[680px]:opacity-100 @min-[680px]:translate-x-0'
  return (
    <span className={`nav-label essential-motion ml-0 grid -translate-x-1 grid-cols-[0fr] opacity-0 ${open} ${wide}`}>
      <span className="min-w-0 overflow-hidden whitespace-nowrap">{text}</span>
    </span>
  )
}

const NAV = [
  { to: '/', label: 'Início', icon: House },
  { to: '/calendario', label: 'Semana', icon: CalendarRange },
  { to: '/recuperacao', label: 'Revisar', icon: Brain },
  { to: '/questoes', label: 'Questões', icon: FileQuestion },
  { to: '/caderno', label: 'Caderno', icon: BookOpen },
  { to: '/ingles', label: 'Inglês', icon: Languages },
]
/** Itens secundários: ficam no menu "Mais" para o topo nunca precisar de rolagem. */
const MORE = [
  { to: '/mapa', label: 'Mapa e matérias', hint: 'Memória de cada tópico, matérias e ajustes', icon: Waypoints },
  { to: '/duvida', label: 'Tirar dúvida', hint: 'Pergunte à Mendi sobre qualquer matéria', icon: MessageCircleQuestion },
  { to: '/portfolio', label: 'Portfólio', hint: 'Os projetos que você entregou', icon: Briefcase },
  { to: '/carteira', label: 'Carteira e loja', hint: 'Salário, mesa, casa e a Mendi', icon: Store },
  { to: '/config', label: 'Ajustes', hint: 'Perfil, planejador e backup', icon: Settings },
]

/** Rotas que não exigem o check-in feito (para poder cadastrar antes). */
const FREE_ROUTES = ['/checkin', '/materias', '/config', '/ingles', '/duvida']

export function Layout() {
  const location = useLocation()
  const navigate = useNavigate()
  const weekId = currentWeekId()
  // No fim de semana, a próxima semana já planejada também libera o site
  const status = useLiveQuery(async () => ({ week: (await db.weeks.get(weekId)) ?? (await db.weeks.get(addDays(weekId, 7))) }), [weekId])
  const sync = useSyncStatus()
  const phone = useIsPhone()
  const timing = !!useTimer()
  useTimerPresence()
  const peek = usePeekOpen()
  const [wide, setWide] = useState(() => window.innerWidth >= 1000)
  useEffect(() => {
    const on = () => setWide(window.innerWidth >= 1000)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])

  // Celular: só Início e Semana; qualquer outra tela volta para o Início
  useEffect(() => {
    if (phone && !isPhoneRoute(location.pathname)) navigate('/', { replace: true })
  }, [phone, location.pathname, navigate])

  // Blocos já planejados com um conteúdo: viram só da matéria (uma vez, depois que a nuvem carregou)
  const cleaned = useRef(false)
  useEffect(() => {
    if (cleaned.current || (sync !== 'sincronizado' && sync !== 'local')) return
    cleaned.current = true
    void clearPlannedTopics()
    void removeEmptySeedNotes()
    void dropAiTrack() // a Trilha IA saiu (v158)
  }, [sync])

  useEffect(() => {
    // Espera a nuvem responder: em outro dispositivo a semana pode já existir lá.
    // Se ela ainda não respondeu (erro, rede lenta), não pede check-in: a semana pode estar lá.
    if (sync === 'carregando' || (sync === 'erro' && !cloudLoaded())) return
    if (status && !status.week && !FREE_ROUTES.includes(location.pathname)) navigate('/checkin', { replace: true })
  }, [status, sync, location.pathname, navigate])

  if (phone)
    return (
      <div className="min-h-full pb-20">
        <header className="sticky top-0 z-40 border-b border-line bg-white">
          <div className="flex h-14 items-center justify-between gap-2 px-3">
            <NavLink to="/" className="flex shrink-0 items-center" aria-label="Mendonça, início">
              <Logo />
            </NavLink>
            
            <div className="flex min-w-0 items-center gap-1.5">
              <SearchButton compact />
              <NotePeekButton compact />
              <SyncBadge />
              <PhoneTodayRing />
              <WalletPill full />
            </div>
          </div>
        </header>
        <main key={`/${location.pathname.split('/')[1]}`} className="page-in px-3 py-4">
          <Outlet />
        </main>
        <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-line bg-white" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }} aria-label="Navegação">
          {NAV.filter((n) => ['/', '/calendario', '/recuperacao', '/questoes', '/caderno', '/ingles'].includes(n.to)).map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex min-w-0 flex-col items-center gap-0.5 py-2.5 text-[10px] font-bold ${isActive ? 'text-brand' : 'text-slate-500'}`}>
              <Icon size={21} strokeWidth={2} />
              {label}
            </NavLink>
          ))}
        </nav>
        <MascotHost />
        <WalletSync />
        <PaydayHost />
        <NotePeekHost />
      </div>
    )

  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-40 border-b border-line bg-white">
        <div className="mx-auto flex h-[68px] max-w-[1240px] items-stretch gap-2 px-3 sm:gap-4 sm:px-4">
          <NavLink to="/" className="flex shrink-0 items-center" aria-label="Mendonça, início">
            <Logo />
          </NavLink>
          {/* Com o cronômetro ligado as abas viram só ícones; o nome abre ao passar o mouse */}
          <nav className="@container flex min-w-0 flex-1 items-stretch justify-center gap-0.5">
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                aria-label={label}
                className={({ isActive }) =>
                  `group relative flex items-center px-2 text-[13.5px] font-semibold whitespace-nowrap transition after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:rounded-t-full ${
                    isActive ? 'text-brand after:bg-brand' : 'text-slate-700 after:bg-transparent hover:text-ink'
                  }`
                }
              >
                <Icon size={18} strokeWidth={2} />
                <NavLabel text={label} compact={timing} />
              </NavLink>
            ))}
            <MoreMenu compact={timing} />
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <SearchButton />
            <NotePeekButton />
            <SyncBadge />
            <WalletPill />
            <TimerPill />
          </div>
        </div>
      </header>
      {/* A chave muda a cada página: o conteúdo entra com um deslizar suave.
          Com o Caderno rápido aberto em tela larga, a página encolhe para o lado e fica tudo visível. */}
      <div className="transition-[padding] duration-300" style={{ paddingRight: peek && wide ? PEEK_W : 0 }}>
        <main key={`/${location.pathname.split('/')[1]}`} className="page-in mx-auto max-w-[1240px] px-4 py-6">
          <Outlet />
        </main>
      </div>
      <MascotHost />
      <WalletSync />
      <PaydayHost />
      <NotePeekHost />
    </div>
  )
}

function MoreMenu({ compact }: { compact: boolean }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const active = MORE.some((m) => location.pathname.startsWith(m.to)) || location.pathname.startsWith('/materias')
  useEffect(() => setOpen(false), [location.pathname])
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('mousedown', close)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', esc)
    }
  }, [open])
  return (
    <div ref={ref} className="relative flex items-stretch">
      <button
        onClick={() => setOpen(!open)}
        aria-label="Mais páginas"
        aria-expanded={open}
        aria-haspopup="menu"
        className={`group relative flex items-center px-2 text-[13.5px] font-semibold whitespace-nowrap transition after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:rounded-t-full ${
          active ? 'text-brand after:bg-brand' : 'text-slate-700 after:bg-transparent hover:text-ink'
        }`}
      >
        <LayoutGrid size={18} />
        <NavLabel text="Mais" compact={compact} />
        <ChevronDown size={14} className={`ml-1 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="menu" className="capi-pop absolute top-[calc(100%+6px)] right-0 z-50 w-64 rounded-2xl border border-line bg-white p-1.5 shadow-[0_20px_40px_-16px_rgba(16,24,40,0.35)]">
          {MORE.map(({ to, label, hint, icon: Icon }) => {
            const on = location.pathname.startsWith(to)
            return (
              <button key={to} role="menuitem" onClick={() => navigate(to)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${on ? 'bg-brand-soft' : 'hover:bg-slate-50'}`}>
                <span className={`grid h-9 w-9 place-items-center rounded-xl ${on ? 'bg-brand text-white' : 'bg-[#f1f2f5] text-slate-600'}`}>
                  <Icon size={18} />
                </span>
                <span>
                  <span className={`block text-sm font-bold ${on ? 'text-brand' : ''}`}>{label}</span>
                  <span className="block text-[11px] text-muted">{hint}</span>
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
