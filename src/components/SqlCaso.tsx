import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, FolderOpen, Gavel, Lightbulb, NotebookPen, Pin, Play, Search, Timer, Users, X } from 'lucide-react'
import { AIError } from '../lib/ai'
import { freshDb, runScript, type StepOut } from '../lib/sqlEngine'
import { buildCaso } from '../lib/sqlArcadeBuild'
import { ARCADE_DAY_CAP, ARC_LEVELS, CASO_KEY, MAX_ACCUSE, MIN_PISTAS, TURNO_KEY, arcadeEarned, capArcadePay, casoPayFor, casoScore, casoTime, pistaFound, sameName, upgradeProgress, type ArcLevel, type CasoData, type CasoProgress, type CasoRun } from '../lib/sqlArcade'
import { getKV, setKV, useKV } from '../db/kv'
import { toISODate } from '../lib/dates'
import { brl } from '../lib/wallet'
import { confetti, playSfx } from '../lib/sfx'
import { askConfirm } from './confirm'
import { Capybara } from './Capybara'
import { SqlBench } from './SqlBench'
import { ArcBtn, ArcHero, ArcLoading, BackToHub, StartBtn, fmtMs } from './SqlArcadeKit'

type Cell = string | number | Uint8Array | null

const C = { from: '#fbbf24', to: '#b45309', ink: '#92400e' }
const SAVE = 'mendonca-caso-atual'
const LEVEL_PREF = 'mendonca-caso-nivel'

type Saved = { data: CasoData; prog: CasoProgress; codes: Record<number, string> }
const readSave = (): Saved | null => {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE) ?? 'null') as Saved | null
    return s?.data?.pistas?.length ? { ...s, prog: upgradeProgress(s.prog) } : null
  } catch {
    return null
  }
}
const writeSave = (s: Saved | null) => {
  try {
    if (s) localStorage.setItem(SAVE, JSON.stringify(s))
    else localStorage.removeItem(SAVE)
  } catch {
    /* ok */
  }
}

const FRESH: CasoProgress = { found: [], hints: [], wrongAccuse: [], notes: '', ms: 0 }

export function SqlCaso({ onBack }: { onBack: () => void }) {
  const runs = useKV<CasoRun[]>(CASO_KEY, []) ?? []
  const [save, setSave] = useState<Saved | null>(readSave)
  const [level, setLevelState] = useState<ArcLevel>(() => {
    try {
      const v = localStorage.getItem(LEVEL_PREF)
      return v === 'facil' || v === 'dificil' ? v : 'medio'
    } catch {
      return 'medio'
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
  const [phase, setPhase] = useState<'menu' | 'loading' | 'play'>('menu')
  const [err, setErr] = useState('')

  const update = (s: Saved | null) => {
    setSave(s)
    writeSave(s)
  }

  const open = async () => {
    if (save && !save.prog.done && !(await askConfirm(`Abandonar "${save.data.titulo}" e abrir outro caso?`))) return
    setErr('')
    setPhase('loading')
    try {
      const data = await buildCaso(level, runs.map((r) => r.titulo))
      update({ data, prog: FRESH, codes: {} })
      setPhase('play')
      playSfx('whoosh')
    } catch (e) {
      setErr(e instanceof AIError ? e.message : 'Não deu para montar o caso agora. Tente de novo.')
      setPhase('menu')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <BackToHub onBack={phase === 'play' ? () => setPhase('menu') : onBack} label={phase === 'play' ? 'Casos' : 'Banco de dados'} />
        {phase !== 'menu' && <h2 className="font-display text-2xl font-extrabold text-ink">Caso SQL</h2>}
      </div>
      {phase === 'menu' && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <ArcHero
            title="Caso SQL"
            from="#334155"
            to="#0b1120"
            ink={C.ink}
            pose="pensando"
            chips={[
              { icon: Search, label: 'Investigação livre' },
              { icon: Timer, label: 'Nota pelo tempo' },
              { icon: Users, label: '4 suspeitos' },
              { icon: Gavel, label: '2 acusações' },
            ]}
            level={level}
            setLevel={setLevel}
            err={err}
            extra={
              save &&
              !save.prog.done && (
                <div className="flex max-w-md items-center gap-3 rounded-2xl border border-white/15 bg-white/[.08] p-3">
                  <FolderOpen size={22} className="shrink-0 text-amber-300" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-display font-extrabold">{save.data.titulo}</div>
                    <div className="text-[12px] font-semibold text-white/65">
                      {save.prog.found.length}/{save.data.pistas.length} pistas · {fmtMs(casoTime(save.prog))} · {ARC_LEVELS[save.data.level].name}
                    </div>
                  </div>
                  <ArcBtn from={C.from} to={C.to} onClick={() => setPhase('play')}>
                    Continuar
                  </ArcBtn>
                </div>
              )
            }
            action={
              <StartBtn onClick={open}>
                <Search size={17} /> Abrir caso novo
              </StartBtn>
            }
          />
          <CaseFiles runs={runs} />
        </div>
      )}
      {phase === 'loading' && <ArcLoading text="Separando as provas..." pose="pensando" color={C.ink} />}
      {phase === 'play' && save && <CasoGame save={save} onChange={update} onClose={() => setPhase('menu')} />}
    </div>
  )
}

function CaseFiles({ runs }: { runs: CasoRun[] }) {
  const solved = runs.filter((r) => r.solved)
  return (
    <div className="rounded-[26px] border border-line bg-white p-5">
      <div className="text-[12px] font-extrabold tracking-wider text-muted uppercase">Arquivo</div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="font-display text-3xl font-extrabold text-ink">{solved.length}</span>
        <span className="text-[13px] font-semibold text-muted">casos resolvidos de {runs.length}</span>
      </div>
      <div className="thin-scroll mt-3 max-h-[260px] space-y-1.5 overflow-y-auto">
        {[...runs].reverse().slice(0, 20).map((r) => (
          <div key={r.at} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
            {r.solved ? <CheckCircle2 size={15} className="shrink-0 text-emerald-600" /> : <X size={15} className="shrink-0 text-rose-500" />}
            <span className="min-w-0 flex-1 truncate text-[12.5px] font-bold text-slate-700">{r.titulo}</span>
            <span className="text-[12px] font-extrabold text-muted">{r.score}</span>
          </div>
        ))}
        {!runs.length && <p className="text-[12.5px] text-muted">Nenhum caso ainda.</p>}
      </div>
    </div>
  )
}

const TINTS = ['#f97316', '#0ea5e9', '#a855f7', '#10b981', '#ef4444', '#eab308']
const initials = (n: string) =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')

/** Resultado de cada pista no banco original (para achar a pista em qualquer consulta). */
function useExpected(data: CasoData) {
  const [exp, setExp] = useState<Cell[][][] | null>(null)
  useEffect(() => {
    let off = false
    void freshDb(data.montagem)
      .then((db) => {
        const all = data.pistas.map((p) => {
          const out = runScript(db, p.solucao).filter((o) => o.kind === 'rows')
          const last = out[out.length - 1]
          return last && last.kind === 'rows' ? (last.rows as Cell[][]) : []
        })
        db.close()
        if (!off) setExp(all)
      })
      .catch(() => !off && setExp(data.pistas.map(() => [])))
    return () => {
      off = true
    }
  }, [data])
  return exp
}

/** Relógio do caso: conta só com a aba visível e o caso aberto. */
function useCaseClock(running: boolean, onTick: (ms: number) => void) {
  const tick = useRef(onTick)
  tick.current = onTick
  useEffect(() => {
    if (!running) return
    let last = Date.now()
    const id = window.setInterval(() => {
      const now = Date.now()
      const dt = now - last
      last = now
      if (document.visibilityState === 'visible' && dt < 5000) tick.current(dt)
    }, 1000)
    return () => window.clearInterval(id)
  }, [running])
}

function CasoGame({ save, onChange, onClose }: { save: Saved; onChange: (s: Saved) => void; onClose: () => void }) {
  const { data, prog } = save
  const expected = useExpected(data)
  const [accusing, setAccusingState] = useState(false)
  const [pick, setPick] = useState<string | null>(null)
  const setAccusing = (v: boolean) => {
    setAccusingState(v)
    setPick(null)
  }
  const [fresh, setFresh] = useState<number | null>(null)
  const [found, setFoundMsg] = useState<string | null>(null)
  // pista fixada: clicar no papel fixa a pergunta em cima do editor (clicar de novo solta)
  const [pinned, setPinned] = useState<number | null>(null)
  const pinPista = (i: number) => {
    setPinned((p) => (p === i ? null : i))
    if (pinned !== i) document.getElementById('caso-bench')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const saveRef = useRef(save)
  saveRef.current = save
  const set = (p: Partial<CasoProgress>) => onChange({ ...saveRef.current, prog: { ...saveRef.current.prog, ...p } })
  const done = prog.done
  useCaseClock(!done && !accusing, (dt) => set({ ms: saveRef.current.prog.ms + dt }))

  const onRan = (out: StepOut[]) => {
    if (!expected) return
    const have = saveRef.current.prog.found
    const fresh: number[] = []
    for (const o of out) {
      if (o.kind !== 'rows') continue
      data.pistas.forEach((_, i) => {
        if (!have.includes(i) && !fresh.includes(i) && pistaFound(expected[i], o)) fresh.push(i)
      })
    }
    if (!fresh.length) return
    set({ found: [...have, ...fresh] })
    setFresh(fresh[0])
    setFoundMsg(`Pista ${fresh.map((i) => i + 1).join(' e ')} achada!`)
    window.setTimeout(() => setFoundMsg(null), 3200)
    playSfx('badge')
  }

  const finish = async (solved: boolean, wrong: string[]) => {
    const p: CasoProgress = { ...saveRef.current.prog, wrongAccuse: wrong, done: solved ? 'resolvido' : 'perdido' }
    const score = solved ? casoScore(p, data.pistas.length) : 0
    const day = toISODate(new Date())
    const list = await getKV<CasoRun[]>(CASO_KEY, [])
    const turnos = await getKV<{ day: string; pay: number }[]>(TURNO_KEY, [])
    const pay = solved ? capArcadePay(casoPayFor(data.level, score), arcadeEarned(turnos, list, day)) : 0
    p.pay = pay
    const run: CasoRun = { at: Date.now(), day, level: data.level, titulo: data.titulo, solved, score, pay, ms: casoTime(p) }
    await setKV(CASO_KEY, [...list, run].slice(-200))
    onChange({ ...saveRef.current, prog: p })
  }

  const accuse = async (nome: string) => {
    setAccusing(false)
    if (sameName(nome, data.culpado)) {
      playSfx('boss')
      confetti(window.innerWidth / 2, window.innerHeight / 3, 120)
      await finish(true, prog.wrongAccuse)
      return
    }
    const wrong = [...prog.wrongAccuse, nome]
    playSfx('bad')
    if (wrong.length >= MAX_ACCUSE) await finish(false, wrong)
    else set({ wrongAccuse: wrong })
  }

  const hint = (i: number) => {
    if (!prog.hints.includes(i)) set({ hints: [...prog.hints, i] })
  }

  const left = MAX_ACCUSE - prog.wrongAccuse.length
  const needPistas = Math.min(MIN_PISTAS, data.pistas.length)
  return (
    <div className="space-y-4">
      {/* Quadro de investigação */}
      <div className="caso-board relative overflow-hidden rounded-[26px] p-4 sm:p-6">
        <div className="relative grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div className="caso-paper relative rotate-[-0.6deg] rounded-md p-4 pt-5">
            <span className="caso-pin" style={{ background: '#ef4444' }} />
            <div className="text-[10.5px] font-extrabold tracking-[.2em] text-[#7c2d12] uppercase">{data.setor || 'Caso'} · {ARC_LEVELS[data.level].name}</div>
            <h3 className="mt-1 font-display text-xl leading-tight font-extrabold text-[#1c1917]">{data.titulo}</h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[#44403c]">{data.resumo}</p>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[11.5px] font-bold">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#1c1917] px-2.5 py-1 text-white tabular-nums">
                <Timer size={12} /> {fmtMs(casoTime(prog))}
              </span>
              <span className="rounded-full bg-[#fde68a] px-2.5 py-1 text-[#78350f]">Pistas {prog.found.length}/{data.pistas.length}</span>
              <span className="rounded-full bg-white px-2.5 py-1 text-[#57534e]">Nota agora {casoScore(prog, data.pistas.length)}</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {data.suspeitos.map((s, i) => {
              const out = prog.wrongAccuse.some((w) => sameName(w, s.nome))
              const guilty = done && sameName(s.nome, data.culpado)
              return (
                <div key={s.nome} className={`caso-photo relative rounded-md bg-white p-2 pb-2.5 ${i % 2 ? 'rotate-[1.4deg]' : 'rotate-[-1.2deg]'}`}>
                  <span className="caso-pin" style={{ background: TINTS[(i + 2) % TINTS.length] }} />
                  <div className="relative flex h-16 items-center justify-center rounded-sm" style={{ background: `linear-gradient(160deg, ${TINTS[i % TINTS.length]}33, ${TINTS[i % TINTS.length]}66)` }}>
                    <svg viewBox="0 0 40 40" className="h-14 w-14" aria-hidden>
                      <circle cx="20" cy="15" r="8" fill={TINTS[i % TINTS.length]} />
                      <path d="M5 40 C6 28 13 25 20 25 C27 25 34 28 35 40 Z" fill={TINTS[i % TINTS.length]} />
                    </svg>
                    <span className="absolute right-1 bottom-0.5 font-display text-[11px] font-extrabold text-white/90">{initials(s.nome)}</span>
                    {out && <span className="caso-stamp absolute inset-0 flex items-center justify-center font-display text-lg font-extrabold text-rose-600">INOCENTE</span>}
                    {guilty && <span className="caso-stamp absolute inset-0 flex items-center justify-center font-display text-lg font-extrabold text-red-700">CULPADO</span>}
                  </div>
                  <div className="mt-1.5 truncate text-[12.5px] font-extrabold text-[#1c1917]">{s.nome}</div>
                  <div className="truncate text-[11px] font-bold text-[#78716c]">{s.cargo}</div>
                  <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#57534e]">{s.perfil}</div>
                </div>
              )
            })}
          </div>
        </div>
        {/* Linhas de investigação: todas abertas, em qualquer ordem */}
        <div className="relative mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {data.pistas.map((p, i) => {
            const ok = prog.found.includes(i) || !!done
            const hinted = prog.hints.includes(i)
            return (
              <div
                key={i}
                role="button"
                tabIndex={0}
                title={pinned === i ? 'Soltar do editor' : 'Fixar no editor'}
                onClick={() => !done && pinPista(i)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && !done && (e.preventDefault(), pinPista(i))}
                className={`caso-note relative flex cursor-pointer flex-col rounded-md p-3 pt-4 transition hover:-translate-y-0.5 ${ok ? 'bg-[#dcfce7]' : 'bg-[#fef9c3]'} ${fresh === i ? 'caso-new' : ''} ${pinned === i ? 'ring-4 ring-sky-400 ring-offset-2 ring-offset-[#7c4a24]' : ''} ${i % 2 ? 'rotate-[1deg]' : 'rotate-[-1deg]'}`}
              >
                <span className="caso-pin" style={{ background: pinned === i ? '#0ea5e9' : ok ? '#16a34a' : '#f59e0b' }} />
                <div className="flex items-center gap-1.5 text-[10.5px] font-extrabold tracking-wider text-[#78716c] uppercase">
                  {ok && <CheckCircle2 size={12} className="text-emerald-600" />} Pista {i + 1}
                  {pinned === i ? (
                    <span className="ml-auto inline-flex items-center gap-0.5 rounded-full bg-sky-500 px-1.5 py-px text-[9.5px] text-white normal-case">
                      <Pin size={9} /> fixada
                    </span>
                  ) : (
                    !done && <Pin size={11} className="ml-auto opacity-40" />
                  )}
                </div>
                <p className="mt-1 text-[12.5px] leading-snug font-semibold text-[#292524]">{p.pergunta}</p>
                {ok && p.achado && <p className="mt-1.5 border-t border-black/10 pt-1.5 text-[12px] leading-snug font-bold text-[#166534]">{p.achado}</p>}
                {!ok && hinted && p.dica && <p className="mt-1.5 rounded bg-white/70 px-2 py-1 text-[11.5px] leading-snug text-[#78350f]">{p.dica}</p>}
                {!ok && !hinted && p.dica && (
                  <button onClick={(e) => (e.stopPropagation(), hint(i))} className="act-btn mt-auto inline-flex w-fit items-center gap-1 self-start rounded-lg px-2 py-1 pt-1 text-[11px] font-bold text-[#3b2a00]" style={{ background: 'linear-gradient(145deg, #fde68a, #f59e0b)', boxShadow: '0 8px 14px -9px #b45309', marginTop: 8 }}>
                    <Lightbulb size={12} /> Dica +3 min
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {done ? (
        <CasoEnd data={data} prog={prog} onClose={onClose} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <ArcBtn from="#f87171" to="#b91c1c" disabled={prog.found.length < needPistas} onClick={() => setAccusing(true)}>
              <Gavel size={16} /> Acusar
            </ArcBtn>
            <span className="text-[12.5px] font-semibold text-muted">
              {prog.found.length < needPistas ? `Ache ${needPistas - prog.found.length} pista${needPistas - prog.found.length === 1 ? '' : 's'} para acusar` : `${left} chance${left === 1 ? '' : 's'} · errar soma 5 min`}
            </span>
            {found && <span className="caso-new rounded-full bg-emerald-500 px-3 py-1 text-[12.5px] font-extrabold text-white">{found}</span>}
          </div>
          <div id="caso-bench" className="scroll-mt-20" />
          <SqlBench
            setup={data.montagem}
            dbKey={data.id}
            file="investigacao.sql"
            code={save.codes[0] ?? ''}
            setCode={(v) => onChange({ ...saveRef.current, codes: { ...saveRef.current.codes, 0: v } })}
            onRan={onRan}
            goal={pinned !== null ? <PinnedPista n={pinned} p={data.pistas[pinned]} ok={prog.found.includes(pinned)} hinted={prog.hints.includes(pinned)} /> : undefined}
            side={
              <>
              {pinned !== null && (
                <div className="sticky top-0 z-10 mb-3 rounded-xl border border-sky-400/40 bg-[#10263a] p-2.5 shadow-[0_8px_18px_-10px_#0ea5e9]">
                  <div className="mb-1 flex items-center gap-1 text-[10.5px] font-bold tracking-wider text-sky-300 uppercase">
                    <Pin size={11} /> Objetivo · Pista {pinned + 1}
                    <button onClick={() => setPinned(null)} className="ml-auto rounded p-0.5 text-sky-200/70 hover:bg-white/10 hover:text-white" title="Soltar">
                      <X size={13} />
                    </button>
                  </div>
                  <PinnedPista n={pinned} p={data.pistas[pinned]} ok={prog.found.includes(pinned)} hinted={prog.hints.includes(pinned)} />
                </div>
              )}
              <label className="mb-4 block">
                <span className="mb-1 flex items-center gap-1 text-[10.5px] font-bold tracking-wider text-[#596071] uppercase">
                  <NotebookPen size={11} /> Bloco do detetive
                </span>
                <textarea
                  value={prog.notes}
                  onChange={(e) => set({ notes: e.target.value })}
                  rows={5}
                  placeholder="Nomes, datas, ids..."
                  className="w-full resize-y rounded-lg border border-white/10 bg-white/[.04] px-2.5 py-2 text-[12.5px] text-[#e6e9f2] outline-none placeholder:text-[#596071] focus:border-amber-300/50"
                />
              </label>
              </>
            }
          />
        </>
      )}

      {accusing && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setAccusing(false)}>
          <div className="w-full max-w-2xl rounded-[26px] bg-[#1c1917] p-6 text-white" onClick={(e) => e.stopPropagation()}>
            <p className="font-display text-2xl font-extrabold">Quem foi?</p>
            <p className="mt-1 text-[13px] text-white/70">Errar soma 5 min. Na 2ª vez, o caso fecha.</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {data.suspeitos.map((s, i) => {
                const out = prog.wrongAccuse.some((w) => sameName(w, s.nome))
                return (
                  <button
                    key={s.nome}
                    disabled={out}
                    onClick={() => setPick(s.nome)}
                    className={`act-btn flex items-center gap-3 rounded-2xl border p-3 text-left disabled:opacity-35 ${pick === s.nome ? 'border-rose-400 bg-rose-500/20' : 'border-white/10 bg-white/[.06] hover:bg-white/[.12]'}`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display font-extrabold" style={{ background: TINTS[i % TINTS.length] }}>
                      {initials(s.nome)}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-bold">{s.nome}</span>
                      <span className="block truncate text-[12px] text-white/60">{out ? 'Já descartado' : s.cargo}</span>
                    </span>
                  </button>
                )
              })}
            </div>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button onClick={() => setAccusing(false)} className="act-btn inline-flex items-center rounded-xl border border-white/15 bg-white/[.08] px-4 py-2.5 font-display text-sm font-bold text-white/85 hover:bg-white/15">
                Ainda não
              </button>
              <ArcBtn from="#f87171" to="#b91c1c" disabled={!pick} onClick={() => pick && accuse(pick)}>
                <Gavel size={16} /> {pick ? `Acusar ${pick.split(' ')[0]}` : 'Escolha alguém'}
              </ArcBtn>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function CasoEnd({ data, prog, onClose }: { data: CasoData; prog: CasoProgress; onClose: () => void }) {
  const win = prog.done === 'resolvido'
  const score = win ? casoScore(prog, data.pistas.length) : 0
  useEffect(() => {
    if (win) playSfx('cash')
  }, [win])
  return (
    <div className="relative overflow-hidden rounded-[28px] p-7 text-center text-white" style={{ background: win ? 'linear-gradient(150deg, #78350f, #b45309 60%, #f59e0b)' : 'linear-gradient(150deg, #1c1917, #44403c)' }}>
      <div className="mx-auto w-fit">
        <Capybara pose={win ? 'comemorando' : 'chorando'} size={116} />
      </div>
      <div className="caso-stamp-big mx-auto mt-2 w-fit rotate-[-4deg] rounded-lg border-4 px-4 py-1 font-display text-2xl font-extrabold" style={{ borderColor: win ? '#fde68a' : '#fca5a5', color: win ? '#fde68a' : '#fca5a5' }}>
        {win ? 'CASO ENCERRADO' : 'CASO ARQUIVADO'}
      </div>
      <p className="mx-auto mt-4 max-w-xl text-[14.5px] leading-relaxed font-semibold text-white/90">
        {win ? '' : `A culpa era de ${data.culpado}. `}
        {data.conclusao}
      </p>
      {win && (
        <div className="mx-auto mt-5 grid max-w-lg grid-cols-4 gap-2">
          {[
            ['Tempo', fmtMs(casoTime(prog))],
            ['Dicas', String(prog.hints.length)],
            ['Nota', String(score)],
            ['Ganhou', brl(prog.pay ?? casoPayFor(data.level, score))],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-white/12 px-2 py-3">
              <div className="font-display text-lg font-extrabold">{v}</div>
              <div className="text-[11px] font-bold text-white/70 uppercase">{k}</div>
            </div>
          ))}
        </div>
      )}
      {win && prog.pay !== undefined && prog.pay < casoPayFor(data.level, score) && <p className="mt-3 text-[12.5px] font-semibold text-white/75">Teto do dia nos jogos: {brl(ARCADE_DAY_CAP)}.</p>}
      <ArcBtn from="#fde047" to="#f59e0b" dark size="lg" className="mt-6" onClick={onClose}>
        <Play size={16} fill="currentColor" /> Próximo caso
      </ArcBtn>
    </div>
  )
}

/** Pista fixada em cima do editor: a pergunta, a dica (se pediu) e o achado quando resolve. */
function PinnedPista({ n, p, ok, hinted }: { n: number; p: CasoData['pistas'][number]; ok: boolean; hinted: boolean }) {
  return (
    <div className="space-y-1.5">
      <p className="text-[13px] leading-snug font-semibold text-[#e6e9f2]">
        {ok && <CheckCircle2 size={13} className="mr-1 inline text-emerald-400" />}
        {p.pergunta}
      </p>
      {ok && p.achado && <p className="rounded-md bg-emerald-500/15 px-2 py-1 text-[12px] font-bold text-emerald-200">{p.achado}</p>}
      {!ok && hinted && p.dica && <p className="rounded-md bg-amber-400/10 px-2 py-1 text-[12px] text-amber-200">Dica: {p.dica}</p>}
      {!ok && <p className="text-[10.5px] font-semibold text-[#8a93a8]">Pista {n + 1}: cada Rodar confere sozinho.</p>}
    </div>
  )
}
