import { useState } from 'react'
import { origensCampo, tiposCampo, type CampoIgreja } from '../../api/campos'
import { DataTable, type Column } from '../../components/shared/DataTable'
import { ErrorState } from '../../components/shared/ErrorState'
import { CabecalhoArea } from '../../components/shared/Workspace'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../../components/ui/dialog'
import { CampoBusca } from '../../components/shared/CampoBusca'
import { correspondeBusca, normalizarBusca } from '../../lib/busca'
import { ICONES } from '../../lib/icones'
import { CadastroCampo, useBiblioteca } from '../secretaria/BibliotecaCampos'

const colunas: Column<CampoIgreja>[] = [
  { key: 'nome', header: 'Campo', sortable: true, render: campo => <>
    <span className="font-medium">{campo.nome}</span>
    {campo.codigo && <span className="block text-xs text-muted-foreground">{campo.codigo}</span>}
  </> },
  { key: 'tipo', header: 'Tipo', render: campo => tiposCampo[campo.tipo] + (campo.multiplo ? ' · Múltiplo' : '') },
  { key: 'origem', header: 'Origem do valor', render: campo => origensCampo[campo.origem] },
  { key: 'ativo', header: 'Situação', render: campo =>
    <Badge variant={campo.ativo ? 'success' : 'outline'}>{campo.ativo ? 'Ativo' : 'Desativado'}</Badge> },
]

export function CamposPage() {
  const biblioteca = useBiblioteca()
  const [busca, buscar] = useState('')
  const [edicao, editar] = useState<CampoIgreja | 'novo' | null>(null)
  const termo = normalizarBusca(busca)
  const campos = biblioteca.data?.filter(c => correspondeBusca(termo, c.nome, c.codigo)) ?? []
  const podeSalvar = edicao === 'novo' ? biblioteca.podeCriar : biblioteca.podeEditar

  return <div className="workspace">
    <CabecalhoArea area="campos" title="Biblioteca de Campos" description="Campos que podem ser reutilizados nos modelos de documentos da igreja.">
      {biblioteca.podeCriar && <Button onClick={() => editar('novo')}><ICONES.criar aria-hidden="true" />Novo campo</Button>}
    </CabecalhoArea>
    <div className="max-w-md [&_input]:bg-card">
      <CampoBusca rotulo="Pesquisar campos da igreja" placeholder="Nome ou código" valor={busca} mudar={buscar} />
    </div>
    {biblioteca.isPending ? <p role="status">Carregando campos…</p> : biblioteca.isError ? (
      <ErrorState error={biblioteca.error} onRetry={() => void biblioteca.refetch()} />
    ) : !campos.length ? <p className="surface text-sm text-muted-foreground">Nenhum campo encontrado.</p> : (
      <DataTable data={campos} columns={colunas} keyExtractor={c => c.id} pageResetKey={termo} registrosNoCelular
        actions={biblioteca.podeEditar ? campo => (
          <Button variant="ghost" size="icon" aria-label={'Editar ' + campo.nome} onClick={() => editar(campo)}>
            <ICONES.editar aria-hidden="true" />
          </Button>
        ) : undefined} />
    )}
    {edicao && podeSalvar && <Dialog open onOpenChange={aberto => { if (!aberto) editar(null) }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{edicao === 'novo' ? 'Novo campo' : 'Editar campo'}</DialogTitle>
          <DialogDescription>Biblioteca de Campos</DialogDescription>
        </DialogHeader>
        <CadastroCampo campo={edicao === 'novo' ? undefined : edicao} concluir={() => editar(null)} cancelar={() => editar(null)} />
      </DialogContent>
    </Dialog>}
  </div>
}
