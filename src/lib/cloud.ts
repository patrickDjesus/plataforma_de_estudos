/**
 * Sincronização com a nuvem do claude.ai (capacidade `db` do Artifact).
 *
 * O IndexedDB continua sendo a fonte local (rápido e funciona offline).
 * Cada registro alterado é espelhado como um documento na área PRIVADA do
 * usuário (`data/users/<id>/`), e mudanças de outros dispositivos chegam ao vivo.
 * Conflitos: vence a alteração mais recente (carimbo de tempo por registro).
 */
import { useSyncExternalStore } from 'react'
import { db } from '../db/db'
import { SUPABASE_TABLE, getSupabase, supabaseConfigured } from './supabase'

// ---- Tipos mínimos da API do claude.ai (contrato 0.2.x) ----
type DocSnap = { id: string; exists: boolean; data(): Record<string, unknown> | undefined }
type QuerySnap = { docs: DocSnap[]; docChanges(): { type: 'added' | 'modified' | 'removed'; doc: DocSnap }[]; metadata: { fromCache: boolean } }
type DocRef = { set(d: Record<string, unknown>): Promise<void>; delete(): Promise<void> }
type ColRef = { doc(id: string): DocRef; onSnapshot(next: (s: QuerySnap) => void, err?: (e: { code: string }) => void): () => void }
type CloudDB = { collection(path: string): ColRef }
type CloudUser = { id(): Promise<string | null> }
/** Capacidade `sample`: pedir ao Claude pela conta de quem está vendo a página. */
export type SampleOpts = { modelTier?: 'quick' | 'default' | 'complex'; signal?: AbortSignal; onText?: (u: { text: string; delta: string }) => void; cache?: boolean }
export type ClaudeSample = ((input: string, opts?: SampleOpts) => Promise<{ text: string; truncated?: boolean }>) & { json<T>(input: string, opts?: SampleOpts): Promise<T> }
declare global {
  interface Window {
    claude?: { use(name: 'db'): Promise<CloudDB | null>; use(name: 'user'): Promise<CloudUser | null>; use(name: 'sample'): Promise<ClaudeSample | null> }
  }
}

export const SYNCED_TABLES = ['subjects', 'topics', 'notes', 'weeks', 'blocks', 'sessions', 'settings', 'reviews', 'mapPositions', 'mapLinks', 'achievements', 'cards', 'challenges', 'errors', 'writings', 'practice', 'code', 'snippets', 'projects', 'concepts', 'sql', 'sqlProjects', 'exams', 'wallet', 'kv', 'enPhrases', 'enDays'] as const
type TableName = (typeof SYNCED_TABLES)[number]

// ---- Estado observável ----
export type SyncStatus = 'carregando' | 'sincronizado' | 'enviando' | 'local' | 'erro' | 'entrar'
let status: SyncStatus = 'carregando'
let lastError = ''
const listeners = new Set<() => void>()
function setStatus(s: SyncStatus, err = '') {
  status = s
  lastError = err
  listeners.forEach((l) => l())
}
export function useSyncStatus() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => status,
  )
}
export const syncError = () => lastError
/** Detalhes para o diagnóstico (código e mensagem crus do último erro, quando a nuvem respondeu pela última vez). */
let lastErrorRaw = ''
let lastOkAt = 0
let attempts = 0
let resubscribe: (() => void) | null = null
export function syncDiagnostics() {
  return { status, message: lastError, raw: lastErrorRaw, lastOkAt, attempts, pending: outbox.size, hasClaude: !!window.claude?.use }
}
/** Tenta conectar de novo agora (botão do aviso). */
export function retrySync() {
  if (resubscribe) resubscribe()
  else scheduleFlush(0)
}
/** A nuvem já respondeu pelo menos uma vez nesta visita (os dados de lá já estão aqui). */
let loaded = false
export const cloudLoaded = () => loaded

// ---- Uso da nuvem do claude.ai (limite de 25.000 registros por site) ----
export const CLOUD_DOC_LIMIT = 25000
let docCount: number | null = null
const countListeners = new Set<() => void>()
function setDocCount(n: number) {
  if (n === docCount) return
  docCount = n
  countListeners.forEach((l) => l())
}
/** Quantos registros o site ocupa na nuvem do claude.ai (null fora dela). */
export function useCloudDocCount() {
  return useSyncExternalStore(
    (l) => {
      countListeners.add(l)
      return () => countListeners.delete(l)
    },
    () => docCount,
  )
}

/** Marcas de "apagado" ficam na nuvem por este tempo; depois a faxina as remove. */
const TOMBSTONE_TTL = 30 * 24 * 60 * 60 * 1000

/** Faxina: remove da nuvem as marcas de coisas apagadas há mais de 30 dias. */
async function purgeTombstones(col: ColRef, docs: DocSnap[]) {
  const cutoff = Date.now() - TOMBSTONE_TTL
  const old = docs.filter((d) => {
    const b = d.data() as Body | undefined
    return b?.del && Number(b.u ?? 0) < cutoff
  })
  for (const d of old.slice(0, 500)) {
    try {
      await col.doc(d.id).delete()
    } catch {
      return // tenta de novo na próxima vez que o site abrir
    }
  }
}

// ---- Reiniciar sem encher a nuvem ----
/*
 * Apagar tudo registro por registro deixaria uma marca de "apagado" por registro (milhares de documentos).
 * Em vez disso: um documento "meta~reset" avisa os outros aparelhos (que limpam tudo e recarregam)
 * e os documentos antigos são apagados de verdade da nuvem, aos poucos.
 */
const RESET_AT = 'mendonca-reset-at'
const RESET_PENDING = 'mendonca-reset-pending'
const RESET_DOC = 'meta~reset'
/** Documentos que existem na nuvem agora (para apagar no reinício). */
const knownDocs = new Set<string>()
let wipeRemote: ((ids: string[]) => Promise<void>) | null = null
let setRemote: ((key: string, body: Record<string, unknown>) => Promise<void>) | null = null
const localResetAt = () => {
  try {
    return Number(localStorage.getItem(RESET_AT) ?? 0) || 0
  } catch {
    return 0
  }
}

/** Chaves deste aparelho que sobrevivem ao reinício (preferências, não progresso). */
const KEEP_KEYS = new Set(['mendonca-sem-conta', 'mendonca-code-zoom', RESET_AT, RESET_PENDING])
/** Limpa o que este aparelho guarda fora do banco (Rush, rank, avisos já vistos...). */
export function clearLocalKeys() {
  try {
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.startsWith('mendonca-') && !KEEP_KEYS.has(k)) keys.push(k)
    }
    keys.forEach((k) => localStorage.removeItem(k))
  } catch {
    /* sem armazenamento */
  }
}

/** Roda `fn` sem mandar nada para a nuvem (as mudanças não viram documentos). */
export async function withoutSync<T>(fn: () => Promise<T>): Promise<T> {
  applyingRemote++
  try {
    return await fn()
  } finally {
    applyingRemote--
  }
}

/**
 * Reinício: zera os carimbos e a fila, avisa os outros aparelhos e apaga os documentos antigos da nuvem.
 * Chame depois de apagar o banco local com `withoutSync`.
 */
export async function cloudReset() {
  const at = Date.now()
  for (const k of Object.keys(stamps)) delete stamps[k]
  outbox.clear()
  const pending = [...knownDocs].filter((id) => id !== docIdOf(RESET_DOC))
  try {
    localStorage.setItem(RESET_AT, String(at))
    localStorage.setItem(RESET_PENDING, JSON.stringify(pending))
  } catch {
    /* ok */
  }
  saveMeta()
  if (setRemote) await setRemote(RESET_DOC, { t: 'meta', id: 'reset', u: at, resetAt: at }).catch(() => {})
  void continueWipe()
}

let wiping = false
/** Apaga da nuvem os documentos de antes do reinício (continua na próxima visita se parar no meio). */
async function continueWipe() {
  if (wiping || !wipeRemote) return
  let pending: string[] = []
  try {
    pending = JSON.parse(localStorage.getItem(RESET_PENDING) ?? '[]') as string[]
  } catch {
    pending = []
  }
  if (!pending.length) return
  wiping = true
  try {
    for (let i = 0; i < pending.length; i += 40) {
      const chunk = pending.slice(i, i + 40).filter((id) => knownDocs.has(id))
      if (chunk.length) await wipeRemote(chunk)
      try {
        localStorage.setItem(RESET_PENDING, JSON.stringify(pending.slice(i + 40)))
      } catch {
        /* ok */
      }
    }
    localStorage.removeItem(RESET_PENDING)
    // O que foi recriado depois do reinício (conteúdos padrão) pode ter sido apagado junto: sobe de novo
    for (const t of SYNCED_TABLES) {
      const keys = await db.table(t).toCollection().primaryKeys()
      for (const k of keys) {
        const key = keyOf(t, String(k))
        stamps[key] ??= Date.now()
        outbox.add(key)
      }
    }
    saveMeta()
    scheduleFlush(500)
  } catch {
    /* tenta de novo na próxima visita */
  } finally {
    wiping = false
  }
}

/** Outro aparelho reiniciou: apaga tudo aqui também e recarrega a página. */
async function applyRemoteReset(resetAt: number) {
  const mine = localResetAt()
  if (resetAt <= mine) return false
  // Aparelho que nunca mexeu em nada depois de antes do reinício (só conteúdo padrão): só anota
  const edited = Object.values(stamps).some((u) => u > 1 && u < resetAt)
  try {
    localStorage.setItem(RESET_AT, String(resetAt))
  } catch {
    /* ok */
  }
  if (!edited) return false
  applyingRemote++
  try {
    await db.transaction('rw', [...SYNCED_TABLES.map((t) => db.table(t)), db.timer], async () => {
      for (const t of SYNCED_TABLES) await db.table(t).clear()
      await db.timer.clear()
    })
  } finally {
    applyingRemote--
  }
  for (const k of Object.keys(stamps)) delete stamps[k]
  outbox.clear()
  saveMeta()
  clearLocalKeys()
  window.location.reload()
  return true
}

// ---- Carimbos locais e fila de envio (localStorage) ----
const STAMPS = 'mendonca-sync-stamps'
const OUTBOX = 'mendonca-sync-outbox'
const readJSON = <T,>(k: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(k) ?? '') as T
  } catch {
    return fallback
  }
}
const writeJSON = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* armazenamento indisponível: segue só em memória */
  }
}
const stamps: Record<string, number> = readJSON(STAMPS, {})
const outbox = new Set<string>(readJSON<string[]>(OUTBOX, []))
const saveMeta = () => {
  writeJSON(STAMPS, stamps)
  writeJSON(OUTBOX, [...outbox])
}

const keyOf = (table: string, id: string) => `${table}~${id}`

/**
 * Nome do documento na nuvem: só letras, números e _ - . ~ : @ (a nuvem recusa "/" e outros).
 * Os outros caracteres viram +XXXX (código hex), então chaves comuns (UUIDs, datas) ficam iguais.
 * O registro de verdade vai dentro do corpo (t, id), então o nome do documento é só um endereço.
 */
export function docIdOf(key: string) {
  const safe = key.replace(/[^A-Za-z0-9_\-.~:@]/g, (c) => '+' + c.charCodeAt(0).toString(16).padStart(4, '0'))
  if (safe.length <= 180) return safe
  let h = 0
  for (let i = 0; i < key.length; i++) h = (Math.imul(31, h) + key.charCodeAt(i)) | 0
  return `${safe.slice(0, 160)}+h${(h >>> 0).toString(36)}`
}
const parseKey = (key: string) => {
  const i = key.indexOf('~')
  return { table: key.slice(0, i) as TableName, id: key.slice(i + 1) }
}

// ---- Captura de mudanças locais (ganchos do Dexie) ----
let applyingRemote = 0
/** >0 enquanto roda algo que deve perder para qualquer versão da nuvem (conteúdos padrão). */
let lowStamps = 0
let flushTimer: number | undefined
/** Para onde os registros alterados são enviados (nuvem do claude.ai ou Supabase). */
type Sink = { set(key: string, body: Record<string, unknown>): Promise<void> }
let cloudCol: Sink | null = null

function markDirty(table: string, id: unknown) {
  if (applyingRemote || id === undefined || id === null) return
  const key = keyOf(table, String(id))
  if (lowStamps && stamps[key] !== undefined) return
  stamps[key] = lowStamps ? 1 : Date.now()
  outbox.add(key)
  saveMeta()
  scheduleFlush()
}

let hooksInstalled = false
function installHooks() {
  if (hooksInstalled) return
  hooksInstalled = true
  for (const t of SYNCED_TABLES) {
    const table = db.table(t)
    table.hook('creating', function (primKey, obj) {
      const pk = primKey ?? (obj as Record<string, unknown>)[table.schema.primKey.keyPath as string]
      this.onsuccess = () => markDirty(t, pk)
    })
    table.hook('updating', function (_mods, primKey) {
      this.onsuccess = () => markDirty(t, primKey)
    })
    table.hook('deleting', function (primKey) {
      this.onsuccess = () => markDirty(t, primKey)
    })
  }
}

// ---- Envio ----
function scheduleFlush(delay = 1200) {
  if (!cloudCol) return
  window.clearTimeout(flushTimer)
  flushTimer = window.setTimeout(flush, delay)
}

let flushing = false
let backoff = 2000
async function flush() {
  if (!cloudCol || flushing || outbox.size === 0) return
  flushing = true
  setStatus('enviando')
  try {
    for (const key of [...outbox]) {
      const { table, id } = parseKey(key)
      const rec = await db.table(table).get(id)
      const u = stamps[key] ?? Date.now()
      const body = rec ? { t: table, id, u, v: JSON.parse(JSON.stringify(rec)) } : { t: table, id, u, del: true }
      try {
        await cloudCol.set(key, body)
      } catch (e) {
        // Registro que a nuvem recusa (grande demais, formato inválido): sai da fila para não travar o resto
        const msg = String((e as { message?: string })?.message ?? '')
        if ((e as { code?: string })?.code === 'invalid_argument' || /document id|segment|too large|invalid/i.test(msg)) {
          outbox.delete(key)
          saveMeta()
          continue
        }
        throw e
      }
      if ((stamps[key] ?? u) === u) outbox.delete(key)
      saveMeta()
    }
    backoff = 2000
    lastOkAt = Date.now()
    setStatus('sincronizado')
  } catch (e) {
    const code = (e as { code?: string })?.code ?? 'unavailable'
    lastErrorRaw = `envio: ${code} ${String((e as { message?: string })?.message ?? '')}`.trim()
    setStatus('erro', code === 'quota_exceeded' ? 'A nuvem está cheia. Exporte um backup e apague dados antigos.' : 'Não consegui enviar agora. Vou tentar de novo.')
    if (code !== 'quota_exceeded') {
      backoff = Math.min(backoff * 2, 60000)
      scheduleFlush(backoff)
    }
  } finally {
    flushing = false
    if (outbox.size && status !== 'erro') scheduleFlush(300)
  }
}

// ---- Recebimento ----
type Body = { t?: TableName; id?: string; u?: number; v?: unknown; del?: boolean }
async function applyRemote(bodies: (Body | undefined | null)[]) {
  const reset = bodies.find((b) => (b as { t?: string } | null)?.t === 'meta' && b?.id === 'reset') as (Body & { resetAt?: number }) | undefined
  if (reset && (await applyRemoteReset(Number(reset.resetAt ?? reset.u ?? 0)))) return
  // Documentos de antes do último reinício (ainda não apagados da nuvem) não voltam
  const cut = localResetAt()
  if (cut) bodies = bodies.filter((b) => !b || Number(b.u ?? 0) >= cut)
  const puts = new Map<TableName, unknown[]>()
  const dels = new Map<TableName, string[]>()
  // Carimbo diz "já tenho", mas o registro não está aqui: o banco local foi apagado
  // pelo navegador e os carimbos (no localStorage) sobraram. Nesse caso a nuvem volta.
  const claimed = new Map<TableName, string[]>()
  for (const body of bodies) {
    if (!body?.t || !body.id || body.del || !SYNCED_TABLES.includes(body.t)) continue
    const key = keyOf(body.t, body.id)
    if ((stamps[key] ?? 0) >= Number(body.u ?? 0) && !outbox.has(key)) claimed.set(body.t, [...(claimed.get(body.t) ?? []), body.id])
  }
  const missing = new Set<string>()
  for (const [t, ids] of claimed) {
    const found = await db.table(t).bulkGet(ids)
    ids.forEach((id, i) => {
      if (!found[i]) missing.add(keyOf(t, id))
    })
  }
  for (const body of bodies) {
    if (!body?.t || !body.id || !SYNCED_TABLES.includes(body.t)) continue
    const key = keyOf(body.t, body.id)
    const u = Number(body.u ?? 0)
    if ((stamps[key] ?? 0) >= u && !missing.has(key)) continue // a versão local é igual ou mais nova
    stamps[key] = u
    outbox.delete(key)
    if (body.del) dels.set(body.t, [...(dels.get(body.t) ?? []), body.id])
    else puts.set(body.t, [...(puts.get(body.t) ?? []), body.v])
  }
  if (!puts.size && !dels.size) return
  applyingRemote++
  try {
    await db.transaction('rw', SYNCED_TABLES.map((t) => db.table(t)), async () => {
      for (const [t, list] of puts) await db.table(t).bulkPut(list)
      for (const [t, ids] of dels) await db.table(t).bulkDelete(ids)
    })
  } finally {
    applyingRemote--
    saveMeta()
  }
}

/** Primeira sincronização deste navegador: tudo que só existe aqui sobe. */
async function seedOutbox() {
  for (const t of SYNCED_TABLES) {
    const table = db.table(t)
    const keys = await table.toCollection().primaryKeys()
    for (const k of keys) {
      const key = keyOf(t, String(k))
      if (stamps[key] === undefined) {
        stamps[key] = 1 // mais antigo que qualquer alteração remota
        outbox.add(key)
      }
    }
  }
  saveMeta()
}

let started = false
/** Liga a sincronização se a página estiver rodando no claude.ai. */
export async function startCloudSync() {
  if (started) return
  started = true
  installHooks()
  if (supabaseConfigured) return startSupabaseSync()
  const claude = window.claude
  if (!claude?.use) return setStatus('local')
  const [cdb, user] = await Promise.all([
    claude.use('db').catch((e) => ((lastErrorRaw = `db: ${String(e?.message ?? e)}`), null)),
    claude.use('user').catch((e) => ((lastErrorRaw = `user: ${String(e?.message ?? e)}`), null)),
  ])
  const uid = user ? await user.id().catch(() => null) : null
  if (!cdb || !uid) {
    lastErrorRaw ||= !cdb ? 'db indisponível' : 'usuário sem id'
    return setStatus('local')
  }
  const col = cdb.collection(`data/users/${uid}`)

  // Se a conexão cair (PC dormiu, rede do trabalho, aba em segundo plano), reconecta sozinho
  let retry = 3000
  let stopCurrent: (() => void) | null = null
  const subscribe = () => {
    attempts++
    try {
      stopCurrent?.()
    } catch {
      /* ok */
    }
    let first = true
    const timeout = window.setTimeout(() => {
      if (first) setStatus('erro', 'A nuvem ainda não respondeu. Seus dados continuam salvos neste navegador e sobem quando ela voltar.')
    }, 10000)
    stopCurrent = col.onSnapshot(
      async (snap) => {
        lastOkAt = Date.now()
        if (first) {
          if (snap.metadata.fromCache) {
            await applyRemote(snap.docs.map((d) => d.data() as Body))
            return
          }
          first = false
          retry = 3000
          window.clearTimeout(timeout)
          setDocCount(snap.docs.length)
          knownDocs.clear()
          snap.docs.forEach((d) => knownDocs.add(d.id))
          await applyRemote(snap.docs.map((d) => d.data() as Body))
          await seedOutbox()
          cloudCol = { set: (key, body) => col.doc(docIdOf(key)).set(body) }
          setRemote = (key, body) => col.doc(docIdOf(key)).set(body)
          wipeRemote = async (ids) => {
            await Promise.all(ids.map((id) => col.doc(id).delete()))
            ids.forEach((id) => knownDocs.delete(id))
          }
          window.setTimeout(() => void continueWipe(), 3000)
          loaded = true
          setStatus(outbox.size ? 'enviando' : 'sincronizado')
          scheduleFlush(200)
          window.setTimeout(() => void purgeTombstones(col, snap.docs), 15000)
          return
        }
        setDocCount(snap.docs.length)
        for (const c of snap.docChanges()) {
          if (c.type === 'removed') knownDocs.delete(c.doc.id)
          else knownDocs.add(c.doc.id)
        }
        await applyRemote(snap.docChanges().filter((c) => c.type !== 'removed').map((c) => c.doc.data() as Body))
      },
      (e) => {
        window.clearTimeout(timeout)
        lastErrorRaw = `conexão: ${e?.code ?? '?'} ${String((e as { message?: string })?.message ?? '')}`.trim()
        if (e.code === 'revoked') return setStatus('erro', 'O acesso à nuvem foi encerrado nesta página. Recarregue a página.')
        setStatus('erro', 'Perdi a conexão com a nuvem. Seus dados continuam salvos neste navegador e sobem quando ela voltar.')
        window.setTimeout(subscribe, retry)
        retry = Math.min(retry * 2, 60000)
      },
    )
  }
  resubscribe = () => {
    retry = 3000
    subscribe()
  }
  subscribe()
}

// ---- Supabase (site próprio na Vercel) ----

/** Liga a sincronização com o Supabase quando há login; sem login, o app segue só neste navegador. */
async function startSupabaseSync() {
  const sb = await getSupabase().catch(() => null)
  if (!sb) return setStatus('local')
  let connectedAs: string | null = null
  let stop: (() => void) | null = null

  const connect = async (uid: string) => {
    if (connectedAs === uid) return
    stop?.()
    connectedAs = uid
    setStatus('carregando')
    // Mudanças de outros aparelhos chegam ao vivo
    const channel = sb
      .channel(`mendonca-${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: SUPABASE_TABLE, filter: `user_id=eq.${uid}` }, (p) => {
        const body = (p.new as { body?: Body } | null)?.body
        if (body) void applyRemote([body])
      })
      .subscribe()
    stop = () => {
      void sb.removeChannel(channel)
      cloudCol = null
    }
    try {
      // Carga inicial, em páginas de 1000 linhas
      const all: Body[] = []
      for (let from = 0; ; from += 1000) {
        const { data, error } = await sb.from(SUPABASE_TABLE).select('body').range(from, from + 999)
        if (error) throw error
        all.push(...(data as { body: Body }[]).map((r) => r.body))
        if (data.length < 1000) break
      }
      if (connectedAs !== uid) return
      knownDocs.clear()
      all.forEach((b) => b?.t && b.id && knownDocs.add(keyOf(b.t, b.id)))
      await applyRemote(all)
      await seedOutbox()
      cloudCol = {
        async set(key, body) {
          const { error } = await sb.from(SUPABASE_TABLE).upsert({ user_id: uid, key, body }, { onConflict: 'user_id,key' })
          if (error) throw { code: error.code === '23514' || error.code === '54000' ? 'invalid_argument' : 'unavailable' }
        },
      }
      setRemote = (key, body) => cloudCol!.set(key, body)
      wipeRemote = async (ids) => {
        const { error } = await sb.from(SUPABASE_TABLE).delete().eq('user_id', uid).in('key', ids)
        if (error) throw error
        ids.forEach((id) => knownDocs.delete(id))
      }
      loaded = true
      setStatus(outbox.size ? 'enviando' : 'sincronizado')
      scheduleFlush(200)
      window.setTimeout(() => void continueWipe(), 3000)
    } catch {
      setStatus('erro', 'Não consegui falar com o Supabase. Seus dados continuam salvos neste navegador.')
    }
  }

  sb.auth.onAuthStateChange((_event, session) => {
    if (session?.user) void connect(session.user.id)
    else {
      stop?.()
      stop = null
      connectedAs = null
      setStatus('entrar')
    }
  })
  const { data } = await sb.auth.getSession()
  if (data.session?.user) await connect(data.session.user.id)
  else setStatus('entrar')
}

/**
 * Roda `fn` marcando o que ela criar como "mais antigo que a nuvem": usado nos conteúdos padrão,
 * para que um aparelho novo nunca sobrescreva o que você já editou em outro.
 */
export async function withLowStamps<T>(fn: () => Promise<T>): Promise<T> {
  lowStamps++
  try {
    return await fn()
  } finally {
    // os ganchos do Dexie disparam ao fim de cada transação; espera um instante antes de voltar ao normal
    await new Promise((r) => setTimeout(r, 0))
    lowStamps--
  }
}
