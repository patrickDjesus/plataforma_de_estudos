import { topicStrength } from './strength'
import type { AreaId, MapLink, Note, Subject, Topic } from '../db/types'
import { linkedTitles } from './wikilink'

export type GraphNodeKind = 'subject' | 'topic' | 'note'

export interface GNode {
  id: string // "s:<id>" | "t:<id>" | "n:<id>"
  kind: GraphNodeKind
  refId: string
  label: string
  color: string
  subjectId: string
  x: number
  y: number
  done?: boolean
  /** Domínio 0–100 (tópicos com dados). */
  mastery?: number
  /** Memória 0–1 (tópicos com algum contato). */
  memory?: number
  /** Força: domínio e memória juntos (0–100). */
  strength?: number
  focus?: boolean
}

export type GEdgeKind = 'hierarquia' | 'citacao' | 'manual'

export interface GEdge {
  id: string
  source: string
  target: string
  kind: GEdgeKind
  color: string
  linkId?: string // ligações manuais
}

export interface GraphInput {
  subjects: Subject[]
  topics: Topic[]
  notes: Note[]
  links: MapLink[]
  positions: Map<string, { x: number; y: number }>
  areas?: AreaId[] // filtro (vazio = todas)
  subjectIds?: string[] // filtro (vazio = todas)
  focusNoteId?: string // visão local
  mastery?: Map<string, number>
  memory?: Map<string, number>
  /** Esconde notas ainda vazias e sem ligações (padrão: sim). */
  hideEmptyNotes?: boolean
}

export const sid = (id: string) => `s:${id}`
export const tid = (id: string) => `t:${id}`
export const nid = (id: string) => `n:${id}`

/** Largura aproximada de um tópico na tela (pílula com bolinha + nome). */
// 44 = bolinha e respiro; +34 = o "59%" do lado (sem ele o nome cortava com espaço sobrando)
export const topicWidth = (label: string) => Math.min(254, 78 + label.length * 7.3)
const NOTE_GAP = 26

/** Raio da ilha a partir do quanto os itens se afastam do centro (usado no layout e no desenho). */
export const islandRadii = (maxX: number, maxY: number) => ({ rx: (maxX + 34) * 1.16, ry: (maxY + 34) * 1.2 })

export interface Island {
  subjectId: string
  x: number
  y: number
  rx: number
  ry: number
}

/**
 * Ilhas: cada matéria no centro da sua ilha, tópicos em volta em elipses bem juntas,
 * notas como pontinhos colados no tópico. As ilhas são encaixadas em fileiras, lado a lado.
 */
export function islandLayout(subjects: Subject[], topics: Topic[], notes: Note[]) {
  const pos = new Map<string, { x: number; y: number }>()
  const boxes: { s: Subject; local: Map<string, { x: number; y: number }>; rx: number; ry: number }[] = []
  for (const s of subjects) {
    const local = new Map<string, { x: number; y: number }>()
    local.set(sid(s.id), { x: 0, y: 0 })
    const ts = topics.filter((t) => t.subjectId === s.id).sort((a, b) => a.order - b.order)
    const loose = notes.filter((n) => n.subjectId === s.id && (!n.topicId || !ts.some((t) => t.id === n.topicId)))
    loose.forEach((n, i) => {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(1, loose.length) + 0.4
      local.set(nid(n.id), { x: Math.cos(a) * 92, y: Math.sin(a) * 44 })
    })
    let maxX = 120
    let maxY = 60
    // Elipses concêntricas: cada tópico ocupa um arco do tamanho da sua largura
    const placed: { t: Topic; x: number; y: number; w: number }[] = []
    let k = 0
    let i = 0
    while (i < ts.length) {
      const ry = 96 + k * 64
      const rx = ry * 1.75 + 30
      const perim = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)))
      const ring: Topic[] = []
      let used = 0
      while (i < ts.length) {
        const need = topicWidth(ts[i].name) * 0.66 + 36
        if (ring.length && used + need > perim) break
        ring.push(ts[i])
        used += need
        i++
      }
      const offset = k % 2 ? Math.PI / Math.max(2, ring.length) : 0
      ring.forEach((t, j) => {
        const a = -Math.PI / 2 + offset + (2 * Math.PI * j) / ring.length
        placed.push({ t, x: Math.cos(a) * rx, y: Math.sin(a) * ry, w: topicWidth(t.name) })
      })
      k++
    }
    // Desfaz encostos: empurra pares de tópicos que se sobrepõem (e o miolo da matéria, que não se mexe)
    const H = 30
    const hub = { x: 0, y: 4, w: 110, h: 104 }
    const push = (A: { x: number; y: number; w: number }, B: { x: number; y: number; w: number }, bh: number, fixed: boolean) => {
      const ox = (A.w + B.w) / 2 + 8 - Math.abs(A.x - B.x)
      const oy = (H + bh) / 2 + 6 - Math.abs(A.y - B.y)
      if (ox <= 0 || oy <= 0) return false
      const share = fixed ? 1 : 0.5
      if (oy < ox) {
        const sy = Math.sign(A.y - B.y || (A.y >= 0 ? 1 : -1))
        A.y += sy * oy * share
        if (!fixed) B.y -= sy * oy * share
      } else {
        const sx = Math.sign(A.x - B.x || 1)
        A.x += sx * ox * share
        if (!fixed) B.x -= sx * ox * share
      }
      return true
    }
    for (let it = 0; it < 60; it++) {
      let moved = false
      for (let p = 0; p < placed.length; p++) {
        if (push(placed[p], hub, hub.h, true)) moved = true
        for (let q = p + 1; q < placed.length; q++) if (push(placed[p], placed[q], H, false)) moved = true
      }
      if (!moved) break
    }
    for (const { t, x, y, w } of placed) {
      const p = { x, y }
      local.set(tid(t.id), p)
      maxX = Math.max(maxX, Math.abs(p.x) + w / 2)
      maxY = Math.max(maxY, Math.abs(p.y) + 18)
      // Notas do tópico: pontinhos em leque para fora
      const tn = notes.filter((n) => n.topicId === t.id)
      const out = Math.atan2(p.y / 1, p.x / 1.75)
      tn.forEach((n, q) => {
        const b = out + (tn.length === 1 ? 0 : (q - (tn.length - 1) / 2) * 0.42)
        const edge = Math.abs(Math.cos(b)) * (w / 2) + Math.abs(Math.sin(b)) * 16
        const np = { x: p.x + Math.cos(b) * (edge + NOTE_GAP), y: p.y + Math.sin(b) * (edge * 0.5 + NOTE_GAP) }
        local.set(nid(n.id), np)
        maxX = Math.max(maxX, Math.abs(np.x) + 10)
        maxY = Math.max(maxY, Math.abs(np.y) + 10)
      })
    }
    boxes.push({ s, local, ...islandRadii(maxX, maxY) })
  }
  // Encaixe em fileiras de largura parecida com a de um quadrado
  const area = boxes.reduce((a, b) => a + 4 * b.rx * b.ry, 0)
  const rowMax = Math.max(Math.sqrt(area) * 1.5, ...boxes.map((b) => 2 * b.rx))
  const GAP = 28
  const rows: (typeof boxes)[] = [[]]
  let w = 0
  for (const b of boxes) {
    if (rows.at(-1)!.length && w + 2 * b.rx > rowMax) {
      rows.push([])
      w = 0
    }
    rows.at(-1)!.push(b)
    w += 2 * b.rx + GAP
  }
  const islands: Island[] = []
  let y = 0
  for (const row of rows) {
    const rowW = row.reduce((a, b) => a + 2 * b.rx, 0) + GAP * (row.length - 1)
    const rowH = Math.max(0, ...row.map((b) => 2 * b.ry))
    let x = -rowW / 2
    for (const b of row) {
      const cx = x + b.rx
      const cy = y + rowH / 2
      for (const [id, p] of b.local) pos.set(id, { x: cx + p.x, y: cy + p.y })
      islands.push({ subjectId: b.s.id, x: cx, y: cy, rx: b.rx, ry: b.ry })
      x += 2 * b.rx + GAP
    }
    y += rowH + GAP
  }
  return { pos, islands }
}

export function buildGraph(input: GraphInput): { nodes: GNode[]; edges: GEdge[] } {
  const areaOk = (s: Subject) => !input.areas?.length || input.areas.includes(s.areaId)
  const subjOk = (s: Subject) => !input.subjectIds?.length || input.subjectIds.includes(s.id)
  let subjects = input.subjects.filter((s) => areaOk(s) && subjOk(s))
  let allowed = new Set(subjects.map((s) => s.id))
  let topics = input.topics.filter((t) => allowed.has(t.subjectId))
  let notes = input.notes.filter((n) => allowed.has(n.subjectId))

  const byTitle = new Map(input.notes.map((n) => [n.title.trim().toLowerCase(), n]))
  const citations: [string, string][] = []
  for (const n of input.notes)
    for (const title of linkedTitles(n.content)) {
      const target = byTitle.get(title.trim().toLowerCase())
      if (target && target.id !== n.id) citations.push([nid(n.id), nid(target.id)])
    }

  // Notas vazias e sem ligações só poluem o mapa (ex.: documentos prontos ainda não escritos)
  if (input.hideEmptyNotes !== false) {
    const linked = new Set<string>([...citations.flat(), ...input.links.flatMap((l) => [l.source, l.target])])
    const hasText = (n: Note) => n.content.replace(/<[^>]+>/g, '').trim().length > 0
    notes = notes.filter((n) => hasText(n) || linked.has(nid(n.id)) || n.id === input.focusNoteId)
  }

  // Visão local: a nota em foco, quem ela cita, quem a cita e ligações manuais
  if (input.focusNoteId) {
    const f = nid(input.focusNoteId)
    const keep = new Set<string>([f])
    for (const [a, b] of citations) {
      if (a === f) keep.add(b)
      if (b === f) keep.add(a)
    }
    for (const l of input.links) {
      if (l.source === f) keep.add(l.target)
      if (l.target === f) keep.add(l.source)
    }
    notes = input.notes.filter((n) => keep.has(nid(n.id)))
    const topicIds = new Set([...notes.map((n) => n.topicId).filter(Boolean), ...[...keep].filter((k) => k.startsWith('t:')).map((k) => k.slice(2))])
    topics = input.topics.filter((t) => topicIds.has(t.id))
    allowed = new Set([...notes.map((n) => n.subjectId), ...topics.map((t) => t.subjectId), ...[...keep].filter((k) => k.startsWith('s:')).map((k) => k.slice(2))])
    subjects = input.subjects.filter((s) => allowed.has(s.id))
  }

  const layout = islandLayout(subjects, topics, notes).pos
  const at = (id: string) => input.positions.get(id) ?? layout.get(id) ?? { x: 0, y: 0 }
  const color = new Map(input.subjects.map((s) => [s.id, s.color]))

  const nodes: GNode[] = [
    ...subjects.map((s) => ({ id: sid(s.id), kind: 'subject' as const, refId: s.id, label: s.name, color: s.color, subjectId: s.id, ...at(sid(s.id)) })),
    ...topics.map((t) => ({ id: tid(t.id), kind: 'topic' as const, refId: t.id, label: t.name, color: color.get(t.subjectId) ?? '#3e63f2', subjectId: t.subjectId, done: t.done, mastery: input.mastery?.get(t.id), memory: input.memory?.get(t.id), strength: topicStrength(input.mastery?.get(t.id), input.memory?.get(t.id)), ...at(tid(t.id)) })),
    ...notes.map((n) => ({
      id: nid(n.id),
      kind: 'note' as const,
      refId: n.id,
      label: n.title,
      color: color.get(n.subjectId) ?? '#3e63f2',
      subjectId: n.subjectId,
      focus: n.id === input.focusNoteId,
      ...at(nid(n.id)),
    })),
  ]
  const present = new Set(nodes.map((n) => n.id))
  const edges: GEdge[] = []
  for (const t of topics) if (present.has(sid(t.subjectId))) edges.push({ id: `h:${t.id}`, source: sid(t.subjectId), target: tid(t.id), kind: 'hierarquia', color: color.get(t.subjectId)! })
  for (const n of notes) {
    const parent = n.topicId && present.has(tid(n.topicId)) ? tid(n.topicId) : sid(n.subjectId)
    if (present.has(parent)) edges.push({ id: `h:${n.id}`, source: parent, target: nid(n.id), kind: 'hierarquia', color: color.get(n.subjectId)! })
  }
  const seen = new Set<string>()
  for (const [a, b] of citations) {
    const key = [a, b].sort().join('|')
    if (!present.has(a) || !present.has(b) || seen.has(key)) continue
    seen.add(key)
    edges.push({ id: `c:${key}`, source: a, target: b, kind: 'citacao', color: '#3e63f2' })
  }
  for (const l of input.links) if (present.has(l.source) && present.has(l.target)) edges.push({ id: `m:${l.id}`, source: l.source, target: l.target, kind: 'manual', color: '#f59e0b', linkId: l.id })
  return { nodes, edges }
}
