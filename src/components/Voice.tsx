import { useEffect, useRef, useState, type TextareaHTMLAttributes } from 'react'
import { Mic, Square } from 'lucide-react'
import { getVoice, VOICE_ERRORS, type VoiceEngine, type VoiceLang } from '../lib/voice'
import { Fx } from './Fx'

/** Indicador de carregamento animado (continua girando mesmo com "reduzir movimento"). */
export function Spinner({ size = 18, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <span className="essential-motion inline-flex items-center gap-[3px]" style={{ height: size }} role="status" aria-label="Carregando">
      {[0, 1, 2].map((i) => (
        <span key={i} className="spinner-dot rounded-full" style={{ width: size / 3.2, height: size / 3.2, background: color, animationDelay: `${i * 0.15}s` }} />
      ))}
    </span>
  )
}

/**
 * Sem ditado aqui (app do Claude no celular não tem): avisa para usar o microfone do próprio teclado,
 * que escreve na caixa como se fosse digitado.
 */
export function KeyboardMicHint({ className = '', en = true }: { className?: string; en?: boolean }) {
  const [none, setNone] = useState(false)
  useEffect(() => {
    let alive = true
    void getVoice().then((e) => alive && setNone(!e))
    return () => {
      alive = false
    }
  }, [])
  if (!none) return null
  return (
    <p className={`flex items-center gap-1.5 text-[12px] font-semibold text-[#6a3fd6] ${className}`}>
      <Mic size={13} className="shrink-0" /> Fale pelo microfone do teclado{en ? ' (teclado em inglês)' : ''}.
    </p>
  )
}

/** Botão de microfone: o que você fala vira texto (anexado ao campo). */
export function MicButton({ onFinal, onPartial, onLive, color = '#3e63f2', className = '', big = false, lang }: { onFinal: (t: string) => void; onPartial?: (t: string) => void; onLive?: (on: boolean) => void; color?: string; className?: string; big?: boolean; lang?: VoiceLang }) {
  const [engine, setEngine] = useState<VoiceEngine | null>(null)
  const [on, setOn] = useState(false)
  const [msg, setMsg] = useState('')
  // pulso a cada palavra nova que o ditado entende
  const [beat, setBeat] = useState(0)
  const heard = useRef(0)
  useEffect(() => {
    getVoice().then(setEngine)
  }, [])
  useEffect(() => () => engine?.stop(), [engine])
  if (!engine) return null

  const toggle = () => {
    if (on) {
      engine.stop()
      return
    }
    setMsg('')
    setOn(true)
    onLive?.(true)
    heard.current = 0
    const bump = (t: string) => {
      const n = t.trim() ? t.trim().split(/\s+/).length : 0
      if (n > heard.current) setBeat((b) => b + 1)
      heard.current = n
    }
    engine.start({
      onPartial: (t) => {
        bump(t)
        onPartial?.(t)
      },
      onFinal: (t) => {
        bump(t)
        heard.current = 0
        if (t) onFinal(t)
      },
      onEnd: (reason) => {
        setOn(false)
        onLive?.(false)
        onPartial?.('')
        if (reason && VOICE_ERRORS[reason]) setMsg(VOICE_ERRORS[reason])
      },
    }, lang)
  }
  return (
    <span className={`inline-flex flex-col items-end ${className}`}>
      <button
        type="button"
        onClick={toggle}
        className={`essential-motion relative grid place-items-center text-white shadow-md transition hover:scale-105 ${big ? 'h-11 w-14 rounded-[14px]' : 'h-10 w-10 rounded-full'} ${on ? 'mic-live' : ''}`}
        style={{ background: on ? '#ef4444' : color }}
        title={on ? 'Parar de ditar' : 'Falar em vez de digitar'}
        aria-label={on ? 'Parar de ditar' : 'Ditar por voz'}
      >
        {on ? <Square size={big ? 16 : 14} fill="currentColor" /> : <Mic size={big ? 22 : 18} />}
        {on && beat > 0 && <span key={beat} className="mic-ping pointer-events-none absolute inset-0 rounded-[inherit]" />}
      </button>
      {msg && <span className="mt-1 max-w-56 text-right text-[11px] text-rose-600">{msg}</span>}
    </span>
  )
}

/** Campo de texto com microfone: digite ou fale. */
export function VoiceTextarea({ value, onValue, color, ...rest }: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> & { value: string; onValue: (v: string) => void; color?: string }) {
  const [partial, setPartial] = useState('')
  const ref = useRef(value)
  ref.current = value
  return (
    <div className="relative">
      <textarea {...rest} value={value} onChange={(e) => onValue(e.target.value)} className={`${rest.className ?? ''} pr-14`} />
      <MicButton
        color={color}
        className="absolute right-2.5 bottom-2.5"
        onPartial={setPartial}
        onFinal={(t) => {
          const cur = ref.current
          onValue(cur + (cur && !/\s$/.test(cur) ? ' ' : '') + t)
        }}
      />
      {partial && <p className="mt-1 text-xs text-muted italic"><Fx name="mic" /> {partial}…</p>}
    </div>
  )
}
