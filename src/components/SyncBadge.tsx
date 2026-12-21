import { useEffect, useState } from 'react'
import { CloudOff, Copy, LogIn, Mail, RefreshCw } from 'lucide-react'
import { Btn, Modal, inputCls } from './ui'
import { retrySync, syncDiagnostics, useSyncStatus } from '../lib/cloud'
import { sendLoginLink, signOut, supabaseConfigured, useAuthEmail } from '../lib/supabase'

/** Aviso da nuvem ao lado do cronômetro: só aparece quando precisa de você (erro, sem nuvem ou entrar). */
export function SyncBadge() {
  const s = useSyncStatus()
  const [open, setOpen] = useState(false)
  if (s === 'erro' || (s === 'local' && !supabaseConfigured)) {
    const local = s === 'local'
    return (
      <>
        <button
          onClick={() => setOpen(true)}
          className={`flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-bold transition hover:brightness-95 ${local ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200' : 'bg-rose-50 text-rose-600'}`}
          title="Clique para ver o motivo"
        >
          <CloudOff size={16} />
          {local ? 'Só neste aparelho' : 'Nuvem com problema'}
        </button>
        <SyncInfo open={open} onClose={() => setOpen(false)} />
      </>
    )
  }
  if (s !== 'entrar' || !supabaseConfigured) return null
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-full bg-brand px-2.5 py-1.5 text-xs font-semibold text-white transition hover:brightness-95"
        title="Entre com seu e-mail para salvar na nuvem e usar a IA."
      >
        <LogIn size={16} />
        Entrar
      </button>
      <LoginModal open={open} onClose={() => setOpen(false)} />
    </>
  )
}

/** Diagnóstico da nuvem: o motivo exato, quanto falta subir e um botão para tentar de novo. */
function SyncInfo({ open, onClose }: { open: boolean; onClose: () => void }) {
  const status = useSyncStatus()
  const [d, setD] = useState(syncDiagnostics)
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!open) return
    setD(syncDiagnostics())
    const t = window.setInterval(() => setD(syncDiagnostics()), 1000)
    return () => window.clearInterval(t)
  }, [open, status])
  const ok = status === 'sincronizado'
  const text = `status=${d.status} | ${d.message} | ${d.raw || 'sem detalhe'} | fila=${d.pending} | tentativas=${d.attempts} | ultimo_ok=${d.lastOkAt ? new Date(d.lastOkAt).toLocaleString('pt-BR') : 'nunca'} | claude=${d.hasClaude}`
  return (
    <Modal open={open} onClose={onClose} title={ok ? 'Nuvem conectada' : 'Nuvem'}>
      <div className="space-y-4 text-sm">
        {ok ? (
          <p className="font-semibold text-emerald-700">Conectou! O que estava guardado aqui já está subindo.</p>
        ) : d.status === 'local' ? (
          <p className="text-slate-700">Este navegador não está ligado à nuvem. O que você fizer aqui fica só neste aparelho até a conexão voltar.</p>
        ) : (
          <p className="text-slate-700">{d.message || 'A nuvem não está respondendo.'}</p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-[#f6f7f9] p-3">
            <div className="text-[11px] font-semibold text-muted">Esperando para subir</div>
            <div className="font-display text-xl font-bold">{d.pending}</div>
          </div>
          <div className="rounded-xl bg-[#f6f7f9] p-3">
            <div className="text-[11px] font-semibold text-muted">Última resposta da nuvem</div>
            <div className="text-sm font-bold">{d.lastOkAt ? new Date(d.lastOkAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'nesta visita, nenhuma'}</div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Btn variant="primary" onClick={() => retrySync()}>
            <RefreshCw size={15} /> Tentar de novo
          </Btn>
          <Btn onClick={() => window.location.reload()}>Recarregar página</Btn>
          <Btn
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text)
                setCopied(true)
              } catch {
                /* sem área de transferência: dá para tirar print */
              }
            }}
          >
            <Copy size={15} /> {copied ? 'Copiado' : 'Copiar detalhes'}
          </Btn>
        </div>
        <p className="text-xs text-muted">Nada se perde: o que está neste navegador sobe assim que a nuvem responder. Só não limpe os dados do navegador.</p>
        {/* detalhe técnico só para quem abre (assustava no celular) */}
        <details className="text-[11.5px] text-muted">
          <summary className="cursor-pointer font-semibold">Detalhes técnicos</summary>
          <div className="mt-2 rounded-xl border border-line px-3 py-2 font-mono break-all text-slate-600">{text}</div>
        </details>
      </div>
    </Modal>
  )
}

function LoginModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const email = useAuthEmail()
  return (
    <Modal open={open} onClose={onClose} title={email ? 'Sua conta' : 'Entrar'}>
      {email ? (
        <div className="space-y-4">
          <p className="text-sm text-muted">
            Conectado como <b className="text-ink">{email}</b>. Seus dados ficam salvos na nuvem e sincronizam entre os seus aparelhos.
          </p>
          <Btn
            variant="danger"
            onClick={async () => {
              await signOut()
              onClose()
            }}
          >
            Sair desta conta
          </Btn>
        </div>
      ) : (
        <LoginForm />
      )}
    </Modal>
  )
}

/** Formulário de entrada por link no e-mail. */
export function LoginForm() {
  const [address, setAddress] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState('')

  const send = async () => {
    if (!address.includes('@')) return setError('Digite um e-mail válido.')
    setState('sending')
    setError('')
    const err = await sendLoginLink(address).catch((e: Error) => e.message)
    if (err) {
      setError(/rate|seconds/i.test(err) ? 'Muitos pedidos seguidos. Espere um minuto e tente de novo.' : 'Não consegui mandar o link. Tente de novo.')
      setState('idle')
    } else setState('sent')
  }

  if (state === 'sent')
    return (
      <div className="space-y-3 text-center">
        <Mail size={36} className="mx-auto text-brand" />
        <p className="text-sm">
          Mandei um link para <b>{address}</b>. Abra o e-mail neste aparelho e toque no link para entrar.
        </p>
        <button onClick={() => setState('idle')} className="text-xs font-semibold text-brand">
          Usar outro e-mail
        </button>
      </div>
    )
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        void send()
      }}
    >
      <p className="text-sm text-muted">Entre para salvar na nuvem, sincronizar com o celular e usar as funções de IA. Sem senha: você recebe um link no e-mail.</p>
      <input type="email" autoFocus className={inputCls} placeholder="seu@email.com" value={address} onChange={(e) => setAddress(e.target.value)} />
      {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
      <Btn variant="primary" type="submit" disabled={state === 'sending'} className="w-full">
        {state === 'sending' ? 'Mandando…' : 'Mandar link de entrada'}
      </Btn>
    </form>
  )
}
