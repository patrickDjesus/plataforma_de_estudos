import { useEffect, useRef, useSyncExternalStore } from 'react'
import { RankEmblem, RankFrame } from './RankArt'
import { ChevronsDown, ChevronsUp, Crown, Shield } from 'lucide-react'
import { MASTER_POS, POINTS, SEASON_PRIZE, TIERS, rankName, seasonPrize, sizeOf, tierOf, type RankState, type Season } from '../lib/rank'
import { useRank, useSeasons } from '../db/rank'
import { showMascot } from '../lib/mascotBus'
import { Fx } from './Fx'

export { RankEmblem, RankFrame } from './RankArt'

// ---------- Prévia: ver como fica outro rank, sem mexer nos dados ----------
let previewPos: number | null = null
const previewSubs = new Set<() => void>()
export function setRankPreview(pos: number | null) {
  previewPos = pos
  previewSubs.forEach((f) => f())
}
export function useRankPreview(): number | null {
  return useSyncExternalStore(
    (cb) => {
      previewSubs.add(cb)
      return () => previewSubs.delete(cb)
    },
    () => previewPos,
  )
}
/** O rank a mostrar: o de verdade, ou o da prévia (com a barra pela metade). */
export function withPreview(rank: RankState, preview: number | null): RankState {
  if (preview === null) return rank
  return { ...rank, pos: preview, points: preview >= MASTER_POS ? 1410 : Math.round(sizeOf(preview) * 0.45) }
}

/** Avisa (com a Mendi) quando o rank sobe ou cai desde a última visita. */
export function useRankWatcher(rank: RankState, ready: boolean) {
  const latest = useRef(rank.pos)
  const baseline = useRef<number | null>(null) // rank antes da mudança ainda não anunciada
  const timer = useRef<number | undefined>(undefined)
  latest.current = rank.pos
  useEffect(() => {
    if (!ready) return
    const KEY = 'mendonca-rank-pos'
    let seen: number | null = null
    try {
      const v = localStorage.getItem(KEY)
      seen = v === null ? null : Number(v)
      localStorage.setItem(KEY, String(rank.pos))
    } catch {
      return
    }
    if (seen === null || Number.isNaN(seen) || seen === rank.pos) return
    if (baseline.current === null) baseline.current = seen
    window.clearTimeout(timer.current)
    // Espera o "bom dia" da Mendi e anuncia o rank mais recente (se mudou várias vezes, uma mensagem só)
    timer.current = window.setTimeout(() => {
      const from = baseline.current!
      baseline.current = null
      const pos = latest.current
      if (pos === from) return
      const name = rankName(pos)
      showMascot(
        pos > from
          ? { pose: 'comemorando', title: `Subiu para ${name}! 🎉`, text: 'Seu esforço está aparecendo. Bora manter o ritmo!', autoHideMs: 8000 }
          : { pose: 'chorando', title: `Caiu para ${name}`, text: 'Acontece! Uns blocos cumpridos e você volta rapidinho. Eu acredito em você.', autoHideMs: 8000 },
      )
    }, 6500)
  }, [rank.pos, ready])
}

export function RankLine({ rank }: { rank: RankState }) {
  return (
    <span className="tabular-nums">
      <b style={{ color: tierOf(rank.pos).dark }}>{rankName(rank.pos)}</b>
      {' · '}
      {rank.pos >= MASTER_POS ? `${rank.points} pts` : `${rank.points}/${sizeOf(rank.pos)} pts`}
    </span>
  )
}

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const monthName = (m: string) => MONTHS[Number(m.slice(5, 7)) - 1] ?? m
const brl = (n: number) => `R$ ${n.toLocaleString('pt-BR')}`

/** Temporada do mês: rank que começa do zero todo dia 1º e paga prêmio na Carteira quando o mês fecha. */
function SeasonCard() {
  const list = useSeasons()
  const cur: Season | undefined = list[list.length - 1]
  if (!cur) return null
  const past = list.slice(0, -1).reverse().slice(0, 6)
  const t = tierOf(cur.pos)
  const isMaster = cur.pos >= MASTER_POS
  const size = sizeOf(cur.pos)
  const now = new Date()
  const left = Math.max(0, Math.ceil((new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime() - now.getTime()) / 86400000))
  return (
    <div className="rounded-[18px] border border-line p-5">
      <div className="flex flex-wrap items-center gap-4">
        <RankEmblem pos={cur.pos} size={84} />
        <div className="min-w-[180px] flex-1">
          <div className="text-xs font-bold tracking-wider text-muted uppercase">Temporada de {monthName(cur.month)}</div>
          <div className="font-display text-2xl font-extrabold" style={{ color: t.dark }}>{rankName(cur.pos)}</div>
          <div className="mt-1.5 h-2 max-w-sm overflow-hidden rounded-full bg-[#eef0f4]">
            <div className="h-full rounded-full transition-all" style={{ width: `${isMaster ? 100 : Math.max(3, (cur.points / size) * 100)}%`, background: t.dark }} />
          </div>
          <div className="mt-1 text-xs text-muted">
            {left} {left === 1 ? 'dia' : 'dias'} para fechar · prêmio agora: <b className="text-emerald-700">{brl(seasonPrize(cur.pos))}</b>
          </div>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-1 text-center sm:grid-cols-7">
        {SEASON_PRIZE.map((v, i) => (
          <div key={i} className={`rounded-lg px-1 py-1.5 ${Math.floor(cur.pos / 3) === i ? 'bg-brand-soft ring-1 ring-brand' : 'bg-[#f6f7f9]'}`}>
            <div className="truncate text-[10px] font-bold">{TIERS[i].name}</div>
            <div className="text-[10px] text-muted tabular-nums">{v ? `R$ ${v}` : '—'}</div>
          </div>
        ))}
      </div>
      {past.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-3">
          {past.map((s) => (
            <div key={s.month} className="flex items-center gap-2 rounded-xl bg-[#f6f7f9] py-1 pr-3 pl-1">
              <RankEmblem pos={s.pos} size={34} showDivision={false} animated={false} />
              <div className="text-xs leading-tight">
                <div className="font-bold capitalize">{monthName(s.month)}</div>
                <div className="text-muted">{rankName(s.pos)}{s.prize ? ` · ${brl(s.prize)}` : ''}</div>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="mt-3 text-xs text-muted">Todo dia 1º a temporada recomeça do Ferro III. O prêmio cai na Carteira quando o mês fecha. Seu rank geral não muda.</p>
    </div>
  )
}

const fmtWhen = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

export function RankSection() {
  const real = useRank()
  const preview = useRankPreview()
  const rank = withPreview(real, preview)
  const tier = tierOf(rank.pos)
  const size = sizeOf(rank.pos)
  const isMaster = rank.pos >= MASTER_POS
  const recent = [...rank.log].reverse().slice(0, 20)
  const rules: [string, string][] = [
    ['Bloco de estudo concluído', `+${POINTS.block}`],
    ['Revisão concluída', `+${POINTS.review}`],
    ['Desafio ou questões', `até +${POINTS.challengeMax} (+${POINTS.challengeBonus} com 85%+)`],
    ['Flashcards', `+1 por cartão (até ${POINTS.cardPerDay}/dia)`],
    ['Simulado', '+1 por acerto (até +40; +10 com 70%+)'],
    ['Questões feitas (livro, lista)', `+1 a cada 2 (até +${POINTS.questionsMax}; +${POINTS.questionsBonus} com 80%+)`],
    ['Obrigatório do dia fechado', `+${POINTS.duty}`],
    ['Entrega de código ou banco', `até +${POINTS.deliveryMax} (pela nota)`],
    ['Prova de promoção aprovada', `+${POINTS.promotion}`],
    ['Semana com 80%+ do plano', `+${POINTS.goodWeek}`],
    ['Bloco perdido', `${POINTS.missed}`],
    ['Semana com menos de 30%', `${POINTS.badWeek}`],
  ]
  return (
    <div className="space-y-5">
      {preview !== null && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm">
          <b className="text-amber-800"><Fx name="eyes" /> Prévia: {rankName(preview)}</b>
          <span className="text-amber-800/80">Só visual: seu rank de verdade é {rankName(real.pos)}.</span>
          {preview < MASTER_POS && (
            <span className="ml-auto flex gap-1">
              {[0, 1, 2].map((d) => {
                const p = Math.floor(preview / 3) * 3 + d
                return (
                  <button key={d} onClick={() => setRankPreview(p)} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${p === preview ? 'bg-amber-500 text-white' : 'bg-white text-amber-800 hover:bg-amber-100'}`}>
                    {['III', 'II', 'I'][d]}
                  </button>
                )
              })}
            </span>
          )}
          <button onClick={() => setRankPreview(null)} className={`${preview < MASTER_POS ? '' : 'ml-auto'} rounded-lg bg-ink px-3 py-1 text-xs font-bold text-white`}>
            Sair da prévia
          </button>
        </div>
      )}
      {/* Rank atual */}
      <div
        className="relative overflow-hidden rounded-[22px] p-6 text-white"
        style={{ background: `radial-gradient(120% 120% at 0% 0%, color-mix(in srgb, ${tier.dark} 70%, #fff) 0%, ${tier.dark} 45%, color-mix(in srgb, ${tier.dark} 55%, #0b1026) 100%)` }}
      >
        <span className="absolute -top-20 -right-16 h-56 w-56 rounded-full bg-white/10" />
        <div className="relative flex flex-wrap items-center gap-6">
          <RankFrame pos={rank.pos} size={190}>
            <RankEmblem pos={rank.pos} size={160} />
          </RankFrame>
          <div className="min-w-[220px] flex-1">
            <div className="text-xs font-bold tracking-wider text-white/70 uppercase">Seu rank</div>
            <div className="font-display text-4xl font-extrabold">{rankName(rank.pos)}</div>
            <div className="mt-3 max-w-md">
              <div className="mb-1 flex justify-between text-sm font-semibold">
                <span>{rank.points} pts</span>
                <span className="text-white/75">{isMaster ? 'Topo da escada' : `${size - rank.points} para ${rankName(rank.pos + 1)}`}</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-white/20">
                <div className="h-full rounded-full bg-white transition-all" style={{ width: `${isMaster ? 100 : Math.max(2, (rank.points / size) * 100)}%` }} />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full bg-white/15 px-2.5 py-1"><Fx name="trophy" /> Melhor: {rankName(rank.best.pos)}</span>
              {!isMaster && rank.points === 0 && rank.pos > 0 && (
                <span className="flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1">
                  <Shield size={12} /> Escudo ativo: a próxima perda rebaixa
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <SeasonCard />

      {/* Escada */}
      <div className="rounded-[18px] border border-line p-5">
        <h3 className="mb-1 font-sans text-sm font-semibold">Escada de ranks</h3>
        <p className="mb-4 text-xs text-muted">Clique num rank para ver como ele fica (prévia, sem mexer nos seus pontos).</p>
        <div className="grid grid-cols-4 gap-3 sm:grid-cols-7">
          {TIERS.map((t, i) => {
            const pos = i * 3 + (i === TIERS.length - 1 ? 0 : 2)
            const here = tierOf(rank.pos).id === t.id
            const reached = rank.best.pos >= i * 3
            return (
              <button
                key={t.id}
                onClick={() => setRankPreview(tierOf(real.pos).id === t.id ? null : i === TIERS.length - 1 ? MASTER_POS : i * 3 + 1)}
                title={`Ver ${t.name}`}
                className={`flex flex-col items-center rounded-2xl p-2 text-center transition hover:-translate-y-0.5 hover:bg-[#f6f7f9] ${here ? 'bg-brand-soft ring-2 ring-brand' : ''} ${reached || here ? '' : 'opacity-40 grayscale hover:opacity-100 hover:grayscale-0'}`}
              >
                <RankEmblem pos={pos} size={60} showDivision={false} animated={reached} />
                <div className="mt-1 text-xs font-bold">{t.name}</div>
                <div className="text-[10px] text-muted">{Number.isFinite(t.size) ? `3 × ${t.size} pts` : 'sem limite'}</div>
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        {/* Histórico */}
        <div className="rounded-[18px] border border-line p-5">
          <h3 className="mb-3 font-sans text-sm font-semibold">Últimas pontuações</h3>
          {recent.length === 0 ? (
            <p className="text-sm text-muted">Conclua blocos, revisões e desafios para começar a subir.</p>
          ) : (
            <ul className="space-y-1.5">
              {recent.map((e, k) => (
                <li key={k} className="flex items-center gap-2 text-sm">
                  <span className={`w-10 shrink-0 text-right font-extrabold tabular-nums ${e.delta > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {e.delta > 0 ? `+${e.delta}` : e.delta}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{e.label}</span>
                  {e.change && (
                    <span className={`flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${e.change === 'subiu' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                      {e.change === 'subiu' ? <ChevronsUp size={12} /> : <ChevronsDown size={12} />}
                      {rankName(e.after.pos)}
                    </span>
                  )}
                  <span className="shrink-0 text-[11px] text-muted">{fmtWhen(e.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {/* Regras */}
        <div className="rounded-[18px] border border-line p-5">
          <h3 className="mb-3 flex items-center gap-2 font-sans text-sm font-semibold">
            <Crown size={16} /> Como ganhar pontos
          </h3>
          <ul className="space-y-1.5 text-sm">
            {rules.map(([a, b]) => (
              <li key={a} className="flex justify-between gap-3">
                <span>{a}</span>
                <b className={b.startsWith('-') ? 'text-rose-600' : 'text-emerald-600'}>{b}</b>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">
            Ao chegar a 0 pontos, um escudo segura a divisão; só a próxima perda rebaixa. Ferro III é o piso. O rank é só visual: não muda seu planejamento.
          </p>
        </div>
      </div>
    </div>
  )
}
