import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CheckCheck, Clock, Coins, Flame, Gauge, Hourglass, RotateCcw, Star, Zap } from 'lucide-react'
import { fmtDuration, heatOf } from '../lib/heat'
import { boost, pay, projectBonus, taskPay } from '../lib/wallet'
import { curseBonus, has } from '../lib/curses'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { Capybara } from './Capybara'
import { FireCanvas } from './FireCanvas'
import { useCountUp } from './Heat'

/*
 * Festa do fim de projeto do Empresarial: a tela escurece e as estatísticas
 * entram uma por uma (pedidos, de primeira, devoluções, tempo, nota, salário),
 * terminando num carimbo de classificação. A nota da avaliação final chega
 * depois (IA); enquanto isso aparece "avaliando…" e o total se atualiza sozinho.
 */

export interface FinaleTask {
  title: string
  attempts: number
  score?: number
  ms?: number
}
export interface FinaleInfo {
  company: string
  role: string
  heat?: number
  tasks: FinaleTask[]
  /** Nota da avaliação final (chega depois). */
  grade?: number
  /** Projeto sem avaliação final (antigo): o bônus usa a média. */
  noGrade?: boolean
  /** A avaliação final falhou (dá para pedir de novo na tela do projeto). */
  failed?: boolean
  /** Cartas de maldição do projeto. */
  curses?: string[]
  /** Pedidos extras pagos (urgente, relatório que voltou). */
  side?: number
}

const STEP_MS = 650

function stampOf(n: number): { l: string; c: string; t: string } {
  if (n >= 9.5) return { l: 'S', c: '#f5a312', t: 'Lenda' }
  if (n >= 8.5) return { l: 'A', c: '#2fcf9b', t: 'Ótimo' }
  if (n >= 7) return { l: 'B', c: '#5b7cff', t: 'Bom' }
  if (n >= 5) return { l: 'C', c: '#a24dff', t: 'Ok' }
  return { l: 'D', c: '#ef4444', t: 'Ufa' }
}

function Row({ show, icon, label, children, tone = '#fff', delay = 0 }: { show: boolean; icon: ReactNode; label: string; children: ReactNode; tone?: string; delay?: number }) {
  return (
    <div className={`fin-row flex items-center gap-3 rounded-2xl bg-white/[.06] px-3.5 py-2 sm:py-2.5 ${show ? 'fin-in' : 'opacity-0'}`} style={{ animationDelay: `${delay}ms` }}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/10" style={{ color: tone }}>
        {icon}
      </span>
      <span className="text-[13px] font-semibold text-white/70">{label}</span>
      <span className="ml-auto font-display text-[19px] font-extrabold tabular-nums" style={{ color: tone }}>
        {children}
      </span>
    </div>
  )
}

function Count({ to, start, fmt = (v: number) => String(Math.round(v)) }: { to: number; start: boolean; fmt?: (v: number) => string }) {
  const v = useCountUp(to, 900, start)
  return <>{fmt(start ? v : 0)}</>
}

export function ProjectFinale({ info, onClose }: { info: FinaleInfo | null; onClose: () => void }) {
  const [step, setStep] = useState(0)
  const total = useRef<HTMLDivElement>(null)
  const stampRef = useRef<HTMLDivElement>(null)
  const open = !!info
  const h = heatOf(info?.heat)

  const st = useMemo(() => {
    const ts = info?.tasks ?? []
    const scored = ts.filter((t) => typeof t.score === 'number')
    const avg = scored.length ? scored.reduce((a, t) => a + (t.score ?? 0), 0) / scored.length : 0
    const first = ts.filter((t) => t.attempts <= 1).length
    const returns = ts.reduce((a, t) => a + Math.max(0, t.attempts - 1), 0)
    const times = ts.map((t) => t.ms ?? 0).filter((m) => m > 0)
    const time = times.reduce((a, m) => a + m, 0)
    const fastest = times.length ? Math.min(...times) : 0
    const role = info?.role ?? ''
    const cs = info?.curses
    const idx = ts.map((t, i) => ({ t, last: i === ts.length - 1 })).filter((x) => typeof x.t.score === 'number')
    const base = scored.reduce((a, t) => a + pay(role, t.score ?? 0), 0)
    const heatOnly = scored.reduce((a, t) => a + boost(pay(role, t.score ?? 0), info?.heat), 0)
    const withCurses = scored.reduce((a, t) => a + boost(pay(role, t.score ?? 0), info?.heat, cs), 0)
    const paid = idx.reduce((a, x) => a + taskPay(role, x.t.score ?? 0, info?.heat, x.t.ms, { curses: cs, last: x.last }), 0)
    const slowCut = withCurses - paid
    const heatExtra = heatOnly - base
    const curseExtra = withCurses - heatOnly
    const slowTasks = idx.filter((x) => taskPay(role, 10, info?.heat, x.t.ms, { curses: cs, last: x.last }) < taskPay(role, 10, info?.heat, 0, { curses: cs })).length
    const grade = typeof info?.grade === 'number' ? info.grade : info?.noGrade ? Math.round(avg) : undefined
    const bonus = typeof grade === 'number' ? projectBonus(role, grade, info?.heat, cs) : 0
    const side = info?.side ?? 0
    return { n: ts.length, avg, first, returns, time, fastest, base, paid, slowCut, heatExtra, curseExtra, slowTasks, grade, bonus, side, sum: paid + bonus + side }
  }, [info])

  // Linha do tempo: 1 título, 2..8 estatísticas, 9 total, 10 carimbo
  useEffect(() => {
    if (!open) return
    setStep(0)
    playSfx('whoosh')
    const ts: number[] = []
    for (let i = 1; i <= 10; i++)
      ts.push(
        window.setTimeout(() => {
          setStep(i)
          if (i >= 2 && i <= 8) playSfx('blip')
          if (i === 9) {
            playSfx('cash')
            total.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
            const [x, y] = centerOf(total.current)
            confetti(x, y, 90, h.lv >= 3 ? ['#ff7a1a', '#ffd34d', '#ffffff', '#e0221b'] : ['#5b7cff', '#ffd34d', '#ffffff', '#2fcf9b'])
          }
          if (i === 10) {
            playSfx('big')
            stampRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
          }
        }, 500 + i * STEP_MS + (i >= 9 ? 500 : 0)),
      )
    return () => ts.forEach((t) => window.clearTimeout(t))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open, onClose])

  if (!info) return null
  const stamp = stampOf(st.grade ?? st.avg)
  const brl = (v: number) => `R$ ${Math.round(v).toLocaleString('pt-BR')}`
  return createPortal(
    <div className="fin-dark fixed inset-0 z-[95] overflow-y-auto bg-[#05070d]/92 backdrop-blur-[6px]" onClick={() => step >= 10 && onClose()}>
      {/* brilho e fogo do fundo pela dificuldade */}
      <div className="pointer-events-none fixed inset-0" style={{ background: `radial-gradient(60% 45% at 50% 0%, ${h.lv > 1 ? h.color : '#5b7cff'}33, transparent 70%)` }} />
      {h.lv >= 3 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 h-[34vh] opacity-80">
          <FireCanvas height={h.lv >= 5 ? 0.9 : 0.6} intensity={h.lv >= 5 ? 0.9 : 0.55} embers={h.lv >= 5 ? 14 : 8} />
        </div>
      )}
      <div className="relative mx-auto flex min-h-full w-full max-w-[520px] flex-col justify-center px-4 py-10 text-white" onClick={(e) => e.stopPropagation()}>
        <div className={`text-center ${step >= 1 ? 'fin-title' : 'opacity-0'}`}>
          <div className="text-[11px] font-extrabold tracking-[.32em] text-white/55 uppercase">Projeto entregue</div>
          <div className="mt-2 font-display text-[30px] leading-tight font-extrabold sm:text-[36px]">{info.company}</div>
          <div className="mt-2 inline-flex items-center gap-2 text-[12px] font-bold text-white/60">
            <span>{info.role}</span>
            {h.lv > 1 && (
              <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5" style={{ background: `${h.color}33`, color: '#fff' }}>
                <Flame size={12} /> {h.name} · +{Math.round(h.bonus * 100)}%
              </span>
            )}
          </div>
        </div>

        <div className="mt-5 space-y-1.5 sm:mt-6 sm:space-y-2">
          <Row show={step >= 2} icon={<CheckCheck size={17} />} label="Pedidos entregues">
            <Count to={st.n} start={step >= 2} />
          </Row>
          <Row show={step >= 3} icon={<Zap size={17} />} label="Aprovados de primeira" tone="#7ef0b5">
            <Count to={st.first} start={step >= 3} />/{st.n}
          </Row>
          <Row show={step >= 4} icon={<RotateCcw size={17} />} label="Devoluções" tone={st.returns ? '#ffb4a8' : '#7ef0b5'}>
            <Count to={st.returns} start={step >= 4} />
          </Row>
          <Row show={step >= 5} icon={<Clock size={17} />} label="Tempo trabalhando" tone="#9ec5ff">
            {st.time ? <Count to={st.time} start={step >= 5} fmt={(v) => fmtDuration(v)} /> : '—'}
          </Row>
          <Row show={step >= 6} icon={<Gauge size={17} />} label="Pedido mais rápido" tone="#9ec5ff">
            {st.fastest ? fmtDuration(st.fastest) : '—'}
          </Row>
          <Row show={step >= 7} icon={<Star size={17} />} label="Nota média dos pedidos" tone="#ffd34d">
            <Count to={st.avg} start={step >= 7} fmt={(v) => v.toFixed(1).replace('.', ',')} />
          </Row>
          <Row show={step >= 8} icon={<Hourglass size={17} />} label="Avaliação final" tone="#ffd34d">
            {typeof st.grade === 'number' ? <Count to={st.grade} start={step >= 8} /> : info.failed ? <span className="text-[13px] text-white/50">sem nota agora</span> : <span className="fin-wait text-[14px] text-white/60">avaliando…</span>}
          </Row>
        </div>

        <div ref={total} className={`mt-4 overflow-hidden rounded-3xl p-4 ${step >= 9 ? 'fin-pop' : 'opacity-0'}`} style={{ background: 'linear-gradient(145deg, #2a2108, #171209)', boxShadow: 'inset 0 0 0 1px #ffd34d40' }}>
          <div className="space-y-1 text-[13px]">
            <div className="flex justify-between text-white/70"><span>Pedidos</span><span className="tabular-nums">{brl(st.base)}</span></div>
            {st.heatExtra > 0 && <div className="flex justify-between" style={{ color: '#ffb27a' }}><span>Dificuldade {h.name}</span><span className="tabular-nums">+{brl(st.heatExtra)}</span></div>}
            {st.curseExtra > 0 && <div className="flex justify-between" style={{ color: '#f0abfc' }}><span>Maldições (+{Math.round(curseBonus(info.curses) * 100)}%)</span><span className="tabular-nums">+{brl(st.curseExtra)}</span></div>}
            {st.side > 0 && <div className="flex justify-between" style={{ color: '#fca5a5' }}><span>Pedidos extras</span><span className="tabular-nums">+{brl(st.side)}</span></div>}
            {st.slowCut > 0 && <div className="flex justify-between text-[#ff8a8a]"><span>{has(info.curses, 'incidente18h') ? 'Demora e incidente' : 'Demora'} ({st.slowTasks} {st.slowTasks === 1 ? 'pedido' : 'pedidos'})</span><span className="tabular-nums">−{brl(st.slowCut)}</span></div>}
            <div className="flex justify-between text-white/70"><span>Bônus do projeto</span><span className="tabular-nums">{typeof st.grade === 'number' ? `+${brl(st.bonus)}` : '…'}</span></div>
          </div>
          <div className="mt-3 flex items-end justify-between border-t border-white/10 pt-3">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold tracking-[.16em] text-[#ffd34d] uppercase"><Coins size={15} /> Total</span>
            <span className="font-display text-[34px] leading-none font-extrabold text-[#ffd34d] tabular-nums">
              <Count to={st.sum} start={step >= 9} fmt={brl} />
            </span>
          </div>
        </div>

        <div ref={stampRef} className={`mt-5 flex items-center justify-center gap-4 ${step >= 10 ? '' : 'pointer-events-none opacity-0'}`}>
          <div className={`grid h-[86px] w-[86px] shrink-0 place-items-center rounded-full border-[5px] ${step >= 10 ? 'fin-stamp' : ''}`} style={{ borderColor: stamp.c, color: stamp.c, boxShadow: `0 0 40px -6px ${stamp.c}` }}>
            <div className="text-center leading-none">
              <div className="font-display text-[40px] font-black">{stamp.l}</div>
              <div className="mt-0.5 text-[9px] font-extrabold tracking-wider uppercase">{stamp.t}</div>
            </div>
          </div>
          <Capybara pose={h.lv >= 5 ? 'chorando' : stamp.l === 'D' ? 'pensando' : 'comemorando'} size={78} />
          <button onClick={onClose} className="act-btn rounded-2xl px-6 py-3 font-display font-bold text-white" style={{ background: `linear-gradient(145deg, ${h.lv > 1 ? h.from : '#5b7cff'}, ${h.lv > 1 ? h.to : '#3e63f2'})` }}>
            Fechar
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
