import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Briefcase, Building2, CheckCircle2, ChevronDown, GraduationCap, Database as DbIcon, Lightbulb, Loader2, Lock, MessageCircleQuestion, Play, RotateCcw, Send, Trash2 } from 'lucide-react'
import { db, uid } from '../db/db'
import type { SqlProject, SqlTask } from '../db/types'
import { AIError, getAI } from '../lib/ai'
import { playSfx } from '../lib/sfx'
import { showMascot } from '../lib/mascotBus'
import { checkSql, freshDb, loadSql, type Verdict } from '../lib/sqlEngine'
import { HOOKS, KIND_LABEL, SECTORS, SQL_OFFICE, finalPrompt, managerReplyPrompt, planProject, projectPrompt, looseSetup, repairPrompt, stateBefore } from '../lib/sqlOffice'
import { GradeRing } from './CodeLab'
import { Scores } from './Scores'
import { askConfirm } from './confirm'
import { Boss, bossGender, type BossMood } from './OfficeBoss'
import { CodeEditor, IdeWindow } from './CodeEditor'
import { RoleBanner, useCareer } from './CareerCard'
import { ROLES, SQL_GRADE_SINCE, deliveryScore } from '../lib/career'
import { ResultGrid, SchemaPanel, TerminalLog, ideBtn, useLiveDb } from './SqlLab'
import { DeliveryToast, HeatChip, HeatFx, HeatMeter, HeatVignette, heatColors, useHeatPref, type DeliveryInfo } from './Heat'
import { taskPay } from '../lib/wallet'
import { taskSeconds, useTaskClock } from '../lib/taskClock'
import { ProjectFinale } from './ProjectFinale'
import { heatOf } from '../lib/heat'


type RawTask = { titulo?: string; tipo?: string; mensagem?: string; resposta?: string; mudanca?: string; solucao?: string; conferencia?: string; dica?: string; conceito?: { nome?: string; explicacao?: string; exemplo?: string } | null }

/** Modo Empresarial de banco: uma empresa, um(a) gerente e pedidos em SQL que mudam o banco. */
export function SqlOffice() {
  const projects = useLiveQuery(() => db.sqlProjects.orderBy('createdAt').reverse().toArray(), [], [])
  const [openId, setOpenId] = useState<string | null>(null)
  const career = useCareer('banco')
  const level = career?.role ?? 'Estagiário'
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [heat, setHeat] = useHeatPref('banco')
  const open = projects.find((p) => p.id === openId)

  const create = async () => {
    setLoading(true)
    setError('')
    try {
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'O Claude não está disponível aqui. Abra o Mendonça pelo claude.ai.')
      await loadSql()
      // Focos dos 2 últimos projetos: o roteiro novo evita repetir
      const recent = projects.slice(0, 2).flatMap((x) => x.tasks.map((t) => t.focus ?? ''))
      // Por que a última tentativa falhou (aparece no erro, para saber o que houve)
      let why = ''
      for (let attempt = 0; attempt < 3; attempt++) {
        const plan = planProject(level, recent)
        const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
        const o = await ai.json<{ empresa?: string; setor?: string; resumo?: string; gerente?: { nome?: string; cargo?: string; genero?: string }; montagem?: string; pedidos?: RawTask[] }>(
          projectPrompt(level, projects.map((p) => p.company), plan, pick(HOOKS), pick(SECTORS), heat),
          { tier: 'complex', fresh: true },
        )
        if (!o?.empresa || !o.montagem || !Array.isArray(o.pedidos)) {
          why = 'a resposta da IA veio cortada'
          continue
        }
        const p: SqlProject = {
          id: uid(),
          createdAt: Date.now(),
          level,
          company: String(o.empresa),
          sector: String(o.setor ?? ''),
          pitch: String(o.resumo ?? ''),
          manager: { name: String(o.gerente?.nome ?? 'Gerente'), role: String(o.gerente?.cargo ?? 'Gerente'), gender: o.gerente?.genero === 'f' ? 'f' : 'm' },
          setup: String(o.montagem),
          tasks: [],
          current: 0,
          ...(heat > 1 ? { heat } : {}),
        }
        // Cada pedido é conferido de verdade: a solução tem que passar no banco do jeito que ele estará
        try {
          ;(await freshDb(p.setup)).close()
        } catch {
          // Dado "sujo" de propósito que quebra uma regra do banco: solta as regras e tenta de novo
          try {
            const loose = looseSetup(p.setup)
            ;(await freshDb(loose)).close()
            p.setup = loose
          } catch (e) {
            why = `o banco da empresa não abriu: ${String((e as Error)?.message ?? e).slice(0, 80)}`
            continue
          }
        }
        const want = (SQL_OFFICE[level] ?? SQL_OFFICE.Estagiário).tasks
        for (const [ri, r] of o.pedidos.slice(0, want + 1).entries()) {
          if (p.tasks.length >= want) break
          if (!r?.mensagem || !r.solucao) continue
          const task: SqlTask = {
            id: uid(),
            title: String(r.titulo ?? 'Pedido'),
            kind: r.tipo === 'correcao' || r.tipo === 'estrutura' || r.tipo === 'incidente' ? r.tipo : 'relatorio',
            message: String(r.mensagem),
            answer: r.resposta === 'alteracao' ? 'alteracao' : 'consulta',
            patch: r.mudanca?.trim() ? String(r.mudanca) : undefined,
            solution: String(r.solucao),
            check: r.conferencia?.trim() ? String(r.conferencia) : undefined,
            hint: r.dica ? String(r.dica) : undefined,
            concept: r.conceito?.nome && r.conceito.explicacao ? { name: String(r.conceito.nome), text: String(r.conceito.explicacao), example: String(r.conceito.exemplo ?? '') } : undefined,
            focus: plan[ri]?.id,
            code: '',
            done: false,
            attempts: 0,
            log: [],
          }
          const candidate = { ...p, tasks: [...p.tasks, task] }
          const state = stateBefore(candidate, candidate.tasks.length - 1)
          const run = (t: SqlTask) => checkSql({ kind: t.answer, setup: state, solution: t.solution, check: t.check }, t.solution).catch((e) => ({ ok: false, reason: String(e?.message ?? e) }) as Verdict)
          let v = await run(task)
          // SQL do gerente quebrado: pede o conserto uma vez em vez de jogar a empresa fora
          if (!v.ok) {
            const fix = await ai
              .json<{ solucao?: string; conferencia?: string }>(repairPrompt(state, { mensagem: task.message, resposta: task.answer, solucao: task.solution, conferencia: task.check }, v.reason ?? 'erro'), { tier: 'quick', fresh: true })
              .catch(() => null)
            if (fix?.solucao) {
              task.solution = String(fix.solucao)
              if (fix.conferencia) task.check = String(fix.conferencia)
              v = await run(task)
            }
          }
          if (v.ok) p.tasks.push(task)
        }
        if (p.tasks.length < Math.min(4, want)) {
          why = `só ${p.tasks.length} de ${want} pedidos rodaram no banco`
          continue
        }
        p.tasks[0].log = [{ at: Date.now(), who: 'gerente', text: p.tasks[0].message }]
        await db.sqlProjects.add(p)
        setOpenId(p.id)
        playSfx('pop')
        return
      }
      throw new Error(why)
    } catch (e) {
      const why = e instanceof Error && !(e instanceof AIError) ? e.message : ''
      setError(e instanceof AIError ? e.message : `Não consegui montar uma empresa que funcione agora${why ? ` (${why})` : ''}. Tente de novo.`)
    } finally {
      setLoading(false)
    }
  }

  if (open) return <ProjectView key={open.id} project={open} onBack={() => setOpenId(null)} />

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1fr_340px]">
      <div className="rounded-[22px] border border-line bg-white p-5">
        <HeatVignette heat={heat} />
        <RoleBanner role={level} from="#38bdf8" to="#0b5cad" heat={heat} />
        <HeatMeter value={heat} onChange={setHeat} />
        {error && <p className="mb-3 text-sm font-semibold text-rose-600">{error}</p>}
        <button
          onClick={create}
          disabled={loading || !career}
          className="act-btn inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 font-display text-base font-bold text-white disabled:opacity-70"
          style={{ background: `linear-gradient(145deg, ${heatColors(heat, '#38bdf8', '#0b5cad').from}, ${heatColors(heat, '#38bdf8', '#0b5cad').to})`, boxShadow: `0 12px 22px -12px ${heatColors(heat, '#38bdf8', '#0b5cad').to}` }}
        >
          {loading ? <Loader2 size={18} className="animate-spin" /> : <Briefcase size={18} />}
          {loading ? 'Contratando você…' : 'Começar num emprego novo'}
        </button>
        {loading && <p className="mt-2 text-xs text-muted">Montando a empresa e conferindo cada pedido no banco. Leva uns segundos.</p>}
      </div>

      <div className="overflow-hidden rounded-[20px] bg-[#16181d] text-[#e6e9f2]">
        <div className="border-b border-white/5 bg-[#1d2027] px-4 py-3 text-xs font-bold tracking-wider text-[#8a93a8] uppercase">Seus empregos</div>
        {projects.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-[#8a93a8]">Nenhum ainda.</p>
        ) : (
          <div className="thin-scroll max-h-[460px] overflow-y-auto py-1.5">
            {projects.map((p) => {
              const done = p.tasks.filter((t) => t.done).length
              return (
                <div key={p.id} className="group flex items-center gap-3 px-3 py-2 hover:bg-white/5">
                  <Building2 size={18} className="shrink-0 text-[#38bdf8]" />
                  <button onClick={() => setOpenId(p.id)} className="min-w-0 flex-1 text-left">
                    <div className="truncate text-[13px] font-semibold">{p.company}</div>
                    <div className="mt-1 flex gap-0.5">
                      {p.tasks.map((t) => (
                        <span key={t.id} className={`h-1.5 flex-1 rounded-full ${t.done ? 'bg-[#38bdf8]' : 'bg-white/15'}`} />
                      ))}
                    </div>
                    <div className="mt-1 text-[10.5px] text-[#8a93a8]">
                      {p.level}{(p.heat ?? 1) > 1 ? ` · ${heatOf(p.heat).name}` : ''} · {done}/{p.tasks.length} {p.finishedAt ? (typeof p.grade === 'number' ? `· nota ${p.grade}` : '· concluído') : ''}
                    </div>
                  </button>
                  <button onClick={async () => (await askConfirm(`Apagar o projeto da ${p.company}?`)) && db.sqlProjects.delete(p.id)} className="rounded p-1 text-[#596071] opacity-0 transition group-hover:opacity-100 hover:text-rose-400" title="Apagar">
                    <Trash2 size={13} />
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

function ProjectView({ project: p, onBack }: { project: SqlProject; onBack: () => void }) {
  const [view, setView] = useState(Math.min(p.current, p.tasks.length - 1))
  const task = p.tasks[view]
  useTaskClock(task?.id, view === p.current && !p.finishedAt && !!task && !task.done)
  const isCurrent = view === p.current && !p.finishedAt
  const [code, setCode] = useState(task?.code || `-- ${task?.title ?? ''}\n`)
  const codeRef = useRef(code)
  codeRef.current = code
  const setup = useMemo(() => stateBefore(p, view), [p, view])
  const live = useLiveDb(() => freshDb(setup), `${p.id}-${view}`)
  const [busy, setBusy] = useState<'' | 'entregar' | 'ajuda'>('')
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [hint, setHint] = useState(false)
  const [learn, setLearn] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const chatEnd = useRef<HTMLDivElement>(null)
  const [show, setShow] = useState<DeliveryInfo | null>(null)
  const [finale, setFinale] = useState(false)

  useEffect(() => {
    setCode(task?.code || `-- ${task?.title ?? ''}\n`)
    setVerdict(null)
    setHint(false)
    setLearn(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view])
  useEffect(() => {
    chatEnd.current?.scrollIntoView({ block: 'nearest' })
  }, [task?.log.length])
  // Salva o rascunho do pedido
  useEffect(() => {
    if (!isCurrent) return
    const t = window.setTimeout(() => void patchTask(view, { code }), 700)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code])

  const patchTask = async (i: number, patch: Partial<SqlTask>, more: Partial<SqlProject> = {}) => {
    const cur = await db.sqlProjects.get(p.id)
    if (!cur) return
    const tasks = cur.tasks.map((t, k) => (k === i ? { ...t, ...patch } : t))
    await db.sqlProjects.update(p.id, { tasks, ...more })
  }

  const [grading, setGrading] = useState(false)
  const [gradeErr, setGradeErr] = useState('')
  /** Avaliação final: a nota do projeto vira o teto das notas das entregas na carreira. */
  const gradeProject = async () => {
    setGrading(true)
    setGradeErr('')
    try {
      const cur = (await db.sqlProjects.get(p.id)) ?? p
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'O Claude não está disponível aqui.')
      const o = await ai.json<{ nota?: number; notas?: Record<string, unknown>; veredito?: string; dicas?: string[] }>(finalPrompt(cur), { fresh: true, tier: 'complex' })
      const clamp = (v: unknown) => Math.max(0, Math.min(10, Math.round(Number(v ?? 7)) || 0))
      const scores = o?.notas ? { clareza: clamp(o.notas.clareza), eficiencia: clamp(o.notas.eficiencia), seguranca: clamp(o.notas.seguranca), testes: clamp(o.notas.testes) } : undefined
      const grade = scores ? Math.round((scores.clareza + scores.eficiencia + scores.seguranca + scores.testes) / 4) : clamp(o?.nota)
      await db.sqlProjects.update(p.id, { grade, verdict: String(o?.veredito ?? ''), tips: Array.isArray(o?.dicas) ? o.dicas.map(String).slice(0, 3) : [], ...(scores ? { scores } : {}) })
      showMascot({ pose: 'comemorando', title: 'Projeto avaliado', text: `${p.company}: nota ${grade}.`, autoHideMs: 6000 })
    } catch (e) {
      setGradeErr(e instanceof AIError ? e.message : 'Não consegui avaliar agora. Tente de novo.')
    } finally {
      setGrading(false)
    }
  }

  const gender = bossGender(p.manager)
  const lastAnswer = [...(task?.log ?? [])].reverse().find((l) => l.who === 'gerente' && l.ok !== undefined)
  const mood: BossMood = busy === 'entregar' ? 'pensando' : task?.done ? 'feliz' : lastAnswer && !lastAnswer.ok ? (task.attempts >= 3 ? 'bravo' : 'chateado') : 'neutro'

  const managerSays = async (ok: boolean, reason: string) => {
    try {
      const ai = await getAI()
      if (!ai) throw new Error()
      return (await ai.text(managerReplyPrompt(p, task, codeRef.current, ok, reason), { tier: 'quick', fresh: true })).trim()
    } catch {
      return ok ? 'Perfeito, era isso mesmo. Obrigado!' : `Hmm, não bateu: ${reason}`
    }
  }

  const deliver = async () => {
    if (!task || !isCurrent) return
    setBusy('entregar')
    try {
      const v = await checkSql({ kind: task.answer, setup, solution: task.solution, check: task.check }, codeRef.current)
      setVerdict(v)
      const now = Date.now()
      const fala = await managerSays(v.ok, v.reason ?? '')
      const log = [...task.log, { at: now, who: 'voce' as const, text: codeRef.current.trim() }, { at: now + 1, who: 'gerente' as const, text: fala, ok: v.ok }]
      if (v.ok) {
        const next = view + 1
        const finished = next >= p.tasks.length
        const score = deliveryScore(task.attempts, hint ? 1 : 0)
        const ms = Math.round(taskSeconds(task.id) * 1000)
        const mark = (ROLES as readonly string[]).includes(p.level) && !task.career ? { career: { role: p.level, score, at: now, ...(ms ? { ms } : {}) } } : {}
        await patchTask(view, { done: true, doneAt: now, attempts: task.attempts + 1, code: codeRef.current, log, ...mark }, finished ? { current: next, finishedAt: now } : { current: next })
        if (!finished) await patchTask(next, { log: [{ at: now + 2, who: 'gerente', text: p.tasks[next].message }] })
        if (!task.career) {
          const full = taskPay(p.level, score, p.heat)
          const got = taskPay(p.level, score, p.heat, ms)
          if (!finished) setShow({ title: task.title, ms, amount: got, slowCut: full - got, at: now })
        }
        if (finished) {
          playSfx('ok')
          window.setTimeout(() => setFinale(true), 900)
        }
        // Dá tempo de ler a resposta do gerente e passa para o próximo pedido
        if (!finished) window.setTimeout(() => setView(next), 1400)
        if (finished) {
          void gradeProject()
        }
      } else {
        await patchTask(view, { attempts: task.attempts + 1, code: codeRef.current, log })
        playSfx('bad')
      }
    } finally {
      setBusy('')
    }
  }

  const sqlSchema = useMemo(() => Object.fromEntries(live.schema.map((t) => [t.name, t.columns.map((c) => c.name)])), [live.schema])
  const done = p.tasks.filter((t) => t.done).length

  return (
    <div ref={box} className="space-y-4">
      <button onClick={onBack} className="text-xs font-bold text-muted hover:text-ink">
        ← Empregos
      </button>
      <HeatVignette heat={p.heat} />
      <DeliveryToast info={show} onDone={() => setShow(null)} />
      <ProjectFinale
        info={finale ? { company: p.company, role: p.level, heat: p.heat, grade: p.grade, noGrade: !!p.finishedAt && p.finishedAt < SQL_GRADE_SINCE, failed: !!gradeErr, tasks: p.tasks.map((t) => ({ title: t.title, attempts: t.attempts, score: t.career?.score, ms: t.career?.ms })) } : null}
        onClose={() => setFinale(false)}
      />
      {/* Faixa da empresa */}
      <div className="relative overflow-hidden rounded-[22px] p-5 text-white" style={{ background: `linear-gradient(110deg, ${heatColors(p.heat, '#38bdf8', '#0b5cad').to}, ${heatColors(p.heat, '#38bdf8', '#0b5cad').from})` }}>
        <HeatFx heat={p.heat} />
        <span className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-white/10" />
        <div className="relative flex flex-wrap items-center gap-4">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15">
            <Building2 size={24} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-2xl font-extrabold">{p.company}</span>
              <HeatChip heat={p.heat} dark />
            </div>
            <div className="text-sm text-white/85">
              {p.sector ? `${p.sector} · ` : ''}
              {p.pitch}
            </div>
          </div>
          <div className="text-right text-xs font-bold text-white/85">
            {done}/{p.tasks.length} pedidos
            <div className="mt-1.5 flex w-40 gap-1">
              {p.tasks.map((t, i) => (
                <span key={t.id} className={`h-2 flex-1 rounded-full ${t.done ? 'bg-white' : i === p.current ? 'of-live bg-white/60' : 'bg-white/25'}`} />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Pedidos */}
      <div className="flex flex-wrap gap-1.5">
        {p.tasks.map((t, i) => {
          const locked = i > p.current
          const on = i === view
          return (
            <button
              key={t.id}
              disabled={locked}
              onClick={() => setView(i)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-bold transition ${on ? 'bg-[#121826] text-white' : t.done ? 'bg-[#e8f4ff] text-[#0b5cad] hover:brightness-95' : locked ? 'border border-line text-[#a5adbf]' : 'bg-[#eef2ff] text-[#3e63f2]'}`}
            >
              {t.done ? <CheckCircle2 size={13} /> : locked ? <Lock size={11} /> : null}
              {i + 1}. {locked ? 'Bloqueado' : t.title}
            </button>
          )
        })}
      </div>

      {task && (
        <div className="grid items-start gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
          {/* Gerente */}
          <div className="rounded-[22px] border border-line bg-white p-4">
            <div className="mb-3 flex items-center gap-3">
              <Boss gender={gender} mood={mood} size={92} />
              <div className="min-w-0">
                <div className="font-display text-lg font-bold">{p.manager.name}</div>
                <div className="text-xs text-muted">
                  {p.manager.role} · {KIND_LABEL[task.kind]}
                </div>
              </div>
            </div>
            <div className="thin-scroll max-h-[380px] space-y-2.5 overflow-y-auto pr-1">
              {(task.log.length ? task.log : [{ at: 0, who: 'gerente' as const, text: task.message }]).map((l, k) =>
                l.who === 'gerente' ? (
                  <div key={k} className={`rounded-2xl rounded-tl-md px-3.5 py-2.5 text-sm ${l.ok === true ? 'bg-[#e9f9f2] text-[#0b5a3e]' : l.ok === false ? 'bg-[#fff4e5] text-[#7a4a00]' : 'bg-[#f1f4f9] text-slate-800'}`}>
                    {l.text}
                  </div>
                ) : (
                  <pre key={k} className="ml-6 overflow-x-auto rounded-2xl rounded-tr-md bg-[#16181d] px-3 py-2 font-mono text-[11.5px] whitespace-pre-wrap text-[#cfe6ff]">
                    {l.text}
                  </pre>
                ),
              )}
              <div ref={chatEnd} />
            </div>
            {p.finishedAt && view === p.tasks.length - 1 && (typeof p.grade === 'number' || p.finishedAt >= SQL_GRADE_SINCE) && (
              <div className="capi-pop mt-3 rounded-2xl border-2 border-[#bfe3ff] bg-white p-3">
                {typeof p.grade === 'number' ? (
                  <div className="flex items-center gap-3">
                    <GradeRing grade={p.grade} size={64} />
                    <div className="min-w-0 flex-1 text-[13px] text-slate-700">
                      <div className="font-display font-bold text-[#0b5cad]">Avaliação final</div>
                      <p className="mt-0.5">{p.verdict}</p>
                      {p.scores && <Scores s={p.scores} />}
                      {!!p.tips?.length && (
                        <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-slate-600">
                          {p.tips.map((t, k) => (
                            <li key={k}>{t}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-center">
                    <p className="text-[13px] text-slate-600">{grading ? 'Avaliando o SQL do projeto…' : 'Falta a avaliação final. Até lá, as entregas não entram na média do cargo.'}</p>
                    {!grading && (
                      <button onClick={gradeProject} className="mt-2 rounded-xl bg-[#0b5cad] px-3 py-2 text-xs font-bold text-white hover:brightness-110">
                        Pedir avaliação
                      </button>
                    )}
                    {grading && <Loader2 size={16} className="mx-auto mt-2 animate-spin text-[#0b5cad]" />}
                    {gradeErr && <p className="mt-2 text-xs font-semibold text-rose-600">{gradeErr}</p>}
                  </div>
                )}
              </div>
            )}
            {hint && task.hint && (
              <div className="capi-pop mt-3 rounded-xl border border-[#ffd34d]/50 bg-[#fffbea] px-3 py-2 text-sm text-[#7a5a00]">
                <Lightbulb size={14} className="mr-1 inline" /> {task.hint}
              </div>
            )}
            {task.concept && (
              <div className="mt-3 overflow-hidden rounded-xl border border-[#bfe3ff] bg-[#f0f8ff]">
                <button onClick={() => setLearn((v) => !v)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-bold text-[#0b5cad]">
                  <GraduationCap size={15} className="shrink-0" />
                  <span className="flex-1">
                    Novo: <code className="font-mono">{task.concept.name}</code>
                  </span>
                  <ChevronDown size={15} className={`shrink-0 transition-transform ${learn ? 'rotate-180' : ''}`} />
                </button>
                {learn && (
                  <div className="capi-pop space-y-2 px-3 pb-3 text-sm text-slate-700">
                    <p>{task.concept.text}</p>
                    {task.concept.example && <pre className="overflow-x-auto rounded-lg bg-[#16181d] px-3 py-2 font-mono text-[11.5px] whitespace-pre-wrap text-[#cfe6ff]">{task.concept.example}</pre>}
                  </div>
                )}
              </div>
            )}
            {task.patch && (
              <p className="mt-3 rounded-xl bg-[#f1f4f9] px-3 py-2 text-xs text-slate-600">
                <DbIcon size={12} className="mr-1 inline" /> O banco mudou antes deste pedido. Confira as tabelas.
              </p>
            )}
          </div>

          {/* IDE */}
          <div className="min-w-0 space-y-3">
            <IdeWindow
              file={`${p.company.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'empresa'}.db`}
              peekHint={`${task.concept?.name ?? ''} ${task.message}`}
              goal={<p className="whitespace-pre-wrap">{task.message}</p>}
              actions={
                <>
                  {task.hint && !task.done && (
                    <button onClick={() => setHint((v) => !v)} className={`${ideBtn} bg-[#ffd34d]/15 text-[#ffd34d] hover:bg-[#ffd34d]/25`}>
                      <Lightbulb size={13} /> Dica
                    </button>
                  )}
                  <button
                    onClick={async () => {
                      if (await askConfirm('Voltar o banco para como estava quando o pedido chegou? (seu SQL fica)', false)) {
                        await live.reset()
                        live.setLog([])
                      }
                    }}
                    className={`${ideBtn} bg-white/10 text-white hover:bg-white/20`}
                  >
                    <RotateCcw size={13} /> Resetar banco
                  </button>
                  <button onClick={() => live.run(codeRef.current)} disabled={!live.ready} className={`${ideBtn} bg-[#5b7cff] text-white hover:brightness-110`} title="Ctrl+Enter">
                    <Play size={13} fill="currentColor" /> Rodar
                  </button>
                  {isCurrent && (
                    <button onClick={deliver} disabled={!!busy || !code.trim()} className={`${ideBtn} bg-[#38bdf8] text-[#06233a] hover:brightness-110`}>
                      {busy === 'entregar' ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />} {busy === 'entregar' ? 'Entregando…' : 'Entregar'}
                    </button>
                  )}
                </>
              }
            >
              <div className="grid lg:grid-cols-[240px_minmax(0,1fr)]">
                <div className="thin-scroll max-h-[440px] overflow-y-auto border-b border-white/5 p-4 lg:border-r lg:border-b-0">
                  <div className="mb-2 flex items-center gap-1.5 text-[10.5px] font-bold tracking-wider text-[#596071] uppercase">
                    <DbIcon size={12} /> Tabelas
                  </div>
                  {live.err ? <p className="text-sm text-rose-300">{live.err}</p> : <SchemaPanel schema={live.schema} onPeek={(t) => live.run(`SELECT * FROM ${t} LIMIT 50;`)} />}
                </div>
                <CodeEditor value={code} onChange={setCode} lang="sql" bare onRun={() => live.run(codeRef.current)} schema={sqlSchema} readOnly={task.done && !isCurrent} />
              </div>
              <TerminalLog log={live.log} onClear={() => live.setLog([])} />
            </IdeWindow>

            {verdict && !verdict.ok && verdict.expected && (
              <div className="capi-pop grid gap-3 rounded-[20px] border-2 border-[#ffe08a] bg-white p-4 md:grid-cols-2">
                <p className="text-sm font-semibold text-[#7a4a00] md:col-span-2">
                  <MessageCircleQuestion size={15} className="mr-1 inline" />
                  {verdict.reason}
                </p>
                {(
                  [
                    ['O seu', verdict.got],
                    ['O esperado', verdict.expected],
                  ] as const
                ).map(([label, r]) => (
                  <div key={label} className="min-w-0 rounded-xl bg-[#16181d] p-2.5">
                    <div className="mb-1.5 text-[10.5px] font-bold tracking-wider text-[#8a93a8] uppercase">
                      {label}
                      {r ? ` · ${r.rows.length} linha${r.rows.length === 1 ? '' : 's'}` : ''}
                    </div>
                    {r ? <ResultGrid columns={r.columns} rows={r.rows} max={10} /> : <p className="font-mono text-[12px] text-[#596071]">(nada)</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
