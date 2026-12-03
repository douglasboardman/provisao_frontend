import { useState } from 'react'
import { secretariaApi, type LocalReuniao } from '../../api/secretaria'
import { Button } from '../../components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from '../../components/ui/dialog'
import { useLocaisReuniao } from '../../hooks/use-locais-reuniao'
import { ICONES } from '../../lib/icones'
import { ConteudoCadastroLocal } from '../secretaria/LocalDaReuniao'
import { useComando } from '../secretaria/formulario'
import { BlocoOrgao } from './apresentacao'

export function LocaisReuniao({ podeCadastrar, podeEditar, podeExcluir }: {
  podeCadastrar: boolean; podeEditar: boolean; podeExcluir: boolean
}) {
  const locais = useLocaisReuniao()

  return <BlocoOrgao titulo="Locais de reunião" descricao="Disponíveis em todos os órgãos e unidades desta igreja.">
    {podeCadastrar && <EditarLocal />}
    {locais.isPending && <p role="status">Carregando locais de reunião…</p>}
    {locais.isError && <div role="alert" className="space-y-2">
      <p>Não foi possível consultar os locais de reunião.</p>
      <Button type="button" variant="outline" onClick={() => void locais.refetch()}>Tentar novamente</Button>
    </div>}
    {locais.data?.length === 0 && <p className="text-sm text-muted-foreground">Nenhum local cadastrado.</p>}
    {!!locais.data?.length && <ul className="divide-y rounded-lg border bg-background">
      {locais.data.map(local => <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm" key={local.id}>
        <div className="min-w-0 break-words">
          <span className="font-medium">{local.descritivo}</span>
          {local.endereco_extenso && <p className="text-muted-foreground">{local.endereco_extenso}</p>}
        </div>
        {(podeEditar || podeExcluir) && <div className="flex flex-wrap gap-2">
          {podeEditar && <EditarLocal local={local}/>}
          {podeExcluir && <ExcluirLocal local={local}/>}
        </div>}
      </li>)}
    </ul>}
  </BlocoOrgao>
}

function EditarLocal({ local }: { local?: LocalReuniao }) {
  const [aberto, abrir] = useState(false)
  return <Dialog open={aberto} onOpenChange={abrir}>
    <DialogTrigger asChild>
      <Button type="button" variant="outline" size={local ? 'sm' : 'default'} aria-label={local ? `Editar local ${local.descritivo}` : undefined}>
        {local ? <><ICONES.editar aria-hidden="true"/>Editar</> : <><ICONES.criar aria-hidden="true"/>Adicionar local</>}
      </Button>
    </DialogTrigger>
    <ConteudoCadastroLocal local={local} concluir={() => abrir(false)}/>
  </Dialog>
}

function ExcluirLocal({ local }: { local: LocalReuniao }) {
  const [aberto, abrir] = useState(false)
  const exclusao = useComando<{ revisao: number }>(dados => secretariaApi.excluirLocal(local.id, dados), () => abrir(false))
  return <Dialog open={aberto} onOpenChange={valor => {
    if (exclusao.isPending) return
    exclusao.reset()
    abrir(valor)
  }}>
    <DialogTrigger asChild>
      <Button type="button" variant="outline" size="sm" aria-label={`Excluir local ${local.descritivo}`}>
        <ICONES.excluir aria-hidden="true"/>Excluir
      </Button>
    </DialogTrigger>
    <DialogContent>
      <DialogTitle>Excluir local de reunião</DialogTitle>
      <DialogDescription>{local.descritivo} sairá da lista de locais disponíveis para novos agendamentos.</DialogDescription>
      {exclusao.error && <p role="alert" className="text-sm text-destructive">{exclusao.error.message}</p>}
      <DialogFooter>
        <DialogClose asChild><Button type="button" variant="outline" disabled={exclusao.isPending}>Cancelar</Button></DialogClose>
        <Button type="button" variant="destructive" disabled={exclusao.isPending} onClick={() => exclusao.mutate({ revisao: local.revisao })}>
          {exclusao.isPending ? 'Excluindo…' : 'Excluir local'}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
}
