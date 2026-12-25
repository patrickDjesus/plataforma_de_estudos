import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Check, Snail, Square, Volume2 } from 'lucide-react'
import { getSpeaker, type Speaker } from '../lib/tts'
import { CEFR, cefrOf, levelProgress, type Cefr } from '../lib/english'
import { AIError, getAI, type AIProvider } from '../lib/ai'
import { KeyboardMicHint, MicButton } from './Voice'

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

/** Voz para ouvir em inglês: undefined enquanto carrega, null se não tem. */
export function useSpeaker(): Speaker | null | undefined {
  const [sp, setSp] = useState<Speaker | null | undefined>(undefined)
  useEffect(() => {
    let alive = true
    void getSpeaker().then((s) => alive && setSp(s))
    return () => {
      alive = false
    }
  }, [])
  return sp
}

/** Ouvir a frase em inglês (some quando não há voz neste aparelho). `slow`: devagar. */
export function ListenButton({ text, small = false, slow = false, className = '' }: { text: string; small?: boolean; slow?: boolean; className?: string }) {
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
    sp.speak(text, { slow })
      .catch(() => undefined)
      .finally(() => setOn(false))
  }
  const name = on ? 'Parar' : slow ? 'Ouvir devagar' : 'Ouvir'
  const Icon = slow ? Snail : Volume2
  return (
    <button
      type="button"
      onClick={click}
      aria-label={name}
      title={name}
      className={`grid shrink-0 place-items-center rounded-full transition hover:scale-110 active:scale-95 ${small ? 'h-8 w-8' : 'h-9 w-9'} ${on ? 'bg-[#6a3fd6] text-white shadow-[0_6px_14px_-6px_#6a3fd6]' : 'bg-[#f3eeff] text-[#6a3fd6] hover:bg-[#e9e0ff]'} ${className}`}
    >
      {on ? <Square size={small ? 11 : 13} fill="currentColor" /> : <Icon size={small ? 15 : 17} />}
    </button>
  )
}

const TONES = {
  violeta: ['#9b6bff', '#6a3fd6'],
  ambar: ['#ffb547', '#e8930b'],
  rosa: ['#f472b6', '#d6337f'],
  cinza: ['#94a3b8', '#5b6478'],
  verde: ['#4ade80', '#16a34a'],
  vermelho: ['#fb7185', '#e11d48'],
} as const

/** Botão de ação do Inglês: degradê, brilho e sobe ao passar o mouse (como "Começar Rush"). */
export function EnBtn({ tone = 'violeta', big = false, className = '', children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof TONES; big?: boolean }) {
  const [from, to] = TONES[tone]
  return (
    <button
      type="button"
      {...rest}
      className={`act-btn en-btn inline-flex items-center justify-center gap-2 rounded-2xl font-display font-bold text-white disabled:opacity-50 ${big ? 'px-6 py-3.5 text-base' : 'px-4 py-2.5 text-[15px]'} ${className}`}
      style={{ background: `linear-gradient(145deg, ${from}, ${to})`, boxShadow: `0 12px 22px -12px ${to}`, ...rest.style }}
    >
      {children}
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
export function SayIt({ onSubmit, onSkip, onInput, disabled = false, placeholder = 'Say it in English…', lang = 'en-US', submitLabel = 'Conferir' }: { onSubmit: (text: string, spoken: boolean) => void; onSkip?: () => void; onInput?: (has: boolean) => void; disabled?: boolean; placeholder?: string; lang?: 'en-US' | 'pt-BR'; submitLabel?: string }) {
  const [text, setText] = useState('')
  const [partial, setPartial] = useState('')
  const ref = useRef(text)
  ref.current = text
  const area = useRef<HTMLTextAreaElement>(null)
  const viaMic = useRef(false)
  // Contra envio duplo: o microfone confere sozinho ao parar e o botão também envia
  const autoT = useRef<number | undefined>(undefined)
  const sent = useRef<{ text: string; at: number } | null>(null)
  useEffect(() => {
    if (!disabled) area.current?.focus()
  }, [disabled])
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      window.clearTimeout(autoT.current)
    }
  }, [])
  const submit = (t = ref.current) => {
    window.clearTimeout(autoT.current)
    const v = t.trim()
    // Caixa que já saiu da tela (o microfone fecha depois): não manda nada
    if (!v || disabled || !alive.current) return
    // Mesmo texto há menos de 5 s: já foi
    if (sent.current && sent.current.text === v && Date.now() - sent.current.at < 5000) return
    sent.current = { text: v, at: Date.now() }
    onSubmit(v, viaMic.current)
    viaMic.current = false
    ref.current = ''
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
            lang={lang === 'en-US' ? 'en' : 'pt-BR'}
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
          {lang === 'en-US' && <KeyboardMicHint className="mt-1" />}
        </div>
        <MicButton
          big
          lang={lang}
          color={EN_COLOR}
          onPartial={setPartial}
          onLive={(on) => {
            if (on) {
              viaMic.current = true
              onInput?.(true)
            }
            // parou de falar: confere sozinho
            else {
              window.clearTimeout(autoT.current)
              autoT.current = window.setTimeout(() => submit(), 250)
            }
          }}
          onFinal={(t) => {
            // Pedaço final que chega atrasado depois de já ter enviado: não volta para a caixa
            const last = sent.current
            if (!ref.current.trim() && last && Date.now() - last.at < 5000 && last.text.toLowerCase().includes(t.trim().toLowerCase())) return
            setText((cur) => join(cur, t))
            ref.current = join(ref.current, t)
          }}
        />
      </div>
      <div className="mt-2.5 flex flex-wrap gap-2">
        <EnBtn onClick={() => submit()} disabled={disabled || !text.trim()}>
          <Check size={17} strokeWidth={3} className="act-ic act-wiggle" /> {submitLabel}
        </EnBtn>
        {onSkip && (
          <EnBtn tone="cinza" onClick={onSkip} disabled={disabled}>
            Não sei
          </EnBtn>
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
