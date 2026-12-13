import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'

/** Estado pequeno sincronizado entre aparelhos (tabela kv). */
export async function getKV<T>(id: string, fallback: T): Promise<T> {
  const row = await db.kv.get(id)
  return row ? (row.v as T) : fallback
}

export async function setKV<T>(id: string, v: T) {
  await db.kv.put({ id, v: JSON.parse(JSON.stringify(v)), u: Date.now() })
}

/** Lê ao vivo (undefined enquanto carrega). */
export function useKV<T>(id: string, fallback: T): T | undefined {
  return useLiveQuery(async () => {
    const row = await db.kv.get(id)
    return row ? (row.v as T) : fallback
  }, [id])
}
