import { useEffect, useState } from 'react'
import { CheckCircle2, Clock, FileWarning, Flag, Play, XCircle } from 'lucide-react'
import { AIError } from '../lib/ai'
import { checkSql, type Verdict } from '../lib/sqlEngine'
import { buildAudit } from '../lib/sqlArcadeBuild'
import { ARC_LEVELS, AUDIT_KEY, AUDIT_MS, AUDIT_PASS, AUDIT_TRIES, auditPayFor, type ArcLevel, type AuditData, type AuditRun } from '../lib/sqlArcade'
import { getKV, setKV, useKV } from '../db/kv'
import { weekIdOf } from '../lib/dates'
import { brl } from '../lib/wallet'
import { confetti, playSfx } from '../lib/sfx'
import { askConfirm } from './confirm'
import { Capybara } from './Capybara'
import { SqlBench } from './SqlBench'
import { ArcBtn, ArcLoading, BackToHub, LEVEL_HINT, LevelPick, fmtMs } from './SqlArcadeKit'

const C = { from: '#f87171', to: '#991b1b', ink: '#991b1b' }
const SAVE = 'mendonca-auditoria-atual'
const MAX_TRIES = 3

type Ans = { code: string; ok?: boolean; tries: number }
type Saved = { data: AuditData; startedAt: number; ans: Record<number, Ans>; done?: boolean }
const readSave = (): Saved | null => {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE) ?? 'null') as Saved | null
    return s?.data?.perguntas?.length && s.data.week === weekIdOf() ? s : null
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

export const auditStatus = (runs: AuditRun[]) => {
  const week = weekIdOf()
  const mine = runs.filter((r) => r.week === week)
  const best = mine.reduce<AuditRun | null>((b, r) => (!b || r.pay > b.pay ? r : b), null)
  return { used: mine.length, left: Math.max(0, AUDIT_TRIES - mine.length), best }
}

export function SqlAudit({ onBack }: { onBack: () => void }) {
  const runs = useKV<AuditRun[]>(AUDIT_KEY, []) ?? []
  const [save, setSave] = useState<Saved | null>(readSave)
  const [level, setLevel] = useState<ArcLevel>('medio')
  const [phase, setPhase] = useState<'menu' | 'loading' | 'play' | 'end'>(() => (readSave() && !readSave()?.done ? 'play' : 'menu'))
  const [err, setErr] = useState('')
  const [last, setLast] = useState<AuditRun | null>(null)
  const st = auditStatus(runs)

  const update = (s: Saved | null) => {
    setSave(s)
    writeSave(s)
  }

  const begin = async () => {
    setErr('')
    setPhase('loading')
    try {
      const data = await buildAudit(level, weekIdOf())
      update({ data, startedAt: Date.now(), ans: {} })
      setPhase('play')
      playSfx('boss')
    } catch (e) {
      setErr(e instanceof AIError ? e.message : 'Não deu para montar a auditoria agora. Tente de novo.')
      setPhase('menu')
    }
  }

  const finish = async (s: Saved) => {
    if (s.done) return
    const total = s.data.perguntas.length
    const hits = Object.values(s.ans).filter((a) => a.ok).length
    const run: AuditRun = { at: Date.now(), week: s.data.week, level: s.data.level, hits, total, won: hits >= Math.min(AUDIT_PASS, total), pay: auditPayFor(s.data.level, hits, total) }
    const list = await getKV<AuditRun[]>(AUDIT_KEY, [])
    await setKV(AUDIT_KEY, [...list, run].slice(-100))
    update({ ...s, done: true })
    setLast(run)
    setPhase('end')
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <BackToHub onBack={onBack} />
        <h2 className="font-display text-2xl font-extrabold" style={{ color: C.ink }}>
          Auditoria da semana
        </h2>
      </div>
      {phase === 'menu' && (
        <div className="rounded-[26px] border border-line bg-gradient-to-br from-[#fff1f1] to-white p-6">
          <p className="max-w-2xl text-[15px] leading-relaxed font-semibold text-slate-700">
            Um banco grande e sujo e 5 perguntas da diretoria. 30 minutos. Acertar {AUDIT_PASS} paga {brl(300)} (× nível); menos que isso paga {brl(40)} por acerto. {AUDIT_TRIES} tentativas por semana, vale a melhor.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-[12.5px] font-bold">
            <span className="rounded-full bg-white px-3 py-1.5 text-slate-600 ring-1 ring-line">Tentativas: {st.left} de {AUDIT_TRIES}</span>
            {st.best && (
              <span className={`rounded-full px-3 py-1.5 ${st.best.won ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                Melhor: {st.best.hits}/{st.best.total} · {brl(st.best.pay)}
              </span>
            )}
          </div>
          <div className="mt-6 mb-2 text-[12px] font-extrabold tracking-wider text-muted uppercase">Nível dos comandos</div>
          <div className="max-w-xl">
            <LevelPick value={level} onChange={setLevel} color={C.ink} />
          </div>
          <p className="mt-2 text-[12.5px] text-muted">{LEVEL_HINT[level]}</p>
          {err && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-[13px] font-semibold text-rose-700">{err}</p>}
          <ArcBtn from={C.from} to={C.to} size="lg" className="mt-5" onClick={begin} disabled={st.left <= 0}>
            <Play size={17} fill="currentColor" /> {st.left > 0 ? 'Começar auditoria' : 'Volta na segunda'}
          </ArcBtn>
        </div>
      )}
      {phase === 'loading' && <ArcLoading text="Juntando a papelada..." pose="pensando" color={C.ink} />}
      {phase === 'play' && save && <AuditGame save={save} onChange={update} onFinish={finish} />}
      {phase === 'end' && last && (
        <div className="relative overflow-hidden rounded-[28px] p-8 text-center text-white" style={{ background: last.won ? 'linear-gradient(150deg, #065f46, #10b981)' : 'linear-gradient(150deg, #7f1d1d, #dc2626)' }}>
          <AuditEndFx won={last.won} />
          <div className="mx-auto w-fit">
            <Capybara pose={last.won ? 'comemorando' : 'chorando'} size={120} />
          </div>
          <div className="mt-2 text-[13px] font-bold tracking-wider text-white/75 uppercase">{last.won ? 'Auditoria aprovada' : 'Auditoria reprovada'} · {ARC_LEVELS[last.level].name}</div>
          <div className="font-display text-[54px] leading-none font-extrabold">
            {last.hits}/{last.total}
          </div>
          <div className="mt-2 font-display text-xl font-extrabold">+{brl(last.pay)}</div>
          <button onClick={() => setPhase('menu')} className="mt-6 rounded-2xl border border-white/30 bg-white/10 px-5 py-3 font-display font-bold hover:bg-white/20">
            Voltar
          </button>
        </div>
      )}
    </div>
  )
}

function AuditEndFx({ won }: { won: boolean }) {
  useEffect(() => {
    playSfx(won ? 'badge' : 'bad')
    if (won) confetti(window.innerWidth / 2, window.innerHeight / 3, 100)
  }, [won])
  return null
}

function AuditGame({ save, onChange, onFinish }: { save: Saved; onChange: (s: Saved) => void; onFinish: (s: Saved) => void }) {
  const { data } = save
  const [now, setNow] = useState(Date.now())
  const [sel, setSel] = useState(() => Math.max(0, data.perguntas.findIndex((_, i) => !save.ans[i]?.ok && (save.ans[i]?.tries ?? 0) < MAX_TRIES)))
  const [busy, setBusy] = useState(false)
  const [verdict, setVerdict] = useState<{ i: number; v: Verdict } | null>(null)
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [])
  const left = AUDIT_MS - (now - save.startedAt)
  const closed = (i: number) => !!save.ans[i]?.ok || (save.ans[i]?.tries ?? 0) >= MAX_TRIES
  const allClosed = data.perguntas.every((_, i) => closed(i))
  useEffect(() => {
    if (left <= 0 || allClosed) onFinish(save)
  }, [left <= 0, allClosed]) // eslint-disable-line react-hooks/exhaustive-deps

  const a = save.ans[sel] ?? { code: '', tries: 0 }
  const setAns = (i: number, p: Partial<Ans>) => onChange({ ...save, ans: { ...save.ans, [i]: { ...(save.ans[i] ?? { code: '', tries: 0 }), ...p } } })

  const check = async () => {
    if (busy || closed(sel)) return
    setBusy(true)
    const v = await checkSql({ kind: 'consulta', setup: data.montagem, solution: data.perguntas[sel].solucao }, a.code).catch(() => ({ ok: false, reason: 'Não consegui conferir.' }) as Verdict)
    setBusy(false)
    setVerdict({ i: sel, v })
    setAns(sel, { ok: v.ok, tries: a.tries + 1 })
    playSfx(v.ok ? 'ok' : 'bad')
  }

  const hits = Object.values(save.ans).filter((x) => x.ok).length
  const urgent = left < 5 * 60_000
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-[22px] p-3 pr-4 text-white" style={{ background: 'linear-gradient(120deg, #450a0a, #991b1b)' }}>
        <Capybara pose="focado" size={54} />
        <div className="min-w-0">
          <div className="text-[10.5px] font-bold tracking-wider text-white/70 uppercase">Auditoria · {data.empresa}</div>
          <div className="truncate text-[13px] font-semibold text-white/90">{data.resumo}</div>
        </div>
        <div className={`ml-auto flex items-center gap-1.5 rounded-xl px-3 py-2 font-display text-xl font-extrabold tabular-nums ${urgent ? 'turno-urgent bg-white text-red-700' : 'bg-white/15'}`}>
          <Clock size={18} /> {fmtMs(left)}
        </div>
        <span className="rounded-xl bg-white/15 px-3 py-2 font-display font-extrabold">
          {hits}/{data.perguntas.length}
        </span>
        <button
          onClick={async () => {
            if (await askConfirm('Entregar a auditoria agora? As perguntas abertas contam como erradas.')) onFinish(save)
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-[13px] font-bold hover:bg-white/20"
        >
          <Flag size={14} /> Entregar
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {data.perguntas.map((_, i) => {
          const x = save.ans[i]
          return (
            <button
              key={i}
              onClick={() => setSel(i)}
              className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-2 text-[13px] font-extrabold transition ${i === sel ? 'border-red-700 bg-white text-red-800' : 'border-transparent bg-white/70 text-slate-600 hover:bg-white'}`}
            >
              {x?.ok ? <CheckCircle2 size={15} className="text-emerald-600" /> : closed(i) ? <XCircle size={15} className="text-rose-500" /> : <FileWarning size={15} className="text-amber-600" />}
              Pergunta {i + 1}
            </button>
          )
        })}
      </div>
      <SqlBench
        setup={data.montagem}
        dbKey={data.id}
        file={`auditoria_${sel + 1}.sql`}
        code={a.code}
        setCode={(v) => setAns(sel, { code: v })}
        onSubmit={closed(sel) ? undefined : check}
        submitLabel="Conferir"
        busy={busy}
        goal={<p className="text-[13.5px] text-[#e6e9f2]">{data.perguntas[sel].pergunta}</p>}
        side={
          <div className="mb-4 space-y-2">
            <div className="text-[11px] font-bold tracking-wide text-rose-300 uppercase">Pergunta {sel + 1}</div>
            <p className="text-[13.5px] leading-relaxed text-[#e6e9f2]">{data.perguntas[sel].pergunta}</p>
            <p className="text-[11.5px] font-bold text-[#8a93a8]">
              {a.ok ? 'Certa.' : closed(sel) ? 'Fechada: 3 erros.' : `Tentativas: ${a.tries} de ${MAX_TRIES}`}
            </p>
            {verdict?.i === sel && !verdict.v.ok && <p className="rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-[12px] font-semibold text-rose-200">{verdict.v.reason}</p>}
            {a.ok && <p className="rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-[12px] font-semibold text-emerald-200">Bateu com a resposta da diretoria.</p>}
          </div>
        }
      />
    </div>
  )
}
