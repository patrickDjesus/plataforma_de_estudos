import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight, AudioLines, Check, Layers3, LineChart, Mic, Plus, Repeat2, Search, Trash2, X, Zap } from 'lucide-react'
import type { EnLog, EnPhrase } from '../db/types'
import { deletePhrase, duePhrases, logEnglish, saveEnglishLevel, useEnLogs, useEnglishState, useEnglishSubject, usePhrases } from '../db/english'
import { useActivityClock } from '../db/activity'
import { addDays, daysUntil, toISODate } from '../lib/dates'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { CEFR, CEFR_NAME, MAX_ROUNDS, OUTSIDE, ROUND_PHRASES, ROUND_TRANSLATIONS, cefrOf, daySeed, englishDone, hoursTo, monthsAtPace, nextLevel, pullLevel, speakTheme, type OutsideKind, type Verdict } from '../lib/english'
import { SceneBanner, englishScene } from '../components/Scenes'
import { Capybara } from '../components/Capybara'
import { Btn, Card, Tabs, inputCls } from '../components/ui'
import { CEFR_GRAD, EN_COLOR, EnBtn, LevelBadge, LevelBar, ListenButton } from '../components/EnglishKit'
import { FlashArt, OutsideArt, PhrasesArt, SpeakArt, TrainArt } from '../components/EnglishArt'
import { HowItSounds } from '../components/EnglishSound'
import { BridgeCard, PhraseDrill, SpeakDrill, TranslateDrill, fetchTranslations } from '../components/EnglishDrills'
import { EnglishPlacement } from '../components/EnglishPlacement'

type EnTab = 'hoje' | 'falar' | 'frases' | 'progresso'
const TABS: EnTab[] = ['hoje', 'falar', 'frases', 'progresso']
type Mode = null | { kind: 'treino'; round: number } | { kind: 'nivel' } | { kind: 'frases'; list: EnPhrase[] }

const STAGE = {
  frases: { label: 'Frases para lembrar', Art: PhrasesArt },
  traducao: { label: 'Tradução relâmpago', Art: FlashArt },
  fala: { label: 'Fala de 1 minuto', Art: SpeakArt },
} as const

/** Inglês: treino de produção (pensar em português e dizer em inglês), fala, banco de frases e progresso. */
export function EnglishPage() {
  const state = useEnglishState()
  const enSub = useEnglishSubject()
  useActivityClock('ingles', enSub)
  const [params, setParams] = useSearchParams()
  const aba = params.get('aba') as EnTab | null
  const [tab, setTab] = useState<EnTab>(aba && TABS.includes(aba) ? aba : 'hoje')
  useEffect(() => {
    if (aba && TABS.includes(aba)) setTab(aba)
  }, [aba])
  const [mode, setMode] = useState<Mode>(null)
  const logs = useEnLogs()
  const phrases = usePhrases()
  const today = toISODate(new Date())
  const level = state?.level ?? 2
  const go = (t: EnTab) => {
    setTab(t)
    setParams(t === 'hoje' ? {} : { aba: t }, { replace: true })
  }

  const banner = (
    <SceneBanner title="Inglês" from="#7c4dff" to="#e66fb5" pose="acenando" scene={englishScene}>
      {state && (
        <span className="mt-3 inline-flex w-fit items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-sm font-bold backdrop-blur-sm">
          {cefrOf(state.level)} · {CEFR_NAME[cefrOf(state.level)]}
        </span>
      )}
    </SceneBanner>
  )

  if (state === undefined) return banner

  if (mode?.kind === 'nivel')
    return (
      <div>
        {banner}
        <EnglishPlacement onCancel={() => setMode(null)} onDone={() => setMode(null)} />
      </div>
    )
  if (mode?.kind === 'treino')
    return (
      <div>
        {banner}
        <Trainer key={mode.round} level={level} round={mode.round} onClose={() => setMode(null)} onMore={() => setMode({ kind: 'treino', round: mode.round + 1 })} />
      </div>
    )
  if (mode?.kind === 'frases')
    return (
      <div>
        {banner}
        <Card className="mx-auto max-w-3xl p-5 sm:p-7">
          <FocusHead title="Frases para lembrar" onClose={() => setMode(null)} />
          <PhraseDrill phrases={mode.list} onDone={() => setMode(null)} />
        </Card>
      </div>
    )

  const due = phrases.filter((p) => p.due <= today).length
  return (
    <div>
      {banner}
      <div className="mb-5">
        <Tabs
          value={tab}
          onChange={go}
          items={[
            { id: 'hoje', label: 'Hoje', icon: <Zap size={16} /> },
            { id: 'falar', label: 'Falar', icon: <Mic size={16} /> },
            { id: 'frases', label: due ? `Frases (${due})` : 'Frases', icon: <Layers3 size={16} /> },
            { id: 'progresso', label: 'Progresso', icon: <LineChart size={16} /> },
          ]}
        />
      </div>
      {tab === 'hoje' && (state ? <TodayTab level={level} logs={logs} due={due} onStart={(round) => setMode({ kind: 'treino', round })} onPhrases={() => go('frases')} /> : <PlacementCta onStart={() => setMode({ kind: 'nivel' })} onSkip={() => void saveEnglishLevel(2)} />)}
      {tab === 'falar' && <SpeakTab level={level} />}
      {tab === 'frases' && <PhrasesTab phrases={phrases} onReview={(list) => setMode({ kind: 'frases', list })} />}
      {tab === 'progresso' && <ProgressTab level={level} placed={!!state?.placedAt} logs={logs} onPlace={() => setMode({ kind: 'nivel' })} />}
    </div>
  )
}

function FocusHead({ title, onClose, children }: { title: string; onClose: () => void; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex items-center gap-2">
      <h2 className="font-display text-lg font-bold">{title}</h2>
      {children}
      <button onClick={onClose} className="ml-auto grid h-9 w-9 place-items-center rounded-xl text-muted hover:bg-[#f1f3f8] hover:text-ink" aria-label="Sair">
        <X size={18} />
      </button>
    </div>
  )
}

/* ---------------- Nivelamento (primeira vez) ---------------- */

function PlacementCta({ onStart, onSkip }: { onStart: () => void; onSkip: () => void }) {
  return (
    <Card className="mx-auto max-w-2xl p-6 sm:p-8">
      <div className="flex flex-col items-center text-center">
        <Capybara pose="acenando" size={120} />
        <h2 className="mt-2 font-display text-2xl font-extrabold">Qual é o seu nível?</h2>
        <div className="mt-4 flex items-center gap-2">
          {CEFR.slice(0, 5).map((c) => (
            <LevelBadge key={c} cefr={c} size={44} />
          ))}
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <EnBtn big onClick={onStart}>
            Descobrir (8 min) <ArrowRight size={18} className="act-ic act-go" />
          </EnBtn>
          <Btn variant="muted" onClick={onSkip}>
            Pular
          </Btn>
        </div>
      </div>
    </Card>
  )
}

/* ---------------- Hoje ---------------- */

const sumBy = (ls: EnLog[], kinds: string[], k: keyof EnLog) => ls.filter((l) => kinds.includes(l.kind)).reduce((s, l) => s + (Number(l[k]) || 0), 0)
const PRACTICE = ['traducao', 'frases', 'fala', 'ponte', 'nivel']

function TodayTab({ level, logs, due, onStart, onPhrases }: { level: number; logs: EnLog[]; due: number; onStart: (round: number) => void; onPhrases: () => void }) {
  const today = toISODate(new Date())
  const todays = logs.filter((l) => l.date === today)
  const rounds = sumBy(todays, ['treino'], 'items')
  const done = englishDone(todays)
  const theme = speakTheme(level, daySeed(today) + rounds)
  const mins = Math.round(sumBy(todays, PRACTICE, 'seconds') / 60)
  const phrasesToday = sumBy(todays, ['traducao', 'frases'], 'items')
  const stuck = sumBy(todays, PRACTICE, 'stuck')
  const rows = [
    { k: 'frases' as const, right: `${Math.min(due, ROUND_PHRASES)}` },
    { k: 'traducao' as const, right: `${ROUND_TRANSLATIONS}` },
    { k: 'fala' as const, right: '1 min', sub: theme },
  ].filter((r) => r.k !== 'frases' || due > 0)

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
      <TrainHero rounds={rounds} rows={rows} done={done} onStart={() => onStart(rounds + 1)} />

      <div className="space-y-5">
        <Card className="p-5">
          <div className="flex items-center gap-4">
            <LevelBadge level={level} size={60} />
            <div className="min-w-0 flex-1">
              <div className="font-display text-lg font-bold">{CEFR_NAME[cefrOf(level)]}</div>
              <LevelBar level={level} />
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[
              { v: mins, l: 'min hoje' },
              { v: phrasesToday, l: 'frases' },
              { v: stuck, l: 'travadas' },
            ].map((x) => (
              <div key={x.l} className="rounded-2xl bg-[#f6f3ff] py-2">
                <div className="font-display text-lg font-extrabold text-[#6a3fd6] tabular-nums">{x.v}</div>
                <div className="text-[11px] font-bold text-muted">{x.l}</div>
              </div>
            ))}
          </div>
          {due > 0 && (
            <button onClick={onPhrases} className="en-hov mt-3 flex w-full items-center gap-3 rounded-2xl border border-line px-3 py-2 text-left transition hover:-translate-y-0.5 hover:border-[#f3c98a] hover:shadow-[0_10px_20px_-14px_#e8930b]">
              <PhrasesArt size={36} />
              <span className="flex-1 text-sm font-bold">{due} {due === 1 ? 'frase para revisar' : 'frases para revisar'}</span>
              <ArrowRight size={16} className="text-[#e8930b]" />
            </button>
          )}
        </Card>
        <BridgeCard level={level} compact />
      </div>
    </div>
  )
}

/** Cartão do treino de hoje: ilustrado com a Mendi, igual às portas das Questões. */
function TrainHero({ rounds, rows, done, onStart }: { rounds: number; rows: { k: keyof typeof STAGE; right: string; sub?: string }[]; done: boolean; onStart: () => void }) {
  const full = rounds >= MAX_ROUNDS
  const cta = full ? '30 min feitos' : rounds ? '+10 min' : 'Começar'
  return (
    <button
      onClick={() => {
        if (full) return
        playSfx('whoosh')
        onStart()
      }}
      onMouseEnter={() => !full && playSfx('blip')}
      aria-disabled={full}
      className={`en-hero group relative block w-full overflow-hidden rounded-[26px] p-5 text-left text-white shadow-[0_18px_34px_-20px_rgba(45,20,120,0.7)] ring-1 ring-black/5 outline-none focus-visible:ring-4 focus-visible:ring-[#6a3fd6]/40 sm:p-6 ${full ? 'cursor-default' : ''}`}
      style={{ background: 'linear-gradient(135deg, #3e63f2 0%, #6a4dff 52%, #9b5cf0 100%)' }}
    >
      <svg viewBox="0 0 260 300" preserveAspectRatio="xMaxYMax meet" className="essential-motion pointer-events-none absolute right-0 bottom-0 hidden h-full w-[44%] sm:block" aria-hidden>
        <circle cx="168" cy="196" r="92" fill="#fff" opacity=".08" />
        <circle cx="236" cy="40" r="46" fill="#fff" opacity=".06" />
        {[
          [36, 120, 4, 0],
          [232, 120, 3, 0.7],
          [120, 30, 3.5, 1.2],
          [22, 236, 3, 1.6],
        ].map(([x, y, r, d]) => (
          <path key={`${x}-${y}`} className="rk-twinkle" style={{ animationDelay: `${d}s` }} d={`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r}Z`} fill="#ffe27a" />
        ))}
        <g fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round">
          <path className="en-wave" d="M78 150 a30 30 0 0 0 0 40" />
          <path className="en-wave" style={{ animationDelay: '.3s' }} d="M64 140 a46 46 0 0 0 0 60" opacity=".6" />
        </g>
        <g className="en-float">
          <rect x="14" y="56" width="74" height="34" rx="12" fill="#fff" />
          <path d="M30 90 l-4 10 12 -10Z" fill="#fff" />
          <text x="51" y="79" textAnchor="middle" fontFamily="Sora, sans-serif" fontSize="17" fontWeight="800" fill="#6a4dff">
            Hey!
          </text>
        </g>
        <g className="en-float" style={{ animationDelay: '-1.4s' }}>
          <rect x="128" y="10" width="112" height="34" rx="12" fill="#ffd34d" />
          <path d="M210 44 l6 10 4 -10Z" fill="#ffd34d" />
          <text x="184" y="33" textAnchor="middle" fontFamily="Sora, sans-serif" fontSize="15" fontWeight="800" fill="#5a2a00">
            What&apos;s up?
          </text>
        </g>
        <ellipse cx="172" cy="292" rx="58" ry="7" fill="#000" opacity=".14" />
        <g transform="translate(96 126)">
          <g className="en-capi">
            <Capybara pose="focado" size={160} />
          </g>
        </g>
      </svg>
      <span className="qm-shine pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent" />

      <div className="relative z-10 sm:max-w-[58%]">
        <div className="flex items-center gap-3">
          <span className="rounded-[18px] bg-white/15 p-1">
            <TrainArt size={46} live />
          </span>
          <div className="min-w-0 flex-1">
            <div className="font-display text-[23px] leading-none font-extrabold drop-shadow-[0_2px_4px_rgba(0,0,0,.18)] sm:text-[26px]">Treino de hoje</div>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold">10 min</span>
              <span className="flex items-center gap-1" aria-label={`${rounds} de ${MAX_ROUNDS}`}>
                {Array.from({ length: MAX_ROUNDS }, (_, i) => (
                  <span key={i} className="h-2 w-5 rounded-full" style={{ background: i < rounds ? '#7ef0b5' : 'rgba(255,255,255,.28)' }} />
                ))}
              </span>
            </div>
          </div>
          <span className="sm:hidden">
            <Capybara pose="focado" size={62} />
          </span>
        </div>
        <div className="mt-4 space-y-2">
          {rows.map((r) => {
            const { Art, label } = STAGE[r.k]
            return (
              <div key={r.k} className="flex items-center gap-3 rounded-2xl bg-white/[.13] px-2.5 py-2 ring-1 ring-white/15 backdrop-blur-[2px]">
                <Art size={38} />
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] leading-tight font-bold">{label}</div>
                  {r.sub && <div className="truncate text-[11.5px] font-semibold text-white/75">{r.sub}</div>}
                </div>
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold tabular-nums">{r.right}</span>
              </div>
            )
          })}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <span className={`inline-flex items-center gap-1.5 rounded-2xl bg-white px-6 py-2.5 text-[13px] font-extrabold tracking-wide uppercase shadow-[0_8px_16px_-8px_rgba(0,0,0,.4)] transition ${full ? 'text-[#0f8a63]' : 'text-[#5b3fd6] group-hover:-translate-y-0.5'}`}>
            {full ? <Check size={15} strokeWidth={3} /> : rounds ? <Plus size={15} strokeWidth={3} /> : null}
            {cta} {!full && '▸'}
          </span>
          {rounds > 0 && !full && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#7ef0b5] px-2.5 py-1 text-[11px] font-extrabold text-[#0b5c43]">
              <Check size={12} strokeWidth={3.4} /> Feito
            </span>
          )}
          {done && rounds === 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#7ef0b5] px-2.5 py-1 text-[11px] font-extrabold text-[#0b5c43]">
              <Check size={12} strokeWidth={3.4} /> Obrigatório feito
            </span>
          )}
        </div>
      </div>
    </button>
  )
}

/* ---------------- Treino (rodada de 10 min) ---------------- */

function Trainer({ level, round, onClose, onMore }: { level: number; round: number; onClose: () => void; onMore: () => void }) {
  const [stage, setStage] = useState<'carregando' | 'frases' | 'traducao' | 'fala' | 'fim'>('carregando')
  const [list, setList] = useState<EnPhrase[]>([])
  const [lvl, setLvl] = useState(level)
  const today = toISODate(new Date())
  const [seed, setSeed] = useState(daySeed(today) + round - 1)
  const [batch] = useState(() => {
    const p = fetchTranslations(level, ROUND_TRANSLATIONS)
    p.catch(() => undefined)
    return p
  })
  const sum = useRef({ seconds: 0, ok: 0, total: 0, stuck: 0 })
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    void duePhrases(ROUND_PHRASES).then((ps) => {
      setList(ps)
      setStage(ps.length ? 'frases' : 'traducao')
    })
  }, [])

  const add = (r: { verdicts: Verdict[]; seconds: number }) => {
    sum.current.seconds += r.seconds
    sum.current.total += r.verdicts.length
    sum.current.ok += r.verdicts.filter((v) => v === 'ok').length
    sum.current.stuck += r.verdicts.filter((v) => v === 'travou').length
  }
  const finish = async (heard: number | null, seconds: number) => {
    sum.current.seconds += seconds
    const nl = pullLevel(lvl, heard)
    setLvl(nl)
    await saveEnglishLevel(nl)
    await logEnglish('treino', { items: 1, seconds: sum.current.seconds })
    setStage('fim')
    playSfx('big')
    window.setTimeout(() => {
      const [x, y] = centerOf(box.current)
      confetti(x, y, 90, ['#6a3fd6', '#ffd34d', '#ffffff', '#e66fb5'])
    }, 150)
  }

  const order = (['frases', 'traducao', 'fala'] as const).filter((k) => k !== 'frases' || list.length > 0)
  const cur = stage === 'fim' ? order.length : order.indexOf(stage as (typeof order)[number])
  return (
    <Card className="mx-auto max-w-3xl p-5 sm:p-7">
      <div ref={box}>
        {stage !== 'fim' && (
          <FocusHead title={round > 1 ? `Treino · ${round}ª rodada` : 'Treino de hoje'} onClose={onClose}>
            <span className="ml-2 flex items-center gap-1.5">
              {order.map((k, i) => {
                const { Art, label } = STAGE[k]
                return (
                  <span key={k} title={label} className={`relative transition ${i === cur ? 'scale-110' : i > cur ? 'opacity-35 grayscale' : ''}`}>
                    <Art size={30} live={i === cur} />
                    {i < cur && (
                      <span className="absolute -right-1 -bottom-1 grid h-4 w-4 place-items-center rounded-full bg-[#22b573] text-white ring-2 ring-white">
                        <Check size={10} strokeWidth={3.6} />
                      </span>
                    )}
                  </span>
                )
              })}
            </span>
          </FocusHead>
        )}
        {stage === 'carregando' && <div className="h-40" />}
        {stage === 'frases' && (
          <PhraseDrill
            phrases={list}
            onDone={(r) => {
              add(r)
              setStage('traducao')
            }}
          />
        )}
        {stage === 'traducao' && (
          <TranslateDrill
            level={lvl}
            batch={batch}
            onDone={(r) => {
              add(r)
              const nl = nextLevel(lvl, r.verdicts)
              setLvl(nl)
              void saveEnglishLevel(nl)
              setStage('fala')
            }}
          />
        )}
        {stage === 'fala' && <SpeakDrill key={seed} level={lvl} theme={speakTheme(lvl, seed)} onShuffle={() => setSeed((s) => s + 7)} onDone={(r) => void finish(r.heard, r.seconds)} />}
        {stage === 'fim' && (
          <div className="rk-pop-in flex flex-col items-center py-2 text-center">
            <Capybara pose="comemorando" size={110} />
            <h2 className="mt-1 font-display text-2xl font-extrabold">Treino feito!</h2>
            <div className="mt-4 grid w-full max-w-md grid-cols-3 gap-2">
              {[
                { v: `${Math.max(1, Math.round(sum.current.seconds / 60))}`, l: 'minutos' },
                { v: `${sum.current.ok}/${sum.current.total}`, l: 'certas' },
                { v: `${sum.current.stuck}`, l: 'travadas' },
              ].map((x) => (
                <div key={x.l} className="rounded-2xl bg-[#f6f3ff] py-2.5">
                  <div className="font-display text-xl font-extrabold text-[#6a3fd6] tabular-nums">{x.v}</div>
                  <div className="text-[11px] font-bold text-muted">{x.l}</div>
                </div>
              ))}
            </div>
            <div className="mt-4 w-full max-w-md text-left">
              <LevelBar level={lvl} />
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {round < MAX_ROUNDS && (
                <EnBtn big onClick={onMore}>
                  <Plus size={18} strokeWidth={2.6} className="act-ic act-plus" /> Mais 10 min
                </EnBtn>
              )}
              {round < MAX_ROUNDS ? (
                <Btn variant="muted" onClick={onClose}>
                  Fechar
                </Btn>
              ) : (
                <EnBtn big onClick={onClose}>
                  <Check size={18} strokeWidth={3} className="act-ic act-wiggle" /> Fechar
                </EnBtn>
              )}
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}

/* ---------------- Falar ---------------- */

function SpeakTab({ level }: { level: number }) {
  const [seed, setSeed] = useState(() => daySeed(toISODate(new Date())) + 11)
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      <Card className="p-5 sm:p-6">
        <div className="en-hov mb-4 flex items-center gap-3">
          <SpeakArt size={46} />
          <h2 className="font-display text-lg font-bold">Fala de 1 minuto</h2>
        </div>
        <SpeakDrill
          key={seed}
          level={level}
          theme={speakTheme(level, seed)}
          onShuffle={() => setSeed((s) => s + 7)}
          onDone={(r) => {
            void saveEnglishLevel(pullLevel(level, r.heard))
            setSeed((s) => s + 7)
          }}
        />
      </Card>
      <BridgeCard level={level} />
    </div>
  )
}

/* ---------------- Frases ---------------- */

function PhrasesTab({ phrases, onReview }: { phrases: EnPhrase[]; onReview: (list: EnPhrase[]) => void }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const today = toISODate(new Date())
  const due = phrases.filter((p) => p.due <= today).sort((a, b) => a.due.localeCompare(b.due))
  const shown = q.trim() ? phrases.filter((p) => `${p.en} ${p.pt}`.toLowerCase().includes(q.trim().toLowerCase())) : phrases
  if (!phrases.length)
    return (
      <Card className="mx-auto max-w-xl p-8">
        <div className="flex flex-col items-center text-center">
          <Capybara pose="estudando" size={110} />
          <p className="mt-2 text-sm text-muted">O que você não souber dizer vem parar aqui.</p>
        </div>
      </Card>
    )
  const when = (iso: string) => {
    const d = daysUntil(iso)
    return d <= 0 ? 'hoje' : d === 1 ? 'amanhã' : `em ${d} dias`
  }
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <EnBtn tone="ambar" disabled={!due.length} onClick={() => onReview(due.slice(0, 20))}>
          <Repeat2 size={17} className="act-ic act-spin" /> Revisar {due.length ? `(${Math.min(20, due.length)})` : ''}
        </EnBtn>
        <span className="text-sm font-bold text-muted">{phrases.length} frases</span>
        <label className="relative ml-auto w-full sm:w-64">
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" className={`${inputCls} pl-9`} />
        </label>
      </div>
      <Card className="divide-y divide-line p-0">
        {shown.map((p) => (
          <div key={p.id} className="group px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{p.en}</div>
                <div className="truncate text-xs text-muted">{p.pt}</div>
              </div>
              <span className={`shrink-0 text-[11px] font-bold ${p.due <= today ? 'text-[#6a3fd6]' : 'text-muted'}`}>{when(p.due)}</span>
              <button
                onClick={() => setOpen(open === p.id ? null : p.id)}
                aria-pressed={open === p.id}
                aria-label="Como se fala"
                title="Como se fala"
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-full transition hover:scale-110 ${open === p.id ? 'bg-[#0e8fa3] text-white' : 'bg-[#e9f8f7] text-[#0e8fa3]'}`}
              >
                <AudioLines size={15} />
              </button>
              <ListenButton text={p.en} small />
              <button onClick={() => void deletePhrase(p.id)} className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-slate-400 opacity-60 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100" aria-label="Apagar">
                <Trash2 size={14} />
              </button>
            </div>
            {open === p.id && <HowItSounds className="rk-pop-in mt-2.5 !bg-[#f3fbfb]" text={p.en} sound={p.say} phraseId={p.say ? undefined : p.id} />}
          </div>
        ))}
      </Card>
    </div>
  )
}

/* ---------------- Progresso ---------------- */

const APP_COLOR = EN_COLOR
const OUT_COLOR = '#e8930b'

function ProgressTab({ level, placed, logs, onPlace }: { level: number; placed: boolean; logs: EnLog[]; onPlace: () => void }) {
  const today = toISODate(new Date())
  const inRange = (from: string, to: string) => logs.filter((l) => l.date >= from && l.date <= to)
  const week = inRange(addDays(today, -6), today)
  const prev = inRange(addDays(today, -13), addDays(today, -7))
  const stats = (ls: EnLog[]) => {
    const secs = sumBy(ls, PRACTICE, 'seconds')
    const words = sumBy(ls, ['fala'], 'words')
    const speak = sumBy(ls, ['fala'], 'speakSeconds')
    return {
      mins: Math.round(secs / 60),
      phrases: sumBy(ls, ['traducao', 'frases'], 'items'),
      wpm: speak >= 20 ? Math.round((words / speak) * 60) : null,
      stuck: secs >= 60 ? Math.round((sumBy(ls, PRACTICE, 'stuck') / (secs / 60)) * 10) / 10 : null,
    }
  }
  const w = stats(week)
  const p = stats(prev)
  const appSecs = sumBy(logs, PRACTICE, 'seconds')
  const outSecs = sumBy(logs, ['fora'], 'seconds')
  const totalH = (appSecs + outSecs) / 3600
  const last14 = inRange(addDays(today, -13), today)
  // Ritmo: média dos últimos 14 dias (no começo, dos dias desde o primeiro registro, mínimo 7)
  const first = logs.reduce((m, l) => (l.date < m ? l.date : m), today)
  const span = Math.min(14, Math.max(7, -daysUntil(first) + 1))
  const recent = inRange(addDays(today, -(span - 1)), today)
  const perDay = (sumBy(recent, PRACTICE, 'seconds') + sumBy(recent, ['fora'], 'seconds')) / 3600 / span
  const toB2 = hoursTo(level, 4)
  const toC1 = hoursTo(level, 5)
  const c1Daily = Math.ceil((toC1 / 730) * 60)

  const tile = (label: string, v: number | null, pv: number | null, unit = '', lowerIsBetter = false) => {
    const diff = v !== null && pv !== null ? Math.round((v - pv) * 10) / 10 : null
    const good = diff !== null && diff !== 0 && (lowerIsBetter ? diff < 0 : diff > 0)
    return (
      <div className="rounded-2xl border border-line bg-white p-3.5">
        <div className="text-[11px] font-bold text-muted">{label}</div>
        <div className="mt-0.5 font-display text-2xl font-extrabold tabular-nums">
          {v === null ? '–' : String(v).replace('.', ',')}
          {v !== null && unit && <span className="ml-0.5 text-sm text-muted">{unit}</span>}
        </div>
        {diff !== null && diff !== 0 && (
          <div className={`text-[11px] font-bold ${good ? 'text-[#0f8a63]' : 'text-rose-600'}`}>
            {diff > 0 ? '+' : ''}
            {String(diff).replace('.', ',')} vs semana passada
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <LevelBadge level={level} size={72} />
            <div className="min-w-0 flex-1">
              <div className="font-display text-xl font-bold">{CEFR_NAME[cefrOf(level)]}</div>
              <LevelBar level={level} />
            </div>
          </div>
          <div className="mt-5 flex items-end justify-between gap-1">
            {CEFR.slice(0, 5).map((c, i) => {
              const reached = Math.floor(level) >= i + 1
              return (
                <div key={c} className="flex flex-1 flex-col items-center gap-1">
                  <div className="w-full rounded-t-lg" style={{ height: 14 + i * 12, background: reached ? `linear-gradient(180deg, ${CEFR_GRAD[c][0]}, ${CEFR_GRAD[c][1]})` : '#eef0f4' }} />
                  <span className={`text-[11px] font-bold ${reached ? 'text-ink' : 'text-muted'}`}>{c}</span>
                </div>
              )
            })}
          </div>
          <Btn variant="muted" className="mt-4" onClick={onPlace}>
            {placed ? 'Refazer nivelamento' : 'Fazer nivelamento'}
          </Btn>
        </Card>
        <Card className="p-5 sm:p-6">
          <div className="text-[11px] font-bold tracking-wider text-muted uppercase">Horas de inglês</div>
          <div className="font-display text-4xl font-extrabold tabular-nums">
            {totalH < 10 ? String(Math.round(totalH * 10) / 10).replace('.', ',') : Math.round(totalH)}
            <span className="ml-1 text-lg text-muted">h</span>
          </div>
          <div className="mt-4 space-y-3">
            {[
              { c: 'B2', left: toB2 },
              { c: 'C1', left: toC1 },
            ].map((x) => {
              const months = monthsAtPace(x.left, perDay)
              return (
                <div key={x.c} className="flex items-center gap-3">
                  <LevelBadge cefr={x.c as 'B2' | 'C1'} size={38} />
                  <div className="min-w-0 flex-1 text-sm">
                    {x.left === 0 ? (
                      <b className="text-[#0f8a63]">Chegou!</b>
                    ) : (
                      <>
                        <b className="tabular-nums">~{x.left} h</b> <span className="text-muted">{months && months <= 60 ? `· ~${months} ${months === 1 ? 'mês' : 'meses'} no seu ritmo` : ''}</span>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
          {toC1 > 0 && (
            <p className="mt-4 rounded-xl bg-[#f6f3ff] px-3 py-2 text-sm font-semibold text-[#6a3fd6]">
              C1 em 2 anos: ~{c1Daily} min por dia
            </p>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tile('Minutos (7 dias)', w.mins, p.mins)}
        {tile('Frases (7 dias)', w.phrases, p.phrases)}
        {tile('Palavras por minuto', w.wpm, p.wpm)}
        {tile('Travadas por minuto', w.stuck, p.stuck, '', true)}
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5 sm:p-6">
          <DaysChart logs={last14} today={today} />
        </Card>
        <OutsideCard logs={logs} />
      </div>
    </div>
  )
}

/** Minutos por dia (últimos 14): no app e fora. */
function DaysChart({ logs, today }: { logs: EnLog[]; today: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const days = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => {
        const d = addDays(today, i - 13)
        const ls = logs.filter((l) => l.date === d)
        return { d, app: Math.round(sumBy(ls, PRACTICE, 'seconds') / 60), out: Math.round(sumBy(ls, ['fora'], 'seconds') / 60) }
      }),
    [logs, today],
  )
  const max = Math.max(30, ...days.map((x) => x.app + x.out))
  const H = 140
  const WD = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
  const h = hover !== null ? days[hover] : null
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <h3 className="font-display font-bold">Minutos por dia</h3>
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: APP_COLOR }} /> No app
        </span>
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: OUT_COLOR }} /> Fora
        </span>
        <span className="ml-auto h-4 text-xs font-semibold text-slate-600 tabular-nums">{h ? `${h.d.slice(8)}/${h.d.slice(5, 7)}: ${h.app} min no app · ${h.out} min fora` : ''}</span>
      </div>
      <div className="relative" style={{ height: H + 20 }} onMouseLeave={() => setHover(null)}>
        {[0.5, 1].map((f) => (
          <div key={f} className="absolute inset-x-0 border-t border-dashed border-[#eceef3]" style={{ top: H - H * f }}>
            <span className="absolute -top-2 right-0 bg-white pl-1 text-[10px] text-muted tabular-nums">{Math.round(max * f)}</span>
          </div>
        ))}
        <div className="absolute inset-x-0 top-0 flex items-end gap-1.5 pr-7" style={{ height: H }}>
          {days.map((x, i) => {
            const ha = (x.app / max) * H
            const ho = (x.out / max) * H
            return (
              <button
                key={x.d}
                type="button"
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onClick={() => setHover(i)}
                className="flex h-full flex-1 flex-col items-stretch justify-end"
                aria-label={`${x.d}: ${x.app} min no app, ${x.out} min fora`}
              >
                {x.out > 0 && <span className="block rounded-t-[4px]" style={{ height: Math.max(3, ho), background: OUT_COLOR, opacity: hover === null || hover === i ? 1 : 0.45, marginBottom: x.app > 0 ? 2 : 0 }} />}
                {x.app > 0 && <span className={`block ${x.out > 0 ? '' : 'rounded-t-[4px]'}`} style={{ height: Math.max(3, ha), background: APP_COLOR, opacity: hover === null || hover === i ? 1 : 0.45 }} />}
                {x.app + x.out === 0 && <span className="block h-[2px] rounded-full bg-[#eceef3]" />}
              </button>
            )
          })}
        </div>
        <div className="absolute inset-x-0 bottom-0 flex gap-1.5 pr-7">
          {days.map((x) => (
            <span key={x.d} className={`flex-1 text-center text-[10px] font-bold ${x.d === today ? 'text-ink' : 'text-muted'}`}>
              {WD[new Date(x.d + 'T12:00:00').getDay()]}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Registrar inglês de fora do app (série, vídeo, podcast, jogo, conversa, leitura). */
function OutsideCard({ logs }: { logs: EnLog[] }) {
  const [kind, setKind] = useState<OutsideKind>('serie')
  const [mins, setMins] = useState(30)
  const [ok, setOk] = useState(false)
  const btn = useRef<HTMLSpanElement>(null)
  const today = toISODate(new Date())
  const weekOut = Math.round(sumBy(logs.filter((l) => l.date >= addDays(today, -6)), ['fora'], 'seconds') / 60)
  const register = async () => {
    await logEnglish('fora', { seconds: mins * 60 }, kind)
    playSfx('pop')
    const [x, y] = centerOf(btn.current)
    confetti(x, y, 24, [OUT_COLOR, '#ffd34d', '#ffffff'])
    setOk(true)
    window.setTimeout(() => setOk(false), 1600)
  }
  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-3 flex items-center gap-2">
        <h3 className="font-display font-bold">Inglês de fora</h3>
        <span className="ml-auto text-xs font-bold text-muted tabular-nums">{weekOut} min na semana</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {OUTSIDE.map((o) => {
          const on = kind === o.id
          return (
            <button key={o.id} onClick={() => setKind(o.id)} aria-pressed={on} className={`en-hov flex flex-col items-center gap-1.5 rounded-2xl border-2 p-2.5 text-[11px] font-bold transition hover:-translate-y-0.5 ${on ? 'border-[#e8930b] bg-[#fff7e6] text-[#b45309] shadow-[0_10px_18px_-14px_#e8930b]' : 'border-line bg-white text-slate-600 hover:border-[#f5c98a]'}`}>
              <OutsideArt kind={o.id} size={34} />
              {o.label}
            </button>
          )
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {[15, 30, 45, 60, 90, 120].map((m) => (
          <button key={m} onClick={() => setMins(m)} className={`rounded-full px-3 py-1 text-xs font-bold tabular-nums transition ${mins === m ? 'bg-[#16181d] text-white' : 'bg-[#f1f2f5] text-slate-600 hover:bg-[#e8e9ee]'}`}>
            {m < 60 ? `${m} min` : `${m / 60} h`.replace('.5', ',5')}
          </button>
        ))}
      </div>
      <span ref={btn} className="mt-4 inline-block">
        <EnBtn tone="ambar" onClick={() => void register()}>
          {ok ? <Check size={17} strokeWidth={3} /> : <Plus size={17} strokeWidth={2.6} className="act-ic act-plus" />} {ok ? 'Registrado' : 'Registrar'}
        </EnBtn>
      </span>
    </Card>
  )
}
