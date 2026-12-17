import type { CSSProperties } from 'react'

/**
 * Botões das barras do editor no padrão do site (act-btn + degradê 145° + sombra da cor).
 * Uso: <button {...ide('run')} onClick=…>. Nunca voltar ao botão chapado rounded-lg text-xs.
 */
export type IdeTone = 'run' | 'send' | 'ok' | 'teal' | 'hint' | 'warn' | 'ghost' | 'danger'

const GRAD: Record<Exclude<IdeTone, 'ghost'>, [string, string, string]> = {
  run: ['#7d95ff', '#3e63f2', '#fff'],
  send: ['#4cc6ff', '#0b84d6', '#fff'],
  ok: ['#3fdca9', '#0c9c6c', '#fff'],
  teal: ['#3fd6d0', '#0f9690', '#fff'],
  hint: ['#ffd84f', '#f2a516', '#3a2500'],
  warn: ['#ffa27a', '#ea5f2c', '#fff'],
  danger: ['#ef4444', '#991b1b', '#fff'],
}

const BASE =
  'act-btn inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 font-display text-[13px] font-bold disabled:pointer-events-none disabled:opacity-40'

export function ide(tone: IdeTone, extra = ''): { className: string; style: CSSProperties } {
  if (tone === 'ghost')
    return {
      className: `${BASE} border border-white/15 bg-white/[.08] text-white hover:bg-white/[.16] ${extra}`,
      style: { boxShadow: '0 8px 16px -12px rgba(0,0,0,.8)' },
    }
  const [from, to, ink] = GRAD[tone]
  return {
    className: `${BASE} ${extra}`,
    style: { background: `linear-gradient(145deg, ${from}, ${to})`, color: ink, boxShadow: `0 10px 18px -10px ${to}` },
  }
}
