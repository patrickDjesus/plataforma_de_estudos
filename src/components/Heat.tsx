import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, Coins, Flame, Timer } from 'lucide-react'
import { getKV, setKV, useKV } from '../db/kv'
import { HEAT, HEAT_KEY, fmtDuration, heatOf, type HeatPrefs } from '../lib/heat'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { Capybara } from './Capybara'
import { FireCanvas } from './FireCanvas'

/** Última dificuldade escolhida na trilha (código ou banco). */
export function useHeatPref(track: 'codigo' | 'banco'): [number, (h: number) => void] {
  const prefs = useKV<HeatPrefs>(HEAT_KEY, {})
  const [local, setLocal] = useState<number | null>(null)
  const value = local ?? prefs?.[track] ?? 1
  const set = (h: number) => {
    setLocal(h)
    void getKV<HeatPrefs>(HEAT_KEY, {}).then((cur) => setKV(HEAT_KEY, { ...cur, [track]: h }))
  }
  return [value, set]
}

const pct = (b: number) => `+${Math.round(b * 100)}%`

/** Medidor de arrastar: quanto mais para a direita, mais caos (e mais salário). */
export function HeatMeter({ value, onChange }: { value: number; onChange: (h: number) => void }) {
  const h = heatOf(value)
  const [bump, setBump] = useState(0)
  return (
    <div key={h.lv >= 5 ? `s${bump}` : 'n'} className={`heat-meter mb-5 rounded-[20px] border bg-white p-4 transition-colors ${h.lv >= 5 ? 'heat-shake' : ''}`} style={{ borderColor: h.lv === 1 ? 'var(--color-line, #e6e8ee)' : `${h.color}55` }}>
      <div className="mb-3 flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white transition-[background]" style={{ background: `linear-gradient(145deg, ${h.from}, ${h.to})` }}>
          <Flame size={20} strokeWidth={2.4} className={h.lv >= 3 ? 'heat-flicker' : ''} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold tracking-wider text-muted uppercase">Dificuldade</div>
          <div className="font-display text-xl leading-tight font-extrabold" style={{ color: h.color }}>
            {h.lv}. {h.name}
          </div>
        </div>
        <span className="shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold" style={{ background: h.lv === 1 ? '#f1f2f5' : `${h.color}18`, color: h.lv === 1 ? '#64748b' : h.color }}>
          {h.bonus ? `${pct(h.bonus)} salário` : 'Salário normal'}
        </span>
      </div>
      <input
        type="range"
        min={1}
        max={5}
        step={1}
        value={h.lv}
        aria-label="Dificuldade"
        onChange={(e) => {
          const v = Number(e.target.value)
          if (v !== h.lv) {
            playSfx(v > h.lv ? 'pop' : 'blip')
            if (v === 5) setBump((b) => b + 1)
          }
          onChange(v)
        }}
        className="heat-range w-full"
        style={{ ['--heat-pos' as string]: `${((h.lv - 1) / 4) * 100}%`, ['--heat-c' as string]: h.color }}
      />
      <div className="mt-1 grid grid-cols-5 text-center text-[10.5px] font-bold">
        {HEAT.map((x) => (
          <button key={x.lv} onClick={() => onChange(x.lv)} className="truncate px-0.5 transition" style={{ color: x.lv === h.lv ? x.color : '#9aa3b5' }}>
            {x.name}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-slate-600">{h.tag}</p>
    </div>
  )
}

/** Pílula da dificuldade do projeto. */
export function HeatChip({ heat, dark }: { heat?: number; dark?: boolean }) {
  const h = heatOf(heat)
  if (h.lv === 1) return null
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-extrabold ${dark ? 'bg-black/25 text-white' : ''}`} style={dark ? undefined : { background: `${h.color}18`, color: h.color }}>
      <Flame size={12} strokeWidth={2.6} className="heat-flicker" /> {h.name} · {pct(h.bonus)}
    </span>
  )
}

/** Efeito por cima de uma faixa: tinta vermelha, brasas subindo e fogo embaixo. */
export function HeatFx({ heat }: { heat?: number }) {
  const lv = heatOf(heat).lv
  if (lv === 1) return null
  const fire = [null, null, { h: 0.2, i: 0.22, e: 5 }, { h: 0.55, i: 0.7, e: 9 }, { h: 0.85, i: 1, e: 16 }][lv - 1]
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      <span className="absolute inset-0" style={{ background: `linear-gradient(180deg, transparent 30%, rgba(220,38,38,${[0, 0.08, 0.18, 0.3, 0.42][lv - 1]}))` }} />
      {lv >= 5 && <span className="heat-alarm absolute inset-0" />}
      {fire && <FireCanvas height={fire.h} intensity={fire.i} embers={fire.e} />}
    </span>
  )
}

/** Borda vermelha na tela inteira a partir do nível 3 (pulsa no 4 e 5). */
export function HeatVignette({ heat }: { heat?: number }) {
  const lv = heatOf(heat).lv
  if (lv < 3) return null
  return createPortal(<div aria-hidden="true" className={`heat-vignette heat-v${lv}`} />, document.body)
}

/** Cores da faixa: o degradê vai para o vermelho com a dificuldade. */
export const heatColors = (heat: number | undefined, from: string, to: string) => {
  const h = heatOf(heat)
  return h.lv === 1 ? { from, to } : { from: h.from, to: h.to }
}

function useCountUp(target: number, ms: number, start: boolean) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (!start) return
    let raf = 0
    const t0 = performance.now()
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms)
      setV(target * (1 - Math.pow(1 - k, 3)))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, ms, start])
  return v
}

export interface DeliveryInfo {
  title: string
  ms: number
  base: number
  heat?: number
  score: number
  last?: boolean
}

/** Tela de pedido entregue: tempo que levou e o salário caindo. */
export function DeliveryShow({ info, onClose, children }: { info: DeliveryInfo | null; onClose: () => void; children?: ReactNode }) {
  const h = heatOf(info?.heat)
  const total = info ? Math.round(info.base * (1 + h.bonus)) : 0
  const [phase, setPhase] = useState(0)
  const card = useRef<HTMLDivElement>(null)
  const ms = useCountUp(info?.ms ?? 0, 1100, phase >= 1)
  const money = useCountUp(total, 1300, phase >= 2)
  useEffect(() => {
    if (!info) return
    setPhase(0)
    const a = window.setTimeout(() => setPhase(1), 350)
    const b = window.setTimeout(() => setPhase(2), 1150)
    const c = window.setTimeout(() => {
      setPhase(3)
      playSfx('cash')
      const [x, y] = centerOf(card.current)
      confetti(x, y, h.lv >= 4 ? 90 : 60, h.lv >= 3 ? ['#ff7a1a', '#ffd34d', '#ffffff', '#e0221b'] : ['#38bdf8', '#ffd34d', '#ffffff', '#2fcf9b'])
    }, 2500)
    playSfx('ok')
    return () => [a, b, c].forEach((t) => window.clearTimeout(t))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info])
  useEffect(() => {
    if (!info) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [info, onClose])
  if (!info) return null
  return createPortal(
    <div className="fixed inset-0 z-[90] grid place-items-center bg-[#0b1020]/55 p-4 backdrop-blur-[3px]" onClick={onClose}>
      <div ref={card} onClick={(e) => e.stopPropagation()} className="deliver-in relative w-full max-w-[420px] overflow-hidden rounded-[28px] bg-white text-center shadow-[0_40px_80px_-30px_rgba(0,0,0,.6)]">
        <div className="relative overflow-hidden px-6 pt-6 pb-14 text-white" style={{ background: `linear-gradient(135deg, ${h.from}, ${h.to})` }}>
          <HeatFx heat={info.heat} />
          <div className="relative text-[11px] font-extrabold tracking-[.16em] uppercase opacity-85">{info.last ? 'Último pedido' : 'Pedido entregue'}</div>
          <div className="relative mt-1 font-display text-[22px] leading-tight font-extrabold">{info.title}</div>
        </div>
        <span className="deliver-check absolute top-[86px] left-1/2 grid h-16 w-16 -translate-x-1/2 place-items-center rounded-full border-4 border-white bg-[#22c55e] text-white shadow-[0_10px_20px_-8px_rgba(34,197,94,.9)]">
          <Check size={34} strokeWidth={3.4} />
        </span>
        <div className="px-6 pt-12 pb-6">
          <div className="grid grid-cols-2 gap-3">
            <div className={`rounded-2xl bg-[#f4f6fb] px-3 py-3 transition ${phase >= 1 ? 'opacity-100' : 'opacity-30'}`}>
              <div className="flex items-center justify-center gap-1 text-[11px] font-bold tracking-wider text-muted uppercase">
                <Timer size={13} /> Tempo
              </div>
              <div className="mt-1 font-display text-2xl font-extrabold tabular-nums">{fmtDuration(ms)}</div>
            </div>
            <div className={`relative rounded-2xl px-3 py-3 transition ${phase >= 2 ? 'bg-[#fff8e1] opacity-100' : 'bg-[#f4f6fb] opacity-30'}`}>
              <div className="flex items-center justify-center gap-1 text-[11px] font-bold tracking-wider text-[#a16207] uppercase">
                <Coins size={13} /> Salário
              </div>
              <div className={`mt-1 font-display text-2xl font-extrabold text-[#a16207] tabular-nums ${phase >= 3 ? 'deliver-pulse' : ''}`}>R$ {Math.round(money)}</div>
              {phase >= 3 &&
                Array.from({ length: 7 }, (_, i) => (
                  <span key={i} className="deliver-coin absolute top-1/2 left-1/2 h-4 w-4 rounded-full border-2 border-[#d4a017] bg-[#ffd34d]" style={{ ['--dx' as string]: `${(i - 3) * 26}px`, animationDelay: `${i * 0.05}s` }} />
                ))}
            </div>
          </div>
          <div className={`mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-bold transition ${phase >= 3 ? 'opacity-100' : 'opacity-0'}`}>
            <span className="rounded-full bg-[#eef2ff] px-2.5 py-1 text-[#3e63f2]">Nota {String(info.score).replace('.', ',')}</span>
            {h.lv > 1 && (
              <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1" style={{ background: `${h.color}18`, color: h.color }}>
                <Flame size={12} /> R$ {info.base} {pct(h.bonus)} {h.name}
              </span>
            )}
          </div>
          <div className="mt-4 flex items-center justify-center gap-3">
            <Capybara pose={h.lv >= 5 ? 'chorando' : 'comemorando'} size={58} />
            <button onClick={onClose} className="act-btn rounded-2xl px-6 py-3 font-display font-bold text-white" style={{ background: `linear-gradient(145deg, ${h.from}, ${h.to})` }}>
              {info.last ? 'Fechar projeto' : 'Bora pro próximo'}
            </button>
          </div>
          {children}
        </div>
      </div>
    </div>,
    document.body,
  )
}
