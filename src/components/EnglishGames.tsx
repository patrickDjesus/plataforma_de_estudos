import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, CloudRain, Crown, Flame, Heart, Puzzle, RotateCcw, Scale, Search, Shapes, Shuffle, Trophy, X } from 'lucide-react'
import {
  BOSS_HEARTS,
  GAMES,
  GAMES_KEY,
  NONE,
  RULES,
  addRecord,
  bossDeck,
  buildOf,
  comboMult,
  deck,
  fichaKeyOf,
  fill,
  hunts,
  judgeOf,
  optsOf,
  ruleById,
  ruleWeight,
  rulesFor,
  sameWords,
  tagLabel,
  whyOf,
  type GameId,
  type GameRecords,
  type GameRule,
  type Pick,
} from '../lib/minigames'
import { statusOf, STATUS_LABEL, type FichaMark } from '../lib/ficha'
import { logEnglish, markDoor, markFicha, useFicha } from '../db/english'
import { getKV, setKV, useKV } from '../db/kv'
import { toISODate } from '../lib/dates'
import { confetti, playSfx } from '../lib/sfx'
import { EnBtn, ListenButton } from './EnglishKit'

/* Minijogos de regra e exceção (v183). Cada jogo devolve os resultados; o fim grava ficha, tempo e recorde. */

type Result = { p: Pick; ok: boolean; picked?: string }
type EndInfo = { score: number; results: Result[]; win?: boolean; bossRule?: string }

const GAME_LOOK: Record<GameId, { Icon: typeof Puzzle; from: string; to: string }> = {
  encaixa: { Icon: Puzzle, from: '#7dd3fc', to: '#2563eb' },
  caca: { Icon: Search, from: '#fcd34d', to: '#ea7a0c' },
  certo: { Icon: Scale, from: '#86efac', to: '#16a34a' },
  chuva: { Icon: CloudRain, from: '#a5b4fc', to: '#6d28d9' },
  monte: { Icon: Shapes, from: '#f9a8d4', to: '#db2777' },
  chefao: { Icon: Crown, from: '#fca5a5', to: '#b91c1c' },
}
const STATUS_DOT: Record<string, string> = { fraco: '#e11d48', escorregando: '#f59e0b', fixando: '#3b82f6', firme: '#16a34a', novo: '#94a3b8' }

function GameIcon({ id, size = 52 }: { id: GameId; size?: number }) {
  const { Icon, from, to } = GAME_LOOK[id]
  return (
    <span className="grid shrink-0 place-items-center rounded-2xl text-white" style={{ width: size, height: size, background: `linear-gradient(145deg, ${from}, ${to})`, boxShadow: `0 12px 20px -12px ${to}` }}>
      <Icon size={size * 0.5} strokeWidth={2.4} />
    </span>
  )
}

/** Sentença com a lacuna desenhada (ou preenchida com a cor do resultado). */
function Gap({ s, ans, tone }: { s: string; ans?: string; tone?: 'ok' | 'bad' }) {
  const [a, b] = s.split('___')
  const color = tone === 'ok' ? '#16a34a' : tone === 'bad' ? '#e11d48' : '#2563eb'
  return (
    <span lang="en">
      {a}
      {ans === undefined ? (
        <span className="mx-0.5 inline-block w-14 translate-y-1 border-b-[3px] border-dashed border-slate-300" />
      ) : ans === NONE ? (
        <span className="mx-0.5 rounded-md px-1.5 text-[0.8em] font-extrabold" style={{ color, background: `${color}14` }}>
          (nada)
        </span>
      ) : (
        <span className="rounded-md px-1 font-extrabold" style={{ color, background: `${color}14` }}>
          {ans}
        </span>
      )}
      {b}
    </span>
  )
}
const optLabel = (o: string) => (o === NONE ? '(nada)' : o)

function ComboChip({ combo }: { combo: number }) {
  const m = comboMult(combo)
  return (
    <span key={m} className={`fx-combo inline-flex items-center gap-1 rounded-full px-3 py-1 font-display text-sm font-extrabold tabular-nums ${combo ? 'text-white' : 'bg-[#f4f5f8] text-slate-400'}`} style={combo ? { background: 'linear-gradient(145deg, #ffb347, #f0561d)', boxShadow: '0 10px 18px -10px #f0561d' } : undefined}>
      <Flame size={15} strokeWidth={2.6} /> {combo} {m > 1 && <span className="opacity-90">· ×{m}</span>}
    </span>
  )
}
function Clock({ left, total }: { left: number; total: number }) {
  const pct = Math.max(0, left / total)
  const c = left <= 10 ? '#e11d48' : '#2563eb'
  return (
    <div className="flex items-center gap-2">
      <div className="h-2.5 w-28 overflow-hidden rounded-full bg-[#eef0f5] sm:w-40">
        <div className="h-full rounded-full transition-[width] duration-1000 ease-linear" style={{ width: `${pct * 100}%`, background: c }} />
      </div>
      <span className="w-9 font-display text-sm font-extrabold tabular-nums" style={{ color: c }}>
        {Math.ceil(left)}s
      </span>
    </div>
  )
}
function Score({ v }: { v: number }) {
  return <span className="font-display text-xl font-extrabold tabular-nums">{v}</span>
}
function Why({ p, picked }: { p: Pick; picked?: string }) {
  const right = fill(p.it.s, p.it.a)
  return (
    <div className="en-rise rounded-2xl border-2 border-[#fecdd3] bg-[#fff5f6] p-3 text-[14.5px]">
      <div className="flex items-start gap-2">
        <span className="min-w-0 flex-1 font-semibold" lang="en">
          <Gap s={p.it.s} ans={p.it.a} tone="ok" />
          {picked !== undefined && picked !== p.it.a && <span className="ml-2 text-[12.5px] font-bold text-[#e11d48] line-through">{optLabel(picked)}</span>}
        </span>
        <ListenButton text={right} small />
      </div>
      <p className="mt-1 text-[13.5px] text-slate-600">
        {p.it.why && <b className="text-[#b45309]">Exceção. </b>}
        {whyOf(p.r, p.it)}
      </p>
    </div>
  )
}

/** Relógio que só anda quando não está pausado (pausa para ler o erro). */
function useCountdown(total: number, paused: boolean, onEnd: () => void) {
  const [left, setLeft] = useState(total)
  const end = useRef(onEnd)
  end.current = onEnd
  useEffect(() => {
    if (paused || left <= 0) return
    const t = window.setTimeout(() => setLeft((l) => Math.max(0, l - 0.25)), 250)
    return () => window.clearTimeout(t)
  }, [left, paused])
  useEffect(() => {
    if (left <= 0) end.current()
  }, [left])
  return left
}

function useKeys(map: Record<string, () => void>, on = true) {
  const ref = useRef(map)
  ref.current = map
  useEffect(() => {
    if (!on) return
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const f = ref.current[e.key]
      if (f) (e.preventDefault(), f())
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [on])
}

/* ---------------- 1. Encaixa aí ---------------- */

function Encaixa({ rules, onEnd }: { rules: GameRule[]; onEnd: (e: EndInfo) => void }) {
  const ficha = useFicha()
  const picks = useMemo(() => deck(rules, 60, ficha), [rules]) // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [fb, setFb] = useState<{ ok: boolean; o: string } | null>(null)
  const results = useRef<Result[]>([])
  const done = useRef(false)
  const finish = () => {
    if (done.current) return
    done.current = true
    onEnd({ score, results: results.current })
  }
  const left = useCountdown(60, !!fb && !fb.ok, finish)
  const p = picks[i % picks.length]
  const opts = optsOf(p.r, p.it)
  const answer = (o: string) => {
    if (fb || done.current) return
    const ok = o === p.it.a
    results.current.push({ p, ok, picked: o })
    setFb({ ok, o })
    if (ok) {
      playSfx('ok')
      setScore((s) => s + 10 * comboMult(combo + 1))
      setCombo((c) => c + 1)
      window.setTimeout(() => (setFb(null), setI((x) => x + 1)), 380)
    } else {
      playSfx('bad')
      setCombo(0)
    }
  }
  const next = () => (setFb(null), setI((x) => x + 1))
  useKeys(Object.fromEntries([...opts.map((o, k) => [String(k + 1), () => answer(o)]), ['Enter', () => fb && !fb.ok && next()]]))
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Clock left={left} total={60} />
        <ComboChip combo={combo} />
        <Score v={score} />
      </div>
      <div key={i} className="en-rise mt-6 rounded-3xl border-2 border-line bg-white px-4 py-7 text-center font-display text-[21px] leading-snug font-bold sm:text-2xl">
        <Gap s={p.it.s} ans={fb ? (fb.ok ? p.it.a : fb.o) : undefined} tone={fb ? (fb.ok ? 'ok' : 'bad') : undefined} />
      </div>
      <div className={`mt-4 grid gap-2.5 ${opts.length > 3 ? 'grid-cols-2 sm:grid-cols-4' : opts.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {opts.map((o, k) => {
          const st = fb ? (o === p.it.a ? 'ok' : o === fb.o ? 'bad' : '') : ''
          return (
            <button
              key={o}
              onClick={() => answer(o)}
              className={`act-btn rounded-2xl border-2 px-3 py-3.5 font-display text-[17px] font-extrabold ${st === 'ok' ? 'border-[#16a34a] bg-[#ecfdf3] text-[#15803d]' : st === 'bad' ? 'mg-shake border-[#e11d48] bg-[#fff1f2] text-[#be123c]' : 'border-line bg-white text-slate-800'}`}
              lang="en"
            >
              <span className="mr-1.5 text-[11px] font-bold text-slate-400 max-sm:hidden">{k + 1}</span>
              {optLabel(o)}
            </button>
          )
        })}
      </div>
      {fb && !fb.ok && (
        <div className="mt-4 space-y-3">
          <Why p={p} picked={fb.o} />
          <div className="flex justify-end">
            <EnBtn onClick={next}>Próxima</EnBtn>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------------- 2. Caça à exceção ---------------- */

const HUNT_N = 6
function Caca({ rules, onEnd }: { rules: GameRule[]; onEnd: (e: EndInfo) => void }) {
  const rounds = useMemo(() => hunts(rules, HUNT_N), [rules])
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const results = useRef<Result[]>([])
  const h = rounds[i]
  if (!h) return <p className="text-center text-slate-500">Essa regra ainda não tem exceções para caçar.</p>
  const choose = (k: number) => {
    if (picked !== null) return
    setPicked(k)
    const ok = k === h.odd
    results.current.push({ p: { r: h.r, it: h.cards[h.odd] }, ok })
    if (ok) (playSfx('big'), setScore((s) => s + 20))
    else playSfx('bad')
  }
  const next = () => {
    if (i + 1 >= rounds.length) return onEnd({ score, results: results.current })
    setI(i + 1)
    setPicked(null)
  }
  useKeys({ '1': () => choose(0), '2': () => choose(1), '3': () => choose(2), '4': () => choose(3), Enter: () => picked !== null && next() })
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-slate-500 tabular-nums">
          {i + 1}/{rounds.length} · {h.r.title}
        </span>
        <Score v={score} />
      </div>
      <p key={i} className="en-rise mt-4 text-center font-display text-lg font-extrabold sm:text-xl">
        Três {tagLabel(h.tag)}. <span className="text-[#ea7a0c]">Qual não?</span>
      </p>
      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        {h.cards.map((c, k) => {
          const isOdd = k === h.odd
          const st = picked === null ? '' : isOdd ? 'ok' : k === picked ? 'bad' : 'dim'
          return (
            <button
              key={i + '-' + k}
              onClick={() => choose(k)}
              className={`act-btn en-rise rounded-2xl border-2 px-4 py-4 text-left text-[16.5px] font-semibold ${st === 'ok' ? 'border-[#16a34a] bg-[#ecfdf3]' : st === 'bad' ? 'mg-shake border-[#e11d48] bg-[#fff1f2]' : st === 'dim' ? 'border-line bg-white opacity-60' : 'border-line bg-white'}`}
              style={{ animationDelay: `${k * 60}ms` }}
            >
              <Gap s={c.s} ans={picked === null ? undefined : c.a} tone={picked === null ? undefined : isOdd ? 'ok' : undefined} />
            </button>
          )
        })}
      </div>
      {picked !== null && (
        <div className="en-rise mt-4 space-y-3">
          <div className={`rounded-2xl border-2 p-3 text-[14.5px] ${picked === h.odd ? 'border-[#bbf7d0] bg-[#f0fdf4]' : 'border-[#fde68a] bg-[#fffbeb]'}`}>
            <div className="flex items-start gap-2">
              <p className="min-w-0 flex-1">
                <b className={picked === h.odd ? 'text-[#15803d]' : 'text-[#b45309]'}>{picked === h.odd ? 'Achou! ' : 'Era esta: '}</b>
                <Gap s={h.cards[h.odd].s} ans={h.cards[h.odd].a} tone="ok" />
              </p>
              <ListenButton text={fill(h.cards[h.odd].s, h.cards[h.odd].a)} small />
            </div>
            <p className="mt-1 text-slate-600">{h.cards[h.odd].why}</p>
          </div>
          <div className="flex justify-end">
            <EnBtn onClick={next}>{i + 1 >= rounds.length ? 'Ver resultado' : 'Próxima'}</EnBtn>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------------- 3. Certo ou errado? ---------------- */

function Certo({ rules, onEnd }: { rules: GameRule[]; onEnd: (e: EndInfo) => void }) {
  const ficha = useFicha()
  const items = useMemo(() => deck(rules, 60, ficha).map((p) => judgeOf(p)), [rules]) // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [fb, setFb] = useState<boolean | null>(null)
  const [dx, setDx] = useState(0)
  const drag = useRef<number | null>(null)
  const results = useRef<Result[]>([])
  const done = useRef(false)
  const finish = () => {
    if (done.current) return
    done.current = true
    onEnd({ score, results: results.current })
  }
  const left = useCountdown(45, fb === false, finish)
  const j = items[i % items.length]
  const say = (right: boolean) => {
    if (fb !== null || done.current) return
    const ok = right === j.right
    results.current.push({ p: j, ok })
    setFb(ok)
    setDx(right ? 400 : -400)
    if (ok) {
      playSfx('ok')
      setScore((s) => s + 10 * comboMult(combo + 1))
      setCombo((c) => c + 1)
      window.setTimeout(() => (setFb(null), setDx(0), setI((x) => x + 1)), 300)
    } else {
      playSfx('bad')
      setCombo(0)
      setDx(0)
    }
  }
  const next = () => (setFb(null), setI((x) => x + 1))
  useKeys({ ArrowLeft: () => say(false), ArrowRight: () => say(true), Enter: () => fb === false && next() })
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Clock left={left} total={45} />
        <ComboChip combo={combo} />
        <Score v={score} />
      </div>
      <div className="relative mt-6 h-44 select-none sm:h-40">
        <div
          key={i}
          onPointerDown={(e) => {
            if (fb !== null) return
            drag.current = e.clientX
            ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
          }}
          onPointerMove={(e) => drag.current !== null && setDx(e.clientX - drag.current)}
          onPointerUp={() => {
            if (drag.current === null) return
            drag.current = null
            if (Math.abs(dx) > 80) say(dx > 0)
            else setDx(0)
          }}
          className="en-rise absolute inset-0 grid cursor-grab touch-none place-items-center rounded-3xl border-2 bg-white px-5 text-center font-display text-[21px] leading-snug font-bold sm:text-2xl"
          style={{
            transform: `translateX(${dx}px) rotate(${dx / 25}deg)`,
            transition: drag.current === null ? 'transform .28s ease' : 'none',
            borderColor: dx > 40 ? '#16a34a' : dx < -40 ? '#e11d48' : 'var(--color-line, #e5e7ef)',
          }}
        >
          <span lang="en">{j.shown}</span>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <EnBtn tone="vermelho" big onClick={() => say(false)}>
          <X size={18} strokeWidth={3} /> Errado
        </EnBtn>
        <EnBtn tone="verde" big onClick={() => say(true)}>
          <Check size={18} strokeWidth={3} /> Certo
        </EnBtn>
      </div>
      <p className="mt-2 text-center text-xs font-semibold text-slate-400 max-sm:hidden">← errado · certo →</p>
      {fb === false && (
        <div className="mt-4 space-y-3">
          <p className="text-sm font-bold text-[#be123c]">{j.right ? 'Estava certa!' : 'Estava errada.'}</p>
          <Why p={j} />
          <div className="flex justify-end">
            <EnBtn onClick={next}>Próxima</EnBtn>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------------- 4. Chuva de palavras ---------------- */

const RAIN_H = 340
function Chuva({ rules, onEnd }: { rules: GameRule[]; onEnd: (e: EndInfo) => void }) {
  const ficha = useFicha()
  const picks = useMemo(() => deck(rules, 80, ficha), [rules]) // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0)
  const [lives, setLives] = useState(3)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [gone, setGone] = useState<string[]>([])
  const [miss, setMiss] = useState<Result | null>(null)
  const results = useRef<Result[]>([])
  const p = picks[i % picks.length]
  const opts = useMemo(() => [...optsOf(p.r, p.it)].sort(() => Math.random() - 0.5), [i]) // eslint-disable-line react-hooks/exhaustive-deps
  const dur = Math.max(3.2, 7.5 - i * 0.22)
  const lose = (r: Result) => {
    results.current.push(r)
    setCombo(0)
    playSfx('bad')
    const l = lives - 1
    setLives(l)
    setMiss(r)
    if (l <= 0) window.setTimeout(() => onEnd({ score, results: results.current }), 1600)
  }
  const tap = (o: string) => {
    if (miss || gone.includes(o)) return
    if (o === p.it.a) {
      results.current.push({ p, ok: true })
      playSfx('ok')
      setScore((s) => s + 10 * comboMult(combo + 1))
      setCombo((c) => c + 1)
      setGone([])
      setI((x) => x + 1)
    } else {
      setGone((g) => [...g, o])
      lose({ p, ok: false, picked: o })
    }
  }
  const landed = (o: string) => {
    if (o !== p.it.a || miss) return
    lose({ p, ok: false })
  }
  const next = () => {
    setMiss(null)
    setGone([])
    setI((x) => x + 1)
  }
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="flex gap-1">
          {Array.from({ length: 3 }, (_, k) => (
            <Heart key={k} size={22} className={k < lives ? 'fill-[#e11d48] text-[#e11d48]' : 'text-slate-300'} />
          ))}
        </span>
        <ComboChip combo={combo} />
        <Score v={score} />
      </div>
      <div className="mt-4 rounded-2xl border-2 border-line bg-white px-4 py-4 text-center font-display text-[19px] font-bold sm:text-[21px]">
        <Gap s={p.it.s} ans={miss ? p.it.a : undefined} tone={miss ? 'ok' : undefined} />
      </div>
      <div className="relative mt-3 overflow-hidden rounded-3xl" style={{ height: RAIN_H, background: 'linear-gradient(180deg, #eef2ff, #f8fafc 70%, #e2e8f0)' }}>
        {!miss &&
          opts.map((o, k) =>
            gone.includes(o) ? null : (
              <button
                key={i + o}
                onClick={() => tap(o)}
                onAnimationEnd={() => landed(o)}
                className="en-fall absolute top-0 rounded-full px-4 py-2.5 font-display text-[16px] font-extrabold whitespace-nowrap text-white shadow-[0_10px_18px_-8px_#4c1d95]"
                style={{
                  left: `${((k + 0.5) / opts.length) * 100}%`,
                  background: 'linear-gradient(145deg, #a78bfa, #6d28d9)',
                  animationDuration: `${dur + k * 0.35}s`,
                  animationDelay: `${(k % 2) * 0.25}s`,
                  ['--fall' as string]: `${RAIN_H - 44}px`,
                }}
                lang="en"
              >
                {optLabel(o)}
              </button>
            ),
          )}
        <div className="absolute inset-x-0 bottom-0 h-2 bg-[#cbd5e1]" />
      </div>
      {miss && (
        <div className="mt-4 space-y-3">
          <Why p={miss.p} picked={miss.picked} />
          {lives > 0 && (
            <div className="flex justify-end">
              <EnBtn onClick={next}>Continuar</EnBtn>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/* ---------------- 5. Monte a frase ---------------- */

const BUILD_N = 8
function Monte({ rules, onEnd }: { rules: GameRule[]; onEnd: (e: EndInfo) => void }) {
  const ficha = useFicha()
  const builds = useMemo(() => deck(rules, BUILD_N, ficha).map((p) => buildOf(p)), [rules]) // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0)
  const [placed, setPlaced] = useState<number[]>([])
  const [tries, setTries] = useState(0)
  const [st, setSt] = useState<'ok' | 'bad' | 'show' | null>(null)
  const [score, setScore] = useState(0)
  const results = useRef<Result[]>([])
  const b = builds[i]
  const words = placed.map((id) => b.pieces.find((x) => x.id === id)!.w)
  const check = () => {
    const ok = sameWords(words, b.target)
    if (ok) {
      playSfx('ok')
      results.current.push({ p: b, ok: tries === 0 })
      setScore((s) => s + (tries === 0 ? 15 : 5))
      setSt('ok')
    } else if (tries === 0) {
      playSfx('bad')
      setTries(1)
      setSt('bad')
    } else {
      playSfx('bad')
      results.current.push({ p: b, ok: false })
      setSt('show')
    }
  }
  const next = () => {
    if (i + 1 >= builds.length) return onEnd({ score, results: results.current })
    setI(i + 1)
    setPlaced([])
    setTries(0)
    setSt(null)
  }
  const locked = st === 'ok' || st === 'show'
  useKeys({ Enter: () => (locked ? next() : words.length === b.target.length && check()), Backspace: () => !locked && setPlaced((p) => p.slice(0, -1)) })
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-slate-500 tabular-nums">
          {i + 1}/{builds.length} · {b.r.title}
        </span>
        <Score v={score} />
      </div>
      <div className={`mt-4 flex min-h-[86px] flex-wrap content-start gap-2 rounded-2xl border-2 border-dashed p-3 ${st === 'ok' ? 'border-[#16a34a] bg-[#f0fdf4]' : st === 'bad' ? 'mg-shake border-[#f59e0b] bg-[#fffbeb]' : 'border-slate-300 bg-[#f8fafc]'}`} lang="en">
        {placed.map((id) => {
          const w = b.pieces.find((x) => x.id === id)!.w
          return (
            <button key={id} disabled={locked} onClick={() => (setPlaced((p) => p.filter((x) => x !== id)), setSt(null))} className="en-rise rounded-xl bg-white px-3 py-2 font-display text-[16px] font-bold text-slate-800 shadow-[0_6px_12px_-8px_#334155] ring-2 ring-[#db2777]/30">
              {w}
            </button>
          )
        })}
        {!placed.length && <span className="self-center text-sm text-slate-400">Toque nas peças na ordem.</span>}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" lang="en">
        {b.pieces
          .filter((x) => !placed.includes(x.id))
          .map((x) => (
            <button key={x.id} disabled={locked} onClick={() => (playSfx('pop'), setPlaced((p) => [...p, x.id]), setSt(null))} className="act-btn rounded-xl px-3 py-2 font-display text-[16px] font-bold text-white" style={{ background: 'linear-gradient(145deg, #f9a8d4, #db2777)', boxShadow: '0 10px 16px -10px #db2777' }}>
              {x.w}
            </button>
          ))}
      </div>
      {st === 'bad' && <p className="mt-3 text-sm font-bold text-[#b45309]">Quase. Tem uma peça sobrando: ache a que não serve.</p>}
      {st === 'ok' && (
        <div className="en-rise mt-3 flex items-center gap-2 text-[15px] font-bold text-[#15803d]">
          <Check size={18} strokeWidth={3} /> {tries === 0 ? 'De primeira!' : 'Certo!'}
          <ListenButton text={b.target.join(' ')} small />
        </div>
      )}
      {st === 'show' && (
        <div className="mt-3">
          <Why p={b} />
        </div>
      )}
      <div className="mt-4 flex justify-end gap-2">
        {!locked && (
          <EnBtn tone="cinza" onClick={() => (setPlaced([]), setSt(null))} disabled={!placed.length}>
            <RotateCcw size={16} /> Limpar
          </EnBtn>
        )}
        {locked ? <EnBtn onClick={next}>{i + 1 >= builds.length ? 'Ver resultado' : 'Próxima'}</EnBtn> : <EnBtn tone="rosa" onClick={check} disabled={words.length !== b.target.length}>
            Conferir
          </EnBtn>}
      </div>
    </div>
  )
}

/* ---------------- 6. Chefão da regra ---------------- */

function Chefao({ rule, onEnd }: { rule: GameRule; onEnd: (e: EndInfo) => void }) {
  const picks = useMemo(() => bossDeck(rule), [rule])
  const excFrom = picks.findIndex((p) => p.it.why)
  const [i, setI] = useState(0)
  const [hearts, setHearts] = useState(BOSS_HEARTS)
  const [hp, setHp] = useState(picks.length)
  const [fb, setFb] = useState<{ ok: boolean; o: string } | null>(null)
  const [hit, setHit] = useState(0)
  const results = useRef<Result[]>([])
  const p = picks[i]
  const opts = optsOf(p.r, p.it)
  const end = (h: number) => {
    const ok = results.current.filter((r) => r.ok).length
    onEnd({ score: ok * 10 + (h > 0 ? h * 20 + 30 : 0), results: results.current, win: h > 0, bossRule: h > 0 ? rule.id : undefined })
  }
  const answer = (o: string) => {
    if (fb) return
    const ok = o === p.it.a
    results.current.push({ p, ok, picked: o })
    setFb({ ok, o })
    if (ok) {
      playSfx('zap')
      setHp((x) => x - 1)
      setHit((x) => x + 1)
      window.setTimeout(() => {
        if (i + 1 >= picks.length) return end(hearts)
        setFb(null)
        setI(i + 1)
      }, 650)
    } else {
      playSfx('bad')
      setHearts((h) => h - 1)
    }
  }
  const next = () => {
    if (hearts <= 0 || i + 1 >= picks.length) return end(hearts)
    setFb(null)
    setI(i + 1)
  }
  useKeys(Object.fromEntries([...opts.map((o, k) => [String(k + 1), () => answer(o)]), ['Enter', () => fb && !fb.ok && next()]]))
  const excPhase = excFrom >= 0 && i >= excFrom
  return (
    <div>
      <div className="flex items-center gap-3 rounded-3xl p-4 text-white" style={{ background: excPhase ? 'linear-gradient(145deg, #7f1d1d, #450a0a)' : 'linear-gradient(145deg, #ef4444, #991b1b)' }}>
        <span key={hit} className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/15 ${hit ? 'mg-shake' : ''}`}>
          <Crown size={30} strokeWidth={2.4} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[15px] font-extrabold">{excPhase ? 'Fase das exceções!' : `Chefão: ${rule.title}`}</p>
          <div className="mt-1.5 flex gap-1">
            {picks.map((_, k) => (
              <span key={k} className="h-2.5 flex-1 rounded-full transition-colors" style={{ background: k < hp ? '#fde047' : 'rgba(255,255,255,.2)' }} />
            ))}
          </div>
        </div>
        <span className="flex gap-0.5">
          {Array.from({ length: BOSS_HEARTS }, (_, k) => (
            <Heart key={k} size={20} className={k < hearts ? 'fill-white text-white' : 'text-white/30'} />
          ))}
        </span>
      </div>
      <div key={i} className="en-rise mt-5 rounded-3xl border-2 border-line bg-white px-4 py-7 text-center font-display text-[21px] leading-snug font-bold sm:text-2xl">
        <Gap s={p.it.s} ans={fb ? (fb.ok ? p.it.a : fb.o) : undefined} tone={fb ? (fb.ok ? 'ok' : 'bad') : undefined} />
      </div>
      <div className={`mt-4 grid gap-2.5 ${opts.length > 3 ? 'grid-cols-2 sm:grid-cols-4' : opts.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {opts.map((o) => {
          const st = fb ? (o === p.it.a ? 'ok' : o === fb.o ? 'bad' : '') : ''
          return (
            <button key={o} onClick={() => answer(o)} className={`act-btn rounded-2xl border-2 px-3 py-3.5 font-display text-[17px] font-extrabold ${st === 'ok' ? 'border-[#16a34a] bg-[#ecfdf3] text-[#15803d]' : st === 'bad' ? 'mg-shake border-[#e11d48] bg-[#fff1f2] text-[#be123c]' : 'border-line bg-white text-slate-800'}`} lang="en">
              {optLabel(o)}
            </button>
          )
        })}
      </div>
      {fb && !fb.ok && (
        <div className="mt-4 space-y-3">
          <Why p={p} picked={fb.o} />
          <div className="flex justify-end">
            <EnBtn onClick={next}>{hearts <= 0 ? 'Ver resultado' : 'Próxima'}</EnBtn>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------------- Fim de jogo ---------------- */

function GameOver({ game, info, isBest, onAgain, onBack }: { game: GameId; info: EndInfo; isBest: boolean; onAgain: () => void; onBack: () => void }) {
  const ok = info.results.filter((r) => r.ok).length
  const wrong = info.results.filter((r) => !r.ok)
  const seen = new Set<string>()
  const uniq = wrong.filter((r) => (seen.has(r.p.it.s) ? false : (seen.add(r.p.it.s), true)))
  const title = game === 'chefao' ? (info.win ? 'Chefão derrotado!' : 'O chefão venceu desta vez') : isBest ? 'Novo recorde!' : 'Fim de jogo'
  return (
    <div className="text-center">
      <div className="en-rise mx-auto grid h-20 w-20 place-items-center rounded-3xl text-white" style={{ background: info.win || isBest ? 'linear-gradient(145deg, #fde047, #f59e0b)' : `linear-gradient(145deg, ${GAME_LOOK[game].from}, ${GAME_LOOK[game].to})` }}>
        {info.win || isBest ? <Trophy size={40} /> : (() => { const I = GAME_LOOK[game].Icon; return <I size={38} /> })()}
      </div>
      <p className="mt-3 font-display text-2xl font-extrabold">{title}</p>
      <p className="mt-1 font-display text-4xl font-extrabold tabular-nums">{info.score}</p>
      <p className="mt-1 text-sm font-semibold text-slate-500">
        {ok} de {info.results.length} certas
      </p>
      {uniq.length > 0 && (
        <div className="mt-5 space-y-2 text-left">
          <p className="text-sm font-extrabold text-slate-600">Para lembrar</p>
          {uniq.slice(0, 6).map((r, k) => (
            <Why key={k} p={r.p} picked={r.picked} />
          ))}
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <EnBtn tone="cinza" onClick={onBack}>
          <ArrowLeft size={16} /> Outros jogos
        </EnBtn>
        <EnBtn onClick={onAgain}>
          <RotateCcw size={16} /> Jogar de novo
        </EnBtn>
      </div>
    </div>
  )
}

/* ---------------- Tela dos jogos ---------------- */

/** Marca na ficha: até 3 erros e 3 acertos por regra (para não encher o histórico numa partida só). */
export function gameMarks(results: Result[]): FichaMark[] {
  const by = new Map<string, Result[]>()
  for (const r of results) by.set(r.p.r.id, [...(by.get(r.p.r.id) ?? []), r])
  const out: FichaMark[] = []
  for (const rs of by.values()) {
    const r = rs[0].p.r
    const k = fichaKeyOf(r)
    for (const x of rs.filter((y) => !y.ok).slice(0, 3)) out.push({ k, l: r.title, ok: false, ex: `${fill(x.p.it.s, x.picked ?? '___').slice(0, 70)} → ${fill(x.p.it.s, x.p.it.a).slice(0, 70)}` })
    for (let n = 0; n < Math.min(3, rs.filter((y) => y.ok).length); n++) out.push({ k, l: r.title, ok: true })
  }
  return out
}

export function GamesHome({ level, onClose }: { level: number; onClose: () => void }) {
  const ficha = useFicha()
  const rec = useKV<GameRecords | null>(GAMES_KEY, null)
  const [rule, setRule] = useState<string>('mix')
  const [game, setGame] = useState<GameId | null>(null)
  const [run, setRun] = useState(0)
  const [over, setOver] = useState<{ info: EndInfo; isBest: boolean } | null>(null)
  const started = useRef(Date.now())
  const avail = rulesFor(level)
  const rules = useMemo(() => (rule === 'mix' ? avail : [ruleById(rule)!]), [rule, level]) // eslint-disable-line react-hooks/exhaustive-deps
  const bossRule = useMemo(() => (rule === 'mix' ? [...avail].sort((a, b) => ruleWeight(b, ficha) - ruleWeight(a, ficha))[0] : ruleById(rule)!), [rule, game, run]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = (g: GameId) => {
    playSfx('whoosh')
    started.current = Date.now()
    setOver(null)
    setGame(g)
    setRun((r) => r + 1)
  }
  const end = async (info: EndInfo) => {
    if (!game) return
    const today = toISODate(new Date())
    const { rec: next, isBest } = addRecord(await getKV<GameRecords | null>(GAMES_KEY, null), game, info.score, today, info.bossRule)
    setOver({ info, isBest })
    if (isBest || info.win) {
      playSfx('big')
      confetti(window.innerWidth / 2, window.innerHeight / 3, 70)
    }
    const ok = info.results.filter((r) => r.ok).length
    const secs = Math.min(15 * 60, Math.round((Date.now() - started.current) / 1000))
    void setKV(GAMES_KEY, next)
    if (info.results.length) {
      void markFicha(gameMarks(info.results))
      void logEnglish('jogos', { seconds: secs, items: info.results.length, correct: ok }, GAMES.find((x) => x.id === game)?.title)
      void markDoor('jogos', ok / info.results.length)
    }
  }

  if (game && over) return <GameOver game={game} info={over.info} isBest={over.isBest} onAgain={() => start(game)} onBack={() => (setGame(null), setOver(null))} />
  if (game) {
    const props = { rules, onEnd: (e: EndInfo) => void end(e) }
    return (
      <div>
        <button onClick={() => setGame(null)} className="mb-3 inline-flex items-center gap-1 text-sm font-bold text-slate-500 hover:text-slate-800">
          <ArrowLeft size={15} /> {GAMES.find((x) => x.id === game)!.title}
        </button>
        {game === 'encaixa' && <Encaixa key={run} {...props} />}
        {game === 'caca' && <Caca key={run} {...props} />}
        {game === 'certo' && <Certo key={run} {...props} />}
        {game === 'chuva' && <Chuva key={run} {...props} />}
        {game === 'monte' && <Monte key={run} {...props} />}
        {game === 'chefao' && <Chefao key={run} rule={bossRule} onEnd={props.onEnd} />}
      </div>
    )
  }

  const chip = (id: string, label: string, dot?: string, title?: string) => (
    <button
      key={id}
      onClick={() => (playSfx('blip'), setRule(id))}
      title={title}
      className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-[13px] font-bold transition ${rule === id ? 'border-[#2563eb] bg-[#eff6ff] text-[#1d4ed8]' : 'border-line bg-white text-slate-600 hover:border-slate-300'}`}
    >
      {dot && <span className="h-2 w-2 rounded-full" style={{ background: dot }} />}
      {label}
    </button>
  )
  return (
    <div>
      <p className="text-sm font-extrabold text-slate-600">Treinar</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {chip('mix', 'Misturar', undefined, 'Pelo que sua ficha mais pede')}
        {avail.map((r) => {
          const pt = ficha?.pts[fichaKeyOf(r)]
          const st = pt ? statusOf(pt) : 'novo'
          return chip(r.id, r.title, STATUS_DOT[st], STATUS_LABEL[st])
        })}
      </div>
      {rule !== 'mix' && <p className="en-rise mt-3 rounded-2xl bg-[#f4f7ff] px-3.5 py-2.5 text-[13.5px] text-slate-600">{ruleById(rule)!.tip}</p>}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {GAMES.map((g) => {
          const best = rec?.best[g.id]
          const sub = g.id === 'chefao' ? (rule === 'mix' ? bossRule.title : g.short) : g.short
          const beaten = g.id === 'chefao' && rec?.boss[bossRule.id]
          return (
            <button key={g.id} onClick={() => start(g.id)} onMouseEnter={() => playSfx('blip')} className="cl-door en-hov en-door relative flex flex-col items-start gap-2.5 rounded-[22px] border-2 border-line bg-white p-4 text-left" style={{ ['--ring' as string]: GAME_LOOK[g.id].to }}>
              {best ? (
                <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-[#fff7e0] px-2 py-0.5 text-[11px] font-extrabold text-[#b45309] tabular-nums">
                  <Trophy size={12} /> {best}
                </span>
              ) : null}
              <GameIcon id={g.id} />
              <span className="font-display text-[16px] leading-tight font-extrabold">{g.title}</span>
              <span className="flex flex-wrap gap-1">
                <span className="rounded-full px-2.5 py-0.5 text-[11.5px] font-extrabold" style={{ background: `${GAME_LOOK[g.id].to}14`, color: GAME_LOOK[g.id].to }}>
                  {sub}
                </span>
                {beaten && <span className="rounded-full bg-[#ecfdf3] px-2 py-0.5 text-[11.5px] font-extrabold text-[#15803d]">vencido</span>}
              </span>
            </button>
          )
        })}
      </div>
      <div className="mt-5 flex justify-between text-xs font-semibold text-slate-400">
        <span className="inline-flex items-center gap-1">
          <Shuffle size={13} /> {RULES.reduce((s, r) => s + r.items.length, 0)} frases · {RULES.reduce((s, r) => s + r.items.filter((x) => x.why).length, 0)} exceções
        </span>
        <button onClick={onClose} className="font-bold hover:text-slate-600">
          Fechar
        </button>
      </div>
    </div>
  )
}

