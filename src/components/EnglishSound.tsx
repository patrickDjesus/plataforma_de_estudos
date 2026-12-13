import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import type { EnSound } from '../db/types'
import { setPhraseSound } from '../db/english'
import { normalizeEn, parseSound, soundPrompt, stressParts, type Misheard } from '../lib/english'
import { ListenButton, needAI } from './EnglishKit'
import { SoundArt } from './EnglishArt'

/* ---------------- Guardado neste aparelho (para não pedir de novo) ---------------- */

const KEY = 'mendonca-en-som'
const MAX = 150
function readAll(): Record<string, EnSound> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}
export function rememberSound(text: string, s: EnSound | undefined) {
  if (!s || !text.trim()) return
  try {
    const all = readAll()
    const k = normalizeEn(text)
    delete all[k]
    all[k] = s
    const keys = Object.keys(all)
    for (const x of keys.slice(0, Math.max(0, keys.length - MAX))) delete all[x]
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    /* ok */
  }
}
export const knownSound = (text: string): EnSound | undefined => readAll()[normalizeEn(text)]

const pending = new Map<string, Promise<EnSound | undefined>>()
/** Pede só a pronúncia (frases antigas do banco, versões sem "som"). */
export function fetchSound(text: string): Promise<EnSound | undefined> {
  const have = knownSound(text)
  if (have) return Promise.resolve(have)
  const k = normalizeEn(text)
  let p = pending.get(k)
  if (!p) {
    p = (async () => {
      const ai = await needAI()
      const o = await ai.json<{ sons?: unknown[] }>(soundPrompt([text]), { tier: 'quick', fresh: true })
      const s = parseSound(Array.isArray(o?.sons) ? o.sons[0] : undefined)
      rememberSound(text, s)
      return s
    })().finally(() => pending.delete(k))
    pending.set(k, p)
  }
  return p
}

/** A escrita de como soa, com as sílabas fortes destacadas. */
export function SaidLike({ say, className = '' }: { say: string; className?: string }) {
  return (
    <span className={className}>
      {stressParts(say).map((p, i) =>
        p.strong ? (
          <b key={i} className="font-extrabold text-[#0e8fa3]">
            {p.t}
          </b>
        ) : (
          <span key={i}>{p.t}</span>
        ),
      )}
    </span>
  )
}

/** O que o ditado entendeu errado por causa da pronúncia. */
export function MisheardList({ items }: { items: Misheard[] }) {
  if (!items.length) return null
  return (
    <div className="space-y-1.5">
      {items.map((m, i) => (
        <div key={i} className="rounded-xl bg-[#fff1f3] px-3 py-2 text-[13px]">
          <div className="flex flex-wrap items-center gap-x-1.5">
            <span className="text-muted">O ditado ouviu</span>
            <b className="text-rose-600 line-through decoration-rose-300">{m.heard}</b>
            <ArrowRight size={13} className="text-muted" />
            <b className="text-[#0f8a63]">{m.meant}</b>
            <ListenButton text={m.meant} small className="ml-auto !h-7 !w-7" />
          </div>
          {m.tip && <p className="mt-0.5 text-slate-600">{m.tip}</p>}
        </div>
      ))}
    </div>
  )
}

/**
 * "Como se fala": a frase do jeito que um americano fala de verdade (ligações, reduções, t que vira r),
 * escrita para um brasileiro ler em voz alta, com ouvir normal e devagar.
 */
export function HowItSounds({ text, sound, phraseId, misheard = [], className = '' }: { text: string; sound?: EnSound; phraseId?: string; misheard?: Misheard[]; className?: string }) {
  const [s, setS] = useState<EnSound | undefined>(() => sound ?? knownSound(text))
  const [state, setState] = useState<'ok' | 'loading' | 'fail'>(() => (sound ?? knownSound(text) ? 'ok' : 'loading'))
  const [retry, setRetry] = useState(0)
  const say = sound?.say
  useEffect(() => {
    if (sound) {
      setS(sound)
      setState('ok')
      rememberSound(text, sound)
      return
    }
    const k = knownSound(text)
    if (k) {
      setS(k)
      setState('ok')
      if (phraseId) void setPhraseSound(phraseId, k)
      return
    }
    let alive = true
    setState('loading')
    fetchSound(text)
      .then((x) => {
        if (!alive) return
        if (!x) return setState('fail')
        setS(x)
        setState('ok')
        if (phraseId) void setPhraseSound(phraseId, x)
      })
      .catch(() => alive && setState('fail'))
    return () => {
      alive = false
    }
  }, [text, say, phraseId, retry]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`rounded-2xl bg-white/90 p-3 ring-1 ring-black/5 ${className}`}>
      <div className="flex items-center gap-2">
        <SoundArt size={28} />
        <span className="text-[11px] font-extrabold tracking-wider text-[#0e8fa3] uppercase">Como se fala</span>
        <span className="ml-auto flex items-center gap-1.5">
          <ListenButton text={text} small />
          <ListenButton text={text} small slow />
        </span>
      </div>
      {state === 'loading' && (
        <div className="mt-2 space-y-1.5" aria-label="Carregando">
          <div className="h-4 w-4/5 animate-pulse rounded-md bg-[#e3f5f5]" />
          <div className="h-3 w-1/2 animate-pulse rounded-md bg-[#eef8f8]" />
        </div>
      )}
      {state === 'fail' && (
        <button onClick={() => setRetry((r) => r + 1)} className="mt-1.5 text-xs font-bold text-[#0e8fa3] hover:underline">
          Tentar de novo
        </button>
      )}
      {state === 'ok' && s && (
        <>
          <p className="mt-1.5 font-display text-[17px] leading-snug break-words text-slate-700">
            <SaidLike say={s.say} />
          </p>
          {!!s.links?.length && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {s.links.map((l, i) => (
                <span key={i} className="inline-flex flex-wrap items-center gap-x-1.5 rounded-xl bg-[#e9f8f7] px-2.5 py-1 text-[12.5px]" title={l.tip}>
                  <span className="font-semibold text-slate-500">{l.written}</span>
                  <ArrowRight size={12} className="text-[#0e8fa3]" />
                  <b className="text-[#0b6b7a]">{l.spoken}</b>
                  {l.tip && <span className="w-full text-[11.5px] text-slate-500 sm:w-auto">{l.tip}</span>}
                </span>
              ))}
            </div>
          )}
        </>
      )}
      {misheard.length > 0 && (
        <div className="mt-2.5">
          <MisheardList items={misheard} />
        </div>
      )}
    </div>
  )
}
