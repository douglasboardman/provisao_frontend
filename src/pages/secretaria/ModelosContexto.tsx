import { CabecalhosRodapes } from './CabecalhosRodapes'
import { nomeFinalidade } from './catalogoModelos'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router'
import { useAbrirEditor } from './editor/navegacao'
import { finalidadeTermo, politicaLivro, secretariaApi, type ContextoSecretaria, type ModeloDocumento } from '../../api/secretaria'
import { colunaDetalhe, TabelaSecretaria } from './TabelaSecretaria'
import { Eye, Pencil, Plus } from 'lucide-react'
import { Button } from '../../components/ui/button'
import { useComando } from './formulario'
import { useCanAccessModule } from '../../hooks/use-permissions'
import { AREAS_INTERFACE, ICONES } from '../../lib/icones'
import { PaineisSecretaria, type AbaSecretaria } from './PaineisSecretaria'

function registroModelo(v: Pick<ModeloDocumento['versoes'][number], 'finalidade' | 'configuracao'>) {
  if (finalidadeTermo(v.finalidade)) return 'Termo de livro'
  return { OBRIGATORIO: 'Obrigatório', OPCIONAL: 'Opcional', NAO_PERMITE: 'Sem registro' }[politicaLivro(v.configuracao)]
}

export function ModelosContexto({ contexto, contextos = [contexto], gerencia, modelos, carregando = !modelos, erro, recarregar }: {
  contexto: ContextoSecretaria; contextos?: ContextoSecretaria[]; gerencia: boolean; modelos?: ModeloDocumento[]
  carregando?: boolean; erro?: Error | null; recarregar?: () => void
}) {
  const [busca, setBusca] = useSearchParams()
  const local = useLocation()
  const aba = busca.get('grupoModelos') ?? 'lista'
  const selecionar = (aba: string) => setBusca(atual => { const nova = new URLSearchParams(atual); nova.set('grupoModelos', aba); return nova }, { replace: true, state: local.state })
  const abrir = useAbrirEditor(contexto.id)
  const iniciar = useComando<{ id: string; revisao: number }>(({ id, ...dados }) =>
    secretariaApi.iniciarEdicaoModelo(id, dados), r => abrir('modelos', r.id))
  function editar(m: ModeloDocumento) {
    if (m.estado === 'EM_EDICAO') abrir('modelos', m.id)
    else iniciar.mutate({ id: m.id, revisao: m.revisao })
  }
  const podeAbrirCampos = useCanAccessModule('campos-secretaria') && contexto.registro_livro !== false && !contexto.somente_consulta_documental
  if (aba === 'campos' && podeAbrirCampos) return <Navigate to={AREAS_INTERFACE.campos.caminho} replace />
  const abas: AbaSecretaria[] = [
    { id: 'lista', nome: 'Modelos cadastrados', conteudo: <section className="space-y-4" aria-label="Biblioteca de modelos de documentos">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-lg font-semibold">Modelos cadastrados</h2>
          <p className="text-sm text-muted-foreground">Organize os modelos de documentos, suas finalidades e versões publicadas neste contexto.</p></div>
        <div className="flex flex-wrap gap-2">
          {podeAbrirCampos && <Button asChild variant="outline"><Link to={AREAS_INTERFACE.campos.caminho}>
            <ICONES.campos aria-hidden="true" />Biblioteca de Campos
          </Link></Button>}
          {gerencia && <Button onClick={() => abrir('modelos')}><Plus aria-hidden="true"/>Novo modelo</Button>}
        </div>
      </div>
      {iniciar.error && <p role="alert">{iniciar.error.message}</p>}
      {!erro && carregando && <p role="status">Carregando modelos…</p>}
      {erro && <div role="alert" className="space-y-2"><p>Não foi possível carregar os modelos.</p>
        {recarregar && <Button variant="outline" onClick={recarregar}>Tentar novamente</Button>}</div>}
      {modelos?.length === 0 && <div className="rounded-xl border border-dashed p-8 text-center">
        <p className="font-medium">Nenhum modelo cadastrado neste contexto.</p>
        <p className="mt-2 text-sm text-muted-foreground">Os modelos reúnem a estrutura, os campos e as regras de criação dos documentos.</p>
      </div>}
      {!!modelos?.length && <TabelaSecretaria nome="Modelos cadastrados" principais={['Modelo', 'Situação', 'Ações']} colunas={['Modelo', 'Tipo', 'Finalidade', 'Registro em livro', 'Situação', 'Última versão', 'Ações']}>
        {modelos.map(m => {
          const publicada = m.versoes[0]
          const dados = m.rascunho ?? publicada
          const emEdicao = m.estado === 'EM_EDICAO'
          return <tr key={m.id}>
            <td className="font-medium">{m.rascunho?.nome ?? m.nome}</td>
            <td className={colunaDetalhe}>{dados ? (dados.tipo === 'ATA' ? 'Ata' : 'Outro') : '—'}</td>
            <td className={colunaDetalhe}>{dados ? nomeFinalidade(dados.finalidade) : '—'}</td>
            <td className={colunaDetalhe}>{dados ? registroModelo(dados) : '—'}</td>
            <td><span className={'inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ' + (emEdicao ? 'bg-muted text-muted-foreground' : 'bg-purple/10 text-purple')}>{emEdicao ? 'Em edição' : 'Publicado'}</span>{!emEdicao && !dados?.configuracao.atuacao && <small className="mt-1 block text-muted-foreground">Definir cargos para uso</small>}</td>
            <td className={colunaDetalhe}>{publicada ? 'v' + publicada.numero : '—'}</td>
            <td><div className="flex items-center gap-1.5">
              {publicada && <Button size="sm" variant="outline" title="Consultar" onClick={() => abrir('modelos', m.id, { versao: publicada.id })}><Eye aria-hidden="true"/><span className="sr-only md:not-sr-only">Consultar</span></Button>}
              {gerencia && <Button size="sm" variant="outline" title={emEdicao ? 'Continuar edição' : 'Editar'} disabled={iniciar.isPending} onClick={() => editar(m)}><Pencil aria-hidden="true"/><span className="sr-only md:not-sr-only">{emEdicao ? 'Continuar edição' : 'Editar'}</span></Button>}
              {!publicada && !gerencia && '—'}
            </div></td>
          </tr>
        })}
      </TabelaSecretaria>}
    </section> },
    ...(gerencia || contexto.somente_consulta_documental ? [{ id: 'cabecalhos-rodapes', nome: 'Cabeçalhos e rodapés', conteudo: <CabecalhosRodapes key={contexto.id} contexto={contexto} contextos={contextos}/> }] : []),
  ]
  return <PaineisSecretaria titulo="Modelos do contexto" abas={abas} ativa={abas.some(a => a.id === aba) ? aba : 'lista'} selecionar={selecionar}/>
}
