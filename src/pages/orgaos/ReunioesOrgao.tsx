import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { secretariaApi } from '../../api/secretaria'
import { Button } from '../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../../components/ui/dialog'
import { ICONES } from '../../lib/icones'
import { ReunioesContexto } from '../secretaria/ReunioesContexto'
import { ModelosReuniao } from './ModelosReuniao'

export function ReunioesOrgao({ orgao, nome, contextoId, identidade, administrar, conselho }: {
  orgao: string; nome: string; contextoId: string; identidade: string; administrar: boolean; conselho: boolean
}) {
  const [modelosAbertos, abrirModelos] = useState(false)
  const botaoModelos = useRef<HTMLButtonElement>(null)
  const contextos = useQuery({ queryKey: ['secretaria', identidade, 'contextos'], queryFn: secretariaApi.contextos, staleTime: 0, gcTime: 0 })
  const contexto = contextos.data?.find(c => c.id === contextoId && c.orgao_id === orgao && !c.somente_atas)
  const modelos = useQuery({ queryKey: ['secretaria', identidade, contextoId, 'modelos'], queryFn: () => secretariaApi.modelos(contextoId), enabled: !!contexto, gcTime: 0 })

  return <section className="min-w-0 space-y-4" aria-label={`Reuniões de ${nome}`}>
    {contextos.isPending && <p role="status">Carregando as permissões de reuniões…</p>}
    {contextos.isError && <div role="alert" className="space-y-2"><p>Não foi possível consultar as permissões de reuniões.</p>
      <Button variant="outline" onClick={() => void contextos.refetch()}>Tentar novamente</Button></div>}
    {contextos.isSuccess && !contexto && <div className="space-y-3"><p>As reuniões deste órgão não estão disponíveis para esta conta.</p>
      {administrar && <Button ref={botaoModelos} variant="outline" onClick={() => abrirModelos(true)}><ICONES.configuracoes aria-hidden="true"/>Gerenciar modelos de reunião</Button>}</div>}
    {contexto && <>
      {modelos.isError && <p role="alert">Não foi possível carregar os modelos de documentos das reuniões. <Button variant="outline" onClick={() => void modelos.refetch()}>Tentar novamente</Button></p>}
      <ReunioesContexto key={contexto.id} contexto={contexto} identidade={identidade} modelos={modelos.data}
        acoes={<Button ref={botaoModelos} variant="outline" onClick={() => abrirModelos(true)}><ICONES.configuracoes aria-hidden="true"/>Gerenciar modelos de reunião</Button>}/>
    </>}
    {(contexto || administrar) && <Dialog open={modelosAbertos} onOpenChange={abrirModelos}>
        <DialogContent className="min-w-0 max-w-4xl p-4 sm:p-6" onCloseAutoFocus={evento => { evento.preventDefault(); botaoModelos.current?.focus() }}>
          <DialogHeader className="pr-6"><DialogTitle>Modelos de reunião · {nome}</DialogTitle>
            <DialogDescription>{administrar ? 'Configure as finalidades, a periodicidade e os critérios de quórum.' : 'Consulte as finalidades, a periodicidade e os critérios de quórum. A edição é reservada à administração.'}</DialogDescription></DialogHeader>
          <ModelosReuniao conselho={conselho} contexto={contextoId} orgao={orgao} identidade={identidade} editar={administrar}/>
        </DialogContent>
      </Dialog>}
  </section>
}
