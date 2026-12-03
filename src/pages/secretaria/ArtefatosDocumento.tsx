import { useMutation, useQuery } from '@tanstack/react-query'
import { secretariaApi, livrosHabilitados, type ArtefatoDocumento, type ContextoSecretaria, type DocumentoDetalhe } from '../../api/secretaria'
import { ArquivosHistoricos } from './ArquivosHistoricos'
import { Button } from '../../components/ui/button'

const estados = {
  PENDENTE: 'Na fila',
  PROCESSANDO: 'Gerando PDF',
  CONCLUIDO: 'Disponível',
  FALHOU: 'Falha na geração',
  OBSOLETO: 'Revisão substituída',
}

export function useArtefatosDocumento(documento: DocumentoDetalhe, identidade: string) {
  return useQuery({
    queryKey: ['secretaria', identidade, 'artefatos', documento.id, documento.revisao],
    queryFn: () => secretariaApi.artefatos(documento.id),
    gcTime: 0, refetchOnWindowFocus: 'always',
    refetchInterval: q => q.state.data?.some(a => a.estado === 'PENDENTE' || a.estado === 'PROCESSANDO') ? 2000 : false,
  })
}

export function ArtefatosDocumento({ documento, contexto, identidade, versaoId, impressaoEsperada }: {
  documento: DocumentoDetalhe; contexto: ContextoSecretaria; identidade: string; versaoId: string; impressaoEsperada?: string
}) {
  const consulta = useArtefatosDocumento(documento, identidade)
  const gerar = useMutation({
    mutationFn: async () => {
      if (impressaoEsperada) await secretariaApi.solicitarRascunho(documento.id, documento.revisao, impressaoEsperada)
      else await secretariaApi.solicitarRascunho(documento.id, documento.revisao)
    },
    onSuccess: async () => { await consulta.refetch() },
  })
  const medir = useMutation({
    mutationFn: () => secretariaApi.medirLivro(documento.id, documento.revisao),
    onSuccess: async () => { await consulta.refetch() },
  })
  const medicao = consulta.data?.find(a => a.finalidade === 'MEDICAO_LIVRO' && a.versao_id === versaoId && a.revisao_documento === documento.revisao)
  const versao = documento.versoes.find(v => v.numero === documento.versao_atual)
  const exibirMedicao = !impressaoEsperada && livrosHabilitados() && documento.tramitacao?.livros !== false && documento.estado === 'EM_EDICAO' && !!versao?.livro_id && versaoId === versao?.id
  const deliberacao = versao?.deliberacoes.slice(-1)[0]
  const podeMedir = contexto.registro_livro !== false && contexto.pode_preparar && documento.encaminhado_em && (documento.tipo !== 'ATA' ||
    (deliberacao?.resultado === 'APROVADA' && deliberacao.revisao_conteudo === versao?.revisao_conteudo))
  const rascunho = (consulta.isError ? undefined : consulta.data)?.find(a => a.finalidade === 'RASCUNHO' && (!impressaoEsperada || a.impressao?.sha256 === impressaoEsperada) && a.versao_id === versaoId && a.revisao_documento === documento.revisao)
  const congelada = documento.versoes.find(v => v.congelado_em && v.id === versaoId)
  const podeGerarRascunho = (contexto.registro_livro !== false || documento.atuacao?.criar || documento.atuacao?.preparar) && documento.estado === 'EM_EDICAO' && contexto.pode_preparar && versaoId === versao?.id
  if (congelada) return <ArquivosHistoricos key={congelada.id} documento={documento} versao={congelada} contexto={contexto} consulta={consulta} />
  if (!podeGerarRascunho && !rascunho && !exibirMedicao) return null

  function linha(artefato: ArtefatoDocumento) {
    const nome = artefato.finalidade === 'RASCUNHO' ? 'rascunho' : 'matriz aprovada'
    return <>
      <p role="status">{estados[artefato.estado]}</p>
      {artefato.estado === 'CONCLUIDO' && <>
        <a className="underline" target="_blank" rel="noopener noreferrer" href={secretariaApi.artefatoUrl(documento.id, artefato.id)}>Abrir {nome} em PDF</a>
        <p className="break-all text-xs">SHA-256: {artefato.sha256}</p>
      </>}
    </>
  }

  return <section className="space-y-3 rounded border p-3" id="arquivos-documento" tabIndex={-1} aria-label="Arquivos do documento">
    {consulta.isError && <p role="alert">Falha ao consultar os arquivos. <Button variant="outline" onClick={() => void consulta.refetch()}>Recarregar arquivos</Button></p>}
    {gerar.error && <p role="alert">{gerar.error.message}</p>}
    {(podeGerarRascunho || rascunho) && <div className="space-y-2">
      <h4 className="font-medium">Prévia da versão salva</h4>
      {rascunho && linha(rascunho)}
      {podeGerarRascunho && (!rascunho || ['CONCLUIDO', 'FALHOU', 'OBSOLETO'].includes(rascunho.estado)) && <Button type="button" variant="outline" disabled={gerar.isPending || consulta.isPending} onClick={() => gerar.mutate()}>
        {rascunho?.estado === 'CONCLUIDO' ? 'Conferir prévia em PDF' : rascunho ? 'Tentar gerar a prévia novamente' : 'Gerar prévia em PDF'}
      </Button>}
    </div>}
    {exibirMedicao && <div className="space-y-2">
      <h4 className="font-medium">Paginação do livro</h4>
      {medicao && <p role="status">{medicao.estado === 'CONCLUIDO' ? `${medicao.paginas_medidas} páginas medidas para esta revisão` : estados[medicao.estado]}</p>}
      {medir.error && <p role="alert">{medir.error.message}</p>}
      {!podeMedir && contexto.registro_livro !== false && contexto.pode_preparar && <p>Encaminhe a versão e, se for ata, registre a aprovação deliberativa antes de medir.</p>}
      {podeMedir && <Button variant="outline" disabled={medir.isPending || medicao?.estado === 'PENDENTE' || medicao?.estado === 'PROCESSANDO'} onClick={() => medir.mutate()}>
        {medicao?.estado === 'CONCLUIDO' ? 'Conferir medição novamente' : 'Medir páginas da matriz'}
      </Button>}
      <p className="text-sm">A aprovação reserva todas as páginas de uma vez. A medição inclui o espaço das assinaturas.</p>
    </div>}
  </section>
}
