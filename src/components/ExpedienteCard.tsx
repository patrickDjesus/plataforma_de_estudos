import { useState } from 'react'
import { Gamepad2, Monitor } from 'lucide-react'
import { useKV } from '../db/kv'
import { EXP_KEY, importExpediente } from '../db/expediente'
import type { ExpDay } from '../lib/expediente'
import { playSfx } from '../lib/sfx'

const fmtDay = (d: string) => d.slice(8, 10) + '/' + d.slice(5, 7)

/** Caixa do Banco de dados para colar o código do jogo Expediente (PC). */
export function ExpedienteCard() {
  const list = useKV<ExpDay[]>(EXP_KEY, []) ?? []
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const go = async () => {
    if (!code.trim() || busy) return
    setBusy(true)
    const r = await importExpediente(code)
    setBusy(false)
    if (r.ok) {
      playSfx('cash')
      setMsg({ ok: true, text: `+${r.day.min} min de Banco · ${r.day.en}, nota ${r.day.nota}, ${r.day.ok}/${r.day.tot} pedidos.` })
      setCode('')
    } else {
      playSfx('bad')
      setMsg({ ok: false, text: r.why })
    }
  }
  const week = list.filter((d) => Date.now() - Date.parse(d.d) < 7 * 86_400_000)
  const weekMin = week.reduce((s, d) => s + d.min, 0)
  return (
    <div className="qm-card relative overflow-hidden rounded-[26px] p-5 text-white shadow-[0_18px_34px_-22px_rgba(15,23,42,0.8)]" style={{ background: 'linear-gradient(110deg, #0f172a, #1e3a8a)', animationDelay: '.32s' }}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-11 place-items-center rounded-2xl" style={{ background: 'linear-gradient(145deg, #60a5fa, #2563eb)', boxShadow: '0 10px 18px -10px #2563eb' }}>
          <Monitor className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-display text-[22px] leading-none font-extrabold uppercase">Expediente</div>
          <div className="mt-1 text-[12.5px] font-semibold text-white/75">Jogo do PC. Cole o código do fim do dia.</div>
        </div>
        {week.length > 0 && <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11.5px] font-extrabold">{weekMin} min na semana</span>}
      </div>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && go()}
          placeholder="EXP1-..."
          spellCheck={false}
          className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/[.08] px-3 py-2.5 font-mono text-[13px] text-white outline-none placeholder:text-white/40 focus:border-white/40"
        />
        <button
          onClick={go}
          disabled={!code.trim() || busy}
          className="act-btn inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-display text-[14px] font-bold text-white disabled:opacity-50"
          style={{ background: 'linear-gradient(145deg, #4ade80, #16a34a)', boxShadow: '0 10px 18px -10px #16a34a' }}
        >
          <Gamepad2 className="size-4" /> Importar
        </button>
      </div>
      {msg && <div className={`mt-2 text-[13px] font-bold ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{msg.text}</div>}
      {list.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5 text-[11.5px] font-bold">
          {list.slice(0, 5).map((d) => (
            <span key={d.id} className="rounded-full bg-black/25 px-2.5 py-1">
              {fmtDay(d.d)} · {d.en} · {d.nota} · {d.min} min
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
