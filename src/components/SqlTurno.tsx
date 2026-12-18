import { useEffect, useRef, useState } from 'react'
import { Coffee, Eye, Flag, Flame, Heart, Lightbulb, Pause, Play, Shield, Sparkles, Timer, TrendingUp, Users, Zap, type LucideIcon } from 'lucide-react'
import { AIError } from '../lib/ai'
import { checkSql, type Verdict } from '../lib/sqlEngine'
import { buildTurno } from '../lib/sqlArcadeBuild'
import { ARC_LEVELS, PERKS, START_MODS, TURNO_KEY, applyPerk, arrivalMs, comboMult, deadlineMs, deliveryPoints, drawPerks, turnoPay, turnoRecord, type ArcLevel, type PerkId, type TurnoCompany, type TurnoMods, type TurnoPedido, type TurnoRun } from '../lib/sqlArcade'
import { getKV, setKV, useKV } from '../db/kv'
import { toISODate } from '../lib/dates'
import { brl } from '../lib/wallet'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { Capybara } from './Capybara'
import { SqlBench } from './SqlBench'
import { ResultGrid } from './SqlLab'
import { ArcBtn, ArcLoading, BackToHub, LEVEL_HINT, LevelPick, fmtMs } from './SqlArcadeKit'

const C = { from: '#a78bfa', to: '#6d28d9', ink: '#6d28d9' }
const LEVEL_PREF = 'mendonca-turno-nivel'

const PERK_ICON: Record<PerkId, LucideIcon> = { tempo: Timer, espiar: Eye, escudo: Shield, cafe: Coffee, vida: Heart, dobro: TrendingUp, calma: Users, gorjeta: Sparkles }

type Ticket = { p: TurnoPedido; total: number; left: number; hinted: boolean; code: string; misses: number }
type Float = { id: number; text: string; good: boolean }

export function SqlTurno({ onBack }: { onBack: () => void }) {
  const runs = useKV<TurnoRun[]>(TURNO_KEY, []) ?? []
  const [level, setLevelState] = useState<ArcLevel>(() => {
    try {
      const v = localStorage.getItem(LEVEL_PREF)
      return v === 'medio' || v === 'dificil' ? v : 'facil'
    } catch {
      return 'facil'
    }
  })
  const setLevel = (l: ArcLevel) => {
    setLevelState(l)
    try {
      localStorage.setItem(LEVEL_PREF, l)
    } catch {
      /* ok */
    }
  }
  const [phase, setPhase] = useState<'menu' | 'loading' | 'play' | 'end'>('menu')
  const [err, setErr] = useState('')
  const [start, setStart] = useState<{ company: TurnoCompany; pedidos: TurnoPedido[] } | null>(null)
  const [result, setResult] = useState<TurnoRun | null>(null)

  const begin = async () => {
    setErr('')
    setPhase('loading')
    try {
      const b = await buildTurno(level, 1, null, [])
      setStart(b)
      setPhase('play')
      playSfx('whoosh')
    } catch (e) {
      setErr(e instanceof AIError ? e.message : 'Não deu para abrir o turno agora. Tente de novo.')
      setPhase('menu')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <BackToHub onBack={onBack} />
        <h2 className="font-display text-2xl font-extrabold" style={{ color: C.ink }}>
          Turno ao vivo
        </h2>
      </div>
      {phase === 'menu' && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="rounded-[26px] border border-line bg-gradient-to-br from-[#f5f0ff] to-white p-6">
            <p className="max-w-xl text-[15px] leading-relaxed font-semibold text-slate-700">Os pedidos chegam numa fila, cada um com prazo. Entregue de primeira para subir o combo. Atrasou 3 vezes, o turno acaba.</p>
            <ul className="mt-4 grid gap-2 text-[13.5px] font-semibold text-slate-600 sm:grid-cols-2">
              <li className="flex items-center gap-2"><Flame size={16} className="text-orange-500" /> Combo até ×3 nos pontos</li>
              <li className="flex items-center gap-2"><Sparkles size={16} className="text-violet-500" /> A cada 3 entregas, 1 carta boa</li>
              <li className="flex items-center gap-2"><Heart size={16} className="text-rose-500" /> 3 vidas: pedido atrasado tira 1</li>
              <li className="flex items-center gap-2"><Zap size={16} className="text-amber-500" /> Cada onda chega mais rápido</li>
            </ul>
            <div className="mt-6 mb-2 text-[12px] font-extrabold tracking-wider text-muted uppercase">Nível dos comandos</div>
            <LevelPick value={level} onChange={setLevel} color={C.ink} />
            <p className="mt-2 text-[12.5px] text-muted">{LEVEL_HINT[level]} Não mexe no seu cargo.</p>
            {err && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-[13px] font-semibold text-rose-700">{err}</p>}
            <ArcBtn from={C.from} to={C.to} size="lg" className="mt-5" onClick={begin}>
              <Play size={17} fill="currentColor" /> Começar turno
            </ArcBtn>
          </div>
          <TurnoRecords runs={runs} />
        </div>
      )}
      {phase === 'loading' && <ArcLoading text="Abrindo a empresa..." color={C.ink} />}
      {phase === 'play' && start && (
        <TurnoGame
          level={level}
          start={start}
          onEnd={async (r) => {
            const list = await getKV<TurnoRun[]>(TURNO_KEY, [])
            await setKV(TURNO_KEY, [...list, r].slice(-200))
            setResult(r)
            setPhase('end')
          }}
        />
      )}
      {phase === 'end' && result && <TurnoEnd run={result} best={turnoRecord(runs.filter((r) => r.at !== result.at), result.level)} onAgain={begin} onBack={() => setPhase('menu')} />}
    </div>
  )
}

function TurnoRecords({ runs }: { runs: TurnoRun[] }) {
  const today = toISODate(new Date())
  const todayPay = runs.filter((r) => r.day === today).reduce((s, r) => s + r.pay, 0)
  return (
    <div className="rounded-[26px] border border-line bg-white p-5">
      <div className="text-[12px] font-extrabold tracking-wider text-muted uppercase">Recordes</div>
      <div className="mt-3 space-y-2">
        {(['facil', 'medio', 'dificil'] as ArcLevel[]).map((l) => (
          <div key={l} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
            <span className="text-[13px] font-bold text-slate-600">{ARC_LEVELS[l].name}</span>
            <span className="font-display text-[15px] font-extrabold text-ink">{turnoRecord(runs, l).toLocaleString('pt-BR')} pts</span>
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between text-[13px] font-semibold text-muted">
        <span>Turnos</span>
        <span className="font-bold text-ink">{runs.length}</span>
      </div>
      <div className="mt-1 flex items-center justify-between text-[13px] font-semibold text-muted">
        <span>Ganho hoje</span>
        <span className="font-bold text-[#0f8a63]">{brl(todayPay)}</span>
      </div>
    </div>
  )
}

/* ---------------- O jogo ---------------- */

function TurnoGame({ level, start, onEnd }: { level: ArcLevel; start: { company: TurnoCompany; pedidos: TurnoPedido[] }; onEnd: (r: TurnoRun) => void }) {
  const company = start.company
  const [queue, setQueue] = useState<Ticket[]>([])
  const [pool, setPool] = useState<TurnoPedido[]>(start.pedidos)
  const [active, setActive] = useState<string | null>(null)
  const [wave, setWave] = useState(1)
  const [fetching, setFetching] = useState(false)
  const [points, setPoints] = useState(0)
  const [combo, setCombo] = useState(0)
  const [bestCombo, setBestCombo] = useState(0)
  const [delivered, setDelivered] = useState(0)
  const [strikes, setStrikes] = useState(0)
  const [mods, setMods] = useState<TurnoMods>(START_MODS)
  const [perkChoice, setPerkChoice] = useState<PerkId[] | null>(null)
  const [paused, setPaused] = useState(false)
  const [nextIn, setNextIn] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [busy, setBusy] = useState(false)
  const [verdict, setVerdict] = useState<{ id: string; v: Verdict } | null>(null)
  const [peek, setPeek] = useState<{ id: string; v: Verdict } | null>(null)
  const [floats, setFloats] = useState<Float[]>([])
  const [mood, setMood] = useState<'focado' | 'comemorando' | 'chorando'>('focado')
  const seen = useRef<string[]>(start.pedidos.map((p) => p.titulo))
  const ended = useRef(false)
  const arrived = useRef(new Set<string>())
  const lateSeen = useRef(new Set<string>())
  const hud = useRef<HTMLDivElement>(null)

  const float = (text: string, good: boolean) => {
    const id = Date.now() + Math.random()
    setFloats((f) => [...f, { id, text, good }])
    window.setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 1600)
  }
  const moodFor = (m: typeof mood) => {
    setMood(m)
    window.setTimeout(() => setMood('focado'), 1800)
  }

  const finish = () => {
    if (ended.current) return
    ended.current = true
    onEnd({ at: Date.now(), day: toISODate(new Date()), level, points, deliveries: delivered, bestCombo, pay: turnoPay(points), empresa: company.empresa })
  }

  // Relógio do turno: só anda com a aba aberta, sem pausa e sem carta para escolher
  const stopped = paused || !!perkChoice
  const live = useRef({ stopped, mods, wave, pool, queue })
  live.current = { stopped, mods, wave, pool, queue }
  useEffect(() => {
    let last = performance.now()
    const id = window.setInterval(() => {
      const now = performance.now()
      const dt = Math.min(1000, now - last)
      last = now
      const L = live.current
      if (L.stopped || document.hidden || ended.current) return
      setElapsed((e) => e + dt)
      // Café: prazos congelados
      if (L.mods.frozenMs > 0) {
        setMods((m) => ({ ...m, frozenMs: Math.max(0, m.frozenMs - dt) }))
      } else {
        setQueue((q) => q.map((t) => ({ ...t, left: t.left - dt })))
      }
      setNextIn((n) => n - dt)
    }, 200)
    return () => window.clearInterval(id)
  }, [])

  // Pedido atrasado: sai da fila e tira uma vida
  useEffect(() => {
    const late = queue.filter((t) => t.left <= 0 && !lateSeen.current.has(t.p.id))
    if (!late.length) return
    late.forEach((t) => lateSeen.current.add(t.p.id))
    setQueue((q) => q.filter((t) => t.left > 0))
    if (late.some((t) => t.p.id === active)) setActive(null)
    setStrikes((s) => s + late.length)
    if (mods.shield > 0) setMods((m) => ({ ...m, shield: m.shield - 1 }))
    else setCombo(0)
    playSfx('bad')
    moodFor('chorando')
    float(`Atrasou: ${late[0].p.cliente.split(',')[0]} ficou bravo`, false)
  }, [queue]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (strikes >= mods.lives) finish()
  }, [strikes]) // eslint-disable-line react-hooks/exhaustive-deps

  // Chegada de pedidos: 2 logo no começo, depois um a cada intervalo (máx. 4 na fila)
  useEffect(() => {
    if (queue.length === 0 && pool.length && nextIn > 1500) setNextIn(1500)
  }, [queue.length]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (nextIn > 0 || !pool.length) return
    if (queue.length >= 4) {
      setNextIn(5000)
      return
    }
    const [p, ...rest] = pool
    setPool(rest)
    // Efeito pode rodar 2 vezes com o mesmo estado: cada pedido entra uma vez só
    if (arrived.current.has(p.id)) return
    arrived.current.add(p.id)
    const total = deadlineMs(p.peso, wave, mods.extraMs)
    setQueue((q) => [...q, { p, total, left: total, hinted: false, code: '', misses: 0 }])
    setNextIn(queue.length === 0 && delivered === 0 ? 4000 : arrivalMs(wave, mods.calm))
    setActive((a) => a ?? p.id)
    playSfx('pop')
  }, [nextIn, pool]) // eslint-disable-line react-hooks/exhaustive-deps

  // Fila acabando: a Mendi já busca a próxima onda
  useEffect(() => {
    if (pool.length > 2 || fetching || ended.current) return
    setFetching(true)
    buildTurno(level, wave + 1, company, seen.current)
      .then((b) => {
        seen.current.push(...b.pedidos.map((p) => p.titulo))
        setPool((p) => [...p, ...b.pedidos])
        setWave((w) => w + 1)
        float(`Onda ${wave + 1}: mais rápida`, true)
        setFetching(false)
      })
      .catch(() => window.setTimeout(() => setFetching(false), 8000))
  }, [pool.length, fetching]) // eslint-disable-line react-hooks/exhaustive-deps

  const cur = queue.find((t) => t.p.id === active) ?? null
  const setCode = (v: string) => setQueue((q) => q.map((t) => (t.p.id === active ? { ...t, code: v } : t)))

  const deliver = async () => {
    if (!cur || busy) return
    setBusy(true)
    const v = await checkSql({ kind: 'consulta', setup: company.montagem, solution: cur.p.solucao }, cur.code).catch(() => ({ ok: false, reason: 'Não consegui conferir.' }) as Verdict)
    setBusy(false)
    if (ended.current) return
    if (v.ok) {
      const step = mods.doubleLeft > 0 ? 2 : 1
      const nc = combo + step
      const tip = mods.tipLeft > 0
      const pts = Math.round(deliveryPoints({ peso: cur.p.peso, level, combo: nc, leftMs: cur.left, totalMs: cur.total, tip }) * (cur.hinted ? 0.6 : 1))
      setPoints((p) => p + pts)
      setCombo(nc)
      setBestCombo((b) => Math.max(b, nc))
      const nd = delivered + 1
      setDelivered(nd)
      setMods((m) => ({ ...m, doubleLeft: Math.max(0, m.doubleLeft - 1), tipLeft: Math.max(0, m.tipLeft - 1) }))
      const rest = queue.filter((t) => t.p.id !== cur.p.id)
      setQueue(rest)
      setActive(rest[0]?.p.id ?? null)
      setVerdict(null)
      setPeek(null)
      float(`+${pts}${nc >= 2 ? ` · combo ×${comboMult(nc).toFixed(2).replace('.', ',')}` : ''}`, true)
      playSfx(nc >= 5 ? 'big' : 'ok')
      if (nc >= 3) moodFor('comemorando')
      const [x, y] = centerOf(hud.current)
      confetti(x, y, nc >= 5 ? 40 : 16)
      if (nd % 3 === 0) setPerkChoice(drawPerks(mods))
    } else {
      setVerdict({ id: cur.p.id, v })
      setQueue((q) => q.map((t) => (t.p.id === cur.p.id ? { ...t, left: t.left - 15_000, misses: t.misses + 1 } : t)))
      if (mods.shield > 0) setMods((m) => ({ ...m, shield: m.shield - 1 }))
      else if (combo) {
        setCombo(0)
        float('Combo perdido', false)
      }
      playSfx('bad')
    }
  }

  const doPeek = async () => {
    if (!cur || mods.peeks <= 0) return
    const v = await checkSql({ kind: 'consulta', setup: company.montagem, solution: cur.p.solucao }, cur.p.solucao).catch(() => null)
    if (!v) return
    setMods((m) => ({ ...m, peeks: m.peeks - 1 }))
    setPeek({ id: cur.p.id, v })
  }

  const lives = Math.max(0, mods.lives - strikes)
  return (
    <div className="space-y-4">
      {/* Placar */}
      <div ref={hud} className="relative flex flex-wrap items-center gap-3 rounded-[22px] p-3 pr-4 text-white shadow-[0_18px_30px_-20px_rgba(76,29,149,.8)]" style={{ background: 'linear-gradient(120deg, #4c1d95, #7c3aed)' }}>
        <div className="shrink-0">
          <Capybara pose={mood} size={58} />
        </div>
        <div>
          <div className="text-[10.5px] font-bold tracking-wider text-white/70 uppercase">{company.empresa}</div>
          <div className="font-display text-[26px] leading-none font-extrabold tabular-nums">{points.toLocaleString('pt-BR')}</div>
        </div>
        <div className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-display font-extrabold ${combo >= 3 ? 'turno-hot bg-orange-500/90' : 'bg-white/15'}`}>
          <Flame size={17} className={combo >= 3 ? 'heat-flicker' : ''} /> ×{comboMult(combo).toFixed(2).replace('.', ',')}
          <span className="text-[11px] font-bold text-white/80">combo {combo}</span>
        </div>
        <div className="flex items-center gap-1" aria-label={`${lives} vidas`}>
          {Array.from({ length: mods.lives }, (_, i) => (
            <Heart key={i} size={19} className={i < lives ? 'fill-rose-400 text-rose-300' : 'text-white/30'} />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-bold">
          <span className="rounded-full bg-white/15 px-2.5 py-1">Onda {wave}</span>
          <span className="rounded-full bg-white/15 px-2.5 py-1">{delivered} entregues</span>
          <span className="rounded-full bg-white/15 px-2.5 py-1 tabular-nums">{fmtMs(elapsed)}</span>
          {mods.frozenMs > 0 && <span className="rounded-full bg-amber-400 px-2.5 py-1 text-[#3b2a00]">Café {Math.ceil(mods.frozenMs / 1000)} s</span>}
          {mods.shield > 0 && <span className="rounded-full bg-emerald-400/90 px-2.5 py-1 text-[#053]">Escudo ×{mods.shield}</span>}
          {mods.doubleLeft > 0 && <span className="rounded-full bg-fuchsia-400/90 px-2.5 py-1">Embalo {mods.doubleLeft}</span>}
          {mods.tipLeft > 0 && <span className="rounded-full bg-yellow-300 px-2.5 py-1 text-[#3b2a00]">Gorjeta {mods.tipLeft}</span>}
        </div>
        <div className="ml-auto flex gap-2">
          <button onClick={() => setPaused((p) => !p)} className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-[13px] font-bold hover:bg-white/20">
            {paused ? <Play size={14} fill="currentColor" /> : <Pause size={14} />} {paused ? 'Voltar' : 'Pausar'}
          </button>
          <button onClick={finish} className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-[13px] font-bold hover:bg-white/20">
            <Flag size={14} /> Encerrar
          </button>
        </div>
        <div className="pointer-events-none absolute top-2 left-1/2 z-20 -translate-x-1/2">
          {floats.map((f) => (
            <div key={f.id} className={`turno-float mb-1 rounded-full px-3 py-1 text-[13px] font-extrabold whitespace-nowrap shadow-lg ${f.good ? 'bg-emerald-400 text-[#053]' : 'bg-rose-500 text-white'}`}>
              {f.text}
            </div>
          ))}
        </div>
      </div>

      {/* Fila */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {queue.map((t) => (
          <TicketCard key={t.p.id} t={t} on={t.p.id === active} frozen={mods.frozenMs > 0} onClick={() => setActive(t.p.id)} />
        ))}
        {queue.length < 4 && (
          <div className="flex min-h-[104px] items-center justify-center rounded-2xl border-2 border-dashed border-violet-200 px-3 text-center text-[12.5px] font-bold text-violet-400">
            {pool.length ? `Próximo pedido em ${fmtMs(Math.max(0, nextIn))}` : fetching ? 'A Mendi está trazendo mais pedidos...' : 'Fila vazia'}
          </div>
        )}
      </div>

      {paused ? (
        <div className="flex flex-col items-center rounded-[26px] border border-line bg-white py-14 text-center">
          <Capybara pose="relaxando" size={110} />
          <p className="mt-3 font-display text-lg font-extrabold text-ink">Turno pausado</p>
          <p className="text-[13px] text-muted">Os prazos estão parados. Os pedidos ficam escondidos.</p>
          <ArcBtn from={C.from} to={C.to} className="mt-4" onClick={() => setPaused(false)}>
            <Play size={15} fill="currentColor" /> Voltar ao turno
          </ArcBtn>
        </div>
      ) : cur ? (
        <SqlBench
          key={cur.p.id}
          setup={company.montagem}
          dbKey={company.empresa}
          file={`pedido_${cur.p.titulo.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24)}.sql`}
          code={cur.code}
          setCode={setCode}
          onSubmit={deliver}
          busy={busy}
          goal={<TicketText t={cur} />}
          side={
            <div className="mb-4 space-y-2">
              <TicketText t={cur} />
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setQueue((q) => q.map((t) => (t.p.id === cur.p.id ? { ...t, hinted: true } : t)))}
                  disabled={cur.hinted || !cur.p.dica}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[.08] px-2 py-1 text-[11.5px] font-bold text-amber-200 hover:bg-white/15 disabled:opacity-40"
                >
                  <Lightbulb size={12} /> Dica (−40%)
                </button>
                <button onClick={doPeek} disabled={mods.peeks <= 0} className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[.08] px-2 py-1 text-[11.5px] font-bold text-violet-200 hover:bg-white/15 disabled:opacity-40">
                  <Eye size={12} /> Espiar ({mods.peeks})
                </button>
              </div>
              {cur.hinted && cur.p.dica && <p className="rounded-lg bg-amber-400/10 px-2.5 py-1.5 text-[12px] text-amber-100">{cur.p.dica}</p>}
              {peek?.id === cur.p.id && peek.v.expected && (
                <div>
                  <div className="mb-1 text-[10.5px] font-bold text-violet-200 uppercase">1ª linha esperada</div>
                  <ResultGrid columns={peek.v.expected.columns} rows={peek.v.expected.rows.slice(0, 1)} />
                </div>
              )}
              {verdict?.id === cur.p.id && !verdict.v.ok && <p className="rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-[12px] font-semibold text-rose-200">Devolvido (−15 s): {verdict.v.reason}</p>}
            </div>
          }
        />
      ) : (
        <div className="flex flex-col items-center rounded-[26px] border border-line bg-white py-12 text-center">
          <Capybara pose="focado" size={100} />
          <p className="mt-2 text-[14px] font-bold text-muted">{queue.length ? 'Escolha um pedido da fila.' : 'Esperando o próximo pedido...'}</p>
        </div>
      )}

      {perkChoice && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#140a2e]/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl">
            <p className="text-center font-display text-2xl font-extrabold text-white">Escolha uma carta</p>
            <p className="mb-5 text-center text-[13px] font-semibold text-white/70">O relógio está parado.</p>
            <div className="grid gap-3 sm:grid-cols-3">
              {perkChoice.map((id, i) => {
                const P = PERKS[id]
                const Icon = PERK_ICON[id]
                return (
                  <button
                    key={id}
                    onClick={() => {
                      setMods((m) => applyPerk(m, id))
                      setPerkChoice(null)
                      playSfx('gift')
                    }}
                    className="perk-card act-btn flex flex-col items-center rounded-[24px] p-5 text-center text-white"
                    style={{ background: `linear-gradient(150deg, ${P.from}, ${P.to})`, boxShadow: `0 20px 30px -16px ${P.to}`, animationDelay: `${i * 0.12}s` }}
                  >
                    <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 ring-2 ring-white/30">
                      <Icon size={32} strokeWidth={2.2} />
                    </span>
                    <span className="mt-3 font-display text-lg font-extrabold">{P.name}</span>
                    <span className="mt-1 text-[13px] leading-snug font-semibold text-white/90">{P.text}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function TicketText({ t }: { t: Ticket }) {
  return (
    <div>
      <div className="text-[11px] font-bold tracking-wide text-violet-300 uppercase">{t.p.cliente}</div>
      <p className="mt-0.5 text-[13.5px] leading-relaxed text-[#e6e9f2]">{t.p.mensagem}</p>
    </div>
  )
}

function TicketCard({ t, on, frozen, onClick }: { t: Ticket; on: boolean; frozen: boolean; onClick: () => void }) {
  const pct = Math.max(0, t.left / t.total)
  const color = pct > 0.5 ? '#10b981' : pct > 0.25 ? '#f59e0b' : '#ef4444'
  const urgent = t.left < 30_000
  return (
    <button
      onClick={onClick}
      className={`turno-ticket relative overflow-hidden rounded-2xl border-2 bg-white p-3 text-left transition hover:-translate-y-0.5 ${on ? 'shadow-[0_14px_24px_-16px_rgba(109,40,217,.9)]' : 'border-transparent shadow-[0_8px_18px_-14px_rgba(16,24,40,.6)]'} ${urgent ? 'turno-urgent' : ''}`}
      style={on ? { borderColor: '#7c3aed' } : undefined}
    >
      <div className="flex items-center gap-2">
        <span className="truncate text-[11px] font-extrabold tracking-wide text-violet-600 uppercase">{t.p.cliente.split(',')[0]}</span>
        <span className="ml-auto flex gap-0.5" aria-label={`peso ${t.p.peso}`}>
          {[1, 2, 3].map((k) => (
            <span key={k} className={`h-2 w-2 rounded-full ${k <= t.p.peso ? 'bg-violet-500' : 'bg-violet-100'}`} />
          ))}
        </span>
      </div>
      <div className="mt-1 line-clamp-2 font-display text-[14.5px] leading-tight font-extrabold text-ink">{t.p.titulo}</div>
      <div className="mt-2 flex items-center gap-2">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full transition-[width] duration-200" style={{ width: `${pct * 100}%`, background: frozen ? '#f59e0b' : color }} />
        </div>
        <span className="text-[12px] font-extrabold tabular-nums" style={{ color: frozen ? '#b45309' : color }}>
          {fmtMs(t.left)}
        </span>
      </div>
      {t.misses > 0 && <span className="absolute top-2 right-14 rounded-full bg-rose-100 px-1.5 text-[10px] font-extrabold text-rose-600">{t.misses}× devolvido</span>}
    </button>
  )
}

function TurnoEnd({ run, best, onAgain, onBack }: { run: TurnoRun; best: number; onAgain: () => void; onBack: () => void }) {
  const record = run.points > best && run.points > 0
  useEffect(() => {
    playSfx(record ? 'badge' : 'cash')
    if (record) confetti(window.innerWidth / 2, window.innerHeight / 3, 90)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="relative overflow-hidden rounded-[28px] p-8 text-center text-white shadow-[0_24px_40px_-24px_rgba(76,29,149,.9)]" style={{ background: 'linear-gradient(150deg, #4c1d95, #7c3aed 60%, #a78bfa)' }}>
      <div className="mx-auto w-fit">
        <Capybara pose={record ? 'comemorando' : run.deliveries ? 'acenando' : 'chorando'} size={120} />
      </div>
      {record && <div className="turno-record mx-auto mt-2 w-fit rounded-full bg-yellow-300 px-4 py-1 font-display text-sm font-extrabold text-[#3b2a00]">NOVO RECORDE</div>}
      <div className="mt-2 text-[13px] font-bold tracking-wider text-white/70 uppercase">Fim do turno · {ARC_LEVELS[run.level].name}</div>
      <div className="font-display text-[54px] leading-none font-extrabold tabular-nums">{run.points.toLocaleString('pt-BR')}</div>
      <div className="text-[13px] font-semibold text-white/75">pontos{best ? ` · recorde anterior ${best.toLocaleString('pt-BR')}` : ''}</div>
      <div className="mx-auto mt-5 grid max-w-md grid-cols-3 gap-2">
        {[
          ['Entregas', String(run.deliveries)],
          ['Maior combo', String(run.bestCombo)],
          ['Ganhou', brl(run.pay)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-white/12 px-2 py-3">
            <div className="font-display text-xl font-extrabold">{v}</div>
            <div className="text-[11px] font-bold text-white/70 uppercase">{k}</div>
          </div>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <ArcBtn from="#fde047" to="#f59e0b" dark size="lg" onClick={onAgain}>
          <Play size={16} fill="currentColor" /> Mais um turno
        </ArcBtn>
        <button onClick={onBack} className="rounded-2xl border border-white/30 bg-white/10 px-5 py-3 font-display font-bold hover:bg-white/20">
          Voltar
        </button>
      </div>
    </div>
  )
}
