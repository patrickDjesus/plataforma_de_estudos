import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Check, Square, Volume2 } from 'lucide-react'
import { getSpeaker, type Speaker } from '../lib/tts'
import { CEFR, cefrOf, levelProgress, type Cefr } from '../lib/english'
import { AIError, getAI, type AIProvider } from '../lib/ai'
import { MicButton } from './Voice'
import { Btn } from './ui'

export const EN_COLOR = '#6a3fd6'
export const EN_SOFT = '#f3eeff'

export const CEFR_GRAD: Record<Cefr, [string, string]> = {
  A1: ['#ffd36b', '#e8930b'],
  A2: ['#ffb37a', '#ee6a1d'],
  B1: ['#8aa3ff', '#3e63f2'],
  B2: ['#c09dff', '#6a3fd6'],
  C1: ['#62e3b4', '#0f9f6e'],
  C2: ['#5fd6cc', '#0f766e'],
}

export async function needAI(): Promise<AIProvider> {
  const ai = await getAI()
  if (!ai) throw new AIError('unavailable', 'A IA só funciona com o Mendonça aberto pelo claude.ai.')
  return ai
}
export const aiMsg = (e: unknown, fallback = 'A Mendi não respondeu agora. Tente de novo.') => (e instanceof AIError ? e.message : fallback)
export const strList = (x: unknown, max = 5) => (Array.isArray(x) ? x.map((v) => String(v ?? '').trim()).filter(Boolean).slice(0, max) : [])

export function useSpeaker(): Speaker | null {
  const [sp, setSp] = useState<Speaker | null>(null)
  useEffect(() => {
    let alive = true
    void getSpeaker().then((s) => alive && setSp(s))
    return () => {
      alive = false
    }
  }, [])
  return sp
}

/** Ouvir a frase em inglês (some quando não há voz neste aparelho). */
export function ListenButton({ text, small = false, className = '' }: { text: string; small?: boolean; className?: string }) {
  const sp = useSpeaker()
  const [on, setOn] = useState(false)
  if (!sp || !text.trim()) return null
  const click = () => {
    if (on) {
      sp.stop()
      setOn(false)
      return
    }
    setOn(true)
    sp.speak(text)
      .catch(() => undefined)
      .finally(() => setOn(false))
  }
  return (
    <button
      type="button"
      onClick={click}
      aria-label={on ? 'Parar' : 'Ouvir'}
      title={on ? 'Parar' : 'Ouvir'}
      className={`grid shrink-0 place-items-center rounded-full transition hover:scale-105 ${small ? 'h-7 w-7' : 'h-9 w-9'} ${on ? 'bg-[#6a3fd6] text-white' : 'bg-[#f3eeff] text-[#6a3fd6]'} ${className}`}
    >
      {on ? <Square size={small ? 11 : 13} fill="currentColor" /> : <Volume2 size={small ? 14 : 17} />}
    </button>
  )
}

/** Selo do nível (A1 … C1), desenhado no mesmo estilo dos ícones com degradê. */
export function LevelBadge({ level, cefr, size = 56, dim = false }: { level?: number; cefr?: Cefr; size?: number; dim?: boolean }) {
  const c = cefr ?? cefrOf(level ?? 1)
  const [from, to] = CEFR_GRAD[c]
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={`shrink-0 ${dim ? 'opacity-35 grayscale' : ''}`} aria-label={c}>
      <defs>
        <linearGradient id={`lv-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <rect x="2" y="4" width="44" height="42" rx="13" fill={to} />
      <rect x="2" y="2" width="44" height="42" rx="13" fill={`url(#lv-${id})`} />
      <ellipse cx="17" cy="11" rx="11" ry="4.5" fill="#fff" opacity=".22" />
      <text x="24" y="30" textAnchor="middle" fill="#fff" fontFamily="Sora, sans-serif" fontWeight="800" fontSize="17">
        {c}
      </text>
    </svg>
  )
}

/** Barra de progresso dentro do nível. */
export function LevelBar({ level }: { level: number }) {
  const c = cefrOf(level)
  const next = CEFR[Math.min(CEFR.length - 1, CEFR.indexOf(c) + 1)]
  const pct = Math.round(levelProgress(level) * 100)
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-muted">
        <span>{c}</span>
        <span className="tabular-nums">{pct}%</span>
        <span>{next}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-[#eef0f4]">
        <div className="essential-motion h-full rounded-full transition-[width] duration-700" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${CEFR_GRAD[c][0]}, ${CEFR_GRAD[c][1]})` }} />
      </div>
    </div>
  )
}

/** Ícone em quadradinho com degradê (lucide dentro), como nos cartões do resto do site. */
export function Tile({ from, to, children, size = 40 }: { from: string; to: string; children: ReactNode; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-[13px] text-white shadow-[0_6px_14px_-8px_rgba(16,24,40,.6)]" style={{ width: size, height: size, background: `linear-gradient(135deg, ${from}, ${to})` }}>
      {children}
    </span>
  )
}

const join = (cur: string, t: string) => cur + (cur && !/\s$/.test(cur) ? ' ' : '') + t

/**
 * Resposta em inglês: fale (microfone em inglês) ou digite.
 * Ao parar o microfone, confere sozinho. Enter também confere.
 */
export function SayIt({ onSubmit, onSkip, onInput, disabled = false, placeholder = 'Say it in English…', lang = 'en-US', submitLabel = 'Conferir' }: { onSubmit: (text: string) => void; onSkip?: () => void; onInput?: (has: boolean) => void; disabled?: boolean; placeholder?: string; lang?: 'en-US' | 'pt-BR'; submitLabel?: string }) {
  const [text, setText] = useState('')
  const [partial, setPartial] = useState('')
  const ref = useRef(text)
  ref.current = text
  const area = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (!disabled) area.current?.focus()
  }, [disabled])
  const submit = (t = ref.current) => {
    const v = t.trim()
    if (!v || disabled) return
    onSubmit(v)
    setText('')
    setPartial('')
    onInput?.(false)
  }
  return (
    <div>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <textarea
            ref={area}
            rows={2}
            value={text}
            disabled={disabled}
            placeholder={placeholder}
            onChange={(e) => {
              setText(e.target.value)
              onInput?.(!!e.target.value.trim())
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                submit()
              }
            }}
            className="w-full resize-none rounded-2xl border border-line bg-white px-4 py-3 text-[16px] leading-snug outline-none transition focus:border-[#6a3fd6] focus:ring-4 focus:ring-[#6a3fd6]/10 disabled:opacity-60"
          />
          {partial && <p className="mt-1 truncate text-xs text-muted italic">{partial}…</p>}
        </div>
        <MicButton
          big
          lang={lang}
          color={EN_COLOR}
          onPartial={setPartial}
          onLive={(on) => {
            if (on) onInput?.(true)
            // parou de falar: confere sozinho
            else window.setTimeout(() => submit(), 250)
          }}
          onFinal={(t) => {
            setText((cur) => join(cur, t))
            ref.current = join(ref.current, t)
          }}
        />
      </div>
      <div className="mt-2.5 flex flex-wrap gap-2">
        <Btn variant="primary" onClick={() => submit()} disabled={disabled || !text.trim()}>
          <Check size={16} /> {submitLabel}
        </Btn>
        {onSkip && (
          <Btn variant="muted" onClick={onSkip} disabled={disabled}>
            Não sei
          </Btn>
        )}
      </div>
    </div>
  )
}

/** Barrinhas que pulam enquanto o microfone ouve. */
export function MicBars({ on }: { on: boolean }) {
  return (
    <span className="essential-motion inline-flex h-5 items-end gap-[3px]" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className={`block w-[4px] rounded-full bg-[#6a3fd6] ${on ? 'en-bar' : ''}`} style={{ height: on ? 20 : 6, animationDelay: `${i * 0.12}s`, opacity: on ? 1 : 0.35 }} />
      ))}
    </span>
  )
}
