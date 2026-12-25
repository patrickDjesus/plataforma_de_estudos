import { useEffect, useMemo, useRef, useState } from 'react'
import { WarmupDrill } from '../components/EnglishFix'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight, AudioLines, Check, Dumbbell, Layers3, LineChart, Lock, Moon, Plus, Repeat2, Search, Trash2, X, Zap } from 'lucide-react'
import type { EnError, EnLog, EnPhrase } from '../db/types'
import { deletePhrase, duePhrases, logEnglish, saveEnglishLevel, saveImersao, useChunksSeen, useDoors, useEnErrors, useEnLogs, useFixMarks, useEnglishState, useEnglishSubject, useGrammarStats, usePhrases, usePortraits, useSoundStats } from '../db/english'
import { useActivityClock } from '../db/activity'
import { addDays, daysUntil, toISODate } from '../lib/dates'
import { centerOf, confetti, playSfx } from '../lib/sfx'
import { CEFR, CEFR_NAME, CHUNKS, DOOR_STALE, IMMERSION_LEVEL, MAX_ROUNDS, MIN_ROUND_WORDS, OUTSIDE, PORTRAIT_DAYS, ROUND_PHRASES, ROUND_TRANSLATIONS, QUICK_TRANSLATIONS, QUICK_WARMUP, roundMinutes, SOUNDS, cefrOf, daySeed, doorAge, englishDone, hoursTo, GRAMMAR, pickWarmup, WARMUP_N, GRAMMAR_ITEMS, monthsAtPace, nextLevel, pickGrammar, portraitIn, pullLevel, rankSounds, scenesFor, speakTheme, starsOf, type DoorMark, type ErrGroup, type Foco, type GrammarPoint, type OutsideKind, type Scene, type SoundItem, type SoundStat, type Verdict } from '../lib/english'
import { SceneBanner, englishCity } from '../components/Scenes'
import { Capybara } from '../components/Capybara'
import { Card, Tabs, inputCls } from '../components/ui'
import { CEFR_GRAD, EN_COLOR, EnBtn, LevelBadge, LevelBar, ListenButton } from '../components/EnglishKit'
import { BridgeArt, ChunksArt, CodeTalkArt, DoorStars, EchoArt, ErrorsArt, FlashArt, GamesArt, GrammarArt, ListenArt, OutsideArt, PhrasesArt, PortraitArt, RetellArt, SoundsArt, SpeakArt, TalkArt, TrainArt } from '../components/EnglishArt'
import { HowItSounds } from '../components/EnglishSound'
import { BridgeCard, PhraseDrill, SpeakDrill, TranslateDrill, fetchTranslations } from '../components/EnglishDrills'
import { EchoDrill, ListenDrill, SoundsDrill, SoundsHome } from '../components/EnglishPractice'
import { RetellDrill, RolePlay, ScenePicker } from '../components/EnglishTalk'
import { ChunksDrill, ErrorDrill, ErrorsCard, FocoToggle } from '../components/EnglishWords'
import { EnglishPlacement } from '../components/EnglishPlacement'
import { GrammarDrill, GrammarHome } from '../components/EnglishGrammar'
import { CodeExplainDrill, PortraitDrill, WordsCard } from '../components/EnglishMore'
import { GamesHome } from '../components/EnglishGames'
import { EnglishLesson, FichaCard, TeacherNotebook } from '../components/EnglishLesson'
import { useKV } from '../db/kv'
import { TEACHER_KEY, LESSON_MIN, type TeacherNote } from '../lib/teacher'

type EnTab = 'hoje' | 'treinos' | 'frases' | 'progresso'
const TABS: EnTab[] = ['hoje', 'treinos', 'frases', 'progresso']
/** Treinos que abrem em tela cheia (também pela busca: ?treino=). */
type Drill = 'jogos' | 'base' | 'fala' | 'conversa' | 'reconto' | 'eco' | 'sons' | 'escuta' | 'pedacos' | 'ponte' | 'retrato' | 'codigo'
const DRILLS: Drill[] = ['jogos', 'base', 'fala', 'conversa', 'reconto', 'eco', 'sons', 'escuta', 'pedacos', 'ponte', 'retrato', 'codigo']
type Mode =
  | null
  | { kind: 'treino'; round: number; quick?: boolean }
  | { kind: 'aula' }
  | { kind: 'nivel' }
  | { kind: 'frases'; list: EnPhrase[] }
  | { kind: 'drill'; id: Drill; scene?: Scene; sound?: SoundItem; n?: number; code?: string }
  | { kind: 'erros'; group: ErrGroup }

const DOOR: Record<Drill, { title: string; Art: (p: { size?: number; live?: boolean }) => React.ReactElement; ring: string }> = {
  jogos: { title: 'Jogos da regra', Art: GamesArt, ring: '#2563eb' },
  base: { title: 'Base da gramática', Art: GrammarArt, ring: '#e0631d' },
  fala: { title: 'Fala de 1 minuto', Art: SpeakArt, ring: '#d6337f' },
  conversa: { title: 'Conversa', Art: TalkArt, ring: '#b5179e' },
  reconto: { title: 'Conte de novo', Art: RetellArt, ring: '#f08c00' },
  eco: { title: 'Repita comigo', Art: EchoArt, ring: '#12a37a' },
  sons: { title: 'Sons do inglês', Art: SoundsArt, ring: '#ec5b3c' },
  escuta: { title: 'Escuta', Art: ListenArt, ring: '#1f7ae0' },
  pedacos: { title: 'Pedaços prontos', Art: ChunksArt, ring: '#4c9f12' },
  ponte: { title: 'Como eu digo isso?', Art: BridgeArt, ring: '#7c4dff' },
  retrato: { title: 'Retrato do mês', Art: PortraitArt, ring: '#1c8fd6' },
  codigo: { title: 'Explique seu código', Art: CodeTalkArt, ring: '#0e8f7a' },
}

const STAGE = {
  conserto: { label: 'Erros que voltam', Art: ErrorsArt },
  frases: { label: 'Frases para lembrar', Art: PhrasesArt },
  base: { label: 'Base da gramática', Art: GrammarArt },
  traducao: { label: 'Tradução relâmpago', Art: FlashArt },
  fala: { label: 'Fala de 1 minuto', Art: SpeakArt },
} as const

/** Inglês: treino de produção (pensar em português e dizer em inglês), fala, banco de frases e progresso. */
export function EnglishPage() {
  const state = useEnglishState()
  const enSub = useEnglishSubject()
  useActivityClock('ingles', enSub)
  const [params, setParams] = useSearchParams()
  const rawAba = params.get('aba')
  const aba = (rawAba === 'falar' ? 'treinos' : rawAba) as EnTab | null
  const [tab, setTab] = useState<EnTab>(aba && TABS.includes(aba) ? aba : 'hoje')
  useEffect(() => {
    if (aba && TABS.includes(aba)) setTab(aba)
  }, [aba])
  const [mode, setMode] = useState<Mode>(null)
  const logs = useEnLogs()
  const phrases = usePhrases()
  const errors = useEnErrors() ?? []
  const soundStats = useSoundStats() ?? {}
  const chunksSeen = useChunksSeen()
  const portraits = usePortraits()
  const today = toISODate(new Date())
  const portraitDue = !!portraits && portraitIn(portraits, today) === 0
  const level = state?.level ?? 2
  const foco: Foco = state?.foco ?? 'misto'
  const go = (t: EnTab) => {
    setTab(t)
    setParams(t === 'hoje' ? {} : { aba: t }, { replace: true })
  }
  // ?treino=conversa (busca) abre o treino direto
  const treino = params.get('treino') as Drill | null
  useEffect(() => {
    if (!treino || !DRILLS.includes(treino) || state === undefined) return
    setMode({ kind: 'drill', id: treino, code: params.get('code') ?? undefined })
    setTab('treinos')
    setParams({ aba: 'treinos' }, { replace: true })
  }, [treino, state]) // eslint-disable-line react-hooks/exhaustive-deps
  const open = (id: Drill, extra: Partial<Extract<Mode, { kind: 'drill' }>> = {}) => {
    playSfx('whoosh')
    setMode({ kind: 'drill', id, ...extra })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const train = (g: ErrGroup) => {
    if (g.sound) return open('sons', { sound: SOUNDS.find((x) => `som:${x.id}` === g.t) })
    playSfx('whoosh')
    setMode({ kind: 'erros', group: g })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // cidade do topo: prédios = nível, janelas acesas = horas de inglês (app + fora)
  const hours = (sumBy(logs, PRACTICE, 'seconds') + sumBy(logs, ['fora'], 'seconds')) / 3600
  const banner = (
    <SceneBanner title="Inglês" from="#7c4dff" to="#e66fb5" pose="acenando" scene={englishCity(hours, level)}>
      {state && (
        <span className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-sm font-bold backdrop-blur-sm">
            {cefrOf(state.level)} · {CEFR_NAME[cefrOf(state.level)]}
          </span>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-sm font-bold backdrop-blur-sm tabular-nums">
            <CityIcon /> {hours < 1 ? `${Math.round(hours * 60)} min` : `${hours < 10 ? String(Math.floor(hours * 10) / 10).replace('.', ',') : Math.floor(hours)} h`}
          </span>
        </span>
      )}
    </SceneBanner>
  )

  if (state === undefined) return banner

  if (mode?.kind === 'nivel')
    return (
      <div>
        <div className="max-sm:hidden">{banner}</div>
        <EnglishPlacement onCancel={() => setMode(null)} onDone={() => setMode(null)} />
      </div>
    )
  if (mode?.kind === 'treino')
    return (
      <div>
        <div className="max-sm:hidden">{banner}</div>
        <Trainer key={`${mode.round}-${mode.quick ? 'q' : ''}`} level={level} foco={foco} round={mode.round} quick={mode.quick} onClose={() => setMode(null)} onMore={() => setMode({ kind: 'treino', round: mode.round + 1 })} />
      </div>
    )
  const close = () => setMode(null)
  if (mode?.kind === 'aula')
    return (
      <div>
        <div className="max-sm:hidden">{banner}</div>
        <Card className="mx-auto max-w-3xl p-4 sm:p-6">
          <FocusHead title="Aula com a Mendi" onClose={close} />
          <EnglishLesson level={level} foco={foco} onClose={close} immersion={!!state?.imersao && level >= IMMERSION_LEVEL} />
        </Card>
      </div>
    )
  if (mode?.kind === 'erros')
    return (
      <div>
        <div className="max-sm:hidden">{banner}</div>
        <Card className="mx-auto max-w-3xl p-5 sm:p-7">
          <FocusHead title="Erros da semana" onClose={close}>
            <span className="en-hov ml-1">
              <ErrorsArt size={32} live />
            </span>
          </FocusHead>
          <ErrorDrill group={mode.group} level={level} onClose={close} />
        </Card>
      </div>
    )
  if (mode?.kind === 'drill') {
    const d = DOOR[mode.id]
    const body = (() => {
      switch (mode.id) {
        case 'jogos':
          return <GamesHome level={level} onClose={close} />
        case 'base':
          return <GrammarHome level={level} foco={foco} onClose={close} />
        case 'fala':
          return <FreeSpeak level={level} foco={foco} />
        case 'conversa':
          return mode.scene ? <RolePlay key={mode.scene.id + (mode.n ?? 0)} scene={mode.scene} level={level} onClose={close} onOther={() => setMode({ kind: 'drill', id: 'conversa' })} /> : <ScenePicker level={level} foco={foco} onPick={(scene) => (playSfx('whoosh'), setMode({ kind: 'drill', id: 'conversa', scene }))} />
        case 'reconto':
          return <RetellDrill level={level} foco={foco} onClose={close} />
        case 'eco':
          return <EchoDrill level={level} foco={foco} onClose={close} />
        case 'sons':
          return mode.sound ? <SoundsDrill key={mode.sound.id} sound={mode.sound} onClose={close} onOther={() => setMode({ kind: 'drill', id: 'sons' })} /> : <SoundsHome stats={soundStats} errors={errors} today={today} onPick={(sound) => (playSfx('whoosh'), setMode({ kind: 'drill', id: 'sons', sound }))} />
        case 'escuta':
          return <ListenDrill level={level} foco={foco} onClose={close} />
        case 'pedacos':
          return chunksSeen === undefined ? null : <ChunksDrill key={mode.n ?? 0} level={level} foco={foco} seen={chunksSeen} onClose={close} onMore={() => setMode({ kind: 'drill', id: 'pedacos', n: (mode.n ?? 0) + 1 })} />
        case 'ponte':
          return <BridgeCard level={level} bare />
        case 'retrato':
          return <PortraitDrill level={level} onClose={close} />
        case 'codigo':
          return <CodeExplainDrill level={level} initialId={mode.code} onClose={close} />
      }
    })()
    return (
      <div>
        <div className="max-sm:hidden">{banner}</div>
        <Card className="mx-auto max-w-3xl p-5 sm:p-7">
          <FocusHead title={mode.id === 'conversa' && mode.scene ? mode.scene.title : d.title} onClose={close}>
            <span className="en-hov ml-1">
              <d.Art size={32} live />
            </span>
          </FocusHead>
          {body}
        </Card>
      </div>
    )
  }
  if (mode?.kind === 'frases')
    return (
      <div>
        <div className="max-sm:hidden">{banner}</div>
        <Card className="mx-auto max-w-3xl p-5 sm:p-7">
          <FocusHead title="Frases para lembrar" onClose={() => setMode(null)}>
            <span className="en-hov ml-1">
              <PhrasesArt size={32} live />
            </span>
          </FocusHead>
          <PhraseDrill phrases={mode.list} onDone={() => setMode(null)} />
        </Card>
      </div>
    )

  const due = phrases.filter((p) => p.due <= today).length
  return (
    <div>
      {banner}
      <div className="mb-5 max-sm:[&_svg]:hidden">
        <Tabs
          value={tab}
          onChange={go}
          items={[
            { id: 'hoje', label: 'Hoje', icon: <Zap size={16} /> },
            { id: 'treinos', label: 'Treinos', icon: <Dumbbell size={16} /> },
            { id: 'frases', label: due ? `Frases (${due})` : 'Frases', icon: <Layers3 size={16} /> },
            { id: 'progresso', label: 'Progresso', icon: <LineChart size={16} /> },
          ]}
        />
      </div>
      {tab === 'hoje' &&
        (state ? (
          <TodayTab level={level} foco={foco} logs={logs} due={due} errors={errors} soundStats={soundStats} portraitDue={portraitDue} onStart={(round, quick) => setMode({ kind: 'treino', round, quick })} onLesson={() => (playSfx('whoosh'), setMode({ kind: 'aula' }), window.scrollTo({ top: 0, behavior: 'smooth' }))} onPhrases={() => go('frases')} onOpen={open} onTrain={train} />
        ) : (
          <PlacementCta onStart={() => setMode({ kind: 'nivel' })} onSkip={(n) => void saveEnglishLevel(n)} />
        ))}
      {tab === 'treinos' && <TrainingsTab foco={foco} seen={chunksSeen ?? {}} soundStats={soundStats} errors={errors} today={today} portraitWait={portraits ? portraitIn(portraits, today) : 0} onOpen={open} />}
      {tab === 'frases' && <PhrasesTab phrases={phrases} onReview={(list) => setMode({ kind: 'frases', list })} />}
      {tab === 'progresso' && <ProgressTab level={level} placed={!!state?.placedAt} immersion={!!state?.imersao} logs={logs} errors={errors} soundStats={soundStats} onPlace={() => setMode({ kind: 'nivel' })} onTrain={train} />}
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

function PlacementCta({ onStart, onSkip }: { onStart: () => void; onSkip: (level: number) => void }) {
  return (
    <Card className="mx-auto max-w-2xl p-6 sm:p-8">
      <div className="flex flex-col items-center text-center">
        <Capybara pose="acenando" size={120} />
        <h2 className="mt-2 font-display text-2xl font-extrabold">Qual é o seu nível?</h2>
        <p className="mt-1 text-sm font-semibold text-muted">Já sabe? Toque no seu.</p>
        <div className="mt-3 flex items-center gap-2">
          {CEFR.slice(0, 5).map((c, i) => (
            <button key={c} onClick={() => (playSfx('ok'), onSkip(i + 1.2))} onMouseEnter={() => playSfx('blip')} className="rounded-2xl transition hover:-translate-y-1 hover:scale-105 focus-visible:ring-4 focus-visible:ring-[#6a3fd6]/30" aria-label={`Sou ${c}`} title={`Sou ${c}`}>
              <LevelBadge cefr={c} size={44} />
            </button>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <EnBtn big onClick={onStart}>
            Descobrir (8 min) <ArrowRight size={18} className="act-ic act-go" />
          </EnBtn>
          <EnBtn tone="cinza" onClick={() => onSkip(2)}>
            Pular
          </EnBtn>
        </div>
      </div>
    </Card>
  )
}

/* ---------------- Hoje ---------------- */

const sumBy = (ls: EnLog[], kinds: string[], k: keyof EnLog) => ls.filter((l) => kinds.includes(l.kind)).reduce((s, l) => s + (Number(l[k]) || 0), 0)
const PRACTICE = ['jogos', 'aula', 'gramatica', 'traducao', 'frases', 'fala', 'ponte', 'nivel', 'eco', 'sons', 'escuta', 'conversa', 'reconto', 'pedacos', 'erros', 'retrato', 'codigo']
const PHRASE_KINDS = ['gramatica', 'traducao', 'frases', 'pedacos', 'erros']

function TodayTab({ level, foco, logs, due, errors, soundStats, portraitDue, onStart, onLesson, onPhrases, onOpen, onTrain }: { level: number; foco: Foco; logs: EnLog[]; due: number; errors: EnError[]; soundStats: Record<string, SoundStat>; portraitDue: boolean; onStart: (round: number, quick?: boolean) => void; onLesson: () => void; onPhrases: () => void; onOpen: (id: Drill, extra?: { scene?: Scene; sound?: SoundItem }) => void; onTrain: (g: ErrGroup) => void }) {
  const today = toISODate(new Date())
  const todays = logs.filter((l) => l.date === today)
  const rounds = sumBy(todays, ['treino', 'aula'], 'items')
  const done = englishDone(todays)
  const theme = speakTheme(level, daySeed(today) + rounds, foco)
  const sound = rankSounds(soundStats, errors, today)[0]
  const scenes = scenesFor(level, foco)
  // cena do dia perto do nível dele (não a do café para quem já é B2)
  const nearScenes = scenes.filter((x) => x.min >= Math.floor(level) - 1)
  const scenePool = nearScenes.length ? nearScenes : scenes
  const scene = scenePool[daySeed(today) % scenePool.length]
  const mins = Math.round(sumBy(todays, PRACTICE, 'seconds') / 60)
  const phrasesToday = sumBy(todays, PHRASE_KINDS, 'items')
  const stuck = sumBy(todays, PRACTICE, 'stuck')
  const gStats = useGrammarStats()
  const point = pickGrammar(level, errors, gStats ?? {}, today, daySeed(today) + (rounds + 1) * 31)
  const fixes = useFixMarks()
  const warmN = pickWarmup(errors, fixes ?? {}, today, WARMUP_N).length
  const est = roundMinutes({ warm: warmN, phrases: Math.min(due, ROUND_PHRASES), grammar: true, translations: ROUND_TRANSLATIONS })
  const quickWarm = pickWarmup(errors, fixes ?? {}, today, QUICK_WARMUP).length
  const rows = [
    ...(warmN ? [{ k: 'conserto' as const, right: `${warmN}`, sub: 'conserte e faça combo' }] : []),
    { k: 'frases' as const, right: `${Math.min(due, ROUND_PHRASES)}` },
    { k: 'base' as const, right: `${GRAMMAR_ITEMS}`, sub: point.title },
    { k: 'traducao' as const, right: `${ROUND_TRANSLATIONS}` },
    { k: 'fala' as const, right: '1 min', sub: theme },
  ].filter((r) => r.k !== 'frases' || due > 0)

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
      <div className="space-y-5">
        <LessonHero onStart={onLesson} done={todays.some((l) => l.kind === 'aula' && (l.items ?? 0) > 0)} />
        <TrainHero rounds={rounds} rows={rows} done={done} est={est} onStart={() => onStart(rounds + 1)} />
        {rounds < MAX_ROUNDS && (
          <button
            onClick={() => (playSfx('whoosh'), onStart(rounds + 1, true))}
            onMouseEnter={() => playSfx('blip')}
            className="act-btn -mt-2 flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left font-display font-bold text-white"
            style={{ background: 'linear-gradient(145deg, #4b5bd6, #2c2f86)', boxShadow: '0 12px 22px -12px #2c2f86' }}
          >
            <Moon size={20} className="act-ic act-wiggle shrink-0" />
            <span className="min-w-0 flex-1 leading-tight">
              Noite cansada? Só 5 min
              <span className="block text-[11.5px] font-semibold text-white/75">{quickWarm ? `${quickWarm} ${quickWarm === 1 ? 'erro' : 'erros'} + ` : ''}{QUICK_TRANSLATIONS} traduções + fala · vale o dia</span>
            </span>
            <ArrowRight size={18} className="act-ic act-go shrink-0" />
          </button>
        )}
        <ErrorsCard errors={errors} today={today} compact onTrain={onTrain} />
      </div>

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
          <FocoToggle foco={foco} className="mt-3" />
        </Card>
        <div className="grid grid-cols-3 gap-2.5">
          <MiniDoor Art={SoundsArt} label={`Som: ${sound.short}`} ring="#ec5b3c" onClick={() => onOpen('sons', { sound })} />
          <MiniDoor Art={TalkArt} label={scene.title} ring="#b5179e" onClick={() => onOpen('conversa', { scene })} />
          {portraitDue ? <MiniDoor Art={PortraitArt} label="Retrato do mês" ring="#1c8fd6" badge onClick={() => onOpen('retrato')} /> : <MiniDoor Art={EchoArt} label="Repita comigo" ring="#12a37a" onClick={() => onOpen('eco')} />}
        </div>
        <BridgeCard level={level} compact />
      </div>
    </div>
  )
}

/** Cartão do treino de hoje: ilustrado com a Mendi, igual às portas das Questões. */
/** Porta da Aula com a Mendi: lousa, a Mendi de óculos e o que ela anotou de você. */
function LessonHero({ onStart, done }: { onStart: () => void; done: boolean }) {
  const note = useKV<TeacherNote | null>(TEACHER_KEY, null)
  return (
    <button
      onClick={onStart}
      onMouseEnter={() => playSfx('blip')}
      className="en-hero group relative block w-full overflow-hidden rounded-[26px] p-5 text-left text-white shadow-[0_18px_34px_-20px_rgba(10,90,80,0.75)] ring-1 ring-black/5 outline-none focus-visible:ring-4 focus-visible:ring-[#14b8a6]/40 sm:p-6"
      style={{ background: 'linear-gradient(135deg, #0f766e 0%, #14b8a6 55%, #2dd4bf 100%)' }}
    >
      <svg viewBox="0 0 260 220" preserveAspectRatio="xMaxYMax meet" className="pointer-events-none absolute right-0 bottom-0 hidden h-full w-[46%] sm:block" aria-hidden>
        <circle cx="190" cy="150" r="80" fill="#fff" opacity=".08" />
        {/* lousa */}
        <g transform="translate(40 18)">
          <rect x="0" y="0" width="170" height="104" rx="10" fill="#8a5a2b" />
          <rect x="7" y="7" width="156" height="90" rx="6" fill="#123d36" />
          <rect x="7" y="7" width="156" height="90" rx="6" fill="url(#lsGlow)" opacity=".5" />
          <text x="20" y="36" fontFamily="Sora, sans-serif" fontSize="17" fontWeight="800" fill="#e8fff9" className="en-float">I&apos;d like…</text>
          <path d="M20 48 h92" stroke="#ffd34d" strokeWidth="3" strokeLinecap="round" strokeDasharray="4 6" />
          <text x="20" y="74" fontFamily="Sora, sans-serif" fontSize="13" fontWeight="700" fill="#9ff3df" opacity=".9">✓ How was your day?</text>
          <rect x="120" y="97" width="22" height="5" rx="2" fill="#f5f0e6" />
        </g>
        <defs>
          <radialGradient id="lsGlow" cx=".3" cy=".2" r=".9">
            <stop offset="0" stopColor="#3fbfa5" />
            <stop offset="1" stopColor="#123d36" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="192" cy="214" rx="48" ry="6" fill="#000" opacity=".15" />
        <g transform="translate(140 112)">
          <g className="en-capi">
            <Capybara pose="estudando" size={104} />
          </g>
        </g>
      </svg>
      <span className="qm-shine pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
      <div className="relative z-10 sm:max-w-[56%]">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="font-display text-[23px] leading-none font-extrabold drop-shadow-[0_2px_4px_rgba(0,0,0,.18)] sm:text-[26px]">Aula com a Mendi</div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold">~{LESSON_MIN} min</span>
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold">{done ? 'feita hoje' : 'vale o treino do dia'}</span>
              {!!note?.lessons && <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold">aula {note.lessons + 1}</span>}
            </div>
          </div>
          <span className="sm:hidden">
            <Capybara pose="estudando" size={62} />
          </span>
        </div>
        <p className="mt-3 text-[13.5px] leading-snug font-semibold text-white/90">Ela explica, você repete e responde. Errou, ela volta e explica de outro jeito.</p>
        <div className="mt-3">
          <TeacherNotebook />
        </div>
        <span className="mt-4 inline-flex items-center gap-1.5 rounded-2xl bg-white px-6 py-2.5 text-[13px] font-extrabold tracking-wide text-[#0f766e] uppercase shadow-[0_8px_16px_-8px_rgba(0,0,0,.4)] transition group-hover:-translate-y-0.5">
          {done ? 'Outra aula' : 'Começar aula'} ▸
        </span>
      </div>
    </button>
  )
}

function TrainHero({ rounds, rows, done, est, onStart }: { rounds: number; rows: { k: keyof typeof STAGE; right: string; sub?: string }[]; done: boolean; est: number; onStart: () => void }) {
  const full = rounds >= MAX_ROUNDS
  const cta = full ? `${MAX_ROUNDS} rodadas feitas` : rounds ? 'Mais uma' : 'Começar'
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
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold">~{est} min</span>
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

function Trainer({ level, foco, round, quick = false, onClose, onMore }: { level: number; foco: Foco; round: number; quick?: boolean; onClose: () => void; onMore: () => void }) {
  const [stage, setStage] = useState<'carregando' | 'conserto' | 'frases' | 'base' | 'traducao' | 'fala' | 'fim'>('carregando')
  const fixes = useFixMarks()
  const [warm, setWarm] = useState<EnError[] | null>(null)
  // Ponto de gramática da rodada, puxado pelos erros dele (to be, -s do presente, passado…)
  const errors = useEnErrors() ?? []
  const gStats = useGrammarStats()
  const [point, setPoint] = useState<GrammarPoint | null>(null)
  useEffect(() => {
    if (point || !gStats) return
    setPoint(pickGrammar(level, errors, gStats, toISODate(new Date()), daySeed(toISODate(new Date())) + round * 31))
  }, [gStats]) // eslint-disable-line react-hooks/exhaustive-deps
  const [list, setList] = useState<EnPhrase[]>([])
  const [lvl, setLvl] = useState(level)
  const today = toISODate(new Date())
  const [seed, setSeed] = useState(daySeed(today) + round - 1)
  const [batch] = useState(() => {
    const p = fetchTranslations(level, quick ? QUICK_TRANSLATIONS : ROUND_TRANSLATIONS, foco)
    p.catch(() => undefined)
    return p
  })
  const sum = useRef({ seconds: 0, ok: 0, quase: 0, total: 0, stuck: 0 })
  const [valid, setValid] = useState(true)
  const box = useRef<HTMLDivElement>(null)
  // consertos que deram certo (conserto falando ou repetiu a certa): aparecem no fim
  const [fixedN, setFixedN] = useState(0)
  useEffect(() => {
    const on = () => setFixedN((n) => n + 1)
    window.addEventListener('en:consertou', on)
    return () => window.removeEventListener('en:consertou', on)
  }, [])

  // Aquecimento: até 3 erros de outros dias que ele ainda não consertou de primeira (e que não voltaram hoje)
  const rawErrors = useEnErrors()
  useEffect(() => {
    if (warm || !rawErrors || !fixes) return
    // os erros que ainda não voltaram hoje aparecem em qualquer rodada (fazer a Aula antes não some com eles)
    setWarm(pickWarmup(rawErrors, fixes, today, quick ? QUICK_WARMUP : WARMUP_N))
  }, [rawErrors, fixes]) // eslint-disable-line react-hooks/exhaustive-deps
  const [phrasesReady, setPhrasesReady] = useState(false)
  useEffect(() => {
    void duePhrases(ROUND_PHRASES).then((ps) => {
      setList(ps)
      setPhrasesReady(true)
    })
  }, [])
  useEffect(() => {
    if (stage !== 'carregando' || !warm || !phrasesReady) return
    setStage(warm.length ? 'conserto' : quick ? 'traducao' : list.length ? 'frases' : 'base')
  }, [warm, phrasesReady]) // eslint-disable-line react-hooks/exhaustive-deps

  const add = (r: { verdicts: Verdict[]; seconds: number }) => {
    sum.current.seconds += r.seconds
    sum.current.total += r.verdicts.length
    sum.current.ok += r.verdicts.filter((v) => v === 'ok').length
    sum.current.quase += r.verdicts.filter((v) => v === 'quase').length
    sum.current.stuck += r.verdicts.filter((v) => v === 'travou').length
  }
  const finish = async (heard: number | null, seconds: number, words = 0) => {
    sum.current.seconds += seconds
    const nl = pullLevel(lvl, heard)
    setLvl(nl)
    await saveEnglishLevel(nl)
    // vale a rodada (obrigatório, rank, R$) só com esforço de verdade: 1 frase certa/quase ou uma fala de 15+ palavras (v180)
    const valid = sum.current.ok + sum.current.quase > 0 || words >= MIN_ROUND_WORDS
    setValid(valid)
    await logEnglish('treino', { items: valid ? 1 : 0, seconds: sum.current.seconds })
    setStage('fim')
    playSfx(valid ? 'big' : 'pop')
    if (valid) window.setTimeout(() => {
      const [x, y] = centerOf(box.current)
      confetti(x, y, 90, ['#6a3fd6', '#ffd34d', '#ffffff', '#e66fb5'])
    }, 150)
  }

  const order = (['conserto', 'frases', 'base', 'traducao', 'fala'] as const).filter((k) => (k !== 'frases' || list.length > 0) && (k !== 'conserto' || (warm?.length ?? 0) > 0) && (!quick || (k !== 'frases' && k !== 'base')))
  const cur = stage === 'fim' ? order.length : order.indexOf(stage as (typeof order)[number])
  return (
    <Card className="mx-auto max-w-3xl p-5 sm:p-7">
      <div ref={box}>
        {stage !== 'fim' && (
          <FocusHead title={quick ? 'Só 5 min' : round > 1 ? `Treino · ${round}ª rodada` : 'Treino de hoje'} onClose={onClose}>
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
        {stage === 'conserto' && warm && (
          <WarmupDrill
            items={warm}
            onDone={(r) => {
              add(r)
              setStage(quick ? 'traducao' : list.length ? 'frases' : 'base')
            }}
          />
        )}
        {stage === 'frases' && (
          <PhraseDrill
            phrases={list}
            onDone={(r) => {
              add(r)
              setStage('base')
            }}
          />
        )}
        {stage === 'base' && (point ? <GrammarDrill level={lvl} point={point} foco={foco} onDone={(r) => (add(r), setStage('traducao'))} /> : <div className="h-40" />)}
        {stage === 'traducao' && (
          <TranslateDrill
            level={lvl}
            batch={batch}
            refetch={() => fetchTranslations(lvl, quick ? QUICK_TRANSLATIONS : ROUND_TRANSLATIONS, foco)}
            onDone={(r) => {
              add(r)
              const nl = nextLevel(lvl, r.verdicts)
              setLvl(nl)
              void saveEnglishLevel(nl)
              setStage('fala')
            }}
          />
        )}
        {stage === 'fala' && <SpeakDrill key={seed} level={lvl} theme={speakTheme(lvl, seed, foco)} onShuffle={() => setSeed((s) => s + 7)} onDone={(r) => void finish(r.heard, r.seconds, r.words)} />}
        {stage === 'fim' && (
          <div className="rk-pop-in flex flex-col items-center py-2 text-center">
            <Capybara pose={valid ? 'comemorando' : 'pensando'} size={110} />
            <h2 className="mt-1 font-display text-2xl font-extrabold">{valid ? 'Treino feito!' : 'Essa rodada não valeu'}</h2>
            {!valid && <p className="mt-1 max-w-sm text-sm font-semibold text-muted">Para valer: acerte ao menos uma frase ou fale {MIN_ROUND_WORDS} palavras.</p>}
            <div className={`mt-4 grid w-full max-w-md gap-2 ${fixedN ? 'grid-cols-4' : 'grid-cols-3'}`}>
              {[
                sum.current.seconds < 60 ? { v: `${Math.round(sum.current.seconds)}`, l: 'segundos' } : { v: `${Math.round(sum.current.seconds / 60)}`, l: Math.round(sum.current.seconds / 60) === 1 ? 'minuto' : 'minutos' },
                { v: `${sum.current.ok}/${sum.current.total}`, l: 'certas' },
                ...(fixedN ? [{ v: `${fixedN}`, l: 'consertou', good: true }] : []),
                { v: `${sum.current.stuck}`, l: 'travadas' },
              ].map((x) => (
                <div key={x.l} className={`rounded-2xl py-2.5 ${'good' in x ? 'bg-[#eafaf3]' : 'bg-[#f6f3ff]'}`}>
                  <div className={`font-display text-xl font-extrabold tabular-nums ${'good' in x ? 'text-[#0f8a63]' : 'text-[#6a3fd6]'}`}>{x.v}</div>
                  <div className={`text-[11px] font-bold ${'good' in x ? 'text-[#0f8a63]' : 'text-muted'}`}>{x.l}</div>
                </div>
              ))}
            </div>
            <div className="mt-4 w-full max-w-md text-left">
              <LevelBar level={lvl} />
              {lvl < level - 0.01 && <p className="mt-1.5 text-center text-xs font-bold text-muted">Noite difícil acontece. Amanhã a barra volta.</p>}
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {round < MAX_ROUNDS && (
                <EnBtn big onClick={onMore}>
                  <Plus size={18} strokeWidth={2.6} className="act-ic act-plus" /> Mais uma rodada
                </EnBtn>
              )}
              {round < MAX_ROUNDS ? (
                <EnBtn tone="cinza" onClick={onClose}>
                  Fechar
                </EnBtn>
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

/* ---------------- Treinos ---------------- */

/** Fala de 1 minuto avulsa (fora do treino do dia). */
function FreeSpeak({ level, foco }: { level: number; foco: Foco }) {
  const [seed, setSeed] = useState(() => daySeed(toISODate(new Date())) + 11)
  return (
    <SpeakDrill
      key={seed}
      level={level}
      theme={speakTheme(level, seed, foco)}
      onShuffle={() => setSeed((s) => s + 7)}
      onDone={(r) => {
        void saveEnglishLevel(pullLevel(level, r.heard))
        setSeed((s) => s + 7)
      }}
    />
  )
}

/** Porta pequena (atalho no Hoje). */
function MiniDoor({ Art, label, ring, badge = false, onClick }: { Art: (p: { size?: number }) => React.ReactElement; label: string; ring: string; badge?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} onMouseEnter={() => playSfx('blip')} className="cl-door en-hov en-door relative flex flex-col items-center gap-1.5 rounded-[20px] border-2 border-line bg-white px-2 py-3 text-center" style={{ ['--ring' as string]: ring }}>
      {badge && <span className="en-ping absolute top-2 right-2 h-2.5 w-2.5 rounded-full" style={{ background: ring }} />}
      <Art size={44} />
      <span className="line-clamp-2 text-[12.5px] leading-tight font-bold">{label}</span>
    </button>
  )
}

function TrainingsTab({ foco, seen, soundStats, errors, today, portraitWait, onOpen }: { foco: Foco; seen: Record<string, string>; soundStats: Record<string, SoundStat>; errors: EnError[]; today: string; portraitWait: number; onOpen: (id: Drill) => void }) {
  const doors = useDoors() ?? {}
  const sound = rankSounds(soundStats, errors, today)[0]
  const chip: Record<Drill, string> = {
    jogos: '6 jogos',
    base: `${GRAMMAR.length} pontos`,
    fala: '1 min',
    conversa: '6 falas',
    reconto: 'sem tempo',
    eco: '5 frases',
    sons: sound.short,
    escuta: '5 frases',
    pedacos: `${Object.keys(seen).length}/${CHUNKS.length}`,
    ponte: 'PT → EN',
    retrato: portraitWait ? `em ${portraitWait} d` : `${PORTRAIT_DAYS} dias`,
    codigo: 'sem tempo',
  }
  // sugestão de hoje: a porta mais esquecida (nunca aberta conta como a mais antiga); muda a cada dia no empate
  const pool = DRILLS.filter((id) => id !== 'codigo' && (id !== 'retrato' || !portraitWait) && doorAge(doors[id], today) !== 0)
  const ageOf = (id: Drill) => doorAge(doors[id], today) ?? 999
  const seed = daySeed(today)
  const tip = pool.length ? [...pool].sort((a, b) => ageOf(b) - ageOf(a) || ((DRILLS.indexOf(a) + seed) % DRILLS.length) - ((DRILLS.indexOf(b) + seed) % DRILLS.length))[0] : null
  const list = tip ? [tip, ...DRILLS.filter((d) => d !== tip)] : DRILLS
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <FocoToggle foco={foco} className="w-full sm:w-auto" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
        {list.map((id) => {
          const { title, Art, ring } = DOOR[id]
          const sug = id === tip
          return (
            <button
              key={id}
              onClick={() => onOpen(id)}
              onMouseEnter={() => playSfx('blip')}
              className={`cl-door en-hov en-door group relative flex flex-col items-start gap-3 rounded-[22px] border-2 bg-white p-4 text-left ${sug ? '' : 'border-line'}`}
              style={{ ['--ring' as string]: ring, ...(sug ? { borderColor: ring, boxShadow: `0 14px 26px -16px ${ring}` } : {}) }}
            >
              {sug && (
                <span className="absolute -top-2.5 left-3 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold text-white" style={{ background: `linear-gradient(145deg, ${ring}, #3b1f9e)` }}>
                  Sugestão de hoje
                </span>
              )}
              <DoorMemory mark={doors[id]} today={today} ring={ring} due={id === 'retrato' && !portraitWait} />
              <Art size={60} />
              <span className="font-display text-[16px] leading-tight font-extrabold sm:text-[17px]">{title}</span>
              <span className="flex flex-wrap gap-1">
                <span className="rounded-full px-2.5 py-0.5 text-[11.5px] font-extrabold" style={{ background: `${ring}14`, color: ring }}>
                  {chip[id]}
                </span>
                <span className="rounded-full bg-[#f1f3f8] px-2 py-0.5 text-[11.5px] font-extrabold text-slate-600 tabular-nums">~{DOOR_MIN[id]} min</span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Quanto cada treino leva, mais ou menos (v164: ele não sabia qual escolher com 20 min). */
const DOOR_MIN: Record<Drill, number> = { jogos: 3, base: 4, fala: 2, conversa: 6, reconto: 5, eco: 3, sons: 3, escuta: 3, pedacos: 4, ponte: 1, retrato: 2, codigo: 4 }

/** Canto da porta: feito hoje, estrelas da última vez, "há N dias" ou "Novo". */
function DoorMemory({ mark, today, ring, due }: { mark?: DoorMark; today: string; ring: string; due?: boolean }) {
  const age = doorAge(mark, today)
  return (
    <span className="absolute top-3 right-3 flex flex-col items-end gap-1">
      {age === 0 ? (
        <span className="grid h-6 w-6 place-items-center rounded-full bg-[#22b573] text-white shadow-[0_4px_10px_-4px_#22b573]" title="Feito hoje" aria-label="Feito hoje">
          <Check size={14} strokeWidth={3.4} />
        </span>
      ) : due ? (
        <span className="en-ping relative h-2.5 w-2.5 rounded-full" style={{ background: ring }} />
      ) : !mark ? (
        <span className="rounded-full px-2 py-0.5 text-[10.5px] font-extrabold text-white" style={{ background: ring }}>
          Novo
        </span>
      ) : null}
      {mark && <DoorStars n={starsOf(mark.s)} size={12} />}
      {age !== null && age >= DOOR_STALE && <span className="text-[10.5px] font-bold text-muted tabular-nums">há {age} dias</span>}
    </span>
  )
}

/** Predinho do chip de horas (faixa do topo). */
function CityIcon() {
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden>
      <rect x="1.5" y="6" width="5" height="9" rx="1" fill="#fff" opacity=".85" />
      <rect x="7.5" y="2" width="7" height="13" rx="1.2" fill="#fff" />
      <rect x="9.3" y="4.2" width="1.6" height="1.6" rx=".4" fill="#ffd34d" />
      <rect x="11.6" y="4.2" width="1.6" height="1.6" rx=".4" fill="#ffd34d" />
      <rect x="9.3" y="7.4" width="1.6" height="1.6" rx=".4" fill="#ffd34d" />
      <rect x="11.6" y="7.4" width="1.6" height="1.6" rx=".4" fill="#c9b8ff" />
      <rect x="3" y="8" width="2" height="1.6" rx=".4" fill="#ffd34d" />
    </svg>
  )
}

/* ---------------- Frases ---------------- */

function PhrasesTab({ phrases, onReview }: { phrases: EnPhrase[]; onReview: (list: EnPhrase[]) => void }) {
  const [q, setQ] = useState('')
  // apagar pede 2 toques (não tinha volta)
  const [armed, setArmed] = useState<string | null>(null)
  const del = (id: string) => {
    if (armed !== id) {
      setArmed(id)
      window.setTimeout(() => setArmed((x) => (x === id ? null : x)), 3000)
      return
    }
    setArmed(null)
    void deletePhrase(id)
  }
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
              <button onClick={() => del(p.id)} className={`grid h-7 shrink-0 place-items-center rounded-full transition ${armed === p.id ? 'bg-rose-600 px-2.5 text-[11.5px] font-extrabold text-white' : 'w-7 text-slate-400 opacity-60 hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100'}`} aria-label={armed === p.id ? 'Toque de novo para apagar' : 'Apagar'}>
                {armed === p.id ? 'Apagar?' : <Trash2 size={14} />}
              </button>
            </div>
            {open === p.id && <HowItSounds className="en-rise mt-2.5 !bg-[#f3fbfb]" text={p.en} sound={p.say} phraseId={p.say ? undefined : p.id} />}
          </div>
        ))}
      </Card>
    </div>
  )
}

/* ---------------- Progresso ---------------- */

const APP_COLOR = EN_COLOR
const OUT_COLOR = '#e8930b'

function ProgressTab({ level, placed, immersion, logs, errors, soundStats, onPlace, onTrain }: { level: number; placed: boolean; immersion: boolean; logs: EnLog[]; errors: EnError[]; soundStats: Record<string, SoundStat>; onPlace: () => void; onTrain: (g: ErrGroup) => void }) {
  const today = toISODate(new Date())
  const inRange = (from: string, to: string) => logs.filter((l) => l.date >= from && l.date <= to)
  const week = inRange(addDays(today, -6), today)
  const prev = inRange(addDays(today, -13), addDays(today, -7))
  const stats = (ls: EnLog[]) => {
    const secs = sumBy(ls, PRACTICE, 'seconds')
    const words = sumBy(ls, ['fala', 'retrato'], 'words')
    const speak = sumBy(ls, ['fala', 'retrato'], 'speakSeconds')
    return {
      mins: Math.round(secs / 60),
      phrases: sumBy(ls, PHRASE_KINDS, 'items'),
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
  // meta que importa primeiro é o B2 (falar no trabalho); o C1 só aparece depois de chegar ao B2
  const goal = toB2 > 0 ? { c: 'B2', left: toB2 } : { c: 'C1', left: toC1 }
  const goalDaily = Math.ceil((goal.left / 730) * 60)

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
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <EnBtn tone="cinza" onClick={onPlace}>
              {placed ? 'Refazer nivelamento' : 'Fazer nivelamento'}
            </EnBtn>
            <ImmersionToggle level={level} on={immersion} />
          </div>
        </Card>
        <Card className="p-5 sm:p-6">
          <div className="text-[11px] font-bold tracking-wider text-muted uppercase">Horas de inglês</div>
          <div className="font-display text-4xl font-extrabold tabular-nums">
            {totalH < 1 ? Math.round(totalH * 60) : totalH < 10 ? String(Math.round(totalH * 10) / 10).replace('.', ',') : Math.round(totalH)}
            <span className="ml-1 text-lg text-muted">{totalH < 1 ? 'min' : 'h'}</span>
          </div>
          <div className="mt-4 space-y-3">
            {[goal].map((x) => {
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
          {goal.left > 0 && (
            <p className="mt-4 rounded-xl bg-[#f6f3ff] px-3 py-2 text-sm font-semibold text-[#6a3fd6]">
              {goal.c} em 2 anos: ~{goalDaily} min por dia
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

      <FichaCard />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
        <ErrorsCard errors={errors} today={today} onTrain={onTrain} />
        <div className="space-y-5">
          <WordsCard />
          <SoundsProgress stats={soundStats} />
        </div>
      </div>
    </div>
  )
}

/** Mendi em inglês no site todo (a partir do B1). */
function ImmersionToggle({ level, on }: { level: number; on: boolean }) {
  const locked = level < IMMERSION_LEVEL
  if (locked)
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f1f2f5] px-3 py-1.5 text-[12px] font-bold text-slate-400" title="Mendi em inglês">
        <Lock size={13} /> Mendi em inglês a partir do B1
      </span>
    )
  return (
    <button
      onClick={() => {
        playSfx('pop')
        void saveImersao(!on)
      }}
      role="switch"
      aria-checked={on}
      className={`inline-flex items-center gap-2 rounded-full py-1.5 pr-3 pl-1.5 text-[12.5px] font-extrabold transition hover:-translate-y-0.5 ${on ? 'bg-[#6a3fd6] text-white shadow-[0_8px_16px_-10px_#6a3fd6]' : 'bg-[#f1f2f5] text-slate-600'}`}
    >
      <span className={`relative h-5 w-9 rounded-full transition ${on ? 'bg-white/30' : 'bg-slate-300'}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
      Mendi em inglês
    </button>
  )
}

/** Acerto em cada som treinado. */
function SoundsProgress({ stats }: { stats: Record<string, SoundStat> }) {
  return (
    <Card className="p-5 sm:p-6">
      <div className="en-hov mb-3 flex items-center gap-3">
        <SoundsArt size={40} />
        <h3 className="font-display text-lg font-bold">Sons</h3>
      </div>
      <div className="space-y-2.5">
        {SOUNDS.map((s) => {
          const st = stats[s.id]
          const pct = st?.n ? Math.round((st.ok / st.n) * 100) : null
          return (
            <div key={s.id} className="flex items-center gap-3">
              <span className="w-12 shrink-0 text-center font-display text-[13px] font-extrabold text-[#c2410c]">{s.short}</span>
              <div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[#f1f2f5]">
                {pct !== null && <div className="h-full rounded-full" style={{ width: `${Math.max(4, pct)}%`, background: pct >= 80 ? '#22b573' : pct >= 50 ? '#f59e0b' : '#ec5b3c' }} />}
              </div>
              <span className="w-10 shrink-0 text-right text-xs font-bold text-muted tabular-nums">{pct === null ? '–' : `${pct}%`}</span>
            </div>
          )
        })}
      </div>
    </Card>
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
