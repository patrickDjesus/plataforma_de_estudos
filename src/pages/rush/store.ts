import { useSyncExternalStore } from 'react'
import { defaultRushState, hydrateRush, type RushState } from '../../lib/rush'

import { liveQuery } from 'dexie'
import { db } from '../../db/db'

/*
 * Estado do Rush: fica neste aparelho (localStorage, para abrir na hora) e também
 * no banco sincronizado (tabela kv, id "rush"), para o PC e o celular verem o mesmo jogo.
 * Vence o estado salvo por último.
 */
const KEY = 'mendonca-rush-v1'
const KEY_U = 'mendonca-rush-u'
const KV_ID = 'rush'

function load(): RushState {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? hydrateRush(JSON.parse(raw)) : defaultRushState()
  } catch {
    return defaultRushState()
  }
}
function loadU(): number {
  try {
    return Number(localStorage.getItem(KEY_U) ?? 0) || 0
  } catch {
    return 0
  }
}

let S: RushState = load()
let savedAt = loadU()
const subs = new Set<() => void>()
let syncTimer: number | undefined

function saveLocal() {
  try {
    localStorage.setItem(KEY, JSON.stringify(S))
    localStorage.setItem(KEY_U, String(savedAt))
  } catch {
    /* armazenamento cheio ou bloqueado: segue só na memória */
  }
}
function save() {
  savedAt = Date.now()
  saveLocal()
  // Para a nuvem vai com uma pausa (cada resposta muda o estado; não precisa subir toda hora)
  window.clearTimeout(syncTimer)
  syncTimer = window.setTimeout(() => {
    void db.kv.put({ id: KV_ID, v: JSON.parse(JSON.stringify(S)), u: savedAt }).catch(() => {})
  }, 2500)
}

/** Estado de outro aparelho (ou do banco) mais novo que o daqui: assume. */
function adopt(v: unknown, u: number) {
  if (!(u > savedAt)) return
  S = hydrateRush(v)
  savedAt = u
  saveLocal()
  subs.forEach((f) => f())
}

let watching = false
function watchRemote() {
  if (watching || typeof window === 'undefined') return
  watching = true
  liveQuery(() => db.kv.get(KV_ID)).subscribe({
    next: (row) => {
      if (row) adopt(row.v, row.u)
      // Primeira vez com o banco novo: sobe o que já existia neste aparelho
      else if (S.stats.done || S.queue.length || S.current) {
        savedAt ||= 1
        void db.kv.put({ id: KV_ID, v: JSON.parse(JSON.stringify(S)), u: savedAt }).catch(() => {})
      }
    },
    error: () => {},
  })
}

export const rush = {
  get: () => S,
  set(next: RushState) {
    S = next
    save()
    subs.forEach((f) => f())
  },
  /** Muda uma cópia e publica (os componentes só veem estados completos). */
  update<T>(fn: (d: RushState) => T): T {
    const d = structuredClone(S)
    const out = fn(d)
    rush.set(d)
    return out
  },
  /** Volta ao começo (Reiniciar dos Ajustes). */
  reset() {
    window.clearTimeout(syncTimer)
    S = defaultRushState()
    savedAt = 0
    try {
      localStorage.removeItem(KEY)
      localStorage.removeItem(KEY_U)
    } catch {
      /* ok */
    }
    subs.forEach((f) => f())
  },
  subscribe(f: () => void) {
    watchRemote()
    subs.add(f)
    return () => {
      subs.delete(f)
    }
  },
}

export function useRush(): RushState {
  return useSyncExternalStore(rush.subscribe, rush.get)
}

// ---------- Estado de execução (não salvo): tarefas de IA em andamento ----------
export interface Task {
  id: string
  label: string
  family?: string
  n?: number
}
export interface Runtime {
  tasks: Task[]
  freshInFlight: number
  fillError: string | null
  aiFatal: string | null
  aiReady: 'carregando' | 'ok' | 'sem'
}
let R: Runtime = { tasks: [], freshInFlight: 0, fillError: null, aiFatal: null, aiReady: 'carregando' }
const rsubs = new Set<() => void>()
export const runtime = {
  get: () => R,
  update(patch: Partial<Runtime> | ((r: Runtime) => Partial<Runtime>)) {
    R = { ...R, ...(typeof patch === 'function' ? patch(R) : patch) }
    rsubs.forEach((f) => f())
  },
  subscribe(f: () => void) {
    rsubs.add(f)
    return () => {
      rsubs.delete(f)
    }
  },
}
export function useRuntime(): Runtime {
  return useSyncExternalStore(runtime.subscribe, runtime.get)
}
export const generatingFor = (fam: string) => R.tasks.filter((t) => t.family === fam).reduce((a, t) => a + (t.n ?? 0), 0)
