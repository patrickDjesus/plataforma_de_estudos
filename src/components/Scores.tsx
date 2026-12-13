import type { OfficeProject, SqlProject } from '../db/types'

/** Notas por critério da avaliação final do projeto de código. */
export function Scores({ s }: { s: NonNullable<OfficeProject['scores']> | NonNullable<SqlProject['scores']> }) {
  const rows: [string, number][] =
    'eficiencia' in s
      ? [
          ['Clareza', s.clareza],
          ['Eficiência', s.eficiencia],
          ['Segurança', s.seguranca],
          ['Entregas', s.testes],
        ]
      : [
          ['Clareza', s.clareza],
          ['Casos de borda', s.bordas],
          ['Organização', s.organizacao],
          ['Entregas', s.testes],
        ]
  return (
    <div className="mt-3 space-y-1.5">
      {rows.map(([l, v]) => (
        <div key={l} className="flex items-center gap-2 text-xs">
          <span className="w-24 shrink-0 font-semibold text-slate-600">{l}</span>
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white">
            <span className="block h-full rounded-full" style={{ width: `${v * 10}%`, background: v >= 8 ? '#22b573' : v >= 6 ? '#eab308' : '#ef4444' }} />
          </span>
          <b className="w-5 text-right tabular-nums">{v}</b>
        </div>
      ))}
    </div>
  )
}
