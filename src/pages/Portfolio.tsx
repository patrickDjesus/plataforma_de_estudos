import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Briefcase, Building2, CheckCircle2, Copy, Database, Download, FileCode2, Star } from 'lucide-react'
import { db } from '../db/db'
import { OFFICE_KIND, buildCases, caseDone, caseLang, caseReadme, caseTasks, slugOf, type Case } from '../lib/portfolio'
import { KIND_LABEL } from '../lib/sqlOffice'
import { CodeEditor, IdeWindow } from '../components/CodeEditor'
import { GradeRing, JsLogo, Library, PythonLogo } from '../components/CodeLab'
import { Boss, bossGender } from '../components/OfficeBoss'
import { Capybara } from '../components/Capybara'
import { Card } from '../components/ui'
import { Scores } from '../components/Scores'

type Filter = 'todos' | 'codigo' | 'banco' | 'aprovados'
const fmtDate = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })

/** Baixa um texto como arquivo (se o navegador deixar; senão, avisa para copiar). */
function download(name: string, text: string, type = 'text/markdown') {
  try {
    const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }))
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 2000)
    return true
  } catch {
    return false
  }
}

function LangBadge({ c, size = 22 }: { c: Case; size?: number }) {
  if (c.type === 'banco')
    return (
      <span className="grid place-items-center rounded-lg bg-gradient-to-br from-[#5fcbff] to-[#0b5cad] text-white" style={{ width: size, height: size }}>
        <Database size={size * 0.6} />
      </span>
    )
  return c.project.lang === 'python' ? <PythonLogo size={size} /> : <JsLogo size={size} />
}

/** Portfólio: tudo que você entregou nos modos Empresarial, como cases para mostrar. */
export function PortfolioPage() {
  const code = useLiveQuery(() => db.projects.toArray(), [], [])
  const sql = useLiveQuery(() => db.sqlProjects.toArray(), [], [])
  const cases = useMemo(() => buildCases(code, sql), [code, sql])
  const [filter, setFilter] = useState<Filter>('todos')
  const [openId, setOpenId] = useState<string | null>(null)
  const open = cases.find((c) => c.id === openId)

  if (open) return <CaseView c={open} onBack={() => setOpenId(null)} />

  const done = cases.filter((c) => c.done)
  const graded = done.filter((c) => c.type === 'codigo' && c.project.grade !== undefined).map((c) => (c.type === 'codigo' ? c.project.grade! : 0))
  const avg = graded.length ? graded.reduce((a, b) => a + b, 0) / graded.length : null
  const tasks = cases.reduce((a, c) => a + caseDone(c), 0)
  const langs = [...new Set(done.map(caseLang))]
  const shown = cases.filter((c) => filter === 'todos' || c.type === filter)
  const finished = shown.filter((c) => c.done)
  const ongoing = shown.filter((c) => !c.done)

  return (
    <div className="space-y-5">
      {/* Topo */}
      <div className="relative overflow-hidden rounded-[26px] bg-[#121826] p-6 text-white sm:p-8">
        <span className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-[#3e63f2]/30 blur-2xl" />
        <span className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-[#2fcf9b]/20 blur-2xl" />
        <div className="relative flex flex-wrap items-center gap-6">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-bold tracking-[.14em] text-white/60 uppercase">
              <Briefcase size={14} /> Portfólio
            </div>
            <h1 className="mt-1 font-display text-3xl font-extrabold sm:text-4xl">O que você já entregou</h1>
            <p className="mt-1.5 max-w-xl text-sm text-white/70">Cada empresa do modo Empresarial vira um case: o que pediram, como você resolveu e a nota. Dá para baixar o README e subir no GitHub.</p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              [String(done.length), done.length === 1 ? 'projeto entregue' : 'projetos entregues'],
              [String(tasks), 'pedidos aprovados'],
              [avg === null ? '—' : avg.toFixed(1).replace('.', ','), 'nota média'],
              [langs.length ? langs.join(' · ') : '—', 'linguagens'],
            ].map(([v, l]) => (
              <div key={l} className="min-w-[120px] rounded-2xl bg-white/[.07] px-4 py-3 ring-1 ring-white/10">
                <div className="truncate font-display text-xl font-extrabold">{v}</div>
                <div className="text-[11px] text-white/60">{l}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex max-w-full overflow-x-auto rounded-2xl bg-white p-1 shadow-sm" style={{ width: 'fit-content' }} role="tablist">
        {(
          [
            ['todos', 'Todos'],
            ['codigo', 'Código'],
            ['banco', 'Banco de dados'],
            ['aprovados', 'Códigos aprovados'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={filter === id} onClick={() => setFilter(id)} className={`shrink-0 rounded-xl px-4 py-1.5 text-sm whitespace-nowrap font-bold transition ${filter === id ? 'bg-[#121826] text-white' : 'text-muted hover:text-ink'}`}>
            {label}
          </button>
        ))}
      </div>

      {filter === 'aprovados' ? (
        <Card>
          <Library />
        </Card>
      ) : shown.length === 0 ? (
        <Card className="flex flex-col items-center py-10 text-center">
          <Capybara pose="pensando" size={130} />
          <p className="mt-2 max-w-md text-sm text-muted">Ainda nada por aqui. Termine um projeto no modo Empresarial (Questões → Código ou Banco de dados) e ele aparece como case.</p>
        </Card>
      ) : (
        <>
          {finished.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {finished.map((c) => (
                <CaseCard key={c.id} c={c} onOpen={() => setOpenId(c.id)} />
              ))}
            </div>
          )}
          {ongoing.length > 0 && (
            <div>
              <h2 className="mb-2 text-sm font-bold text-muted">Em andamento</h2>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {ongoing.map((c) => (
                  <CaseCard key={c.id} c={c} onOpen={() => setOpenId(c.id)} compact />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function CaseCard({ c, onOpen, compact = false }: { c: Case; onOpen: () => void; compact?: boolean }) {
  const p = c.project
  const color = c.type === 'banco' ? '#0b5cad' : c.project.lang === 'python' ? '#306998' : '#b39b00'
  const subtitle = c.type === 'codigo' ? c.project.product : p.sector || 'Banco de dados'
  return (
    <button onClick={onOpen} className={`group relative flex flex-col overflow-hidden rounded-[22px] border border-line bg-white text-left transition hover:-translate-y-1 hover:shadow-[0_22px_40px_-24px_rgba(16,24,40,.5)] ${compact ? 'opacity-90' : ''}`}>
      {!compact && (
        <div className="relative h-24 overflow-hidden" style={{ background: `linear-gradient(120deg, ${color}, color-mix(in srgb, ${color} 55%, #000))` }}>
          <span className="absolute -top-8 -right-6 h-28 w-28 rounded-full bg-white/10" />
          {/* "código" decorativo */}
          <div className="absolute top-4 left-5 space-y-1.5 opacity-60">
            {[46, 70, 34, 58].map((w, i) => (
              <span key={i} className="block h-1.5 rounded-full bg-white/70" style={{ width: w, marginLeft: i % 2 ? 12 : 0 }} />
            ))}
          </div>
          {c.type === 'codigo' && c.done && (
            <span className="absolute top-3 right-3">
              <span className="block rounded-full bg-white p-0.5 shadow-lg">
                <GradeRing grade={c.project.grade ?? 0} size={52} />
              </span>
            </span>
          )}
        </div>
      )}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-2">
          <LangBadge c={c} size={20} />
          <span className="text-[11px] font-bold text-muted">
            {caseLang(c)} · {p.level}
          </span>
          {c.done && (
            <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#e9f9f2] px-2 py-0.5 text-[10.5px] font-bold text-[#0f8a63]">
              <CheckCircle2 size={11} /> entregue
            </span>
          )}
        </div>
        <div className="mt-2 font-display text-lg leading-tight font-extrabold">{p.company}</div>
        <div className="truncate text-sm text-muted">{subtitle}</div>
        <div className="mt-auto flex items-center gap-2 pt-3">
          <div className="flex flex-1 gap-1">
            {p.tasks.map((t) => (
              <span key={t.id} className="h-1.5 flex-1 rounded-full" style={{ background: t.done ? color : '#e6e8ee' }} />
            ))}
          </div>
          <span className="text-[11px] text-muted tabular-nums">
            {caseDone(c)}/{caseTasks(c)}
          </span>
        </div>
        <div className="mt-1 text-[11px] text-muted">{c.done ? `Entregue em ${fmtDate(c.at)}` : 'Em andamento'}</div>
      </div>
    </button>
  )
}

function CaseView({ c, onBack }: { c: Case; onBack: () => void }) {
  const p = c.project
  const [copied, setCopied] = useState('')
  const readme = useMemo(() => caseReadme(c), [c])
  const slug = slugOf(p.company)
  const color = c.type === 'banco' ? '#0b5cad' : c.project.lang === 'python' ? '#306998' : '#8a7600'

  const copy = async (what: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
      window.setTimeout(() => setCopied(''), 1800)
    } catch {
      /* sem área de transferência */
    }
  }

  return (
    <div className="space-y-5">
      <button onClick={onBack} className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm font-semibold text-slate-600 hover:bg-white">
        <ArrowLeft size={16} /> Portfólio
      </button>

      {/* Capa do case */}
      <div className="relative overflow-hidden rounded-[26px] p-6 text-white sm:p-8" style={{ background: `linear-gradient(120deg, ${color}, color-mix(in srgb, ${color} 45%, #000))` }}>
        <span className="pointer-events-none absolute -top-20 -right-12 h-64 w-64 rounded-full bg-white/10" />
        <div className="relative flex flex-wrap items-center gap-6">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-bold tracking-[.14em] text-white/70 uppercase">
              <Building2 size={14} /> {c.type === 'codigo' ? c.project.sector || 'Projeto' : p.sector || 'Banco de dados'}
            </div>
            <h1 className="mt-1 font-display text-3xl font-extrabold sm:text-4xl">{p.company}</h1>
            <p className="mt-1 text-white/80">{c.type === 'codigo' ? c.project.product : 'Relatórios, correções e estrutura em SQL'}</p>
            {p.pitch && <p className="mt-2 max-w-2xl text-sm text-white/70">{p.pitch}</p>}
            <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold">
              <span className="rounded-full bg-white/15 px-3 py-1">{caseLang(c)}</span>
              <span className="rounded-full bg-white/15 px-3 py-1">{p.level}</span>
              <span className="rounded-full bg-white/15 px-3 py-1">
                {caseDone(c)}/{caseTasks(c)} pedidos
              </span>
              {c.done && <span className="rounded-full bg-white/15 px-3 py-1">Entregue em {fmtDate(c.at)}</span>}
            </div>
          </div>
          {c.type === 'codigo' && c.done && (
            <div className="rounded-3xl bg-white p-2 shadow-xl">
              <GradeRing grade={c.project.grade ?? 0} size={96} />
            </div>
          )}
        </div>
      </div>

      {/* Exportar */}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => copy('readme', readme)} className="inline-flex items-center gap-2 rounded-xl bg-[#121826] px-4 py-2.5 text-sm font-bold text-white hover:brightness-125">
          <Copy size={15} /> {copied === 'readme' ? 'README copiado!' : 'Copiar README'}
        </button>
        <button onClick={() => download(`${slug}-README.md`, readme) || copy('readme', readme)} className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-slate-50">
          <Download size={15} /> Baixar README.md
        </button>
        {c.type === 'codigo' ? (
          <button onClick={() => download(c.project.fileName || `${slug}.${c.project.lang === 'python' ? 'py' : 'js'}`, c.project.code, 'text/plain') || copy('code', c.project.code)} className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-slate-50">
            <FileCode2 size={15} /> Baixar {c.project.fileName}
          </button>
        ) : (
          <button
            onClick={() => {
              const all = `-- ${p.company}\n\n-- Banco\n${c.project.setup.trim()}\n\n${c.project.tasks.filter((t) => t.done).map((t, i) => `-- ${i + 1}. ${t.title}\n${t.code.trim()}`).join('\n\n')}\n`
              if (!download(`${slug}.sql`, all, 'text/plain')) void copy('code', all)
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-slate-50"
          >
            <FileCode2 size={15} /> Baixar {slug}.sql
          </button>
        )}
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
        {/* Quem pediu e o que foi pedido */}
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <Boss gender={bossGender(p.manager)} mood={c.done ? 'feliz' : 'neutro'} size={74} />
              <div>
                <div className="text-[11px] font-bold tracking-wider text-muted uppercase">Pedidos de</div>
                <div className="font-display text-lg font-bold">{p.manager.name}</div>
                <div className="text-xs text-muted">{p.manager.role}</div>
              </div>
            </div>
            {c.type === 'codigo' && c.project.verdict && (
              <div className="mt-4 rounded-2xl bg-[#f6f7f9] p-3.5 text-sm">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-muted">
                  <Star size={13} /> Avaliação final
                </div>
                <p className="text-slate-700">{c.project.verdict}</p>
                {c.project.scores && <Scores s={c.project.scores} />}
                {c.project.tips && c.project.tips.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {c.project.tips.map((t, i) => (
                      <li key={i} className="flex gap-2 text-[13px] text-slate-600">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} />
                        {t}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-bold">O que foi pedido</h2>
            <ol className="space-y-3">
              {p.tasks.map((t, i) => (
                <li key={t.id} className="flex gap-3">
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-extrabold ${t.done ? 'text-white' : 'bg-[#f1f2f5] text-muted'}`} style={t.done ? { background: color } : undefined}>
                    {t.done ? <CheckCircle2 size={14} /> : i + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold">{t.title}</div>
                    <div className="text-[11px] font-semibold text-muted">{c.type === 'codigo' ? OFFICE_KIND[c.project.tasks[i].kind] : KIND_LABEL[c.project.tasks[i].kind]}</div>
                    <p className="mt-1 text-[13px] text-slate-600">{t.message}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        {/* Como você resolveu */}
        <div className="min-w-0 space-y-4">
          {c.type === 'codigo' ? (
            <IdeWindow file={c.project.fileName}>
              <CodeEditor value={c.project.code} onChange={() => undefined} lang={c.project.lang} readOnly bare tall />
            </IdeWindow>
          ) : (
            c.project.tasks
              .filter((t) => t.done && t.code.trim())
              .map((t) => (
                <IdeWindow key={t.id} file={`${c.project.tasks.indexOf(t) + 1}-${slugOf(t.title)}.sql`}>
                  <pre className="thin-scroll overflow-x-auto px-5 py-4 font-mono text-[13px] leading-relaxed whitespace-pre-wrap text-[#e6e9f2]">{t.code.trim()}</pre>
                </IdeWindow>
              ))
          )}
          {c.type === 'banco' && !c.project.tasks.some((t) => t.done) && <p className="text-sm text-muted">Nenhum pedido aprovado ainda.</p>}
        </div>
      </div>
    </div>
  )
}
