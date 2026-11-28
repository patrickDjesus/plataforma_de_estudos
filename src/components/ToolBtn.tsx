import type { LucideIcon } from 'lucide-react'
import { Loader2 } from 'lucide-react'

/** Botão de ferramenta no estilo do site: ícone em quadradinho com degradê, sobe ao passar o mouse e o ícone mexe. */
export function ToolBtn({
  icon: Icon,
  label,
  from,
  to,
  onClick,
  busy,
  busyLabel,
  title,
  size = 'md',
}: {
  icon: LucideIcon
  label: string
  from: string
  to: string
  onClick: () => void
  busy?: boolean
  busyLabel?: string
  title?: string
  size?: 'sm' | 'md'
}) {
  const sm = size === 'sm'
  return (
    <button
      onClick={onClick}
      disabled={busy}
      title={title}
      className={`act-btn tool-btn essential-motion inline-flex items-center rounded-xl border border-line bg-white font-bold text-ink shadow-[0_6px_14px_-10px_rgba(16,24,40,.45)] disabled:cursor-wait ${busy ? 'busy' : ''} ${sm ? 'gap-1.5 py-1 pr-2.5 pl-1 text-[12.5px]' : 'gap-2 py-1 pr-3 pl-1 text-[13px]'}`}
      style={{ ['--tool' as string]: to }}
    >
      <span
        className={`grid shrink-0 place-items-center rounded-lg text-white shadow-[0_4px_10px_-4px_var(--tool)] ${sm ? 'h-6 w-6' : 'h-7 w-7'}`}
        style={{ background: `linear-gradient(145deg, ${from}, ${to})` }}
      >
        {busy ? <Loader2 size={sm ? 13 : 15} className="animate-spin" /> : <Icon size={sm ? 13 : 15} strokeWidth={2.3} className="act-ic act-wiggle" />}
      </span>
      {busy && busyLabel ? busyLabel : label}
    </button>
  )
}
