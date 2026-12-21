import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  useStore,
  type Connection,
  type Edge,
  type Node,
  type NodeChange,
  type NodeProps,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { FilePlus2, FileText, Layers, Settings2, LocateFixed, Minus, Network, Play, Plus, RotateCcw, Search, Waypoints, X } from 'lucide-react'
import { db, uid } from '../db/db'
import { AREAS, useNotes, useSubjects, useTopics } from '../db/hooks'
import type { AreaId } from '../db/types'
import { AREA_COLOR, tint } from '../lib/colors'
import { buildGraph, islandRadii, topicWidth, type GNode } from '../lib/graph'
import { masteryColor, masteryLabel } from '../lib/mastery'
import { strengthLabel, topicStrength } from '../lib/strength'
import { MEMORY_LABEL, agoLabel, daysUntilReview, memoryColor, memoryState, type MemoryState } from '../lib/memory'
import { useMastery, useMemory } from '../db/mastery'
import { createNote, startTimer } from '../db/repo'
import { askConfirm } from '../components/confirm'
import { Capybara } from '../components/Capybara'
import { SubjectIcon } from '../components/SubjectIcon'
import { Btn, Card, PageHeader, Tabs, inputCls } from '../components/ui'
import { SubjectsPage } from './Subjects'

type NodeData = GNode & Record<string, unknown>
type IslandData = { color: string; rx: number; ry: number; label: string } & Record<string, unknown>
type Mode = 'forca' | 'memoria' | 'dominio'
type Filter = MemoryState | 'nunca' | null

/** Posições arrastadas à mão (o prefixo separa do layout antigo, que espalhava tudo). */
const POS = '2:'

interface Ctx {
  mode: Mode
  selected: string | null
  filter: Filter
  related: Set<string> | null
}
const MapCtx = createContext<Ctx>({ mode: 'forca', selected: null, filter: null, related: null })

const handleCls = '!h-2.5 !w-2.5 !border-2 !border-white !bg-brand opacity-0 transition group-hover:opacity-100'
const centerStyle = { left: '50%', top: '50%', opacity: 0, pointerEvents: 'none' as const, transform: 'translate(-50%,-50%)' }

function Handles({ link = true }: { link?: boolean }) {
  return (
    <>
      <Handle id="c-t" type="target" position={Position.Top} style={centerStyle} isConnectable={false} />
      <Handle id="c-s" type="source" position={Position.Top} style={centerStyle} isConnectable={false} />
      {link && <Handle id="link" type="source" position={Position.Right} className={handleCls} title="Arraste até outro ponto para ligar" />}
    </>
  )
}

const stateOf = (d: GNode): Filter => (d.memory === undefined ? 'nunca' : memoryState(d.memory))

/** Esmaece o que não é o foco atual (filtro da legenda ou item selecionado). */
function useDim(d: GNode) {
  const { filter, related } = useContext(MapCtx)
  if (related) return !related.has(d.id)
  if (filter && d.kind === 'topic') return stateOf(d) !== filter
  if (filter) return true
  return false
}

function IslandNode({ data }: NodeProps<Node<IslandData>>) {
  return (
    <div
      className="pointer-events-none rounded-[50%]"
      style={{
        width: data.rx * 2,
        height: data.ry * 2,
        background: `radial-gradient(ellipse at 50% 45%, ${tint(data.color, 0.09)}, ${tint(data.color, 0.035)} 70%)`,
        border: `1.5px solid ${tint(data.color, 0.16)}`,
      }}
    />
  )
}

/** Anel em gomos: um gomo por tópico, na cor da memória (ou do domínio). */
function TopicRing({ colors, size }: { colors: string[]; size: number }) {
  const r = size / 2 - 3
  const c = 2 * Math.PI * r
  const n = Math.max(1, colors.length)
  const gap = n > 1 ? Math.min(6, c / n / 3) : 0
  const seg = c / n - gap
  return (
    <svg width={size} height={size} className="absolute inset-0 -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e7e9ef" strokeWidth={4} />
      {colors.map((col, i) => (
        <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={col} strokeWidth={4} strokeLinecap="round" strokeDasharray={`${Math.max(0.5, seg)} ${c}`} strokeDashoffset={-(i * (seg + gap))} />
      ))}
    </svg>
  )
}

function SubjectNode({ data }: NodeProps<Node<NodeData>>) {
  const subjects = useSubjects()
  const { mode, selected } = useContext(MapCtx)
  const dim = useDim(data)
  const s = subjects.find((x) => x.id === data.refId)
  const colors =
    (data.ring as { memory?: number; mastery?: number; strength?: number }[] | undefined)?.map((t) =>
      mode === 'memoria' ? (t.memory === undefined ? '#d5d9e3' : memoryColor(t.memory)) : mode === 'forca' ? (t.strength === undefined ? '#d5d9e3' : masteryColor(t.strength)) : t.mastery === undefined ? '#d5d9e3' : masteryColor(t.mastery),
    ) ?? []
  const on = selected === data.id
  // Com o mapa afastado, a matéria cresce para continuar legível
  const zoom = useStore((st) => st.transform[2])
  const k = Math.min(3.2, Math.max(1, 0.62 / zoom))
  return (
    <div className={`map-node group flex flex-col items-center ${dim ? 'map-dim' : ''}`} style={{ transform: `scale(${k})` }}>
      <Handles link={false} />
      <div className={`relative grid h-[70px] w-[70px] place-items-center rounded-full bg-white transition ${on ? 'shadow-[0_0_0_5px_rgba(62,99,242,0.18),0_14px_30px_-12px_rgba(16,24,40,0.45)]' : 'shadow-[0_12px_28px_-14px_rgba(16,24,40,0.45)]'}`}>
        <TopicRing colors={colors} size={70} />
        <SubjectIcon subject={s} size={44} />
      </div>
      <span className="mt-1.5 rounded-full bg-white/90 px-2.5 py-0.5 font-display text-[13px] font-bold whitespace-nowrap text-ink shadow-[0_2px_8px_-4px_rgba(16,24,40,0.3)]">{data.label}</span>
    </div>
  )
}

function TopicNode({ data }: NodeProps<Node<NodeData>>) {
  const { mode, selected } = useContext(MapCtx)
  const dim = useDim(data)
  const on = selected === data.id
  const shown = mode === 'memoria' ? data.memory : mode === 'forca' ? data.strength : data.mastery
  const has = shown !== undefined
  const c = mode === 'memoria' ? memoryColor(data.memory) : masteryColor(shown)
  const late = (mode === 'memoria' && data.memory !== undefined && data.memory < 0.25) || (mode === 'forca' && data.strength !== undefined && data.strength < 40)
  return (
    <div
      className={`map-node group flex items-center gap-2 rounded-full border-[1.5px] bg-white py-1.5 pr-3 pl-2 text-[12.5px] font-semibold whitespace-nowrap transition ${dim ? 'map-dim' : ''} ${has ? 'text-ink' : 'border-dashed text-slate-500'}`}
      style={{
        maxWidth: topicWidth(data.label),
        borderColor: has ? tint(c, 0.55) : '#cbd5e1',
        boxShadow: on ? `0 0 0 4px ${tint(c, 0.3)}, 0 8px 18px -10px ${c}` : has ? `0 6px 14px -10px ${c}` : undefined,
        background: has ? `linear-gradient(90deg, ${tint(c, 0.14)}, #fff 70%)` : '#fff',
      }}
    >
      <Handles />
      <span className={`relative h-2.5 w-2.5 shrink-0 rounded-full ${late ? 'map-late' : ''}`} style={{ background: has ? c : '#cbd5e1', ['--late' as string]: tint(c, 0.5) }} />
      <span className="truncate">{data.label}</span>
      {mode !== 'memoria' && shown !== undefined && <span className="shrink-0 text-[10.5px] font-extrabold" style={{ color: c }}>{shown}%</span>}
    </div>
  )
}

function NoteNode({ data }: NodeProps<Node<NodeData>>) {
  const { selected } = useContext(MapCtx)
  const dim = useDim(data)
  const show = data.focus || selected === data.id
  return (
    <div className={`map-node group relative ${dim ? 'map-dim' : ''}`}>
      <Handles />
      <span
        className={`block rounded-full border-2 border-white transition group-hover:scale-125 ${data.focus ? 'h-5 w-5' : 'h-3.5 w-3.5'}`}
        style={{ background: data.color, boxShadow: `0 0 0 ${show ? 4 : 2}px ${tint(data.color, show ? 0.35 : 0.22)}` }}
      />
      <span
        className={`pointer-events-none absolute left-1/2 flex ${data.up ? 'bottom-full mb-1' : 'top-full mt-1'} max-w-[180px] -translate-x-1/2 items-center gap-1 rounded-lg bg-ink px-2 py-1 text-[11px] font-semibold whitespace-nowrap text-white shadow-lg transition ${show ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
      >
        <FileText size={11} className="shrink-0" />
        <span className="truncate">{data.label}</span>
      </span>
    </div>
  )
}

const nodeTypes = { subject: SubjectNode, topic: TopicNode, note: NoteNode, island: IslandNode }

/** Mapa e matérias: a casa das matérias. O mapa mostra a memória; a aba Matérias edita tópicos, pesos e prazos. */
export function MindMapPage({ tab = 'mapa' }: { tab?: 'mapa' | 'materias' }) {
  const navigate = useNavigate()
  return (
    <>
      <PageHeader
        icon={tab === 'mapa' ? <Waypoints size={24} /> : <Layers size={24} />}
        title="Mapa e matérias"
        subtitle={tab === 'mapa' ? 'Cada matéria é uma ilha. A cor do tópico mostra a força dele: o quanto você domina e ainda lembra.' : 'Áreas, matérias e tópicos. O planejador usa peso, obrigatoriedade e prazo.'}
        actions={
          <Tabs
            value={tab}
            onChange={(v) => navigate(v === 'mapa' ? '/mapa' : '/materias')}
            items={[
              { id: 'mapa', label: 'Mapa', icon: <Waypoints size={15} /> },
              { id: 'materias', label: 'Matérias', icon: <Layers size={15} /> },
            ]}
          />
        }
      />
      {tab === 'mapa' ? (
        <ReactFlowProvider>
          <MindMap />
        </ReactFlowProvider>
      ) : (
        <SubjectsPage embedded />
      )}
    </>
  )
}

function MindMap() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const subjects = useSubjects()
  const topics = useTopics()
  const notes = useNotes()
  const links = useLiveQuery(() => db.mapLinks.toArray(), [], [])
  const positions = useLiveQuery(
    async () => new Map((await db.mapPositions.toArray()).filter((p) => p.id.startsWith(POS)).map((p) => [p.id.slice(POS.length), { x: p.x, y: p.y }])),
    [],
    undefined,
  )
  const [areas, setAreas] = useState<AreaId[]>([])
  const [subjectFilter, setSubjectFilter] = useState<string[]>([])
  const focus = params.get('nota') ?? undefined
  const view: 'global' | 'local' = focus ? 'local' : 'global'
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState<Mode>('forca')
  const [filter, setFilter] = useState<Filter>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const mastery = useMastery()
  const memory = useMemory()
  const masteryMap = useMemo(() => new Map([...mastery.topics.entries()].map(([k, v]) => [k, v.value])), [mastery])
  const memoryMap = useMemo(() => new Map([...memory.entries()].map(([k, v]) => [k, v.value])), [memory])
  const { fitView, setCenter, zoomIn, zoomOut, getZoom } = useReactFlow()

  const graph = useMemo(
    () => (positions ? buildGraph({ subjects, topics, notes, links, positions, areas, subjectIds: subjectFilter, focusNoteId: focus, mastery: masteryMap, memory: memoryMap }) : { nodes: [], edges: [] }),
    [subjects, topics, notes, links, positions, areas, subjectFilter, focus, masteryMap, memoryMap],
  )

  const [nodes, setNodes, onNodesChangeRaw] = useNodesState<Node<NodeData>>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([])

  useEffect(() => {
    const ring = new Map<string, { memory?: number; mastery?: number; strength?: number }[]>()
    for (const n of graph.nodes) if (n.kind === 'topic') ring.set(n.subjectId, [...(ring.get(n.subjectId) ?? []), { memory: n.memory, mastery: n.mastery, strength: n.strength }])
    // Nota acima do tópico mostra o nome para cima, para não cobrir o tópico
    const byId = new Map(graph.nodes.map((n) => [n.id, n]))
    const parent = new Map(graph.edges.filter((e) => e.kind === 'hierarquia').map((e) => [e.target, byId.get(e.source)]))
    setNodes(
      graph.nodes.map((n) => ({
        id: n.id,
        type: n.kind,
        position: { x: n.x, y: n.y },
        data: (n.kind === 'subject' ? { ...n, ring: ring.get(n.refId) ?? [] } : n.kind === 'note' ? { ...n, up: n.y < (parent.get(n.id)?.y ?? n.y) } : n) as NodeData,
        origin: [0.5, 0.5] as [number, number],
        zIndex: n.kind === 'note' ? 3 : n.kind === 'subject' ? 2 : 1,
      })),
    )
    setEdges(
      graph.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: 'c-s',
        targetHandle: 'c-t',
        type: 'straight',
        animated: e.kind === 'citacao',
        data: { kind: e.kind, linkId: e.linkId },
      })),
    )
  }, [graph, setNodes, setEdges])

  // Ilhas acompanham os nós: o contorno abraça a matéria e tudo o que é dela
  const islands = useMemo(() => {
    const out: Node<IslandData>[] = []
    for (const s of nodes) {
      if (s.data.kind !== 'subject') continue
      let rx = 120
      let ry = 60
      for (const n of nodes) {
        if (n.data.subjectId !== s.data.refId || n.id === s.id) continue
        const half = n.data.kind === 'topic' ? topicWidth(n.data.label) / 2 : 10
        rx = Math.max(rx, Math.abs(n.position.x - s.position.x) + half)
        ry = Math.max(ry, Math.abs(n.position.y - s.position.y) + (n.data.kind === 'topic' ? 18 : 10))
      }
      ;({ rx, ry } = islandRadii(rx, ry))
      out.push({
        id: `i:${s.data.refId}`,
        type: 'island',
        position: { x: s.position.x, y: s.position.y },
        origin: [0.5, 0.5],
        data: { color: s.data.color, rx, ry, label: s.data.label },
        // Tamanho já conhecido: a ilha não passa pela medição (as mudanças dela são ignoradas)
        width: rx * 2,
        height: ry * 2,
        measured: { width: rx * 2, height: ry * 2 },
        draggable: false,
        selectable: false,
        focusable: false,
        zIndex: -1,
      })
    }
    return out
  }, [nodes])

  const onNodesChange = useCallback((changes: NodeChange<Node<NodeData>>[]) => onNodesChangeRaw(changes.filter((c) => !('id' in c) || !c.id.startsWith('i:'))), [onNodesChangeRaw])

  // Arrastar a matéria leva a ilha inteira; arrastar o tópico leva as notas dele
  const drag = useRef<{ id: string; start: { x: number; y: number }; members: Map<string, { x: number; y: number }> } | null>(null)
  const membersOf = (node: Node<NodeData>) => {
    const d = node.data
    if (d.kind === 'subject') return nodes.filter((n) => n.id !== node.id && n.data.subjectId === d.refId)
    if (d.kind === 'topic') return nodes.filter((n) => edges.some((e) => e.source === node.id && e.target === n.id && n.data.kind === 'note' && (e.data as { kind: string }).kind === 'hierarquia'))
    return []
  }
  const onNodeDragStart = (_: unknown, node: Node) => {
    const n = node as Node<NodeData>
    drag.current = { id: n.id, start: { ...n.position }, members: new Map(membersOf(n).map((m) => [m.id, { ...m.position }])) }
  }
  const onNodeDrag = (_: unknown, node: Node) => {
    const d = drag.current
    if (!d || d.id !== node.id || !d.members.size) return
    const dx = node.position.x - d.start.x
    const dy = node.position.y - d.start.y
    setNodes((ns) => ns.map((n) => (d.members.has(n.id) ? { ...n, position: { x: d.members.get(n.id)!.x + dx, y: d.members.get(n.id)!.y + dy } } : n)))
  }
  const onNodeDragStop = async (_: unknown, node: Node) => {
    const d = drag.current
    drag.current = null
    const ids = new Set([node.id, ...(d?.members.keys() ?? [])])
    const moved = nodes.filter((n) => ids.has(n.id)).map((n) => (n.id === node.id ? { ...n, position: node.position } : n))
    await db.mapPositions.bulkPut(moved.map((n) => ({ id: POS + n.id, x: n.position.x, y: n.position.y })))
  }

  // Ao selecionar, destaca o item e o que está ligado a ele
  const related = useMemo(() => {
    if (!selected) return null
    const set = new Set([selected])
    for (const e of edges) {
      if (e.source === selected) set.add(e.target)
      if (e.target === selected) set.add(e.source)
    }
    const sel = nodes.find((n) => n.id === selected)
    if (sel?.data.kind === 'subject') for (const n of nodes) if (n.data.subjectId === sel.data.refId) set.add(n.id)
    return set
  }, [selected, edges, nodes])

  const styledEdges = useMemo(() => {
    const color = new Map(subjects.map((s) => [s.id, s.color]))
    const byId = new Map(nodes.map((n) => [n.id, n]))
    return edges.map((e) => {
      const kind = (e.data as { kind: string }).kind
      const src = byId.get(e.source)
      const c = color.get(src?.data.subjectId ?? '') ?? '#94a3b8'
      const lit = related ? related.has(e.source) && related.has(e.target) : !filter
      const op = related || filter ? (lit ? 1 : 0.12) : 1
      const style =
        kind === 'hierarquia'
          ? { stroke: c, strokeOpacity: related ? (lit ? 0.5 : 0.05) : filter ? 0.08 : 0.3, strokeWidth: src?.data.kind === 'subject' ? 1.8 : 1.2 }
          : kind === 'citacao'
            ? { stroke: '#3e63f2', strokeWidth: 1.8, strokeDasharray: '5 5', opacity: op }
            : { stroke: '#f59e0b', strokeWidth: 2.2, opacity: op }
      // Só a ligação feita à mão é clicável (para apagar); as outras não roubam o clique dos pontinhos
      return { ...e, style, zIndex: kind === 'hierarquia' ? 0 : 4, interactionWidth: kind === 'manual' ? 16 : 0, selectable: kind === 'manual', focusable: kind === 'manual' }
    })
  }, [edges, nodes, subjects, related, filter])

  const fitKey = `${focus}|${areas.join()}|${subjectFilter.join()}|${graph.nodes.length > 0}`
  useEffect(() => {
    const t = window.setTimeout(() => fitView({ padding: 0.06, duration: 450, maxZoom: 1.15, minZoom: 0.05 }), 60)
    return () => window.clearTimeout(t)
  }, [fitKey, fitView])

  useEffect(() => setSelected(null), [focus])

  const onConnect = useCallback(
    async (c: Connection) => {
      if (!c.source || !c.target || c.source === c.target) return
      const dup = links.some((l) => (l.source === c.source && l.target === c.target) || (l.source === c.target && l.target === c.source))
      if (!dup) await db.mapLinks.add({ id: uid(), source: c.source, target: c.target, createdAt: Date.now() })
    },
    [links],
  )

  const resetLayout = async () => {
    if (!(await askConfirm('Voltar tudo para a organização automática? As ligações continuam.', false))) return
    await db.mapPositions.clear()
  }

  // Contagem da legenda: estado da memória de cada tópico visível
  const counts = useMemo(() => {
    const c: Record<Exclude<Filter, null>, number> = { fresco: 0, bom: 0, esquecendo: 0, revisar: 0, nunca: 0 }
    for (const n of graph.nodes) if (n.kind === 'topic') c[stateOf(n) as Exclude<Filter, null>]++
    return c
  }, [graph])

  const q = query.trim().toLowerCase()
  const matches = q ? graph.nodes.filter((n) => n.kind !== 'subject' && n.label.toLowerCase().includes(q)).slice(0, 7) : []
  const goTo = (n: GNode) => {
    const live = nodes.find((x) => x.id === n.id)
    setSelected(n.id)
    setFilter(null)
    setQuery('')
    if (live) setCenter(live.position.x, live.position.y, { zoom: 1.2, duration: 500 })
  }

  const sel = nodes.find((n) => n.id === selected)?.data

  /** Seleciona e leva a câmera até lá (a ilha inteira, no caso de matéria). */
  const focusOn = (id: string) => {
    const n = nodes.find((x) => x.id === id)
    if (!n) return
    setSelected(id)
    if (n.data.kind === 'subject') fitView({ nodes: [{ id: `i:${n.data.refId}` }], padding: 0.12, duration: 500, maxZoom: 1.3 })
    else setCenter(n.position.x, n.position.y, { zoom: Math.max(1.1, getZoom()), duration: 500 })
  }

  return (
    <MapCtx.Provider value={{ mode, selected, filter, related }}>
      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-line px-4 py-3">
          <Tabs
            value={view}
            onChange={(v) => {
              if (v === 'global') setParams({})
              else {
                const pick = sel?.kind === 'note' ? sel.refId : (notes.find((n) => n.content.replace(/<[^>]+>/g, '').trim()) ?? notes[0])?.id
                if (pick) setParams({ nota: pick })
              }
            }}
            items={[
              { id: 'global', label: 'Tudo', icon: <Network size={15} /> },
              { id: 'local', label: 'Uma nota', icon: <FileText size={15} /> },
            ]}
          />
          <div className="relative w-full sm:w-60">
            <Search size={15} className="absolute top-3 left-3 text-muted" />
            <input
              className={`${inputCls} pl-9`}
              placeholder={view === 'local' ? `Foco: ${notes.find((n) => n.id === focus)?.title ?? ''}` : 'Achar tópico ou nota'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && matches[0] && goTo(matches[0])}
            />
            {(matches.length > 0 || (view === 'local' && q)) && (
              <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-line bg-white shadow-lg">
                {(view === 'local' ? notes.filter((n) => n.title.toLowerCase().includes(q)).slice(0, 7).map((n) => ({ id: `n:${n.id}`, kind: 'note' as const, refId: n.id, label: n.title, color: subjects.find((s) => s.id === n.subjectId)?.color ?? '#3e63f2' })) : matches).map((n) => (
                  <button
                    key={n.id}
                    onClick={() => {
                      if (view === 'local') {
                        setParams({ nota: n.refId })
                        setQuery('')
                      } else goTo(n as GNode)
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50"
                  >
                    {n.kind === 'note' ? <FileText size={13} style={{ color: n.color }} className="shrink-0" /> : <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: memoryColor((n as GNode).memory) }} />}
                    <span className="truncate">{n.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex rounded-xl bg-[#f1f2f5] p-1" role="tablist" aria-label="Cor dos tópicos">
            {(
              [
                ['forca', 'Força'],
                ['memoria', 'Memória'],
                ['dominio', 'Domínio'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                role="tab"
                aria-selected={mode === id}
                onClick={() => {
                  setMode(id)
                  setFilter(null)
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${mode === id ? 'bg-white text-ink shadow-sm' : 'text-slate-500 hover:text-ink'}`}
                title={id === 'forca' ? 'Domínio e memória juntos: vermelho é onde você está mais fraco agora' : id === 'memoria' ? 'Verde quando você estudou faz pouco tempo, vermelho quando já está esquecendo' : 'Quanto você domina o tópico pelas questões, revisões e tempo de estudo'}
              >
                {label}
              </button>
            ))}
          </div>
          <button onClick={resetLayout} className="order-last ml-auto inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50" title="Voltar tudo para a organização automática">
            <RotateCcw size={14} /> Reorganizar
          </button>
          <span className="mx-0.5 hidden h-6 w-px bg-line lg:block" />
          <div className="flex flex-wrap items-center gap-1.5">
            {AREAS.map((a) => {
              const on = areas.includes(a.id)
              return (
                <button
                  key={a.id}
                  onClick={() => setAreas(on ? areas.filter((x) => x !== a.id) : [...areas, a.id])}
                  className="rounded-full border px-3 py-1 text-xs font-semibold transition"
                  style={on ? { background: AREA_COLOR[a.id], borderColor: AREA_COLOR[a.id], color: '#fff' } : { borderColor: tint(AREA_COLOR[a.id], 0.35), color: AREA_COLOR[a.id] }}
                >
                  {a.name}
                </button>
              )
            })}
            <span className="flex flex-wrap items-center gap-0.5 pl-1">
              {subjects
                .filter((s) => !areas.length || areas.includes(s.areaId))
                .map((s) => {
                  const on = subjectFilter.includes(s.id)
                  const off = subjectFilter.length > 0 && !on
                  return (
                    <button
                      key={s.id}
                      title={s.name}
                      aria-label={s.name}
                      aria-pressed={on}
                      onClick={() => setSubjectFilter(on ? subjectFilter.filter((x) => x !== s.id) : [...subjectFilter, s.id])}
                      className={`rounded-xl p-0.5 transition hover:-translate-y-0.5 ${on ? 'ring-2' : ''} ${off ? 'opacity-35 grayscale hover:opacity-80' : ''}`}
                      style={{ ['--tw-ring-color' as string]: s.color }}
                    >
                      <SubjectIcon subject={s} size={26} />
                    </button>
                  )
                })}
            </span>
          </div>
        </div>

        <div className="relative h-[calc(100vh-268px)] min-h-[480px] bg-[#fbfbfd]">
          {subjects.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <Capybara pose="pensando" size={140} />
              <p className="mt-2 max-w-sm text-sm text-muted">Cadastre matérias e tópicos, escreva notas e use [[Nome da nota]] para ver suas ideias se conectando aqui.</p>
            </div>
          ) : (
            <ReactFlow
              nodes={[...(islands as Node[]), ...nodes]}
              edges={styledEdges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange as (c: NodeChange[]) => void}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              connectionMode={ConnectionMode.Loose}
              onNodeDragStart={onNodeDragStart}
              onNodeDrag={onNodeDrag}
              onNodeDragStop={onNodeDragStop}
              onNodeDoubleClick={(_, node) => {
                const d = node.data as NodeData
                if (d.kind === 'note') navigate(`/caderno/${d.refId}`)
              }}
              onNodeClick={(_, node) => {
                if (node.id.startsWith('i:')) return
                const d = node.data as NodeData
                if (view === 'local' && d.kind === 'note' && d.refId !== focus) setParams({ nota: d.refId })
                else if (selected === node.id) setSelected(null)
                else if (d.kind === 'subject') focusOn(node.id)
                else setSelected(node.id)
              }}
              onPaneClick={() => setSelected(null)}
              onEdgeClick={async (_, edge) => {
                const linkId = (edge.data as { linkId?: string } | undefined)?.linkId
                if (linkId && (await askConfirm('Remover esta ligação feita à mão?'))) await db.mapLinks.delete(linkId)
              }}
              deleteKeyCode={null}
              minZoom={0.05}
              maxZoom={2}
              proOptions={{ hideAttribution: true }}
            >
              <Background variant={BackgroundVariant.Dots} gap={24} size={1.3} color="#dfe2ea" />
            </ReactFlow>
          )}

          {/* Zoom */}
          <div className="absolute bottom-4 left-4 z-10 flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-[0_8px_20px_-12px_rgba(16,24,40,0.35)]">
            {[
              { icon: <Plus size={16} />, label: 'Aproximar', run: () => zoomIn({ duration: 250 }) },
              { icon: <Minus size={16} />, label: 'Afastar', run: () => zoomOut({ duration: 250 }) },
              { icon: <LocateFixed size={16} />, label: 'Ver tudo', run: () => fitView({ padding: 0.06, duration: 450 }) },
            ].map((b, i) => (
              <button key={b.label} onClick={b.run} title={b.label} aria-label={b.label} className={`grid h-9 w-9 place-items-center text-slate-600 transition hover:bg-slate-50 hover:text-ink ${i ? 'border-t border-line' : ''}`}>
                {b.icon}
              </button>
            ))}
          </div>

          {sel && <SidePanel data={sel} nodes={nodes} memory={memory} mastery={mastery} onClose={() => setSelected(null)} onSelect={focusOn} />}
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-2 border-t border-line px-4 py-3 text-xs">
          {mode === 'memoria' ? (
            <>
              {(['fresco', 'bom', 'esquecendo', 'revisar', 'nunca'] as const).map((k) => {
                const c = k === 'nunca' ? '#cbd5e1' : memoryColor({ fresco: 0.95, bom: 0.62, esquecendo: 0.38, revisar: 0.1 }[k])
                const on = filter === k
                return (
                  <button
                    key={k}
                    onClick={() => {
                      setSelected(null)
                      setFilter(on ? null : k)
                      if (!on) fitView({ padding: 0.06, duration: 450 })
                    }}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold transition ${on ? 'text-white' : 'border-line bg-white text-slate-600 hover:border-slate-300'}`}
                    style={on ? { background: k === 'nunca' ? '#64748b' : c, borderColor: 'transparent' } : undefined}
                    title="Clique para destacar só esses tópicos"
                  >
                    <span className={`h-2.5 w-2.5 rounded-full ${k === 'nunca' ? 'border border-dashed border-slate-400' : ''}`} style={{ background: on ? '#fff' : k === 'nunca' ? 'transparent' : c }} />
                    {k === 'nunca' ? 'Nunca estudado' : MEMORY_LABEL[k]}
                    <span className={on ? 'text-white/80' : 'text-muted'}>{counts[k]}</span>
                  </button>
                )
              })}
            </>
          ) : (
            <span className="flex items-center gap-2 text-muted">
              <span className="h-2 w-16 rounded-full" style={{ background: 'linear-gradient(90deg,#ef4444,#f97316,#eab308,#84cc16,#10b981)' }} /> {mode === 'forca' ? 'força do tópico (fraco → forte)' : 'domínio do tópico (fraco → dominado)'}
            </span>
          )}
          <span className="ml-auto hidden text-muted xl:block">Arraste a matéria para levar a ilha junto · puxe da bolinha lateral até outro ponto para ligar · duplo clique abre a nota</span>
        </div>
      </Card>
    </MapCtx.Provider>
  )
}

function SidePanel({
  data,
  nodes,
  memory,
  mastery,
  onClose,
  onSelect,
}: {
  data: GNode
  nodes: Node<NodeData>[]
  memory: ReturnType<typeof useMemory>
  mastery: ReturnType<typeof useMastery>
  onClose: () => void
  onSelect: (id: string) => void
}) {
  const navigate = useNavigate()
  const subjects = useSubjects()
  const notes = useNotes()
  const subject = subjects.find((s) => s.id === data.subjectId)

  let body: React.ReactNode = null
  if (data.kind === 'topic') {
    const m = memory.get(data.refId)
    const mv = mastery.topics.get(data.refId)?.value
    const c = memoryColor(m?.value)
    const tn = notes.filter((n) => n.topicId === data.refId)
    const wait = m ? daysUntilReview(m) : 0
    body = (
      <>
        <div className="rounded-2xl p-3.5" style={{ background: m ? tint(c, 0.12) : '#f6f7f9' }}>
          <div className="flex items-center justify-between text-xs font-bold" style={{ color: m ? `color-mix(in srgb, ${c} 75%, #000)` : '#64748b' }}>
            <span>{m ? MEMORY_LABEL[m.state] : 'Nunca estudado'}</span>
            {m && <span>{Math.round(m.value * 100)}%</span>}
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
            <div className="essential-motion h-full rounded-full transition-[width] duration-700" style={{ width: `${m ? Math.max(4, m.value * 100) : 0}%`, background: c }} />
          </div>
          <p className="mt-2.5 text-xs text-slate-600">
            {m ? (
              <>
                Último contato <b>{agoLabel(m.last)}</b>, {m.days} {m.days === 1 ? 'dia' : 'dias'} de estudo.{' '}
                {wait > 0 ? `Fica vermelho em ${wait} ${wait === 1 ? 'dia' : 'dias'}.` : 'Uma revisão rápida já deixa verde de novo.'}
              </>
            ) : (
              'Conclua o tópico, estude com o cronômetro ou escreva uma nota sobre ele para começar a contar.'
            )}
          </p>
        </div>
        {(mv !== undefined || m) && (
          <div className="mt-3 flex items-center justify-between rounded-xl border border-line px-3 py-2 text-xs">
            <span className="text-muted">Força</span>
            <span className="font-bold" style={{ color: masteryColor(topicStrength(mv, m?.value)) }}>
              {topicStrength(mv, m?.value)}% · {strengthLabel(topicStrength(mv, m?.value))}
            </span>
          </div>
        )}
        {mv !== undefined && (
          <div className="mt-2 flex items-center justify-between rounded-xl border border-line px-3 py-2 text-xs">
            <span className="text-muted">Domínio</span>
            <span className="font-bold" style={{ color: masteryColor(mv) }}>
              {mv}% · {masteryLabel(mv)}
            </span>
          </div>
        )}
        <p className="mt-4 mb-1.5 text-[11px] font-bold tracking-wide text-muted uppercase">Notas</p>
        {tn.length ? (
          <div className="space-y-1">
            {tn.map((n) => (
              <button key={n.id} onClick={() => navigate(`/caderno/${n.id}`)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] font-semibold hover:bg-slate-50">
                <FileText size={13} style={{ color: data.color }} className="shrink-0" />
                <span className="truncate">{n.title}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted">Nenhuma nota ainda.</p>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Btn
            variant="primary"
            className="!px-3 !text-xs"
            onClick={() => void startTimer({ subjectId: data.subjectId, topicId: data.refId, label: data.label })}
          >
            <Play size={14} /> Estudar
          </Btn>
          <Btn
            className="!px-3 !text-xs"
            onClick={async () => {
              const id = await createNote(data.subjectId, data.refId, data.label)
              navigate(`/caderno/${id}`)
            }}
          >
            <FilePlus2 size={14} /> Nova nota
          </Btn>
        </div>
      </>
    )
  } else if (data.kind === 'subject') {
    const ts = nodes.filter((n) => n.data.kind === 'topic' && n.data.subjectId === data.refId).map((n) => n.data)
    const studied = ts.filter((t) => t.memory !== undefined).sort((a, b) => a.memory! - b.memory!)
    const avg = studied.length ? studied.reduce((a, t) => a + t.memory!, 0) / studied.length : undefined
    body = (
      <>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-[#f6f7f9] p-3">
            <p className="text-[11px] font-semibold text-muted">Memória média</p>
            <p className="font-display text-xl font-bold" style={{ color: memoryColor(avg) }}>
              {avg === undefined ? '—' : `${Math.round(avg * 100)}%`}
            </p>
          </div>
          <div className="rounded-2xl bg-[#f6f7f9] p-3">
            <p className="text-[11px] font-semibold text-muted">Já estudados</p>
            <p className="font-display text-xl font-bold">
              {studied.length}
              <span className="text-sm text-muted">/{ts.length}</span>
            </p>
          </div>
        </div>
        <Btn className="mt-3 w-full !py-2 !text-xs" onClick={() => navigate(`/materias?m=${data.refId}`)}>
          <Settings2 size={14} /> Tópicos e ajustes
        </Btn>
        <p className="mt-4 mb-1.5 text-[11px] font-bold tracking-wide text-muted uppercase">{studied.length ? 'Revisar primeiro' : 'Tópicos'}</p>
        <div className="max-h-56 space-y-0.5 overflow-y-auto">
          {(studied.length ? studied.slice(0, 8) : ts.slice(0, 8)).map((t) => (
            <button key={t.id} onClick={() => onSelect(t.id)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] font-semibold hover:bg-slate-50">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: memoryColor(t.memory) }} />
              <span className="min-w-0 flex-1 truncate">{t.label}</span>
              {t.memory !== undefined && <span className="shrink-0 text-[11px] whitespace-nowrap text-muted">{agoLabel(memory.get(t.refId)!.last)}</span>}
            </button>
          ))}
        </div>
      </>
    )
  } else {
    const note = notes.find((n) => n.id === data.refId)
    body = (
      <>
        {note && <p className="text-xs text-muted">Editada {agoLabel(note.updatedAt)}.</p>}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Btn variant="primary" className="!px-3 !text-xs" onClick={() => navigate(`/caderno/${data.refId}`)}>
            <FileText size={14} /> Abrir
          </Btn>
          <Btn className="!px-3 !text-xs" onClick={() => navigate(`/mapa?nota=${data.refId}`)}>
            <Network size={14} /> Conexões
          </Btn>
        </div>
      </>
    )
  }

  return (
    <div key={data.id} className="map-panel absolute top-4 right-4 z-20 w-[290px] max-w-[calc(100%-2rem)] rounded-[22px] border border-line bg-white p-4 shadow-[0_24px_48px_-20px_rgba(16,24,40,0.4)]">
      <div className="mb-3 flex items-start gap-2.5">
        {data.kind === 'subject' ? <SubjectIcon subject={subject} size={34} /> : <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl" style={{ background: tint(data.color, 0.14), color: data.color }}>{data.kind === 'note' ? <FileText size={16} /> : <span className="h-3 w-3 rounded-full" style={{ background: memoryColor(data.memory) }} />}</span>}
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold text-muted">{data.kind === 'subject' ? 'Matéria' : subject?.name}</p>
          <p className="font-display text-[15px] leading-tight font-bold">{data.label}</p>
        </div>
        <button onClick={onClose} aria-label="Fechar" className="rounded-lg p-1 text-muted transition hover:bg-slate-100 hover:text-ink">
          <X size={16} />
        </button>
      </div>
      {body}
    </div>
  )
}
