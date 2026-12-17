import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AuthCard } from '../../components/layout/AuthCard'
import { authApi } from '../../api/auth'

export function ConfirmAccessPage() {
  const [params] = useSearchParams()
  const [state, setState] = useState<'idle' | 'pending' | 'confirmed' | 'cancelled' | 'error'>('idle')
  const token = params.get('token') ?? ''
  const cancelToken = params.get('cancel_token') ?? ''
  async function act(cancel: boolean) {
    setState('pending')
    try { if (cancel) await authApi.cancelAccess(cancelToken); else await authApi.confirmAccess(token); setState(cancel ? 'cancelled' : 'confirmed') } catch { setState('error') }
  }
  return <AuthCard title="Solicitação de acesso">
    {state === 'cancelled' ? <p className="text-foreground">Solicitação cancelada.</p> : <>
      {state === 'confirmed' ? <p className="mb-4 text-foreground">E-mail confirmado. Sua solicitação aguarda análise.</p> : <p className="mb-4 text-foreground">Confirme que você solicitou acesso a esta igreja.</p>}
      {state === 'error' && <p role="alert" className="mb-4 text-foreground">Link inválido, expirado ou ação indisponível. Solicite um novo acesso.</p>}
      {state !== 'confirmed' && <button type="button" disabled={!token || state === 'pending'} onClick={() => void act(false)} className="acesso-enviar mt-2 disabled:opacity-60">{state === 'pending' ? 'Aguarde...' : 'Confirmar solicitação'}</button>}
      {cancelToken && <button type="button" disabled={state === 'pending'} onClick={() => void act(true)} className="mt-3 w-full rounded-md border border-border py-3 font-semibold text-foreground disabled:opacity-60">Cancelar solicitação</button>}
    </>}
    <p className="mt-5 text-center"><Link className="text-foreground underline" to="/login">Voltar ao login</Link></p>
  </AuthCard>
}
