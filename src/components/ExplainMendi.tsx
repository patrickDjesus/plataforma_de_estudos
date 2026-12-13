import { useMemo, useState } from 'react'
import { ArrowLeft, Check, Loader2, Mic, RotateCcw, Send } from 'lucide-react'
import { db } from '../db/db'
import { useSettings, useSubjects, useTopics } from '../db/hooks'
import { getKV, setKV } from '../db/kv'
import { useMastery, useMemory } from '../db/mastery'
import { rateReview } from '../db/repo'
import { AIError, getAI, noteText } from '../lib/ai'
import { ratingFromScore } from '../lib/challenge'
import { wordCount } from '../lib/recall'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { topicStrength } from '../lib/strength'
import { Capybara } from './Capybara'
import { GradeRing } from './CodeLab'
import { MathText } from './MathText'
import { SubjectIcon } from './SubjectIcon'
import { MicButton } from './Voice'
import { Btn, Card, inputCls } from './ui'

/** Explicações guardadas (alimentam a maestria e o histórico). */
export const EXPLAIN_KEY = 'explicacoes'
export interface Explanation {
  subjectId: string
  topicId?: string
  at: number
  score: number
  /** Também foi para Note.recalls (não conta duas vezes na maestria). */
  noted?: boolean
}
const MIN_WORDS = 25

interface Result {
  score: number
  certo: string[]
  faltou: string[]
  errado: string[]
  clareza: string
  pergunta: string
}

const explainPrompt = (o: { subject: string; topic: string; exam?: string; note?: string; text: string }) => `Você é a Mendi, tutora. O aluno explicou em voz alta o tópico "${o.topic}" (${o.subject}) como se ensinasse a um amigo (técnica Feynman). O texto veio do reconhecimento de voz: ignore palavras trocadas, pontuação e repetições da fala.
${o.exam ? `Ele se prepara para ${o.exam}.\n` : ''}${o.note ? `Anotação dele sobre o tópico (só referência; ele não pode ler agora):\n"""${o.note}"""\n` : ''}
EXPLICAÇÃO FALADA:
"""
${o.text.slice(0, 5000)}
"""
Avalie como professor exigente e gentil: está correta? cobre o essencial do tópico? um leigo entenderia?
Responda SOMENTE com JSON: {"nota":0,"certo":["o que explicou bem, curto"],"faltou":["ideias essenciais que não apareceram"],"errado":["erros de conceito ou confusões"],"clareza":"1 frase sobre a clareza","pergunta":"1 pergunta curta para aprofundar o ponto mais fraco"}
"nota" de 0 a 10 (erro de conceito pesa muito; faltar detalhe pequeno pesa pouco). No máximo 5 itens por lista. Matemática em $...$.`

const followPrompt = (topic: string, question: string, answer: string) => `Você é a Mendi, tutora. Sobre "${topic}", você perguntou: "${question}". O aluno respondeu (fala transcrita): "${answer.slice(0, 2000)}".
Responda em português, em até 4 frases: diga se está certo, corrija o que faltou e feche com a ideia-chave. Sem markdown. Matemática em $...$.`

/** Aba Explicar da Recuperação: explique um tópico falando; a Mendi dá nota, aponta o que faltou e faz uma pergunta. */
export function ExplainMendi() {
  const subjects = useSubjects()
  const topics = useTopics()
  const settings = useSettings()
  const mastery = useMastery()
  const memory = useMemory()
  const [subjectId, setSubjectId] = useState('')
  const [topicId, setTopicId] = useState('')
  const [stage, setStage] = useState<'escolher' | 'falar' | 'corrigindo' | 'resultado'>('escolher')
  const [text, setText] = useState('')
  const [partial, setPartial] = useState('')
  const [res, setRes] = useState<Result | null>(null)
  const [error, setError] = useState('')
  const [follow, setFollow] = useState('')
  const [followPartial, setFollowPartial] = useState('')
  const [followOut, setFollowOut] = useState('')
  const [followBusy, setFollowBusy] = useState(false)
  const subject = subjects.find((s) => s.id === subjectId)
  const topic = topics.find((t) => t.id === topicId)

  /** Sugestões: tópicos já estudados com a força mais baixa. */
  const suggestions = useMemo(
    () =>
      topics
        .map((t) => ({ t, f: topicStrength(mastery.topics.get(t.id)?.value, memory.get(t.id)?.value) }))
        .filter((x) => x.f !== undefined)
        .sort((a, b) => a.f! - b.f!)
        .slice(0, 6),
    [topics, mastery, memory],
  )

  const pick = (sid: string, tid: string) => {
    setSubjectId(sid)
    setTopicId(tid)
    setText('')
    setRes(null)
    setError('')
    setFollow('')
    setFollowOut('')
    setStage('falar')
  }

  const grade = async () => {
    if (!subject || !topic) return
    setStage('corrigindo')
    setError('')
    try {
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'A IA só funciona com o Mendonça aberto pelo claude.ai.')
      const note = await db.notes.filter((n) => n.topicId === topic.id).first()
      const o = await ai.json<{ nota?: number; certo?: unknown[]; faltou?: unknown[]; errado?: unknown[]; clareza?: string; pergunta?: string }>(
        explainPrompt({ subject: subject.name, topic: topic.name, exam: settings.targetExam, note: note?.content ? noteText(note.content, 3000) : undefined, text }),
        { fresh: true },
      )
      const list = (x?: unknown[]) => (Array.isArray(x) ? x.map(String).filter(Boolean).slice(0, 5) : [])
      if (typeof o?.nota !== 'number') throw new AIError('empty_completion', 'A Mendi não conseguiu avaliar agora. Tente de novo.')
      const r: Result = { score: Math.max(0, Math.min(10, Math.round(o.nota * 10) / 10)), certo: list(o.certo), faltou: list(o.faltou), errado: list(o.errado), clareza: String(o.clareza ?? ''), pergunta: String(o.pergunta ?? '') }
      setRes(r)
      setStage('resultado')
      const all = await getKV<Explanation[]>(EXPLAIN_KEY, [])
      await setKV(EXPLAIN_KEY, [...all, { subjectId: subject.id, topicId: topic.id, at: Date.now(), score: r.score, noted: !!note }].slice(-200))
      if (note) await db.notes.update(note.id, { recalls: [...(note.recalls ?? []), { at: Date.now(), score: r.score }].slice(-20) })
      await rateReview(topic.id, ratingFromScore(r.score / 10))
      if (r.score >= 8) {
        playSfx('ok')
        const [x, y] = centerOf(document.getElementById('explain-ring'))
        confetti(x, y, 60, ['#3e63f2', '#ffd34d', '#ffffff', '#2fcf9b'])
      } else if (r.score < 5) playSfx('bad')
    } catch (e) {
      setError(e instanceof AIError ? e.message : 'Não consegui avaliar agora. Tente de novo.')
      setStage('falar')
    }
  }

  const askFollow = async () => {
    if (!res || !topic || !follow.trim()) return
    setFollowBusy(true)
    try {
      const ai = await getAI()
      if (!ai) throw new AIError('unavailable', 'A IA só funciona com o Mendonça aberto pelo claude.ai.')
      setFollowOut(await ai.text(followPrompt(topic.name, res.pergunta, follow), { fresh: true, tier: 'quick', onText: setFollowOut }))
    } catch (e) {
      setFollowOut(e instanceof AIError ? e.message : 'Não consegui responder agora.')
    } finally {
      setFollowBusy(false)
    }
  }

  if (stage === 'escolher')
    return (
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.2fr_1fr]">
        <Card className="p-6">
          <div className="flex items-center gap-4">
            <Capybara pose="estudando" size={86} />
            <div>
              <h2 className="font-display text-xl font-bold">Explique pra Mendi</h2>
              <p className="text-sm text-muted">Escolha um tópico e explique falando, como se ensinasse um amigo. Ela dá nota e mostra o que faltou.</p>
            </div>
          </div>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <select
              aria-label="Matéria"
              className={inputCls}
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value)
                setTopicId('')
              }}
            >
              <option value="">Matéria</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select aria-label="Tópico" className={inputCls} value={topicId} onChange={(e) => setTopicId(e.target.value)} disabled={!subjectId}>
              <option value="">Tópico</option>
              {topics
                .filter((t) => t.subjectId === subjectId)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </select>
          </div>
          <Btn variant="primary" className="mt-4" disabled={!topicId} onClick={() => pick(subjectId, topicId)}>
            <Mic size={16} /> Explicar este tópico
          </Btn>
        </Card>
        {suggestions.length > 0 && (
          <Card className="p-5">
            <div className="mb-3 text-xs font-bold tracking-wider text-muted uppercase">Mais fracos</div>
            <div className="space-y-2">
              {suggestions.map(({ t, f }) => {
                const s = subjects.find((x) => x.id === t.subjectId)
                return (
                  <button key={t.id} onClick={() => pick(t.subjectId, t.id)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white p-3 text-left transition hover:-translate-y-0.5 hover:border-brand">
                    <SubjectIcon subject={s} size={34} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{t.name}</span>
                      <span className="block truncate text-xs text-muted">{s?.name}</span>
                    </span>
                    <span className="rounded-full bg-[#f1f2f5] px-2 py-0.5 text-[11px] font-bold text-slate-600">força {f}</span>
                  </button>
                )
              })}
            </div>
          </Card>
        )}
      </div>
    )

  const head = (
    <div className="mb-4 flex items-center gap-3">
      <SubjectIcon subject={subject} size={44} />
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold text-muted">{subject?.name}</div>
        <h2 className="truncate font-display text-xl font-bold">{topic?.name}</h2>
      </div>
      <button onClick={() => setStage('escolher')} className="rounded-xl p-2 text-muted hover:bg-[#f1f3f8] hover:text-ink" aria-label="Voltar">
        <ArrowLeft size={18} />
      </button>
    </div>
  )

  if (stage === 'falar' || stage === 'corrigindo')
    return (
      <Card className="mx-auto max-w-3xl p-6">
        {head}
        <div className="flex flex-col items-center rounded-2xl bg-[#f6f8ff] p-5 text-center">
          <MicButton big onPartial={setPartial} onFinal={(t) => setText((cur) => cur + (cur && !/\s$/.test(cur) ? ' ' : '') + t)} />
          <p className="mt-2 text-sm font-semibold text-slate-600">Toque e explique falando. Pode digitar também.</p>
          {partial && <p className="mt-1 text-xs text-muted italic">{partial}…</p>}
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={8}
          placeholder="O que é, para que serve, um exemplo…"
          className="mt-3 w-full resize-y rounded-2xl border border-line bg-white p-4 text-[15px] leading-relaxed outline-none focus:border-brand"
        />
        {error && <p className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">{error}</p>}
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-xs text-muted">
            {wordCount(text)} palavras{wordCount(text) < MIN_WORDS ? ` (mínimo ${MIN_WORDS})` : ''}
          </span>
          <Btn variant="primary" onClick={grade} disabled={stage === 'corrigindo' || wordCount(text) < MIN_WORDS}>
            {stage === 'corrigindo' ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} {stage === 'corrigindo' ? 'Avaliando…' : 'Mendi, avalia'}
          </Btn>
        </div>
      </Card>
    )

  const r = res!
  const block = (title: string, items: string[], color: string) =>
    items.length > 0 && (
      <div>
        <div className="mb-1 text-xs font-bold tracking-wider uppercase" style={{ color }}>
          {title}
        </div>
        <ul className="space-y-1">
          {items.map((x, i) => (
            <li key={i} className="flex gap-2 text-sm text-slate-700">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} />
              <MathText as="span" text={x} />
            </li>
          ))}
        </ul>
      </div>
    )
  return (
    <Card className="mx-auto max-w-3xl p-6">
      {head}
      <div className="flex flex-wrap items-center gap-5">
        <span id="explain-ring">
          <GradeRing grade={Math.round(r.score)} size={92} />
        </span>
        <div className="min-w-0 flex-1">
          <div className={`font-display text-xl font-bold ${r.score >= 8 ? 'text-emerald-700' : r.score >= 5 ? 'text-amber-700' : 'text-rose-600'}`}>{r.score >= 8 ? 'Explicou bem' : r.score >= 5 ? 'Quase lá' : 'Precisa rever'}</div>
          {r.clareza && <p className="mt-0.5 text-sm text-slate-700">{r.clareza}</p>}
        </div>
      </div>
      <div className="mt-5 space-y-4">
        {block('Errado', r.errado, '#e11d48')}
        {block('Faltou', r.faltou, '#d97706')}
        {block('Explicou bem', r.certo, '#059669')}
      </div>
      {r.pergunta && (
        <div className="mt-5 rounded-2xl bg-[#f6f8ff] p-4">
          <div className="flex items-start gap-2">
            <Capybara pose="pensando" size={40} alive={false} />
            <MathText text={r.pergunta} className="pt-1 text-sm font-bold text-ink" />
          </div>
          {followOut ? (
            <MathText text={followOut} className="mt-3 rounded-xl bg-white p-3 text-sm leading-relaxed whitespace-pre-wrap text-slate-700" />
          ) : (
            <>
              <div className="mt-3 flex items-end gap-2">
                <textarea value={follow} onChange={(e) => setFollow(e.target.value)} rows={2} placeholder="Responda falando ou digitando…" className="min-w-0 flex-1 resize-none rounded-xl border border-line bg-white p-2.5 text-sm outline-none focus:border-brand" />
                <MicButton onPartial={setFollowPartial} onFinal={(t) => setFollow((cur) => cur + (cur && !/\s$/.test(cur) ? ' ' : '') + t)} />
                <button onClick={askFollow} disabled={followBusy || !follow.trim()} className="grid h-10 w-10 place-items-center rounded-xl bg-brand text-white disabled:opacity-50" aria-label="Responder">
                  {followBusy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                </button>
              </div>
              {followPartial && <p className="mt-1 text-xs text-muted italic">{followPartial}…</p>}
            </>
          )}
        </div>
      )}
      <div className="mt-5 flex flex-wrap gap-2.5">
        <Btn variant="primary" onClick={() => pick(subjectId, topicId)}>
          <RotateCcw size={16} /> Explicar de novo
        </Btn>
        <Btn onClick={() => setStage('escolher')}>Outro tópico</Btn>
      </div>
    </Card>
  )
}
