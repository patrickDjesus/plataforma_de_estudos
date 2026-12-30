/*
 * Expediente: jogo de PC (Godot, pasta `jogos/expediente`) que treina SQL numa empresa.
 * No fim do dia o jogo mostra um código `EXP1-<json em base64url>-<conferência>`; colar aqui
 * vira tempo de estudo de Banco (sessão `banco` da matéria de SQL) sem mexer em mais nada.
 */

export interface ExpDay {
  v: number
  /** id único do dia jogado (não importa duas vezes) */
  id: string
  /** data AAAA-MM-DD */
  d: string
  /** empresa: padaria | loja | atlas */
  e: string
  en: string
  /** minutos presentes no jogo */
  min: number
  /** pedidos entregues por ele / total */
  ok: number
  tot: number
  late: number
  nota: string
  /** reais ganhos no jogo (não entram na Carteira) */
  r: number
  cargo: string
  /** comandos usados nos pedidos entregues */
  c: string[]
}

/** Mesma conta do jogo (`G.checksum` em g.gd). */
export function expChecksum(s: string): string {
  const buf = new TextEncoder().encode(s)
  let h = 7
  for (let i = 0; i < buf.length; i++) h = (h * 31 + buf[i] + i) % 2147483647
  return (h % 1679616).toString(36).padStart(4, '0').toUpperCase()
}

const b64urlDecode = (s: string) => {
  const b = s.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b + '='.repeat((4 - (b.length % 4)) % 4))
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

export const EXP_MAX_MIN = 600
export const EXP_MAX_AGE_DAYS = 7

export type ExpParse = { ok: true; day: ExpDay } | { ok: false; why: string }

export function parseExpCode(raw: string, today: string): ExpParse {
  const m = raw.replace(/\s+/g, '').match(/EXP1-([A-Za-z0-9_-]+)-([0-9A-Z]{4})/)
  if (!m) return { ok: false, why: 'Não achei um código do Expediente (começa com EXP1-).' }
  let json: string
  try {
    json = b64urlDecode(m[1])
  } catch {
    return { ok: false, why: 'Código cortado. Copie de novo pelo botão do jogo.' }
  }
  if (expChecksum(json) !== m[2]) return { ok: false, why: 'O código não confere. Copie de novo pelo botão do jogo.' }
  let d: ExpDay
  try {
    d = JSON.parse(json)
  } catch {
    return { ok: false, why: 'Código cortado. Copie de novo pelo botão do jogo.' }
  }
  if (d.v !== 1 || !d.id || !/^\d{4}-\d{2}-\d{2}$/.test(d.d)) return { ok: false, why: 'Código de outra versão do jogo.' }
  if (d.d > today) return { ok: false, why: 'Esse dia ainda não chegou.' }
  const age = (Date.parse(today) - Date.parse(d.d)) / 86_400_000
  if (age > EXP_MAX_AGE_DAYS) return { ok: false, why: `Só vale código dos últimos ${EXP_MAX_AGE_DAYS} dias.` }
  const min = Math.max(0, Math.min(EXP_MAX_MIN, Math.round(Number(d.min) || 0)))
  return { ok: true, day: { ...d, min, c: Array.isArray(d.c) ? d.c.filter((x) => typeof x === 'string' && x).slice(0, 8) : [] } }
}
