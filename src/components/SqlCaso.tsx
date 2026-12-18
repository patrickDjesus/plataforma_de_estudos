import { useEffect, useState } from 'react'
import { CheckCircle2, FolderOpen, Gavel, Lightbulb, Lock, NotebookPen, Play, Search, X } from 'lucide-react'
import { AIError } from '../lib/ai'
import { checkSql, type Verdict } from '../lib/sqlEngine'
import { buildCaso } from '../lib/sqlArcadeBuild'
import { ARC_LEVELS, CASO_KEY, MAX_ACCUSE, canAccuse, casoPayFor, casoScore, sameName, type ArcLevel, type CasoData, type CasoProgress, type CasoRun } from '../lib/sqlArcade'
import { getKV, setKV, useKV } from '../db/kv'
import { toISODate } from '../lib/dates'
import { brl } from '../lib/wallet'
import { confetti, playSfx } from '../lib/sfx'
import { askConfirm } from './confirm'
import { Capybara } from './Capybara'
import { SqlBench } from './SqlBench'
import { ArcBtn, ArcLoading, BackToHub, LEVEL_HINT, LevelPick } from './SqlArcadeKit'

const C = { from: '#fbbf24', to: '#b45309', ink: '#92400e' }
const SAVE = 'mendonca-caso-atual'
const LEVEL_PREF = 'mendonca-caso-nivel'

type Saved = { data: CasoData; prog: CasoProgress; codes: Record<number, string> }
const readSave = (): Saved | null => {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE) ?? 'null') as Saved | null
    return s?.data?.pistas?.length ? s : null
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

const FRESH: CasoProgress = { solved: [], errors: 0, hints: 0, wrongAccuse: [], notes: '' }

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
        <h2 className="font-display text-2xl font-extrabold text-ink">Caso SQL</h2>
      </div>
      {phase === 'menu' && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="rounded-[26px] border border-line bg-gradient-to-br from-[#fff8e6] to-white p-6">
            <p className="max-w-xl text-[15px] leading-relaxed font-semibold text-slate-700">Alguma coisa aconteceu na empresa. Investigue o banco com SQL, ache as pistas e acuse o culpado. São 2 chances de acusar.</p>
            {save && !save.prog.done && (
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-white p-3">
                <FolderOpen size={22} className="text-amber-600" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display font-extrabold text-ink">{save.data.titulo}</div>
                  <div className="text-[12px] font-semibold text-muted">
                    {save.prog.solved.length} de {save.data.pistas.length} pistas · {ARC_LEVELS[save.data.level].name}
                  </div>
                </div>
                <ArcBtn from={C.from} to={C.to} onClick={() => setPhase('play')}>
                  Continuar
                </ArcBtn>
              </div>
            )}
            <div className="mt-6 mb-2 text-[12px] font-extrabold tracking-wider text-muted uppercase">Nível dos comandos</div>
            <LevelPick value={level} onChange={setLevel} color={C.ink} />
            <p className="mt-2 text-[12.5px] text-muted">{LEVEL_HINT[level]} Não mexe no seu cargo.</p>
            {err && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-[13px] font-semibold text-rose-700">{err}</p>}
            <ArcBtn from={C.from} to={C.to} size="lg" className="mt-5" onClick={open}>
              <Search size={17} /> Abrir caso novo
            </ArcBtn>
          </div>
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

function CasoGame({ save, onChange, onClose }: { save: Saved; onChange: (s: Saved) => void; onClose: () => void }) {
  const { data, prog } = save
  const cur = data.pistas.findIndex((_, i) => !prog.solved.includes(i))
  const [busy, setBusy] = useState(false)
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [accusing, setAccusingState] = useState(false)
  const [pick, setPick] = useState<string | null>(null)
  const setAccusing = (v: boolean) => {
    setAccusingState(v)
    setPick(null)
  }
  const [hintOpen, setHintOpen] = useState<number | null>(null)
  const [fresh, setFresh] = useState<number | null>(null)
  const set = (p: Partial<CasoProgress>, codes = save.codes) => onChange({ ...save, codes, prog: { ...prog, ...p } })
  const code = cur >= 0 ? (save.codes[cur] ?? '') : ''

  const check = async () => {
    if (cur < 0 || busy) return
    setBusy(true)
    const v = await checkSql({ kind: 'consulta', setup: data.montagem, solution: data.pistas[cur].solucao }, code).catch(() => ({ ok: false, reason: 'Não consegui conferir.' }) as Verdict)
    setBusy(false)
    setVerdict(v)
    if (v.ok) {
      set({ solved: [...prog.solved, cur] })
      setFresh(cur)
      playSfx('badge')
      setVerdict(null)
    } else {
      set({ errors: prog.errors + 1 })
      playSfx('bad')
    }
  }

  const finish = async (solved: boolean, wrong: string[]) => {
    const p: CasoProgress = { ...prog, wrongAccuse: wrong, done: solved ? 'resolvido' : 'perdido' }
    const score = solved ? casoScore(p) : 0
    const run: CasoRun = { at: Date.now(), day: toISODate(new Date()), level: data.level, titulo: data.titulo, solved, score, pay: solved ? casoPayFor(data.level, score) : 0 }
    const list = await getKV<CasoRun[]>(CASO_KEY, [])
    await setKV(CASO_KEY, [...list, run].slice(-200))
    onChange({ ...save, prog: p })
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

  const done = prog.done
  const score = casoScore(prog)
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
              <span className="rounded-full bg-[#fde68a] px-2.5 py-1 text-[#78350f]">Pistas {prog.solved.length}/{data.pistas.length}</span>
              <span className="rounded-full bg-[#fecaca] px-2.5 py-1 text-[#7f1d1d]">Erros {prog.errors}</span>
              <span className="rounded-full bg-white px-2.5 py-1 text-[#57534e]">Nota agora {score}</span>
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
        {/* Pistas presas no quadro */}
        <div className="relative mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {data.pistas.map((p, i) => {
            const ok = prog.solved.includes(i)
            const now = i === cur && !done
            return (
              <div key={i} className={`caso-note relative rounded-md p-3 pt-4 ${ok ? 'bg-[#dcfce7]' : now ? 'bg-[#fef9c3] ring-2 ring-amber-400' : 'bg-[#f5f5f4]/90'} ${fresh === i ? 'caso-new' : ''} ${i % 2 ? 'rotate-[1deg]' : 'rotate-[-1deg]'}`}>
                <span className="caso-pin" style={{ background: ok ? '#16a34a' : now ? '#f59e0b' : '#a8a29e' }} />
                <div className="flex items-center gap-1.5 text-[10.5px] font-extrabold tracking-wider text-[#78716c] uppercase">
                  {ok ? <CheckCircle2 size={12} className="text-emerald-600" /> : !now && !done ? <Lock size={11} /> : null} Pista {i + 1}
                </div>
                {ok || now || done ? (
                  <>
                    <p className="mt-1 text-[12.5px] leading-snug font-semibold text-[#292524]">{p.pergunta}</p>
                    {(ok || done) && p.achado && <p className="mt-1.5 border-t border-black/10 pt-1.5 text-[12px] leading-snug font-bold text-[#166534]">{p.achado}</p>}
                  </>
                ) : (
                  <p className="mt-1 font-display text-2xl font-extrabold text-[#d6d3d1]">?</p>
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
            <ArcBtn from="#f87171" to="#b91c1c" onClick={() => setAccusing(true)} disabled={!canAccuse(data, prog)}>
              <Gavel size={16} /> Acusar
            </ArcBtn>
            <span className="text-[12.5px] font-semibold text-muted">
              {canAccuse(data, prog) ? `${MAX_ACCUSE - prog.wrongAccuse.length} chance${MAX_ACCUSE - prog.wrongAccuse.length === 1 ? '' : 's'} de acusar. Errar tira 40 da nota.` : 'Acusar libera depois da 3ª pista.'}
            </span>
          </div>
          {cur >= 0 ? (
            <SqlBench
              setup={data.montagem}
              dbKey={data.id}
              file={`pista_${cur + 1}.sql`}
              code={code}
              setCode={(v) => onChange({ ...save, codes: { ...save.codes, [cur]: v } })}
              onSubmit={check}
              submitLabel="Conferir pista"
              busy={busy}
              goal={<p className="text-[13.5px] text-[#e6e9f2]">{data.pistas[cur].pergunta}</p>}
              side={
                <div className="mb-4 space-y-2">
                  <div className="text-[11px] font-bold tracking-wide text-amber-300 uppercase">Pista {cur + 1}</div>
                  <p className="text-[13.5px] leading-relaxed text-[#e6e9f2]">{data.pistas[cur].pergunta}</p>
                  <button
                    onClick={() => {
                      if (hintOpen !== cur) set({ hints: prog.hints + 1 })
                      setHintOpen(cur)
                    }}
                    disabled={hintOpen === cur || !data.pistas[cur].dica}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[.08] px-2 py-1 text-[11.5px] font-bold text-amber-200 hover:bg-white/15 disabled:opacity-40"
                  >
                    <Lightbulb size={12} /> Dica (−10)
                  </button>
                  {hintOpen === cur && <p className="rounded-lg bg-amber-400/10 px-2.5 py-1.5 text-[12px] text-amber-100">{data.pistas[cur].dica}</p>}
                  {verdict && !verdict.ok && <p className="rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-[12px] font-semibold text-rose-200">Não é isso (−8): {verdict.reason}</p>}
                  <label className="mt-2 block">
                    <span className="mb-1 flex items-center gap-1 text-[10.5px] font-bold tracking-wider text-[#596071] uppercase">
                      <NotebookPen size={11} /> Bloco do detetive
                    </span>
                    <textarea
                      value={prog.notes}
                      onChange={(e) => set({ notes: e.target.value })}
                      rows={4}
                      placeholder="Anote nomes, datas, ids..."
                      className="w-full resize-y rounded-lg border border-white/10 bg-white/[.04] px-2.5 py-2 text-[12.5px] text-[#e6e9f2] outline-none placeholder:text-[#596071] focus:border-amber-300/50"
                    />
                  </label>
                </div>
              }
            />
          ) : (
            <div className="flex flex-col items-center rounded-[26px] border border-amber-200 bg-[#fffbeb] py-10 text-center">
              <Capybara pose="pensando" size={110} />
              <p className="mt-2 font-display text-lg font-extrabold text-[#92400e]">Todas as pistas na mão.</p>
              <p className="text-[13px] text-muted">Hora de acusar.</p>
            </div>
          )}
        </>
      )}

      {accusing && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setAccusing(false)}>
          <div className="w-full max-w-2xl rounded-[26px] bg-[#1c1917] p-6 text-white" onClick={(e) => e.stopPropagation()}>
            <p className="font-display text-2xl font-extrabold">Quem foi?</p>
            <p className="mt-1 text-[13px] text-white/70">Acusar inocente tira 40 da nota. Na 2ª vez, o caso fecha sem solução.</p>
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
              <button onClick={() => setAccusing(false)} className="rounded-xl border border-white/20 px-4 py-2.5 font-display text-sm font-bold text-white/80 hover:bg-white/10">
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
  const score = win ? casoScore(prog) : 0
  useEffect(() => {
    if (win) playSfx('cash')
  }, [win])
  return (
    <div className={`relative overflow-hidden rounded-[28px] p-7 text-center text-white ${win ? '' : ''}`} style={{ background: win ? 'linear-gradient(150deg, #78350f, #b45309 60%, #f59e0b)' : 'linear-gradient(150deg, #1c1917, #44403c)' }}>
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
        <div className="mx-auto mt-5 grid max-w-md grid-cols-3 gap-2">
          {[
            ['Nota', String(score)],
            ['Erros', String(prog.errors)],
            ['Ganhou', brl(casoPayFor(data.level, score))],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-white/12 px-2 py-3">
              <div className="font-display text-xl font-extrabold">{v}</div>
              <div className="text-[11px] font-bold text-white/70 uppercase">{k}</div>
            </div>
          ))}
        </div>
      )}
      <ArcBtn from="#fde047" to="#f59e0b" dark size="lg" className="mt-6" onClick={onClose}>
        <Play size={16} fill="currentColor" /> Próximo caso
      </ArcBtn>
    </div>
  )
}
