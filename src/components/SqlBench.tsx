import { useMemo, useRef, type ReactNode } from 'react'
import { Database as DbIcon, Play, RotateCcw, Send } from 'lucide-react'
import { freshDb, type StepOut } from '../lib/sqlEngine'
import { CodeEditor, IdeWindow } from './CodeEditor'
import { SchemaPanel, TerminalLog, useLiveDb } from './SqlLab'
import { ide } from './ideButton'

/** Bancada de SQL dos modos de jogo: tabelas à esquerda, editor e terminal. */
export function SqlBench({
  setup,
  dbKey,
  file,
  code,
  setCode,
  onSubmit,
  submitLabel = 'Entregar',
  busy = false,
  goal,
  actions,
  side,
  peekHint,
  onRan,
}: {
  setup: string
  dbKey: string
  file: string
  code: string
  setCode: (v: string) => void
  onSubmit?: () => void
  submitLabel?: string
  busy?: boolean
  goal?: ReactNode
  actions?: ReactNode
  side?: ReactNode
  peekHint?: string
  /** Recebe o resultado de cada Rodar (o Caso usa para achar pistas). */
  onRan?: (out: StepOut[]) => void
}) {
  const live = useLiveDb(() => freshDb(setup), dbKey)
  const codeRef = useRef(code)
  codeRef.current = code
  const run = () => {
    const out = live.run(codeRef.current)
    if (out) onRan?.(out)
  }
  const sqlSchema = useMemo(() => Object.fromEntries(live.schema.map((t) => [t.name, t.columns.map((c) => c.name)])), [live.schema])
  return (
    <IdeWindow
      file={file}
      goal={goal}
      peekHint={peekHint}
      actions={
        <>
          {actions}
          <button
            onClick={async () => {
              await live.reset()
              live.setLog([])
            }}
            {...ide('ghost')}
            title="Volta o banco ao original"
          >
            <RotateCcw size={13} /> Restaurar
          </button>
          <button onClick={run} disabled={!live.ready} {...ide('run')} title="Shift+Enter">
            <Play size={13} fill="currentColor" /> Rodar
          </button>
          {onSubmit && (
            <button onClick={onSubmit} disabled={busy || !code.trim()} {...ide('send')} title="Ctrl+Shift+Enter">
              <Send size={13} /> {submitLabel}
            </button>
          )}
        </>
      }
    >
      {live.err && <div className="bg-rose-500/10 px-4 py-2 text-[12.5px] text-rose-300">{live.err}</div>}
      <div className="grid lg:grid-cols-[240px_minmax(0,1fr)]">
        <div className="thin-scroll max-h-[200px] overflow-y-auto border-b border-white/5 p-4 lg:max-h-[460px] lg:border-r lg:border-b-0">
          {side}
          <div className="mb-2 flex items-center gap-1.5 text-[10.5px] font-bold tracking-wider text-[#596071] uppercase">
            <DbIcon size={12} /> Tabelas
          </div>
          <SchemaPanel schema={live.schema} onPeek={(t) => live.run(`SELECT * FROM ${t} LIMIT 1000;`)} />
        </div>
        <CodeEditor value={code} onChange={setCode} lang="sql" bare onRun={run} onSubmit={onSubmit} schema={sqlSchema} />
      </div>
      <TerminalLog log={live.log} onClear={() => live.setLog([])} />
    </IdeWindow>
  )
}
