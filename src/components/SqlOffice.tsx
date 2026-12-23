import { getKV } from '../db/kv'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ConceptCard } from './ConceptCard'
import { ide } from './ideButton'
import { useLiveQuery } from 'dexie-react-hooks'
import { Briefcase, Building2, CheckCircle2, Database as DbIcon, Lightbulb, Loader2, Lock, MessageCircleQuestion, Play, RotateCcw, Send, Trash2 } from 'lucide-react'
import { db, uid } from '../db/db'
import type { SideTask, SqlProject, SqlTask } from '../db/types'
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
import { ResultGrid, SchemaPanel, TerminalLog, useLiveDb } from './SqlLab'
import { DeliveryToast, HeatChip, HeatFx, HeatMeter, HeatVignette, heatColors, useHeatPref, type DeliveryInfo } from './Heat'
import { sidePay, taskPay } from '../lib/wallet'
import { taskSeconds, useTaskClock } from '../lib/taskClock'
import { ProjectFinale } from './ProjectFinale'
import { heatOf } from '../lib/heat'
import { INCIDENT_MIN, RUN_LIMIT, URGENT_MIN, backupCost, cleanCurses, settleCurses, cursePromptRules, drawCurses, withChosen, CHOSEN_KEY, type ChosenCurses, noCurses, has, GENTLE_ROLES } from '../lib/curses'
import { CurseOdds, CurseReveal, CurseStrip, TaskTimer } from './Curses'
import { SideTaskModal } from './SideTask'
import { useNoPeek } from './NotePeek'
import { payFee } from './Wallet'
import { setSideStart, sideWait } from '../lib/sideTimer'
import { RATE } from '../lib/wallet'


type RawTask = { titulo?: string; tipo?: string; mensagem?: string; resposta?: string; mudanca?: string; solucao?: string; conferencia?: string; dica?: string; conceito?: { nome?: string; explicacao?: string; exemplo?: string } | null }

/** O que as cartas pedem a mais para a IA na hora de montar a empresa. */
function curseAsk(curses: string[], level: string): string {
  const out = [cursePromptRules(curses, 'banco')]
  if (has(curses, 'urgente'))
    out.push(`Acrescente no JSON "urgente": {"titulo":"curto","quem":"nome e cargo de outra pessoa da empresa (diretor, financeiro, cliente grande)","mensagem":"pedido URGENTE de 1 ou 2 frases que chega no meio do trabalho, com pressa","solucao":"um SELECT simples do nível do cargo que só LÊ as tabelas da montagem"}.`)
  if (has(curses, 'bugVolta'))
    out.push(`Acrescente no JSON "volta": {"pedido":N (número de um pedido de "consulta" que NÃO seja um dos 2 últimos),"dado":"INSERT de 1 a 3 linhas novas nas tabelas que esse pedido usa, com dado real que pega quem fez a consulta sem cuidado: NULL, espaço sobrando, maiúscula diferente, duplicado ou valor no limite (sem quebrar chave)","mensagem":"o(a) gerente avisando, 1 ou 2 frases, que aquele relatório saiu errado depois que entrou dado novo","solucao":"a consulta daquele pedido CONSERTADA para tratar o dado novo (mesmas colunas e mesmo sentido; com os dados antigos dá o mesmo resultado da original), só com comandos do nível do cargo"}. A consulta original daquele pedido TEM que dar resultado errado com o dado novo.${GENTLE_ROLES.includes(level) ? ' Cargo iniciante: use só armadilha que se conserta com WHERE (IS NOT NULL, comparação, AND/OR). Nada de LOWER, UPPER, TRIM, COALESCE, DISTINCT, GROUP BY ou subconsulta no conserto.' : ''}`)
  return out.filter(Boolean).length ? `\n${out.filter(Boolean).join('\n')}` : ''
}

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
  const [reveal, setReveal] = useState<{ ids: string[]; heat: number } | null>(null)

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
      // Cartas de maldição: sorteadas uma vez (as tentativas não sorteiam de novo)
      let curses = withChosen(drawCurses('banco', heat, Math.random, level), (await getKV<ChosenCurses>(CHOSEN_KEY, {}))['banco'], 'banco')
      for (let attempt = 0; attempt < 3; attempt++) {
        const plan = planProject(level, recent)
        const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
        const o = await ai.json<{ empresa?: string; setor?: string; resumo?: string; gerente?: { nome?: string; cargo?: string; genero?: string }; montagem?: string; pedidos?: RawTask[]; urgente?: { titulo?: string; quem?: string; mensagem?: string; solucao?: string }; volta?: { pedido?: number; dado?: string; mensagem?: string; solucao?: string } }>(
          projectPrompt(level, projects.map((p) => p.company), plan, pick(HOOKS), pick(SECTORS), heat) + curseAsk(curses, level),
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
        // Pedido urgente: SELECT que só lê, conferido no banco do pedido em que ele chega
        if (has(curses, 'urgente')) {
          const at = 1 + Math.floor(Math.random() * Math.max(1, p.tasks.length - 2))
          const u = o.urgente
          const v = u?.mensagem && u.solucao ? await checkSql({ kind: 'consulta', setup: stateBefore(p, at), solution: String(u.solucao) }, String(u.solucao)).catch(() => null) : null
          if (v?.ok && u) p.urgent = { at, title: String(u.titulo ?? 'Urgente'), message: `${u.quem ? `${String(u.quem)}: ` : ''}${String(u.mensagem)}`, solution: String(u.solucao) }
          else curses = curses.filter((c) => c !== 'urgente')
        }
        // Bug que volta: dado novo que entra depois e reabre um relatório já aprovado
        if (has(curses, 'bugVolta')) {
          const of = Math.round(Number(o.volta?.pedido ?? 0)) - 1
          const t = p.tasks[of]
          const fixed = String(o.volta?.solucao ?? '').trim()
          const ok = t && t.answer === 'consulta' && of <= p.tasks.length - 3 && o.volta?.dado && o.volta.mensagem && fixed
            && !(GENTLE_ROLES.includes(level) && /\b(LOWER|UPPER|TRIM|COALESCE|IFNULL|DISTINCT|GROUP\s+BY)\b|\(\s*SELECT/i.test(fixed))
          const after = ok ? `${stateBefore(p, of)}\n${String(o.volta!.dado)}` : ''
          const pass = (setup: string, solution: string, code: string) => checkSql({ kind: 'consulta', setup, solution }, code).then((v) => v.ok).catch(() => false)
          // O conserto roda com o dado novo, bate com o pedido original nos dados antigos e a consulta original cai na armadilha
          const good = ok && (await pass(after, fixed, fixed)) && (await pass(stateBefore(p, of), t.solution, fixed)) && !(await pass(after, fixed, t.solution))
          if (good) p.comeback = { at: of + 2, of, data: String(o.volta!.dado), title: t.title, message: String(o.volta!.mensagem), solution: fixed }
          else curses = curses.filter((c) => c !== 'bugVolta')
        }
        if (curses.length) p.curses = curses
        p.tasks[0].log = [{ at: Date.now(), who: 'gerente', text: p.tasks[0].message }]
        await db.sqlProjects.add(p)
        setOpenId(p.id)
        if (curses.length) setReveal({ ids: curses, heat })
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

  if (open)
    return (
      <>
        <ProjectView key={open.id} project={open} onBack={() => setOpenId(null)} />
        {reveal && <CurseReveal ids={reveal.ids} heat={reveal.heat} onClose={() => setReveal(null)} />}
      </>
    )

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1fr_340px]">
      <div className="rounded-[22px] border border-line bg-white p-5">
        <HeatVignette heat={heat} />
        <RoleBanner role={level} from="#38bdf8" to="#0b5cad" heat={heat} />
        <HeatMeter value={heat} onChange={setHeat}>
          <CurseOdds track="banco" heat={heat} noDraw={noCurses(heat, level)} />
        </HeatMeter>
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

/* Banco de produção: o banco de cada pedido fica salvo no aparelho (o que ele rodou continua lá). */
const snapKey = (id: string) => `mendonca-prod-${id}`
function saveSnap(id: string, bytes: Uint8Array) {
  try {
    let bin = ''
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    localStorage.setItem(snapKey(id), btoa(bin))
  } catch {
    /* sem espaço: fica só na memória */
  }
}
function loadSnap(id: string): Uint8Array | null {
  try {
    const b = localStorage.getItem(snapKey(id))
    if (!b) return null
    const bin = atob(b)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  } catch {
    return null
  }
}
const clearSnap = (id: string) => {
  try {
    localStorage.removeItem(snapKey(id))
  } catch {
    /* nada */
  }
}
async function prodDb(id: string, setup: string) {
  const b = loadSnap(id)
  if (!b) return freshDb(setup)
  const SQL = await loadSql()
  const d = new SQL.Database(b)
  d.exec('PRAGMA foreign_keys = ON;')
  return d
}

const DRY = ['Não bateu. Confere de novo.', 'Tá errado isso aí.', 'Ainda não. Olha com calma.', 'Não é isso.']

function ProjectView({ project: p, onBack }: { project: SqlProject; onBack: () => void }) {
  const [view, setView] = useState(Math.min(p.current, p.tasks.length - 1))
  const task = p.tasks[view]
  // Regras: sem as cartas barradas por outra; salário: todas as cartas que vieram
  const cs = settleCurses(p.curses)
  const paidCs = cleanCurses(p.curses)
  const isCurrent = view === p.current && !p.finishedAt
  const forgotView = has(cs, 'memoria') && !p.finishedAt && !!p.tasks[view]?.done && view !== p.current
  const urgent = p.urgent
  const urgentOpen = !!urgent?.shownAt && !urgent.paidAt && !urgent.failedAt && !p.finishedAt
  const back = p.comeback
  const backOpen = !urgentOpen && !!back?.shownAt && !back.paidAt && !back.failedAt && !p.finishedAt
  useTaskClock(task?.id, view === p.current && !p.finishedAt && !!task && !task.done && !urgentOpen && !backOpen)
  useNoPeek(has(cs, 'semCaderno') && !p.finishedAt)
  const prod = has(cs, 'producao') && isCurrent && !!task && !task.done
  const hideSchema = has(cs, 'esquema') && !p.finishedAt
  const limited = has(cs, 'tresRodadas') && isCurrent && !!task && !task.done
  const runsLeft = limited ? Math.max(0, RUN_LIMIT - (task.runs ?? 0)) : Infinity
  const backup = backupCost((RATE as Record<string, number>)[p.level] ?? 60)
  const [code, setCode] = useState(task?.code || `-- ${task?.title ?? ''}\n`)
  const codeRef = useRef(code)
  codeRef.current = code
  const setup = useMemo(() => stateBefore(p, view), [p, view])
  const live = useLiveDb(() => (prod ? prodDb(task.id, setup) : freshDb(setup)), `${p.id}-${view}-${prod ? 'p' : 'n'}`)
  /** Roda no terminal (conta as execuções e guarda o banco de produção). */
  const runsSeen = useRef<Record<string, number>>({})
  const runSql = (sql: string) => {
    if (!sql.trim() || urgentOpen || backOpen) return null
    // Conta na hora (Shift+Enter seguido não fura o limite)
    const used = Math.max(task.runs ?? 0, runsSeen.current[task.id] ?? 0)
    if (limited && used >= RUN_LIMIT) return null
    const out = live.run(sql)
    if (limited) {
      runsSeen.current[task.id] = used + 1
      void patchTask(view, { runs: used + 1 })
    }
    if (prod && live.db.current) saveSnap(task.id, live.db.current.export())
    return out
  }
  const [busy, setBusy] = useState<'' | 'entregar' | 'ajuda'>('')
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [hint, setHint] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const chatEnd = useRef<HTMLDivElement>(null)
  const [show, setShow] = useState<DeliveryInfo | null>(null)
  const [finale, setFinale] = useState(false)
  const [backupErr, setBackupErr] = useState('')

  useEffect(() => {
    setCode(task?.code || `-- ${task?.title ?? ''}\n`)
    live.setLog([])
    setVerdict(null)
    setHint(false)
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

  const managerSays = async (ok: boolean, reason: string, shape?: boolean) => {
    // QA seco esconde ONDE o resultado difere; erro de SQL e formato (colunas, número no lugar de lista) continuam ditos
    if (!ok && has(cs, 'qaSeco')) return shape ? `${DRY[Math.floor(Math.random() * DRY.length)]} ${reason}` : DRY[Math.floor(Math.random() * DRY.length)]
    try {
      const ai = await getAI()
      if (!ai) throw new Error()
      return (await ai.text(managerReplyPrompt(p, task, codeRef.current, ok, reason), { tier: 'quick', fresh: true })).trim()
    } catch {
      return ok ? 'Perfeito, era isso mesmo. Obrigado!' : `Hmm, não bateu: ${reason}`
    }
  }

  const deliver = async () => {
    if (!task || !isCurrent || urgentOpen || backOpen) return
    // Último pedido: o urgente e o bug que volta que ainda não vieram chegam agora (não dá para fugir deles terminando rápido)
    if (view === p.tasks.length - 1) {
      const pend = urgent && !urgent.shownAt && !urgent.paidAt && !urgent.failedAt ? 'urgent' : back && !back.shownAt && !back.paidAt && !back.failedAt ? 'back' : ''
      if (pend) {
        setSideStart(p.id, pend, 0)
        setKick((k) => k + 1)
        return
      }
    }
    setBusy('entregar')
    try {
      const ch = { kind: task.answer, setup, solution: task.solution, check: task.check }
      // Produção: entrega roda no banco de verdade dele
      let v: Verdict
      if (prod && live.db.current) {
        // Produção: alteração que ele já rodou no terminal vale como está (rodar de novo daria "id repetido")
        const asIs = task.answer === 'alteracao' ? await checkSql(ch, '', live.db.current, []) : null
        v = asIs?.ok ? asIs : await checkSql(ch, codeRef.current, live.db.current, live.run(codeRef.current) ?? [])
        if (!v.ok && /UNIQUE|PRIMARY KEY|repetido|já existe/i.test(v.reason ?? ''))
          v = { ...v, reason: 'Isso já está no banco de produção (rodou antes e o id já existe). Confira com um SELECT; se estragou, use o backup.' }
      } else v = await checkSql(ch, codeRef.current)
      // Exporta já: depois de marcar entregue a tela troca o banco ao vivo por um limpo
      const prodBytes = prod && live.db.current ? live.db.current.export() : null
      if (prodBytes) saveSnap(task.id, prodBytes)
      setVerdict(v)
      const now = Date.now()
      const fala = await managerSays(v.ok, v.reason ?? '', v.shape)
      const log = [...task.log, { at: now, who: 'voce' as const, text: codeRef.current.trim() }, { at: now + 1, who: 'gerente' as const, text: fala, ok: v.ok }]
      if (v.ok) {
        const next = view + 1
        const finished = next >= p.tasks.length
        const score = deliveryScore(task.attempts, hint ? 1 : 0)
        const ms = Math.round(taskSeconds(task.id) * 1000)
        const mark = (ROLES as readonly string[]).includes(p.level) && !task.career ? { career: { role: p.level, score, at: now, ...(ms ? { ms } : {}) } } : {}
        await patchTask(view, { done: true, doneAt: now, attempts: task.attempts + 1, code: codeRef.current, log, ...mark }, finished ? { current: next, finishedAt: now } : { current: next })
        if (!finished) await patchTask(next, { log: [{ at: now + 2, who: 'gerente', text: p.tasks[next].message }] })
        // Produção: o próximo pedido começa no banco do jeito que você deixou
        if (prodBytes) {
          if (!finished) {
            const SQL = await loadSql()
            const d = new SQL.Database(prodBytes)
            try {
              if (p.tasks[next].patch) d.exec(p.tasks[next].patch!)
              saveSnap(p.tasks[next].id, d.export())
            } catch {
              /* a mudança não entrou no banco dele: o próximo começa limpo */
            } finally {
              d.close()
            }
          }
          clearSnap(task.id)
        }
        if (!task.career) {
          const mods = { curses: paidCs, last: finished }
          const full = taskPay(p.level, score, p.heat, 0, { curses: paidCs })
          const got = taskPay(p.level, score, p.heat, ms, mods)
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

  const sqlSchema = useMemo(() => Object.fromEntries(live.schema.map((t) => [t.name, hideSchema ? [] : t.columns.map((c) => c.name)])), [live.schema, hideSchema])

  // Urgente: chega uns 70 s depois de abrir o pedido marcado (ou o seguinte, se passou rápido)
  // (depende só de "está na hora", não do objeto: o rascunho salvo a cada 700 ms não zera a contagem)
  const urgentDue = !!urgent && !urgent.shownAt && !urgent.paidAt && !urgent.failedAt && !p.finishedAt && isCurrent && view >= urgent.at
  const [kick, setKick] = useState(0)
  useEffect(() => {
    if (!urgentDue) return
    const t = window.setTimeout(async () => {
      const cur = await db.sqlProjects.get(p.id)
      if (!cur?.urgent || cur.urgent.shownAt) return
      await db.sqlProjects.update(p.id, { urgent: { ...cur.urgent, shownAt: Date.now() } })
      playSfx('boss')
    }, sideWait(p.id, 'urgent', 70_000))
    return () => window.clearTimeout(t)
  }, [urgentDue, p.id, kick])

  // Bug que volta: o dado novo entra; se a consulta dele aguentou, ganha; se não, ele conserta
  const backDue = !!back && !back.shownAt && !back.paidAt && !back.failedAt && !p.finishedAt && isCurrent && view >= back.at
  useEffect(() => {
    if (!backDue || !back) return
    const t = window.setTimeout(async () => {
      const cur = await db.sqlProjects.get(p.id)
      if (!cur?.comeback || cur.comeback.shownAt) return
      const old = cur.tasks[back.of]
      const v = await checkSql({ kind: 'consulta', setup: `${stateBefore(p, back.of)}\n${back.data}`, solution: back.solution ?? old.solution }, old.code).catch(() => null)
      const now = Date.now()
      if (v?.ok) {
        await db.sqlProjects.update(p.id, { comeback: { ...back, shownAt: now, paidAt: now, held: true } })
        showMascot({ pose: 'comemorando', title: 'Aguentou!', text: `Entrou dado novo e o seu "${old.title}" continuou certo.`, autoHideMs: 6000 })
        setShow({ title: `${old.title} aguentou`, ms: 0, amount: sidePay(p.level, p.heat, p.curses), slowCut: 0, at: now })
      } else {
        await db.sqlProjects.update(p.id, { comeback: { ...back, shownAt: now } })
        playSfx('bad')
      }
    }, sideWait(p.id, 'back', 15_000))
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backDue, p.id, kick])

  const sidePaid = (p.urgent?.paidAt ? sidePay(p.level, p.heat, p.curses) : 0) + (p.comeback?.paidAt ? sidePay(p.level, p.heat, p.curses) : 0)
  const done = p.tasks.filter((t) => t.done).length

  return (
    <div ref={box} className="space-y-4">
      <button onClick={onBack} className="text-xs font-bold text-muted hover:text-ink">
        ← Empregos
      </button>
      <HeatVignette heat={p.heat} />
      <DeliveryToast info={show} onDone={() => setShow(null)} />
      {urgentOpen && urgent && <SqlSide key="u" kind="urgente" project={p} side={urgent} setup={stateBefore(p, urgent.at)} solution={urgent.solution ?? ''} onPaid={(amount) => setShow({ title: urgent.title, ms: 0, amount, slowCut: 0, at: Date.now() })} />}
      {backOpen && back && <SqlSide key="v" kind="volta" project={p} side={back} setup={`${stateBefore(p, back.of)}\n${back.data}`} solution={back.solution ?? p.tasks[back.of].solution} checkSetup={back.solution ? undefined : stateBefore(p, back.of)} start={has(cs, 'memoria') ? `-- ${back.title}\n` : p.tasks[back.of].code} onPaid={(amount) => setShow({ title: back.title, ms: 0, amount, slowCut: 0, at: Date.now() })} />}
      <ProjectFinale
        info={finale ? { company: p.company, role: p.level, heat: p.heat, grade: p.grade, noGrade: !!p.finishedAt && p.finishedAt < SQL_GRADE_SINCE, failed: !!gradeErr, tasks: p.tasks.map((t) => ({ title: t.title, attempts: t.attempts, score: t.career?.score, ms: t.career?.ms })), curses: paidCs, side: sidePaid } : null}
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

      <CurseStrip ids={cs} paid={paidCs} heat={p.heat} />
      {/* Pedidos */}
      <div className="flex flex-wrap items-center gap-1.5">
        {p.tasks.map((t, i) => {
          // Memória curta: o pedido antigo dá para reler; o SQL dele e o resultado ficam trancados
          const forgot = has(cs, 'memoria') && !p.finishedAt && t.done
          const locked = i > p.current
          const on = i === view
          return (
            <button
              key={t.id}
              disabled={locked}
              onClick={() => setView(i)}
              title={forgot ? 'Memória curta: dá para reler o pedido; seu SQL fica trancado' : undefined}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-bold transition ${on ? 'bg-[#121826] text-white' : forgot ? 'bg-[#f3e8ff] text-[#7c4fb0] hover:brightness-95' : t.done ? 'bg-[#e8f4ff] text-[#0b5cad] hover:brightness-95' : locked ? 'border border-line text-[#a5adbf]' : 'bg-[#eef2ff] text-[#3e63f2]'}`}
            >
              {forgot ? <Lock size={11} /> : t.done ? <CheckCircle2 size={13} /> : locked ? <Lock size={11} /> : null}
              {i + 1}. {locked ? 'Bloqueado' : t.title}
            </button>
          )
        })}
        {task && isCurrent && !task.done && (
          <span className="ml-auto flex flex-wrap items-center gap-1.5">
            {limited && (
              <span className={`rounded-full px-2.5 py-1 text-[12px] font-extrabold ${runsLeft ? 'bg-[#eef2ff] text-[#3e63f2]' : 'bg-[#ffecef] text-[#c9273b]'}`}>
                {runsLeft ? `${runsLeft} execuç${runsLeft === 1 ? 'ão' : 'ões'}` : 'Sem execuções'}
              </span>
            )}
            {prod && <span className="curse-alarm rounded-full bg-[#7f1d1d] px-2.5 py-1 text-[11px] font-extrabold tracking-wider text-white uppercase">Produção</span>}
            <TaskTimer taskId={task.id} on={!urgentOpen && !backOpen} short={has(cs, 'prazoCurto')} hardMin={has(cs, 'incidente18h') && view === p.tasks.length - 1 ? INCIDENT_MIN : undefined} />
          </span>
        )}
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
              {(task.log.length && !forgotView ? task.log : [{ at: 0, who: 'gerente' as const, text: task.message, ok: undefined as boolean | undefined }]).map((l, k) =>
                l.who === 'gerente' ? (
                  <div key={k} className={`rounded-2xl rounded-tl-md px-3.5 py-2.5 text-sm whitespace-pre-line ${l.ok === true ? 'bg-[#e9f9f2] text-[#0b5a3e]' : l.ok === false ? 'bg-[#fff4e5] text-[#7a4a00]' : 'bg-[#f1f4f9] text-slate-800'}`}>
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
            {task.concept && <ConceptCard concept={task.concept} area="sql" className="mt-3" />}
            {task.patch && (
              <p className="mt-3 rounded-xl bg-[#f1f4f9] px-3 py-2 text-xs text-slate-600">
                <DbIcon size={12} className="mr-1 inline" /> O banco mudou antes deste pedido. Confira as tabelas.
              </p>
            )}
          </div>

          {/* IDE */}
          {forgotView ? (
            <div className="grid min-h-[220px] place-items-center rounded-[22px] border-2 border-dashed border-[#d8c4f0] bg-[#faf5ff] p-6 text-center">
              <div>
                <Lock size={22} className="mx-auto text-[#9d7bbf]" />
                <p className="mt-2 font-display text-[16px] font-bold text-[#6b3fa0]">Memória curta</p>
                <p className="mt-1 max-w-sm text-[13.5px] text-slate-600">O pedido você pode reler. Seu SQL e o resultado ficaram trancados: se precisar do resultado, refaça a consulta no pedido atual.</p>
                <button onClick={() => setView(p.current)} className="act-btn mt-3 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-sm font-bold text-white" style={{ background: 'linear-gradient(145deg, #a78bfa, #6d28d9)', boxShadow: '0 10px 18px -10px #6d28d9' }}>
                  Voltar ao pedido {p.current + 1}
                </button>
              </div>
            </div>
          ) : (
          <div className="min-w-0 space-y-3">
            <IdeWindow
              file={`${p.company.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'empresa'}.db`}
              peekHint={`${task.concept?.name ?? ''} ${task.message}`}
              goal={<p className="whitespace-pre-wrap">{task.message}</p>}
              actions={
                <>
                  {task.hint && !task.done && !has(cs, 'ferias') && (
                    <button onClick={() => setHint((v) => !v)} {...ide('hint')}>
                      <Lightbulb size={13} /> Dica
                    </button>
                  )}
                  <button
                    onClick={async () => {
                      if (prod) {
                        if (!(await askConfirm(`Restaurar o backup do banco de produção custa R$ ${backup}. Continuar?`, false))) return
                        // Sem saldo o backup sai de graça: produção não pode virar beco sem saída
                        if (!(await payFee(backup, 'backup-producao'))) setBackupErr('Sem saldo: o backup saiu de graça desta vez.')
                        else setBackupErr('')
                        clearSnap(task.id)
                      } else if (!(await askConfirm('Voltar o banco para como estava quando o pedido chegou? (seu SQL fica)', false))) return
                      if (!prod) setBackupErr('')
                      await live.reset()
                      live.setLog([])
                    }}
                    {...ide(prod ? 'danger' : 'ghost')}
                  >
                    <RotateCcw size={13} /> {prod ? `Backup · R$ ${backup}` : 'Resetar banco'}
                  </button>
                  <button onClick={() => runSql(codeRef.current)} disabled={!live.ready || runsLeft <= 0} {...ide('run')} title="Shift+Enter">
                    <Play size={13} fill="currentColor" /> Rodar
                  </button>
                  {isCurrent && (
                    <button onClick={deliver} disabled={!!busy || !code.trim()} {...ide('send')}>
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
                  {live.err ? (
                    <p className="text-sm text-rose-300">{live.err}</p>
                  ) : hideSchema ? (
                    <div className="space-y-1.5">
                      {live.schema.map((t) => (
                        <div key={t.name} className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.03] px-2.5 py-1.5 font-mono text-[12.5px] font-bold text-white">
                          <Lock size={11} className="shrink-0 text-[#c084fc]" /> {t.name}
                        </div>
                      ))}
                      <p className="pt-1 text-[11px] text-[#8a93a8]">Esquema escondido: as colunas você descobre rodando.</p>
                    </div>
                  ) : (
                    <SchemaPanel schema={live.schema} onPeek={(t) => live.run(`SELECT * FROM ${t} LIMIT 50;`)} />
                  )}
                </div>
                <CodeEditor value={code} onChange={setCode} lang="sql" bare onRun={() => runSql(codeRef.current)} onSubmit={() => !busy && code.trim() && void deliver()} schema={sqlSchema} readOnly={(task.done && !isCurrent) || urgentOpen || backOpen} />
              </div>
              <TerminalLog log={live.log} onClear={() => live.setLog([])} />
            </IdeWindow>

            {backupErr && <p className="text-sm font-semibold text-rose-600">{backupErr}</p>}
            {prod && <p className="text-[12.5px] font-semibold text-[#9f1239]">Banco de produção: o que você roda fica, e a entrega roda aqui também.</p>}
            {verdict && !verdict.ok && verdict.expected && !has(cs, 'qaSeco') && (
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
          )}
        </div>
      )}
    </div>
  )
}

/** Pedido urgente ou relatório que voltou: janela com editor e terminal próprios. */
function SqlSide({ kind, project: p, side, setup, solution, checkSetup, start, onPaid }: { kind: 'urgente' | 'volta'; project: SqlProject; side: SideTask; setup: string; solution: string; checkSetup?: string; start?: string; onPaid: (amount: number) => void }) {
  const [code, setCode] = useState(side.code || start || '-- \n')
  const codeRef = useRef(code)
  codeRef.current = code
  const live = useLiveDb(() => freshDb(setup), `${p.id}-${kind}`)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const field = kind === 'urgente' ? 'urgent' : 'comeback'
  const save = (patch: Partial<SideTask>) => {
    const next = { ...side, ...patch, code: codeRef.current }
    return field === 'urgent' ? db.sqlProjects.update(p.id, { urgent: next }) : db.sqlProjects.update(p.id, { comeback: { ...p.comeback!, ...next } })
  }
  // Janela do urgente/volta tem regra própria: o QA seco não vale aqui (senão fica às cegas)
  const dry = false
  const submit = async () => {
    setBusy(true)
    setErr('')
    try {
      // Relatório que voltou de projeto antigo (sem gabarito consertado): confere o sentido nos dados de antes
      const v = await checkSql({ kind: 'consulta', setup: checkSetup ?? setup, solution }, codeRef.current)
      if (v.ok) {
        await save({ paidAt: Date.now() })
        playSfx('ok')
        onPaid(sidePay(p.level, p.heat, p.curses))
      } else {
        setErr(dry ? 'Não bateu.' : v.reason ?? 'Não bateu.')
        playSfx('bad')
      }
    } finally {
      setBusy(false)
    }
  }
  const give = async () => {
    await save({ failedAt: Date.now() })
    playSfx('bad')
  }
  const schema = useMemo(() => Object.fromEntries(live.schema.map((t) => [t.name, t.columns.map((c) => c.name)])), [live.schema])
  return (
    <SideTaskModal
      kind={kind}
      who={kind === 'urgente' ? 'chegou agora' : p.manager.name}
      title={kind === 'urgente' ? side.title : `${side.title} saiu errado`}
      message={side.message}
      deadline={kind === 'urgente' && side.shownAt ? side.shownAt + URGENT_MIN * 60_000 : undefined}
      onTimeout={() => void give()}
      error={err}
      busy={busy}
      onSubmit={() => void submit()}
      onGiveUp={() => void give()}
    >
      <div className="flex flex-col overflow-hidden rounded-2xl bg-[#16181d] sm:grid sm:min-h-0 sm:flex-1 sm:grid-cols-[240px_minmax(0,1fr)] sm:grid-rows-[minmax(0,1fr)]">
        <div className="thin-scroll max-h-[180px] overflow-y-auto border-b border-white/5 p-3 sm:max-h-none sm:border-r sm:border-b-0">
          {has(settleCurses(p.curses), 'esquema') ? (
            live.schema.map((t) => (
              <div key={t.name} className="py-0.5 font-mono text-[12px] font-bold text-white">
                {t.name}
              </div>
            ))
          ) : (
            <SchemaPanel schema={live.schema} onPeek={(t) => live.run(`SELECT * FROM ${t} LIMIT 50;`)} />
          )}
        </div>
        <div className="flex min-h-0 min-w-0 flex-col">
          <div className="flex h-[46vh] min-h-0 flex-col sm:h-auto sm:min-h-[180px] sm:flex-1">
            <CodeEditor value={code} onChange={setCode} lang="sql" bare fill onRun={() => live.run(codeRef.current)} onSubmit={() => void submit()} schema={has(settleCurses(p.curses), 'esquema') ? Object.fromEntries(Object.keys(schema).map((k) => [k, []])) : schema} />
          </div>
          <div className="flex justify-end border-t border-white/5 p-2">
            <button onClick={() => live.run(codeRef.current)} {...ide('run')}>
              <Play size={13} fill="currentColor" /> Rodar
            </button>
          </div>
          <div className="flex h-[260px] min-h-0 flex-col sm:h-[40%] sm:shrink-0">
            <TerminalLog log={live.log} onClear={() => live.setLog([])} fill />
          </div>
        </div>
      </div>
    </SideTaskModal>
  )
}
