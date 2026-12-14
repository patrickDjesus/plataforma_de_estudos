import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowRight, ArrowUp, Code2, Database, RotateCcw, Shuffle } from 'lucide-react'
import { addPhrase, logEnglish, markDoor, noteErrors, noteWords, saveEnglishLevel, savePortrait, usePortraits, useSolvedTasks, useWords, type SolvedTask } from '../db/english'
import { toISODate } from '../lib/dates'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { CODE_SECONDS, PORTRAIT_THEME, cefrIndex, comparePortraits, countWords, explainCodePrompt, makePortrait, overused, parseMisheard, portraitIn, pullLevel, topWords, vocabSize, type Misheard, type Portrait } from '../lib/english'
import { Capybara } from './Capybara'
import { Spinner } from './Voice'
import { Btn, Card, Ring } from './ui'
import { EN_COLOR, EnBtn, ListenButton, aiMsg, needAI } from './EnglishKit'
import { PortraitArt } from './EnglishArt'
import { SpeakDrill, SpeakRecorder, type Spoken } from './EnglishDrills'
import { Feedback, notaColor, parseErros, parseFrases, type Erro, type Frase } from './EnglishTalk'
import { rememberSound } from './EnglishSound'

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const dm = (iso: string) => `${Number(iso.slice(8))} ${MESES[Number(iso.slice(5, 7)) - 1]}`
const fmt = (v: number | null) => (v === null ? '–' : String(v).replace('.', ','))

/* ---------------- Retrato do mês ---------------- */

/** Antes × agora: o mesmo tema, um mês depois. */
export function PortraitCompare({ now, before }: { now: Portrait; before?: Portrait }) {
  const rows = comparePortraits(now, before)
  return (
    <div className="en-rise overflow-hidden rounded-2xl border border-line">
      <div className="flex items-center gap-3 px-4 py-3 text-white" style={{ background: 'linear-gradient(110deg, #1c8fd6, #6a4dff)' }}>
        <PortraitArt size={38} />
        <div className="min-w-0 flex-1 font-display text-[16px] font-extrabold">{before ? 'Você × você' : 'Seu 1º retrato'}</div>
        {before && <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11.5px] font-bold">{dm(before.d)} → {dm(now.d)}</span>}
      </div>
      <div className="divide-y divide-line bg-white">
        <div className="grid grid-cols-[1fr_64px_64px_28px] items-center gap-2 px-4 py-1.5 text-[10.5px] font-extrabold tracking-wider text-muted uppercase">
          <span />
          <span className="text-right">{before ? 'Antes' : ''}</span>
          <span className="text-right">Agora</span>
          <span />
        </div>
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[1fr_64px_64px_28px] items-center gap-2 px-4 py-2.5">
            <span className="text-[13.5px] font-semibold text-slate-700">{r.label}</span>
            <span className="text-right font-display text-[15px] font-bold text-muted tabular-nums">{before ? fmt(r.before) : ''}</span>
            <span className="text-right font-display text-[17px] font-extrabold tabular-nums">{fmt(r.now)}</span>
            <span className="grid place-items-center">
              {r.better !== null && (
                <span className={`grid h-6 w-6 place-items-center rounded-full ${r.better ? 'bg-[#eafaf3] text-[#0f8a63]' : 'bg-rose-50 text-rose-600'}`}>
                  {(r.now ?? 0) > (r.before ?? 0) ? <ArrowUp size={14} strokeWidth={3} /> : <ArrowDown size={14} strokeWidth={3} />}
                </span>
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Linha do tempo dos retratos (palavras por minuto ou palavras diferentes). */
function PortraitTimeline({ list }: { list: Portrait[] }) {
  const shown = list.slice(0, 6).reverse()
  const max = Math.max(1, ...shown.map((p) => p.unique))
  return (
    <div className="flex items-end gap-2">
      {shown.map((p, i) => (
        <div key={p.d} className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <span className="text-[11px] font-extrabold text-ink tabular-nums">{p.unique}</span>
          <div className="w-full rounded-t-[4px]" style={{ height: 10 + (p.unique / max) * 54, background: i === shown.length - 1 ? 'linear-gradient(180deg,#7fd3ff,#1c8fd6)' : '#dbe9f5' }} />
          <span className="text-[10.5px] font-bold text-muted">{dm(p.d)}</span>
        </div>
      ))}
    </div>
  )
}

/** Mesmo tema todo mês: fala 1 minuto sobre você e compara com o mês passado. */
export function PortraitDrill({ level, onClose }: { level: number; onClose: () => void }) {
  const list = usePortraits()
  const today = toISODate(new Date())
  const [made, setMade] = useState<Portrait | null>(null)
  const [force, setForce] = useState(false)
  if (list === undefined) return <Spinner color={EN_COLOR} />
  const wait = portraitIn(list, today)
  const before = list.find((p) => p.d !== (made?.d ?? today))

  if (wait > 0 && !made && !force)
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-2xl bg-[#eef7ff] p-4">
          <Capybara pose="acenando" size={64} />
          <div className="min-w-0 flex-1">
            <div className="font-display text-[17px] font-extrabold">
              Próximo em {wait} {wait === 1 ? 'dia' : 'dias'}
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white">
              <div className="h-full rounded-full bg-[#1c8fd6]" style={{ width: `${Math.round(((28 - wait) / 28) * 100)}%` }} />
            </div>
          </div>
        </div>
        <PortraitCompare now={list[0]} before={list[1]} />
        {list.length > 1 && (
          <div className="rounded-2xl border border-line p-4">
            <div className="mb-2 text-[11px] font-extrabold tracking-wider text-muted uppercase">Palavras diferentes</div>
            <PortraitTimeline list={list} />
          </div>
        )}
        {list[0].text && (
          <div className="rounded-2xl bg-[#f6f7fa] p-4">
            <div className="mb-1.5 flex items-center gap-2">
              <span className="text-[11px] font-extrabold tracking-wider text-muted uppercase">{dm(list[0].d)}</span>
              <span className="ml-auto">
                <ListenButton text={list[0].text} small />
              </span>
            </div>
            <p className="text-[14px] leading-relaxed text-slate-600">{list[0].text}</p>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {list[0].d === today && (
            <Btn variant="muted" onClick={() => setForce(true)}>
              <RotateCcw size={15} /> Refazer
            </Btn>
          )}
          <Btn variant="muted" onClick={onClose}>
            Fechar
          </Btn>
        </div>
      </div>
    )

  return (
    <div className="space-y-4">
      {made && <PortraitCompare now={made} before={before} />}
      <SpeakDrill
        level={level}
        theme={PORTRAIT_THEME}
        kind="retrato"
        onGraded={(s, f) => {
          const p = makePortrait({ text: s.text, seconds: s.seconds, stuck: s.stuck, typed: s.typed, errs: f.erros.length, level: f.nivel }, today)
          void savePortrait(p)
          setMade(p)
          if (f.nivel) void saveEnglishLevel(pullLevel(level, f.nivel))
        }}
        onDone={onClose}
      />
    </div>
  )
}

/* ---------------- Explique seu código em inglês ---------------- */

interface CodeFb {
  nota: number | null
  tecnica: number | null
  tecnico: string
  comentario: string
  corrigido: string
  erros: Erro[]
  frases: Frase[]
  misheard: Misheard[]
}
const num10 = (x: unknown) => {
  const n = Number(x)
  return Number.isFinite(n) ? Math.max(0, Math.min(10, Math.round(n * 10) / 10)) : null
}

/** Escolhe um código que você resolveu e explica em inglês, como numa entrevista. */
export function CodeExplainDrill({ level, initialId, onClose }: { level: number; initialId?: string; onClose: () => void }) {
  const tasks = useSolvedTasks()
  const navigate = useNavigate()
  const [pick, setPick] = useState<SolvedTask | null>(null)
  const [spoken, setSpoken] = useState<Spoken | null>(null)
  const [fb, setFb] = useState<CodeFb | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [take, setTake] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const auto = useRef(false)

  useEffect(() => {
    if (auto.current || !tasks || !initialId) return
    auto.current = true
    const t = tasks.find((x) => x.id === initialId)
    if (t) setPick(t)
  }, [tasks, initialId])

  const choose = (t: SolvedTask | null) => {
    setPick(t)
    setSpoken(null)
    setFb(null)
    setError('')
    setTake((x) => x + 1)
  }

  const grade = async (t: SolvedTask, s: Spoken) => {
    setBusy(true)
    setError('')
    try {
      const ai = await needAI()
      const o = await ai.json<Record<string, unknown>>(explainCodePrompt(t, s.text, level, s.seconds, s.typed), { fresh: true })
      const f: CodeFb = { nota: num10(o?.nota), tecnica: num10(o?.tecnica), tecnico: String(o?.tecnico ?? '').trim(), comentario: String(o?.comentario ?? '').trim(), corrigido: String(o?.corrigido ?? '').trim(), erros: parseErros(o?.erros), frases: parseFrases(o?.frases), misheard: s.typed ? [] : parseMisheard(o?.ouvido) }
      if (!f.corrigido && f.nota === null) throw new Error('vazio')
      setFb(f)
      void logEnglish('codigo', { seconds: s.seconds, items: 1, words: countWords(s.text), speakSeconds: s.typed ? 0 : s.seconds, stuck: s.stuck })
      void noteErrors(f.erros, f.misheard)
      void noteWords(s.text)
      void markDoor('codigo', ((f.nota ?? 5) + (f.tecnica ?? 5)) / 20)
      for (const p of f.frases) {
        rememberSound(p.en, p.say)
        void addPhrase({ pt: p.pt, en: p.en, say: p.say, source: 'codigo' })
      }
      const heard = cefrIndex(String(o?.nivel ?? ''))
      if (heard) void saveEnglishLevel(pullLevel(level, heard))
      playSfx('big')
      window.setTimeout(() => {
        const [x, y] = centerOf(box.current)
        confetti(x, y, 60, ['#0e8f7a', '#ffd34d', '#ffffff', '#6a3fd6'])
      }, 150)
    } catch (e) {
      setError(aiMsg(e, 'A Mendi não conseguiu corrigir agora.'))
    } finally {
      setBusy(false)
    }
  }

  if (tasks === undefined) return <Spinner color={EN_COLOR} />
  if (!tasks.length)
    return (
      <div className="flex flex-col items-center py-6 text-center">
        <Capybara pose="pensando" size={96} />
        <p className="mt-2 text-sm font-semibold text-muted">Resolva um desafio no Código ou no Banco primeiro.</p>
        <EnBtn className="mt-4" onClick={() => navigate('/questoes?aba=codigo')}>
          <Code2 size={17} className="act-ic act-wiggle" /> Ir para o Código
        </EnBtn>
      </div>
    )

  if (!pick)
    return (
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {tasks.map((t) => (
          <button key={t.id} onClick={() => (playSfx('whoosh'), choose(t))} className="cl-door en-hov flex items-center gap-3 rounded-2xl border-2 border-line bg-white p-3 text-left hover:border-[#7fdcc6]">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white ${t.kind === 'sql' ? 'bg-gradient-to-br from-[#6fb3ff] to-[#2f6fd6]' : 'bg-gradient-to-br from-[#5ee0c0] to-[#0e8f7a]'}`}>{t.kind === 'sql' ? <Database size={19} /> : <Code2 size={19} />}</span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-[14px] leading-tight font-bold">{t.title}</span>
              <span className="mt-0.5 block text-[11.5px] font-bold text-muted">{t.lang}</span>
            </span>
          </button>
        ))}
      </div>
    )

  const code = (
    <div className="overflow-hidden rounded-2xl bg-[#14202b]">
      <div className="flex items-center gap-2 border-b border-white/5 px-4 py-2">
        <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-white">{pick.title}</span>
        <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-bold text-[#7ef0b5]">{pick.lang}</span>
        {!spoken && (
          <button onClick={() => choose(null)} className="grid h-7 w-7 place-items-center rounded-lg text-[#8a93a8] hover:bg-white/10 hover:text-white" aria-label="Outro código" title="Outro código">
            <Shuffle size={14} />
          </button>
        )}
      </div>
      <pre className="thin-scroll max-h-[220px] overflow-auto p-4 font-mono text-[12.5px] leading-relaxed text-[#d6e2ee]">{pick.code}</pre>
    </div>
  )

  return (
    <div ref={box} className="space-y-4">
      {code}
      {!spoken ? (
        <SpeakRecorder key={take} theme="Explain your code: what it does, how and why." seconds={CODE_SECONDS} onDone={(s) => (setSpoken(s), countWords(s.text) >= 5 ? void grade(pick, s) : undefined)} />
      ) : busy ? (
        <div className="flex flex-col items-center py-5">
          <Capybara pose="pensando" size={86} />
          <Spinner color={EN_COLOR} />
        </div>
      ) : fb ? (
        <div>
          <Feedback nota={fb.nota} ringLabel="inglês" comentario={fb.comentario} corrigido={fb.corrigido} erros={fb.erros} frases={fb.frases} misheard={fb.misheard}>
            {fb.tecnica !== null && (
              <div className="flex items-center gap-3 rounded-2xl bg-[#e9f8f5] p-3">
                <Ring value={fb.tecnica / 10} size={58} stroke={6} color={notaColor(fb.tecnica)}>
                  <span className="font-display text-[17px] font-extrabold tabular-nums">{fmt(fb.tecnica)}</span>
                </Ring>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-extrabold tracking-wider text-[#0e8f7a] uppercase">Técnica</div>
                  {fb.tecnico && <p className="text-[14px] font-semibold text-slate-700">{fb.tecnico}</p>}
                </div>
              </div>
            )}
          </Feedback>
          <div className="mt-5 flex flex-wrap gap-2">
            <EnBtn big onClick={() => choose(null)}>
              <Shuffle size={18} className="act-ic act-spin" /> Outro código
            </EnBtn>
            <Btn variant="muted" onClick={() => choose(pick)}>
              <RotateCcw size={15} /> Explicar de novo
            </Btn>
            <Btn variant="muted" onClick={onClose}>
              Fechar
            </Btn>
          </div>
        </div>
      ) : (
        <div className="py-3 text-center">
          <p className="mb-3 text-sm font-semibold text-rose-700">{error || 'Quase nada foi captado.'}</p>
          <div className="flex flex-wrap justify-center gap-2">
            {error && (
              <EnBtn onClick={() => void grade(pick, spoken)}>
                <RotateCcw size={16} className="act-ic act-spin" /> Tentar de novo
              </EnBtn>
            )}
            <Btn variant="muted" onClick={() => choose(pick)}>
              Falar de novo
            </Btn>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------------- Palavras que você já usa ---------------- */

/** Quantas palavras você já usou falando, as que mais usa e as que repete demais. */
export function WordsCard() {
  const map = useWords()
  const [open, setOpen] = useState<string | null>(null)
  if (map === undefined) return null
  const size = vocabSize(map)
  const top = topWords(map, 10)
  const over = overused(map).slice(0, 4)
  const maxTop = Math.max(1, ...top.map(([, n]) => n))
  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-3">
        <WordsArt />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg font-bold">Suas palavras</h3>
        </div>
        <div className="text-right">
          <div className="font-display text-3xl leading-none font-extrabold text-[#6a3fd6] tabular-nums">{size}</div>
          <div className="text-[11px] font-bold text-muted">já usou</div>
        </div>
      </div>
      {!size ? (
        <p className="text-sm text-muted">Fale num treino e elas aparecem aqui.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {top.map(([w, n]) => (
              <span key={w} className="rounded-full px-2.5 py-1 text-[12.5px] font-bold text-[#4a2aa8]" style={{ background: `rgba(106,63,214,${0.08 + (n / maxTop) * 0.2})` }}>
                {w} <span className="text-[11px] text-[#6a3fd6]/70 tabular-nums">{n}</span>
              </span>
            ))}
          </div>
          {over.length > 0 && (
            <div className="mt-4">
              <div className="mb-2 text-[11px] font-extrabold tracking-wider text-[#e8930b] uppercase">Troque às vezes</div>
              <div className="space-y-1.5">
                {over.map(({ up, n }) => (
                  <div key={up.w}>
                    <button onClick={() => setOpen(open === up.w ? null : up.w)} aria-expanded={open === up.w} className="flex w-full items-center gap-2 rounded-xl bg-[#fff7e6] px-3 py-2 text-left transition hover:bg-[#ffefcc]">
                      <b className="text-[14px] text-[#8a4b06]">{up.w}</b>
                      <span className="text-[11.5px] font-bold text-[#b45309] tabular-nums">{n}x</span>
                      <ArrowRight size={14} className={`ml-auto text-[#e8930b] transition ${open === up.w ? 'rotate-90' : ''}`} />
                    </button>
                    {open === up.w && (
                      <div className="en-rise flex flex-wrap gap-1.5 px-1 pt-1.5">
                        {up.alt.map((a) => (
                          <span key={a} className="inline-flex items-center gap-1 rounded-full border border-line bg-white py-0.5 pr-1 pl-2.5 text-[13px] font-semibold">
                            {a}
                            {/[a-z]/i.test(a) && !a.includes('nome') && <ListenButton text={a} small className="!h-6 !w-6" />}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </Card>
  )
}

/** Desenho do cartão de palavras: balão com "abc" e contador. */
function WordsArt() {
  return (
    <svg viewBox="0 0 80 80" width={44} height={44} aria-hidden className="shrink-0">
      <defs>
        <linearGradient id="wa-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c7a8ff" />
          <stop offset="1" stopColor="#6a3fd6" />
        </linearGradient>
      </defs>
      <rect x="4" y="8" width="72" height="68" rx="20" fill="#4a28a0" />
      <rect x="4" y="4" width="72" height="68" rx="20" fill="url(#wa-g)" />
      <ellipse cx="26" cy="16" rx="16" ry="6" fill="#fff" opacity=".22" />
      <path d="M16 22h40a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6H32l-9 8v-8h-7a6 6 0 0 1-6-6V28a6 6 0 0 1 6-6z" fill="#fff" />
      <text x="36" y="43" textAnchor="middle" fill="#6a3fd6" fontFamily="Sora, sans-serif" fontWeight="800" fontSize="15">
        abc
      </text>
      <circle cx="61" cy="20" r="10" fill="#ffd34d" />
      <path d="M57 20h8M61 16v8" stroke="#7a4a00" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}
