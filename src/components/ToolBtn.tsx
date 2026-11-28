import { Loader2 } from 'lucide-react'
import { ToolIcon, TOOL_COLORS, type ToolName } from './ToolIcon'

/** Botão de ferramenta: selo desenhado + nome. Sobe ao passar o mouse e o desenho ganha vida. */
export function ToolBtn({
  tool,
  label,
  onClick,
  busy,
  busyLabel,
  title,
  variant = 'chip',
}: {
  tool: ToolName
  label: string
  onClick: () => void
  busy?: boolean
  busyLabel?: string
  title?: string
  /** chip: com borda (topo da nota); dock: sem borda (barra flutuante) */
  variant?: 'chip' | 'dock'
}) {
  const to = TOOL_COLORS[tool][1]
  return (
    <button
      onClick={onClick}
      disabled={busy}
      title={title}
      className={`tool-btn essential-motion relative inline-flex items-center gap-2 overflow-hidden font-bold text-ink disabled:cursor-wait ${busy ? 'busy' : ''} ${
        variant === 'chip'
          ? 'rounded-2xl border border-line bg-white py-1 pr-3.5 pl-1 text-[13px] shadow-[0_6px_14px_-10px_rgba(16,24,40,.45)]'
          : 'rounded-[14px] py-1 pr-3.5 pl-1 text-[13.5px] hover:bg-white'
      }`}
      style={{ ['--tool' as string]: to }}
    >
      <span className="relative">
        <ToolIcon name={tool} size={variant === 'chip' ? 30 : 34} />
        {busy && (
          <span className="absolute inset-0 grid place-items-center rounded-[10px] bg-black/25 text-white">
            <Loader2 size={16} className="animate-spin" />
          </span>
        )}
      </span>
      {busy && busyLabel ? busyLabel : label}
    </button>
  )
}
