import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, RotateCcw, Send, Siren } from 'lucide-react'

/*
 * Janela por cima do pedido de agora: o pedido urgente (carta "Urgente!", com relógio de
 * verdade) ou o relatório que voltou (carta "Bug que volta"). Enquanto ela está aberta, o
 * pedido de agora fica parado atrás.
 */
export function SideTaskModal({
  kind,
  who,
  title,
  message,
  deadline,
  error,
  busy,
  onSubmit,
  onGiveUp,
  onTimeout,
  children,
}: {
  kind: 'urgente' | 'volta'
  who: string
  title: string
  message: string
  deadline?: number
  error?: string
  busy?: boolean
  onSubmit: () => void
  onGiveUp: () => void
  onTimeout?: () => void
  children: ReactNode
}) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!deadline) return
    const t = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(t)
  }, [deadline])
  const left = deadline ? Math.max(0, deadline - now) : 0
  useEffect(() => {
    if (deadline && left <= 0) onTimeout?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadline, left <= 0])
  const urgent = kind === 'urgente'
  const total = 6 * 60_000
  const mmss = `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}`
  const c = urgent ? '#ef4444' : '#f97316'
  return createPortal(
    <div className="fin-dark fixed inset-0 z-[90] bg-[rgba(10,6,14,.78)] backdrop-blur-[2px]">
      {urgent && <div aria-hidden="true" className="heat-vignette heat-v5" />}
      <div className="flex h-full justify-center sm:p-4">
        <div className="fin-pop relative flex h-full w-full max-w-[1320px] flex-col overflow-hidden bg-white shadow-[0_30px_60px_-20px_rgba(0,0,0,.6)] sm:rounded-[24px]">
          <div className="relative shrink-0 overflow-hidden px-4 py-3 text-white sm:px-5" style={{ background: urgent ? 'linear-gradient(110deg, #7f1d1d, #ef4444)' : 'linear-gradient(110deg, #7c2d12, #f97316)' }}>
            {urgent && <span className="heat-alarm absolute inset-0 opacity-60" />}
            <div className="relative flex items-center gap-3">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/15 ${urgent ? 'curse-alarm' : ''}`}>{urgent ? <Siren size={20} /> : <RotateCcw size={20} />}</span>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-extrabold tracking-[0.2em] text-white/80 uppercase">{urgent ? 'Urgente' : 'Voltou'} · {who}</div>
                <div className="truncate font-display text-lg font-extrabold sm:text-xl">{title}</div>
              </div>
              {deadline && (
                <div className="shrink-0 text-right">
                  <div className="font-display text-2xl font-extrabold tabular-nums">{mmss}</div>
                  <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-white/25">
                    <span className="block h-full rounded-full bg-white transition-[width]" style={{ width: `${(left / total) * 100}%` }} />
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="thin-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 sm:overflow-hidden sm:p-4">
            <p className="thin-scroll max-h-[96px] shrink-0 overflow-y-auto rounded-2xl rounded-tl-md bg-[#f1f4f9] px-3.5 py-2.5 text-sm whitespace-pre-wrap text-slate-800">{message}</p>
            {children}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-t border-[#eef0f4] px-3 py-3 sm:px-4">
            <button onClick={onSubmit} disabled={busy} className="act-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold text-white disabled:opacity-60" style={{ background: `linear-gradient(145deg, ${c}, ${urgent ? '#991b1b' : '#9a3412'})` }}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Entregar
            </button>
            {error && <p className="min-w-0 flex-1 text-sm font-semibold" style={{ color: c }}>{error}</p>}
            <button onClick={onGiveUp} className="ml-auto text-[13px] font-semibold text-muted hover:text-rose-600">
              {urgent ? 'Não vou conseguir' : 'Deixar pra lá'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
