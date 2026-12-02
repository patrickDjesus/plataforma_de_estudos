import { useState } from 'react'
import { CloudOff, LogIn, Mail } from 'lucide-react'
import { Btn, Modal, inputCls } from './ui'
import { syncError, useSyncStatus } from '../lib/cloud'
import { sendLoginLink, signOut, supabaseConfigured, useAuthEmail } from '../lib/supabase'

/** Aviso da nuvem ao lado do cronômetro: só aparece quando precisa de você (erro, sem nuvem ou entrar). */
export function SyncBadge() {
  const s = useSyncStatus()
  const [open, setOpen] = useState(false)
  if (s === 'erro')
    return (
      <span className="flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-600" title={syncError()}>
        <CloudOff size={16} />
        <span className="hidden xl:inline">Nuvem com problema</span>
      </span>
    )
  // Aberto fora do claude.ai (ou sem a nuvem liberada): nada do que for feito aqui chega nos outros aparelhos
  if (s === 'local' && !supabaseConfigured)
    return (
      <span
        className="flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-700 ring-1 ring-amber-200"
        title="Este navegador não está ligado à nuvem: o que você fizer aqui fica só neste aparelho e não aparece nos outros. Abra o Mendonça pelo link do claude.ai, entrando na sua conta."
      >
        <CloudOff size={16} />
        Só neste aparelho
      </span>
    )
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
