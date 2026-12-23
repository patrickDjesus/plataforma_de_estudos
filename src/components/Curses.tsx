import { useEffect, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Check, Lock, Siren, Skull, X } from 'lucide-react'
import { CHOSEN_KEY, CURSE, RARITY_NAME, atLeast, clashOf, cleanCurses, curseBonus, settleCurses, rarityOdds, type ChosenCurses, type CurseId, type CurseTrack } from '../lib/curses'
import { setKV, useKV } from '../db/kv'
import { heatOf, slowFactor, slowLimits } from '../lib/heat'
import { taskSeconds } from '../lib/taskClock'
import { playSfx } from '../lib/sfx'
import { CurseBack, CurseEmblem, RARITY_STYLE } from './CurseArt'
import { useCountUp } from './Heat'

const pct = (n: number) => `${Math.round(n * 100)}%`

/** Uma carta (verso ou frente). `w` é a largura em px; o resto acompanha. */
export function CurseCard({ id, w = 170, flipped = true, deal, burst, onClick }: { id: CurseId; w?: number; flipped?: boolean; deal?: number; burst?: boolean; onClick?: () => void }) {
  const c = CURSE[id]
  const r = RARITY_STYLE[c.rarity]
  const style = { width: w, height: Math.round(w * 1.42), fontSize: (w / 170) * 16, ['--rc' as string]: r.glow, ...(deal !== undefined ? { animationDelay: `${deal}ms` } : {}) } as CSSProperties
  return (
    <div className={`curse-card ${deal !== undefined ? 'curse-deal' : ''}`} style={style} onClick={onClick} role={onClick ? 'button' : undefined}>
      <div className={`curse-inner ${flipped ? 'is-flipped' : ''}`}>
        <div className="curse-face">
          <CurseBack />
        </div>
        <div className={`curse-face curse-front ${flipped ? 'curse-aura' : ''} ${c.rarity === 'lendario' || c.rarity === 'epico' ? 'curse-shine' : ''}`} style={{ background: `linear-gradient(150deg, ${r.a}, ${r.b})`, padding: '0.32em' }}>
          <div className="relative flex h-full flex-col items-center overflow-hidden rounded-[0.7em] px-[0.6em] pt-[0.55em] pb-[0.6em] text-center" style={{ background: `radial-gradient(120% 70% at 50% 30%, ${r.bg} 0%, #0a070f 100%)` }}>
            <span className="pointer-events-none absolute inset-[0.3em] rounded-[0.5em] border" style={{ borderColor: `${r.a}40` }} />
            <div className="relative flex w-full items-center justify-between text-[0.5em] font-extrabold tracking-[0.18em] uppercase" style={{ color: r.ink }}>
              <span>{RARITY_NAME[c.rarity]}</span>
              <span className="h-[0.9em] w-[0.9em] rotate-45 rounded-[0.15em]" style={{ background: `linear-gradient(135deg, ${r.a}, ${r.b})`, boxShadow: `0 0 0.6em ${r.glow}` }} />
            </div>
            <div className="relative mt-[0.2em] h-[44%] w-[82%]">
              <CurseEmblem id={id} rarity={c.rarity} />
            </div>
            <div className="relative mt-[0.15em] font-display text-[0.92em] leading-tight font-extrabold text-white" style={{ textShadow: `0 0 0.6em ${r.glow}88` }}>
              {c.name}
            </div>
            <div className="relative mx-auto mt-[0.35em] h-px w-[60%]" style={{ background: `linear-gradient(90deg, transparent, ${r.a}, transparent)` }} />
            <p className="relative mt-[0.4em] text-[0.6em] leading-snug font-semibold" style={{ color: `${r.ink}d9` }}>
              {c.text}
            </p>
            <span className="relative mt-auto rounded-full px-[0.7em] py-[0.2em] text-[0.62em] font-extrabold text-[#1a0d02]" style={{ background: `linear-gradient(135deg, ${r.a}, ${r.b})` }}>
              +{pct(c.bonus)} salário
            </span>
          </div>
        </div>
      </div>
      {burst && <span className="curse-burst" />}
    </div>
  )
}

/** Revelação das cartas ao pegar o projeto: caem viradas e desviram uma por uma. */
export function CurseReveal({ ids, heat, onClose, instant }: { ids: string[]; heat?: number; onClose: () => void; instant?: boolean }) {
  const list = cleanCurses(ids)
  const [open, setOpen] = useState<number>(instant ? list.length : 0)
  const [vw, setVw] = useState(() => window.innerWidth)
  useEffect(() => {
    const f = () => setVw(window.innerWidth)
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  useEffect(() => {
    if (instant || open >= list.length) return
    const t = window.setTimeout(
      () => {
        const c = CURSE[list[open]]
        playSfx(c.rarity === 'comum' ? 'flip' : 'curse')
        setOpen((o) => o + 1)
      },
      open === 0 ? 1100 + list.length * 160 : 900,
    )
    return () => window.clearTimeout(t)
  }, [open, list, instant])
  useEffect(() => {
    if (!instant) playSfx('whoosh')
  }, [instant])
  const all = open >= list.length
  const bonus = useCountUp(Math.round(curseBonus(list) * 100), 900, all)
  const perRow = vw < 640 ? 2 : Math.min(4, list.length)
  const w = Math.max(128, Math.min(190, Math.floor((Math.min(vw, 900) - 40 - (perRow - 1) * 14) / perRow)))
  const h = heatOf(heat)
  return createPortal(
    <div className="fin-dark fixed inset-0 z-[95] overflow-y-auto" style={{ background: 'radial-gradient(90% 70% at 50% 30%, rgba(90,14,40,.92), rgba(6,3,10,.96))' }}>
      <div className="flex min-h-full flex-col items-center justify-center px-4 py-8">
        <div className="fin-title flex items-center gap-2 text-[11px] font-extrabold tracking-[0.28em] uppercase" style={{ color: '#fca5a5' }}>
          <Skull size={14} /> {h.name} · projeto amaldiçoado
        </div>
        <h2 className="fin-title mt-1 text-center font-display text-3xl font-extrabold text-white" style={{ animationDelay: '120ms' }}>
          {list.length === 1 ? 'Saiu uma carta' : `Saíram ${list.length} cartas`}
        </h2>
        <div className="mt-6 flex flex-wrap justify-center gap-3.5">
          {list.map((id, i) => (
            <CurseCard key={id} id={id} w={w} flipped={i < open} deal={instant ? undefined : 250 + i * 160} burst={i === open - 1 && !instant} onClick={() => i >= open && setOpen(i + 1)} />
          ))}
        </div>
        <div className={`mt-7 flex flex-col items-center transition-opacity duration-500 ${all ? 'opacity-100' : 'pointer-events-none opacity-0'}`}>
          <div className="font-display text-2xl font-extrabold" style={{ color: '#fcd34d' }}>
            +{Math.round(bonus)}% no salário
          </div>
          <p className="mt-1 text-center text-[13px] text-white/60">Vale em cada pedido e no bônus do projeto, junto com a dificuldade.</p>
          <button onClick={onClose} className="act-btn mt-4 rounded-2xl px-7 py-3 font-display text-base font-extrabold text-white" style={{ background: 'linear-gradient(145deg, #ef4444, #7f1d1d)', boxShadow: '0 14px 26px -12px #ef4444' }}>
            Encarar
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** Faixa das cartas ativas no projeto (clique abre as cartas grandes). */
export function CurseStrip({ ids, paid, heat }: { ids?: string[]; paid?: string[]; heat?: number }) {
  const list = cleanCurses(ids)
  const [big, setBig] = useState(false)
  if (!list.length) return null
  return (
    <>
      <button onClick={() => setBig(true)} className="group flex w-full items-center gap-3 rounded-[18px] border border-[#3b1530] bg-[#160a14] px-3 py-2 text-left">
        <span className="flex shrink-0 pl-1">
          {list.map((id, i) => (
            <span key={id} className="curse-mini -ml-2 transition-transform first:ml-0" style={{ transform: `rotate(${(i - (list.length - 1) / 2) * 7}deg)` }}>
              <CurseCard id={id} w={40} />
            </span>
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-extrabold tracking-wider text-[#fca5a5] uppercase">{list.length === 1 ? '1 maldição' : `${list.length} maldições`}</span>
          <span className="block truncate text-[12.5px] font-semibold text-white/80">{list.map((id) => CURSE[id].name).join(' · ')}</span>
        </span>
        <span className="shrink-0 rounded-full bg-[#fcd34d]/15 px-2.5 py-1 text-xs font-extrabold text-[#fcd34d]">+{pct(curseBonus(paid ?? list))}</span>
      </button>
      {big && <CurseReveal ids={list} heat={heat} instant onClose={() => setBig(false)} />}
    </>
  )
}

/** Chances de maldição no medidor de dificuldade. */
export function CurseOdds({ track, heat, noDraw = false }: { track: CurseTrack; heat: number; noDraw?: boolean }) {
  const [show, setShow] = useState(false)
  const lv = heatOf(heat).lv
  // Cartas que ele mesmo põe (mais desafio): entram em todo projeto novo
  const all = useKV<ChosenCurses>(CHOSEN_KEY, {})
  const mine = settleCurses(cleanCurses(all?.[track]).filter((id) => CURSE[id].tracks.includes(track)))
  const toggle = (id: CurseId) => {
    if (!mine.includes(id) && clashOf(id, mine)) return playSfx('bad')
    const next = mine.includes(id) ? mine.filter((x) => x !== id) : [...mine, id]
    playSfx(mine.includes(id) ? 'click' : 'curse')
    void setKV(CHOSEN_KEY, { ...(all ?? {}), [track]: next })
  }
  const counts = [1, 2, 3, 4].map((n) => ({ n, p: atLeast(lv, n) })).filter((x) => x.p > 0.004)
  const rar = rarityOdds(track, lv)
  return (
    <div className="mt-3 min-w-0 max-w-full rounded-2xl bg-[#160a14] px-3 py-2.5 text-white">
      <div className="flex items-center gap-2">
        <span className="flex shrink-0">
          {[0, 1].map((i) => (
            <span key={i} className="-ml-1.5 h-[30px] w-[21px] overflow-hidden rounded-[4px] first:ml-0" style={{ transform: `rotate(${i ? 8 : -6}deg)` }}>
              <CurseBack />
            </span>
          ))}
        </span>
        <span className="min-w-0 flex-1 text-[11px] font-extrabold tracking-wider text-[#fca5a5] uppercase">Cartas de maldição</span>
        <button onClick={() => setShow((v) => !v)} className="act-btn shrink-0 rounded-lg border border-white/15 bg-white/[.08] px-2 py-0.5 text-[11px] font-bold text-white/80 hover:text-white">
          {show ? <X size={14} /> : mine.length ? 'Escolher' : 'Ver cartas'}
        </button>
      </div>
      {mine.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-extrabold text-white/70">Suas cartas:</span>
          {mine.map((id) => (
            <button key={id} onClick={() => toggle(id)} className="inline-flex items-center gap-1 rounded-full bg-[#7f1d1d] px-2 py-0.5 text-[11.5px] font-bold text-white hover:bg-[#991b1b]" title="Tirar">
              {CURSE[id].name} <X size={11} />
            </button>
          ))}
          <span className="rounded-full bg-[#fcd34d]/15 px-2 py-0.5 text-[11.5px] font-extrabold text-[#fcd34d]">+{pct(curseBonus(mine))}</span>
        </div>
      )}
      {!noDraw && (<>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {counts.map((x) => (
          <span key={x.n} className="rounded-full bg-white/10 px-2 py-0.5 text-[11.5px] font-bold">
            {x.n === 1 ? '1 ou mais' : `${x.n}+`} <b className="text-[#fcd34d]">{pct(x.p)}</b>
          </span>
        ))}
      </div>
      <div className="mt-2 flex h-2 overflow-hidden rounded-full">
        {rar.map((x) => (
          <span key={x.rarity} style={{ width: pct(x.p), background: `linear-gradient(90deg, ${RARITY_STYLE[x.rarity].a}, ${RARITY_STYLE[x.rarity].b})` }} />
        ))}
      </div>
      <div className="mt-1 flex flex-wrap gap-x-3 text-[10.5px] font-bold text-white/60">
        {rar.map((x) => (
          <span key={x.rarity}>
            <span className="mr-1 inline-block h-2 w-2 rotate-45 rounded-[2px]" style={{ background: RARITY_STYLE[x.rarity].glow }} />
            {RARITY_NAME[x.rarity]} {pct(x.p)}
          </span>
        ))}
      </div>
      </>)}
      {show && (
        <>
          <div className="mt-3 flex items-center justify-between gap-2">
            <p className="text-[12.5px] font-bold text-white/80">Toque para pôr no próximo projeto</p>
            {mine.length > 0 && (
              <button onClick={() => void setKV(CHOSEN_KEY, { ...(all ?? {}), [track]: [] })} className="act-btn shrink-0 rounded-lg border border-white/15 bg-white/[.08] px-2.5 py-1 text-[11.5px] font-bold text-white/85 hover:text-white">
                Tirar todas
              </button>
            )}
          </div>
          <div className="mt-2 grid gap-2 pb-1 sm:grid-cols-2">
            {Object.values(CURSE)
              .filter((c) => c.tracks.includes(track))
              .map((c) => {
                const on = mine.includes(c.id)
                const block = on ? null : clashOf(c.id, mine)
                const r = RARITY_STYLE[c.rarity]
                return (
                  <button
                    key={c.id}
                    onClick={() => toggle(c.id)}
                    aria-pressed={on}
                    aria-disabled={!!block}
                    title={block ? `Não combina com ${CURSE[block.with].name}. ${block.why}` : undefined}
                    className={`flex items-center gap-3 rounded-2xl border-2 p-2.5 text-left transition ${block ? 'cursor-not-allowed border-white/5 bg-white/[.02] text-white/45' : 'hover:-translate-y-0.5'} ${block ? '' : on ? 'bg-white text-ink' : 'border-white/10 bg-white/[.04] text-white hover:bg-white/[.08]'}`}
                    style={on ? { borderColor: r.glow, boxShadow: `0 10px 22px -14px ${r.glow}` } : undefined}
                  >
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl p-1" style={{ background: r.bg }}>
                      <CurseEmblem id={c.id} rarity={c.rarity} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <b className="font-display text-[15px] leading-tight">{c.name}</b>
                        <span className="rounded-full px-1.5 py-px text-[10px] font-extrabold uppercase" style={{ background: on ? r.glow + '33' : r.glow + '26', color: on ? r.b : r.ink }}>
                          {RARITY_NAME[c.rarity]}
                        </span>
                      </span>
                      <span className={`mt-0.5 block text-[13px] leading-snug ${on ? 'text-slate-600' : 'text-white/75'}`}>{c.text}</span>
                      {block && (
                        <span className="mt-1 flex items-center gap-1 text-[12px] font-bold text-[#fca5a5]">
                          <Lock size={11} className="shrink-0" /> Não combina com {CURSE[block.with].name}
                        </span>
                      )}
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className={`grid h-7 w-7 place-items-center rounded-full border-2 ${on ? 'border-transparent bg-[#16a34a] text-white' : 'border-white/30 text-transparent'}`}>
                        <Check size={16} strokeWidth={3.5} />
                      </span>
                      <span className={`text-[12px] font-extrabold ${on ? 'text-[#b45309]' : 'text-[#fcd34d]'}`}>+{pct(c.bonus)}</span>
                    </span>
                  </button>
                )
              })}
          </div>
        </>
      )}
    </div>
  )
}

/** Relógio do pedido: mostra o tempo trabalhando e quando a demora começa a cortar o salário. */
export function TaskTimer({ taskId, on, short, hardMin, dark }: { taskId: string; on: boolean; short?: boolean; hardMin?: number; dark?: boolean }) {
  const [now, setNow] = useState(() => Date.now())
  const [base, setBase] = useState(() => ({ s: taskSeconds(taskId), at: Date.now() }))
  useEffect(() => {
    setBase({ s: taskSeconds(taskId), at: Date.now() })
  }, [taskId])
  useEffect(() => {
    const t = window.setInterval(() => {
      const s = taskSeconds(taskId)
      setBase((b) => (s !== b.s ? { s, at: Date.now() } : b))
      setNow(Date.now())
    }, 1000)
    return () => window.clearInterval(t)
  }, [taskId])
  const sec = base.s + (on ? Math.min(5, Math.max(0, (now - base.at) / 1000)) : 0)
  const { free, half } = slowLimits(short)
  const m = sec / 60
  const mmss = (x: number) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`
  const hard = hardMin !== undefined
  const left = hard ? hardMin * 60 - sec : 0
  const c = hard ? (left <= 0 ? '#ef4444' : left < 180 ? '#f97316' : '#fca5a5') : m <= free * 0.75 ? '#22c55e' : m <= free ? '#eab308' : m < half ? '#f97316' : '#ef4444'
  const k = hard ? Math.min(1, sec / (hardMin * 60)) : Math.min(1, m / half)
  const cut = Math.round((1 - slowFactor(sec * 1000, short)) * 100)
  // Incidente + Prazo pela metade: os dois cortes aparecem
  const label = hard ? `${left > 0 ? `Faltam ${mmss(left)}` : 'Estourou: paga metade'}${cut > 0 ? ` · demora −${cut}%` : ''}` : m <= free ? `${mmss(sec)} · paga inteiro até ${free} min` : m < half ? `${mmss(sec)} · salário −${Math.round((1 - slowFactor(sec * 1000, short)) * 100)}%` : `${mmss(sec)} · paga metade`
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-[12px] font-extrabold tabular-nums ${dark ? 'bg-black/25 text-white' : 'bg-[#f1f3f8] text-slate-700'} ${hard && left < 180 ? 'curse-alarm' : ''}`} title="Tempo trabalhando neste pedido (só conta com você mexendo)">
      <svg viewBox="0 0 20 20" className="h-4 w-4 -rotate-90">
        <circle cx="10" cy="10" r="8" fill="none" stroke={dark ? 'rgba(255,255,255,.25)' : '#dde2ec'} strokeWidth="3" />
        <circle cx="10" cy="10" r="8" fill="none" stroke={c} strokeWidth="3" strokeDasharray={`${k * 50.3} 50.3`} strokeLinecap="round" />
      </svg>
      {hard && <Siren size={13} style={{ color: c }} />}
      {label}
    </span>
  )
}
