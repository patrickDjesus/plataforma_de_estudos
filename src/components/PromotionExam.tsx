import { useEffect, useRef, useState } from 'react'
import { useNoPeek } from './NotePeek'
import { CheckCircle2, Clock3, Loader2, Lock, X } from 'lucide-react'
import { db, uid } from '../db/db'
import type { CareerExam } from '../db/types'
import { AIError, getAI } from '../lib/ai'
import { EXAM_COOLDOWN_DAYS, EXAM_MIN, SQL_LEVEL, TREINO_LEVEL, type Career, type Track } from '../lib/career'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { askConfirm } from './confirm'
import { Capybara } from './Capybara'
import { Countdown } from './CodeLab'
import { InterviewCode, InterviewSql, makeCode, makeSql } from './CodeExtras'
import type { CodeChallenge, SqlChallenge } from '../db/types'

type Q = { kind: 'code'; c: CodeChallenge } | { kind: 'sql'; c: SqlChallenge }

const CODE_TOPICS = ['Listas', 'Textos', 'Dicionários', 'Ordenar e buscar', 'Algoritmos', 'Dados (tabelas)', 'Recursão', 'Erros (try/except)']
const SQL_TOPICS = ['JOIN', 'GROUP BY e HAVING', 'Subconsultas', 'Funções de janela', 'CTE (WITH)', 'CASE WHEN', 'Datas', 'Limpeza de dados', 'Qualidade de dados']

const pick3 = (list: string[]) => [...list].sort(() => Math.random() - 0.5).slice(0, 3)

/** Prova de promoção: 3 tarefas do próximo cargo, 60 min, tem que acertar as 3. Sair no meio conta como reprovado. */
export function PromotionExam({ track, career, color, onClose }: { track: Track; career: Career; color: string; onClose: () => void }) {
  const next = career.next!
  const [qs, setQs] = useState<Q[] | null>(null)
  const [step, setStep] = useState(0)
  const [done, setDone] = useState<boolean[]>([])
  const [exam, setExam] = useState<CareerExam | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<CareerExam | null>(null)
  useNoPeek(!!qs && !result)
  const box = useRef<HTMLDivElement>(null)
  const finishing = useRef(false)

  const start = async () => {
    setLoading(true)
    setError('')
    try {
      if (!(await getAI())) throw new AIError('unavailable', 'O Claude não está disponível aqui. Abra o Mendonça pelo claude.ai.')
      let list: Q[]
      if (track === 'codigo') {
        const made = await Promise.all(pick3(CODE_TOPICS).map((t) => makeCode(TREINO_LEVEL[next], t)))
        if (made.some((x) => !x)) throw new Error()
        await db.code.bulkAdd(made as CodeChallenge[])
        list = (made as CodeChallenge[]).map((c) => ({ kind: 'code', c }))
      } else {
        const made = await Promise.all(pick3(SQL_TOPICS).map((t) => makeSql(SQL_LEVEL[next], t)))
        if (made.some((x) => !x)) throw new Error()
        await db.sql.bulkAdd(made as SqlChallenge[])
        list = (made as SqlChallenge[]).map((c) => ({ kind: 'sql', c }))
      }
      // Já nasce reprovada: se fechar no meio, conta como reprovação.
      const e: CareerExam = { id: uid(), track, role: career.role, next, at: Date.now(), solved: 0, total: list.length, seconds: 0, passed: false }
      await db.exams.add(e)
      setExam(e)
      setQs(list)
      setDone(list.map(() => false))
      setStep(0)
    } catch (e) {
      setError(e instanceof AIError ? e.message : 'Não consegui montar a prova agora. Tente de novo.')
    } finally {
      setLoading(false)
    }
  }

  const finish = async (d: boolean[]) => {
    if (!exam || finishing.current) return
    finishing.current = true
    const solved = d.filter(Boolean).length
    const patch = { solved, seconds: Math.min(EXAM_MIN * 60, Math.round((Date.now() - exam.at) / 1000)), passed: solved === exam.total }
    await db.exams.update(exam.id, patch)
    setResult({ ...exam, ...patch })
    setQs(null)
    if (patch.passed) {
      playSfx('ok')
      const [x, y] = centerOf(box.current)
      confetti(x, y, 160, [color, '#ffd34d', '#ffffff', '#2fcf9b'])
    } else playSfx('bad')
  }

  // Acabou o tempo: encerra sozinha
  const doneRef = useRef(done)
  doneRef.current = done
  useEffect(() => {
    if (!exam || result) return
    const left = exam.at + EXAM_MIN * 60_000 - Date.now()
    const t = window.setTimeout(() => void finish(doneRef.current), Math.max(0, left))
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exam, result])

  const solvedNow = (i: number) => {
    const d = done.map((x, k) => (k === i ? true : x))
    setDone(d)
    playSfx('ok')
    if (d.every(Boolean)) void finish(d)
    else window.setTimeout(() => setStep(d.findIndex((x) => !x)), 900)
  }

  const leave = async () => {
    if (qs && !result) {
      if (!(await askConfirm(`Sair agora conta como reprovado. Você só tenta de novo em ${EXAM_COOLDOWN_DAYS} dias.`, true, { title: 'Desistir da prova', yes: 'Desistir', no: 'Continuar' }))) return
      await finish(done)
      return
    }
    onClose()
  }

  return (
    <div ref={box} className="fixed inset-0 z-[45] overflow-y-auto bg-[#f4f6fa]">
      <div className="mx-auto max-w-[1300px] p-3 sm:p-5">
        {qs && exam ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 rounded-[20px] px-4 py-3 text-white" style={{ background: `linear-gradient(135deg, #121826, ${color})` }}>
              <span className="font-display text-lg font-bold">Prova para {next}</span>
              <div className="flex gap-1.5">
                {qs.map((_, i) => (
                  <button key={i} onClick={() => setStep(i)} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${i === step ? 'bg-white text-ink' : done[i] ? 'bg-[#2fcf9b]/25 text-[#7ef0b5]' : 'bg-white/10 text-white/80'}`}>
                    {done[i] && <CheckCircle2 size={12} />}
                    Tarefa {i + 1}
                  </button>
                ))}
              </div>
              <span className="ml-auto">
                <Countdown startedAt={exam.at} minutes={EXAM_MIN} />
              </span>
              <button onClick={leave} className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold hover:bg-white/20">
                Desistir
              </button>
            </div>
            {qs.map((q, i) => (
              <div key={q.c.id} className={i === step ? '' : 'hidden'}>
                {q.kind === 'code' ? <InterviewCode c={q.c} solved={done[i]} onSolved={() => solvedNow(i)} /> : <InterviewSql c={q.c} solved={done[i]} onSolved={() => solvedNow(i)} />}
              </div>
            ))}
          </div>
        ) : (
          <div className="mx-auto mt-6 max-w-[560px] rounded-[26px] border border-line bg-white p-6 text-center sm:mt-14 sm:p-8">
            <div className="flex justify-end">
              <button onClick={leave} disabled={loading} aria-label="Fechar" className="rounded-full p-1.5 text-muted hover:bg-[#f3f4f7]">
                <X size={18} />
              </button>
            </div>
            {result ? (
              <>
                <div className="flex justify-center">
                  <Capybara pose={result.passed ? 'formado' : 'pensando'} size={110} />
                </div>
                <div className="mt-2 font-display text-3xl font-extrabold">{result.passed ? `Promovido a ${next}!` : 'Reprovado'}</div>
                <p className="mt-2 text-sm text-muted">
                  {result.solved}/{result.total} tarefas em {Math.floor(result.seconds / 60)} min.
                  {!result.passed && ` Nova chance em ${EXAM_COOLDOWN_DAYS} dias.`}
                </p>
                <button onClick={onClose} className="act-btn mt-6 rounded-2xl px-6 py-3 font-display font-bold text-white" style={{ background: color }}>
                  Voltar
                </button>
              </>
            ) : (
              <>
                <div className="flex justify-center">
                  <Capybara pose="focado" size={100} />
                </div>
                <div className="mt-2 text-[11px] font-bold tracking-wider text-muted uppercase">
                  {career.role} → {next}
                </div>
                <div className="font-display text-3xl font-extrabold">Prova de promoção</div>
                <div className="mx-auto mt-5 grid max-w-[380px] gap-2 text-left text-sm">
                  {[
                    [CheckCircle2, `3 tarefas de ${next}, acertar as 3`],
                    [Clock3, `${EXAM_MIN} minutos`],
                    [Lock, `Reprovou ou saiu: ${EXAM_COOLDOWN_DAYS} dias de espera`],
                  ].map(([Icon, t], i) => {
                    const I = Icon as typeof Lock
                    return (
                      <div key={i} className="flex items-center gap-3 rounded-xl bg-[#f6f7fa] px-3 py-2.5 font-semibold text-slate-700">
                        <I size={16} style={{ color }} className="shrink-0" /> {t as string}
                      </div>
                    )
                  })}
                </div>
                {error && <p className="mt-4 text-sm font-semibold text-rose-600">{error}</p>}
                <button onClick={start} disabled={loading} className="act-btn mt-6 inline-flex items-center gap-2 rounded-2xl px-7 py-3.5 font-display text-base font-bold text-white disabled:opacity-70" style={{ background: color }}>
                  {loading && <Loader2 size={18} className="animate-spin" />}
                  {loading ? 'Montando a prova…' : 'Começar'}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
