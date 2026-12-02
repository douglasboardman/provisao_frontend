import { useState } from 'react'
import { Button } from '../../components/ui/button'
import { Dialog, DialogTrigger } from '../../components/ui/dialog'
import { useLocaisReuniao } from '../../hooks/use-locais-reuniao'
import { ICONES } from '../../lib/icones'
import { ConteudoCadastroLocal } from '../secretaria/LocalDaReuniao'
import { BlocoOrgao } from './apresentacao'

export function LocaisReuniao({ podeCadastrar }: { podeCadastrar: boolean }) {
  const locais = useLocaisReuniao()
  const [aberto, abrir] = useState(false)

  return <BlocoOrgao titulo="Locais de reunião" descricao="Disponíveis em todos os órgãos e unidades desta igreja.">
    {podeCadastrar && <Dialog open={aberto} onOpenChange={abrir}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline"><ICONES.criar aria-hidden="true"/>Adicionar local</Button>
      </DialogTrigger>
      <ConteudoCadastroLocal concluir={() => abrir(false)}/>
    </Dialog>}
    {locais.isPending && <p role="status">Carregando locais de reunião…</p>}
    {locais.isError && <div role="alert" className="space-y-2">
      <p>Não foi possível consultar os locais de reunião.</p>
      <Button type="button" variant="outline" onClick={() => void locais.refetch()}>Tentar novamente</Button>
    </div>}
    {locais.data?.length === 0 && <p className="text-sm text-muted-foreground">Nenhum local cadastrado.</p>}
    {!!locais.data?.length && <ul className="divide-y rounded-lg border bg-background">
      {locais.data.map(local => <li className="break-words px-3 py-2 text-sm" key={local.id}>
        <span className="font-medium">{local.descritivo}</span>
        {local.endereco_extenso && <p className="text-muted-foreground">{local.endereco_extenso}</p>}
      </li>)}
    </ul>}
  </BlocoOrgao>
}
