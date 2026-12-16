import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, Coins, Flame, Timer } from 'lucide-react'
import { getKV, setKV, useKV } from '../db/kv'
import { HEAT, HEAT_KEY, fmtDuration, heatOf, type HeatPrefs } from '../lib/heat'
import { playSfx } from '../lib/sfx'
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
export function HeatMeter({ value, onChange, children }: { value: number; onChange: (h: number) => void; children?: ReactNode }) {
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
      {children}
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

export function useCountUp(target: number, ms: number, start: boolean) {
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
  /** Salário do pedido já com dificuldade e demora. */
  amount: number
  /** Quanto a demora tirou (0 = nada). */
  slowCut: number
  at: number
}

/** Aviso pequeno ao entregar um pedido (a festa grande fica para o fim do projeto). */
export function DeliveryToast({ info, onDone }: { info: DeliveryInfo | null; onDone: () => void }) {
  useEffect(() => {
    if (!info) return
    playSfx('ok')
    const t = window.setTimeout(onDone, 3600)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info?.at])
  if (!info) return null
  return createPortal(
    <div key={info.at} className="deliver-in pointer-events-none fixed inset-x-0 bottom-24 z-[90] flex justify-center px-4 sm:bottom-8">
      <div className="flex max-w-full items-center gap-3 rounded-2xl bg-[#141827] py-2.5 pr-4 pl-2.5 text-white shadow-[0_20px_40px_-16px_rgba(0,0,0,.6)]">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#22c55e]">
          <Check size={20} strokeWidth={3.2} />
        </span>
        <div className="min-w-0">
          <div className="truncate text-[13px] font-bold">{info.title}</div>
          <div className="flex flex-wrap items-center gap-x-2 text-[12px] text-white/70">
            <span className="inline-flex items-center gap-1"><Timer size={12} /> {fmtDuration(info.ms)}</span>
            <span className="inline-flex items-center gap-1 font-bold text-[#ffd34d]"><Coins size={12} /> +R$ {info.amount}</span>
            {info.slowCut > 0 && <span className="font-bold text-[#ff8a8a]">−R$ {info.slowCut} demora</span>}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
