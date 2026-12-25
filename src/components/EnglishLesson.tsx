import { useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, Check, Clock, GraduationCap, HelpCircle, MessageCircleQuestion, Plus, RotateCcw, SkipForward, Snail, Sparkles, Volume2, VolumeX, X } from 'lucide-react'
import { addPhrase, logEnglish, markDoor, noteErrors, saveEnglishLevel, weekEnglishErrors } from '../db/english'
import { getKV, setKV, useKV } from '../db/kv'
import { toISODate } from '../lib/dates'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { nextLevel, type Foco, type Verdict } from '../lib/english'
import { EXTRA_MIN, LESSON_MIN, LESSON_MIN_TASKS, TEACHER_KEY, checkTask, parseTurn, splitSegs, teacherPrompt, updateNote, voiceParts, type LessonMsg, type LessonSummary, type TeacherNote, type TeacherTask } from '../lib/teacher'
import { Capybara } from './Capybara'
import { Spinner } from './Voice'
import { Btn } from './ui'
import { EN_COLOR, EnBtn, ListenButton, SayIt, aiMsg, needAI, useSpeaker } from './EnglishKit'

/* Aula com a Mendi (v178): professora particular que conversa, explica, faz repetir e passa desafios. */

interface Shown extends LessonMsg {
  tarefa?: TeacherTask | null
  /** Resultado do desafio na bolha dele. */
  mark?: 'ok' | 'errou' | 'duvida'
}

const TEAL = ['#14b8a6', '#0f766e'] as const

/** Fala da Mendi com o inglês destacado (toque para ouvir). */
function LessonText({ text, onSay }: { text: string; onSay: (t: string) => void }) {
  return (
    <>
      {splitSegs(text).map((s, i) =>
        s.en ? (
          <button key={i} onClick={() => onSay(s.text)} className="mx-0.5 inline rounded-lg bg-[#efe8ff] px-1.5 py-px text-left font-semibold text-[#5b2fd0] decoration-[#b49cff] decoration-dotted underline-offset-4 hover:underline" lang="en" title="Ouvir">
            {s.text}
          </button>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  )
}

/** Cartão do desafio dentro da conversa. */
function TaskCard({ t, onPick, locked }: { t: TeacherTask; onPick: (opt: string) => void; locked: boolean }) {
  const label = { repetir: 'Repita em voz alta', traduzir: 'Diga em inglês', completar: 'Complete', responder: 'Responda', escolher: 'Escolha a certa' }[t.tipo]
  return (
    <div className="en-rise mt-2 rounded-2xl border-2 border-[#99e6d8] bg-[#effcf9] p-3">
      <div className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-[#0f766e] uppercase">
        <Sparkles size={13} /> Desafio · {label}
      </div>
      <p className="mt-1 text-[14px] font-semibold text-slate-700">{t.pedido}</p>
      {t.tipo === 'repetir' && (
        <div className="mt-2 flex items-center gap-2 rounded-xl bg-white px-3 py-2">
          <span className="min-w-0 flex-1 text-[16px] font-bold text-ink" lang="en">
            {t.en}
          </span>
          <ListenButton text={t.en} small />
          <ListenButton text={t.en} small slow />
        </div>
      )}
      {(t.tipo === 'traduzir' || t.tipo === 'responder') && t.pt && (
        <div className="mt-2 rounded-xl bg-white px-3 py-2 text-[16px] font-bold text-ink">
          <LessonText text={t.pt} onSay={() => undefined} />
        </div>
      )}
      {t.tipo === 'completar' && t.lacuna && (
        <div className="mt-2 flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-[16px] font-bold text-ink" lang="en">
          <span className="min-w-0 flex-1">
            {t.lacuna.split(/_{2,}/).map((part, i, a) => (
              <span key={i}>
                {part}
                {i < a.length - 1 && <span className="mx-1 inline-block w-14 border-b-[3px] border-dashed border-[#14b8a6] align-baseline" />}
              </span>
            ))}
          </span>
        </div>
      )}
      {t.tipo === 'escolher' && t.opcoes && (
        <div className="mt-2 grid gap-1.5">
          {t.opcoes.map((o) => (
            <button key={o} disabled={locked} onClick={() => onPick(o)} className="act-btn rounded-xl border-2 border-[#c9f0e8] bg-white px-3 py-2 text-left text-[15px] font-semibold text-ink transition hover:border-[#14b8a6] disabled:opacity-50" lang="en">
              {o}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function EnglishLesson({ level, foco, onClose }: { level: number; foco: Foco; onClose: () => void }) {
  const sp = useSpeaker()
  const note = useKV<TeacherNote | null>(TEACHER_KEY, null)
  const [msgs, setMsgs] = useState<Shown[]>([])
  const [goal, setGoal] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [voice, setVoice] = useState(true)
  const [ask, setAsk] = useState(false)
  const [limit, setLimit] = useState(LESSON_MIN)
  const [phase, setPhase] = useState<'aula' | 'fechando' | 'fim'>('aula')
  const [sum, setSum] = useState<LessonSummary | null>(null)
  const [now, setNow] = useState(Date.now())
  const t0 = useRef(Date.now())
  const verdicts = useRef<Verdict[]>([])
  const streak = useRef({ ok: 0, bad: 0 })
  const tasksDone = useRef(0)
  const list = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const retry = useRef<(() => void) | null>(null)
  const ended = useRef(false)
  const minutes = (now - t0.current) / 60000

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [])
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' })
  }, [msgs.length, busy])

  // Voz: lê a fala em pedaços, cada um no seu idioma (português com voz em português)
  const spRef = useRef(sp)
  spRef.current = sp
  const voiceRef = useRef(voice)
  voiceRef.current = voice
  const speakGen = useRef(0)
  const speakAll = async (text: string) => {
    const s = spRef.current
    if (!s || !voiceRef.current) return
    const gen = ++speakGen.current
    for (const part of voiceParts(text)) {
      if (gen !== speakGen.current || !voiceRef.current) return
      await s.speak(part.text, { lang: part.lang }).catch(() => undefined)
    }
  }
  const sayEn = (t: string) => {
    speakGen.current++
    spRef.current?.speak(t).catch(() => undefined)
  }
  useEffect(() => () => {
    speakGen.current++
    spRef.current?.stop()
  }, [])

  const current = [...msgs].reverse().find((m) => m.who === 'mendi')?.tarefa ?? null
  const openTask = msgs.at(-1)?.who === 'mendi' ? current : null

  const finish = async (s: LessonSummary | undefined) => {
    if (ended.current) return
    ended.current = true
    setPhase('fim')
    setSum(s ?? null)
    const today = toISODate(new Date())
    const seconds = Math.min(3600, (Date.now() - t0.current) / 1000)
    const counts = tasksDone.current >= LESSON_MIN_TASKS
    const correct = verdicts.current.filter((v) => v === 'ok' || v === 'quase').length
    void logEnglish('aula', { seconds, items: counts ? 1 : 0, correct })
    void markDoor('aula', verdicts.current.length ? correct / verdicts.current.length : 0.5)
    void setKV(TEACHER_KEY, updateNote(await getKV<TeacherNote | null>(TEACHER_KEY, null), s, goal, today))
    for (const f of s?.frases ?? []) void addPhrase({ pt: f.pt, en: f.en, source: 'aula' })
    if (verdicts.current.length) void saveEnglishLevel(nextLevel(level, verdicts.current))
    playSfx('big')
    window.setTimeout(() => {
      const [x, y] = centerOf(box.current)
      confetti(x, y, 70, ['#14b8a6', '#ffd34d', '#ffffff', '#6a3fd6'])
    }, 150)
  }

  const turn = async (history: Shown[], wrapUp = false) => {
    setBusy(true)
    setError('')
    retry.current = () => void turn(history, wrapUp)
    try {
      const ai = await needAI()
      const errors = await weekEnglishErrors().catch(() => [])
      const raw = await ai.json<unknown>(
        teacherPrompt({ level, foco, note, errors, history, goal, minutes: (Date.now() - t0.current) / 60000, tasksDone: tasksDone.current, wrapUp, streakOk: streak.current.ok, streakBad: streak.current.bad }),
        { fresh: true, tier: 'default' },
      )
      const o = parseTurn(raw)
      if (!o.fala) throw new Error('vazio')
      if (o.objetivo && !goal) setGoal(o.objetivo)
      // A professora julgou a última resposta livre: conta como acerto/erro
      const lastMe = history.at(-1)
      if (lastMe?.who === 'eu' && lastMe.task?.local === 'duvida' && o.avaliacao) {
        verdicts.current.push(o.avaliacao)
        if (o.avaliacao === 'errou') streak.current = { ok: 0, bad: streak.current.bad + 1 }
        else streak.current = { ok: streak.current.ok + 1, bad: 0 }
        setMsgs((m) => m.map((x, i) => (i === m.length - 1 && x.who === 'eu' ? { ...x, mark: o.avaliacao === 'errou' ? 'errou' : 'ok' } : x)))
      }
      if (o.erro) void noteErrors([{ ...o.erro, tipo: o.erro.tipo }])
      const msg: Shown = { who: 'mendi', text: o.fala, tarefa: o.tarefa }
      setMsgs((m) => [...m, msg])
      retry.current = null
      void speakAll(o.fala)
      if (o.fim || wrapUp) {
        setPhase('fechando')
        void finish(o.resumo)
      }
    } catch (e) {
      setError(aiMsg(e))
    } finally {
      setBusy(false)
    }
  }

  const opened = useRef(false)
  const lessonNo = useRef(1)
  useEffect(() => {
    if (opened.current || note === undefined) return
    opened.current = true
    lessonNo.current = (note?.lessons ?? 0) + 1
    void turn([])
  }, [note]) // eslint-disable-line react-hooks/exhaustive-deps

  /** Manda uma fala dele (resposta ao desafio ou pergunta). */
  const send = (text: string, asQuestion = false) => {
    if (busy || phase !== 'aula' || msgs.at(-1)?.who === 'eu') return
    speakGen.current++
    sp?.stop()
    const t = !asQuestion ? openTask : null
    let me: Shown = { who: 'eu', text }
    if (t) {
      const local = checkTask(t, text)
      me = { ...me, task: { tipo: t.tipo, certo: t.en, local }, mark: local }
      tasksDone.current++
      if (local !== 'duvida') {
        verdicts.current.push(local === 'ok' ? 'ok' : 'errou')
        streak.current = local === 'ok' ? { ok: streak.current.ok + 1, bad: 0 } : { ok: 0, bad: streak.current.bad + 1 }
      }
      playSfx(local === 'ok' ? 'ok' : local === 'errou' ? 'bad' : 'pop')
    } else playSfx('pop')
    const history = [...msgs, me]
    setMsgs(history)
    setAsk(false)
    const over = (Date.now() - t0.current) / 60000 >= limit
    void turn(history, over)
  }
  const quick = (text: string) => {
    if (busy || phase !== 'aula') return
    const history = [...msgs, { who: 'eu' as const, text }]
    setMsgs(history)
    playSfx('pop')
    void turn(history)
  }
  const endNow = () => {
    if (busy) return
    setPhase('fechando')
    void turn([...msgs, { who: 'eu', text: '(O aluno pediu para encerrar a aula agora.)' }], true)
  }

  const shownMsgs = useMemo(() => msgs.filter((m) => !(m.who === 'eu' && m.text.startsWith('(O aluno'))), [msgs])
  const lastMendi = msgs.map((m) => m.who).lastIndexOf('mendi')
  const left = Math.max(0, limit - minutes)
  const mmss = (m: number) => `${Math.floor(m)}:${String(Math.floor((m % 1) * 60)).padStart(2, '0')}`

  return (
    <div ref={box}>
      {/* Topo: professora, objetivo e tempo */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-[#e6faf6] px-3 py-1 text-[13px] font-bold text-[#0f766e]">
          <GraduationCap size={14} className="shrink-0" /> {goal || 'Preparando a aula…'}
        </span>
        {lessonNo.current > 1 && <span className="rounded-full bg-[#f1f3f8] px-2.5 py-1 text-[11.5px] font-bold text-slate-500">Aula {lessonNo.current}</span>}
        <span className={`ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-extrabold tabular-nums ${left < 2 ? 'bg-[#fff4e5] text-[#b45309]' : 'bg-[#f1f3f8] text-slate-600'}`} title="Tempo de aula">
          <Clock size={13} /> {phase === 'aula' ? mmss(left) : 'fim'}
        </span>
        {sp && (
          <button onClick={() => (setVoice((v) => !v), speakGen.current++, sp.stop())} aria-pressed={voice} className={`grid h-8 w-8 place-items-center rounded-full transition hover:scale-110 ${voice ? 'bg-[#e6faf6] text-[#0f766e]' : 'bg-[#f1f2f5] text-slate-400'}`} aria-label={voice ? 'Voz ligada' : 'Voz desligada'} title={voice ? 'Voz ligada' : 'Voz desligada'}>
            {voice ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
        )}
      </div>

      {/* Conversa */}
      <div ref={list} className="max-h-[56vh] min-h-[260px] space-y-3 overflow-y-auto rounded-2xl bg-[#f7fbfa] p-3 sm:p-4">
        {shownMsgs.map((m, i) =>
          m.who === 'mendi' ? (
            <div key={i} className="en-rise flex items-end gap-2">
              <span className="shrink-0">
                <Capybara pose="estudando" size={44} />
              </span>
              <div className="max-w-[86%] min-w-0">
                <div className="rounded-2xl rounded-bl-md border border-line bg-white px-3.5 py-2.5 text-[15px] leading-relaxed shadow-[0_6px_14px_-12px_rgba(16,24,40,.5)]">
                  <LessonText text={m.text} onSay={sayEn} />
                </div>
                <div className="mt-1 flex items-center gap-1.5 px-1">
                  <button onClick={() => void speakAll(m.text)} className="grid h-7 w-7 place-items-center rounded-full bg-[#e6faf6] text-[#0f766e] transition hover:scale-110" aria-label="Ouvir de novo" title="Ouvir de novo">
                    <Volume2 size={14} />
                  </button>
                </div>
                {m.tarefa && <TaskCard t={m.tarefa} locked={busy || msgs.indexOf(m) !== lastMendi || msgs.at(-1)?.who === 'eu'} onPick={(o) => send(o)} />}
              </div>
            </div>
          ) : (
            <div key={i} className="en-rise flex items-center justify-end gap-2">
              {m.mark && (
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-white ${m.mark === 'ok' ? 'bg-[#16a34a]' : m.mark === 'errou' ? 'bg-[#e11d48]' : 'bg-slate-300'}`} title={m.mark === 'ok' ? 'Certo' : m.mark === 'errou' ? 'Errado' : 'A Mendi confere'}>
                  {m.mark === 'ok' ? <Check size={14} strokeWidth={3.5} /> : m.mark === 'errou' ? <X size={14} strokeWidth={3.5} /> : <span className="text-[11px] font-extrabold">?</span>}
                </span>
              )}
              <div className="max-w-[82%] rounded-2xl rounded-br-md px-3.5 py-2.5 text-[15px] leading-snug text-white shadow-[0_8px_16px_-12px_#0f766e]" style={{ background: `linear-gradient(145deg, ${TEAL[0]}, ${TEAL[1]})` }}>
                {m.text}
              </div>
            </div>
          ),
        )}
        {busy && (
          <div className="flex items-end gap-2">
            <Capybara pose="pensando" size={44} />
            <div className="rounded-2xl rounded-bl-md border border-line bg-white px-4 py-3">
              <svg width="34" height="10" viewBox="0 0 34 10" className="cl-dots" aria-label="Pensando">
                <circle cx="5" cy="5" r="3.4" fill="#14b8a6" />
                <circle cx="17" cy="5" r="3.4" fill="#14b8a6" style={{ animationDelay: '.15s' }} />
                <circle cx="29" cy="5" r="3.4" fill="#14b8a6" style={{ animationDelay: '.3s' }} />
              </svg>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-rose-700">{error}</p>
          <Btn variant="muted" onClick={() => retry.current?.()}>
            <RotateCcw size={15} /> Tentar de novo
          </Btn>
        </div>
      )}

      {/* Vez dele */}
      {phase === 'aula' && msgs.length > 0 && (
        <div className="mt-3">
          {openTask && openTask.tipo !== 'escolher' && !ask ? (
            <SayIt key={`t${msgs.length}`} disabled={busy} onSubmit={(t) => send(t)} submitLabel="Responder" placeholder={openTask.tipo === 'completar' ? 'A palavra que falta…' : 'Fale ou escreva em inglês…'} />
          ) : !openTask || ask ? (
            <SayIt key={`q${msgs.length}`} disabled={busy} lang="pt-BR" onSubmit={(t) => send(t, true)} submitLabel="Mandar" placeholder="Pergunte ou responda (pode ser em português)…" />
          ) : null}
          <div className="mt-2 flex flex-wrap gap-2">
            <button onClick={() => quick('Não entendi. Explica de outro jeito, mais simples?')} disabled={busy} className="act-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-display text-[13px] font-bold text-white disabled:opacity-60" style={{ background: 'linear-gradient(145deg, #ffb547, #e8930b)', boxShadow: '0 10px 18px -10px #e8930b' }}>
              <HelpCircle size={15} className="act-ic act-wiggle" /> Não entendi
            </button>
            {openTask && (
              <button onClick={() => setAsk((v) => !v)} disabled={busy} className="act-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-display text-[13px] font-bold text-white disabled:opacity-60" style={{ background: 'linear-gradient(145deg, #9b6bff, #6a3fd6)', boxShadow: '0 10px 18px -10px #6a3fd6' }}>
                <MessageCircleQuestion size={15} className="act-ic act-wiggle" /> {ask ? 'Voltar ao desafio' : 'Perguntar'}
              </button>
            )}
            {openTask?.tipo === 'repetir' && (
              <button onClick={() => spRef.current?.speak(openTask.en, { slow: true }).catch(() => undefined)} className="act-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-display text-[13px] font-bold text-white" style={{ background: `linear-gradient(145deg, ${TEAL[0]}, ${TEAL[1]})`, boxShadow: `0 10px 18px -10px ${TEAL[1]}` }}>
                <Snail size={15} className="act-ic act-wiggle" /> Devagar
              </button>
            )}
            {openTask && (
              <Btn variant="muted" onClick={() => quick('Pula esse, me dá outro desafio.')} disabled={busy}>
                <SkipForward size={15} /> Pular
              </Btn>
            )}
            {left <= 0 && (
              <Btn variant="muted" onClick={() => setLimit((l) => l + EXTRA_MIN)} disabled={busy}>
                <Plus size={15} /> Mais {EXTRA_MIN} min
              </Btn>
            )}
            {msgs.length >= 3 && (
              <Btn variant="muted" onClick={endNow} disabled={busy}>
                <Check size={15} strokeWidth={3} /> Encerrar aula
              </Btn>
            )}
          </div>
        </div>
      )}
      {phase === 'fechando' && !sum && busy && (
        <div className="flex flex-col items-center py-4">
          <Spinner color={EN_COLOR} />
        </div>
      )}

      {/* Fim: o que aprendeu */}
      {phase === 'fim' && (
        <div className="en-rise mt-5 rounded-[22px] border-2 border-[#99e6d8] bg-white p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <Capybara pose="comemorando" size={72} />
            <div className="min-w-0">
              <div className="font-display text-xl font-extrabold">Aula concluída!</div>
              <p className="text-sm text-muted">
                {tasksDone.current} {tasksDone.current === 1 ? 'desafio' : 'desafios'} · {Math.max(1, Math.round(minutes))} min
                {tasksDone.current >= LESSON_MIN_TASKS ? ' · valeu o treino do dia' : ` · faltaram ${LESSON_MIN_TASKS - tasksDone.current} desafios para valer o treino`}
              </p>
            </div>
          </div>
          {sum && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {!!sum.aprendeu.length && (
                <div className="rounded-2xl bg-[#effcf9] p-3">
                  <div className="text-[11px] font-extrabold tracking-wider text-[#0f766e] uppercase">Aprendeu</div>
                  <ul className="mt-1 space-y-1 text-[14px] text-slate-700">
                    {sum.aprendeu.map((x) => (
                      <li key={x} className="flex gap-1.5">
                        <Check size={15} className="mt-0.5 shrink-0 text-[#16a34a]" strokeWidth={3} /> {x}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {!!sum.revisar.length && (
                <div className="rounded-2xl bg-[#fff7e6] p-3">
                  <div className="text-[11px] font-extrabold tracking-wider text-[#b45309] uppercase">Ainda vamos treinar</div>
                  <ul className="mt-1 space-y-1 text-[14px] text-slate-700">
                    {sum.revisar.map((x) => (
                      <li key={x}>• {x}</li>
                    ))}
                  </ul>
                </div>
              )}
              {!!sum.frases.length && (
                <div className="rounded-2xl bg-[#f3eeff] p-3 sm:col-span-2">
                  <div className="text-[11px] font-extrabold tracking-wider text-[#6a3fd6] uppercase">Foram para o seu banco de frases</div>
                  <ul className="mt-1 space-y-1.5">
                    {sum.frases.map((f) => (
                      <li key={f.en} className="flex items-center gap-2 text-[14px]">
                        <ListenButton text={f.en} small className="!h-7 !w-7" />
                        <span className="min-w-0">
                          <b lang="en">{f.en}</b> <span className="text-muted">· {f.pt}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {sum.proxima && (
                <p className="flex items-center gap-1.5 text-[13.5px] font-semibold text-slate-600 sm:col-span-2">
                  <BookOpen size={15} className="text-[#0f766e]" /> Próxima aula: {sum.proxima}
                </p>
              )}
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <EnBtn onClick={onClose}>
              <Check size={17} strokeWidth={3} className="act-ic act-wiggle" /> Fechar
            </EnBtn>
          </div>
        </div>
      )}
    </div>
  )
}

/** Caderno da professora: o que ela anotou de você. */
export function TeacherNotebook() {
  const note = useKV<TeacherNote | null>(TEACHER_KEY, null)
  if (!note?.items.length) return null
  const weak = note.items.filter((i) => i.weak).slice(0, 4)
  const good = note.items.filter((i) => !i.weak).slice(0, 4)
  return (
    <div className="rounded-2xl bg-white/[.13] p-3 ring-1 ring-white/15">
      {note.next && <p className="text-[12.5px] font-bold">Combinado: {note.next}</p>}
      {!!weak.length && <p className="mt-1 truncate text-[12px] text-white/80">Treinando: {weak.map((i) => i.t).join(' · ')}</p>}
      {!!good.length && <p className="mt-0.5 truncate text-[12px] text-white/70">Já sabe: {good.map((i) => i.t).join(' · ')}</p>}
    </div>
  )
}
