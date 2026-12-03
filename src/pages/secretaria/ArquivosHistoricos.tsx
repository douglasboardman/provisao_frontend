import { useMutation, type UseQueryResult } from '@tanstack/react-query'
import { assinaturasApi } from '../../api/assinaturas'
import { secretariaApi, type ArtefatoDocumento, type ContextoSecretaria, type DocumentoDetalhe, type DocumentoVersao } from '../../api/secretaria'
import { Button } from '../../components/ui/button'

export function ArquivosHistoricos({ documento, versao, contexto, consulta }: {
  documento: DocumentoDetalhe
  versao: DocumentoVersao
  contexto: ContextoSecretaria
  consulta: UseQueryResult<ArtefatoDocumento[]>
}) {
  const matriz = consulta.isError ? undefined : consulta.data?.find(a => a.versao_id === versao.id && a.finalidade === 'MATRIZ_APROVADA')
  const origem = versao.fonte_congelada
  const original = origem?.legado
  const anexo = original && versao.anexos.find(a => a.arquivo_id === original.arquivo_id && a.arquivo.sha256 === original.sha256)
  const arquivos = versao.evidencias
  const solicitar = useMutation({
    mutationFn: () => secretariaApi.solicitarMatriz(documento.id, versao.id),
    onSuccess: () => consulta.refetch(),
  })
  const final = arquivos?.via_final
  const podeGerar = !final && !original && contexto.pode_aprovar && consulta.isSuccess &&
    (matriz?.estado === 'FALHOU' || (!matriz && !!versao.modelo && !!origem?.numero && !!origem.contexto?.nome && !!origem.igreja?.nome))
  const faltaVia = !final && versao.numero === documento.versao_atual && ['EXPEDIDO', 'ANULADO'].includes(documento.estado)
  const faltaMatriz = !final && !original && (!matriz || ['FALHOU', 'OBSOLETO'].includes(matriz.estado))
  const linkArquivo = (url: string, texto: string) => (
    <a href={url} className="font-medium underline" target="_blank" rel="noopener noreferrer">{texto}</a>
  )
  return <section id="arquivos-documento" className="space-y-2 rounded-xl border p-4 text-sm" tabIndex={-1} aria-label="Arquivos do documento">
    <h4 className="font-semibold">Arquivos · Versão {versao.numero}</h4>
    {final && <div>{linkArquivo(assinaturasApi.arquivoUrl(documento.id, versao.id, 'final') + '?visualizacao=pdf', 'Abrir PDF expedido')}</div>}
    {arquivos?.manifesto && <div>{linkArquivo(assinaturasApi.arquivoUrl(documento.id, versao.id, 'manifesto'), 'Baixar manifesto de expedição')}</div>}
    {arquivos?.digitalizacao && <div>{linkArquivo(assinaturasApi.arquivoUrl(documento.id, versao.id, 'scan'), 'Baixar digitalização original')}</div>}
    {original && (anexo
      ? <div>{linkArquivo(secretariaApi.anexoUrl(documento.id, versao.id, anexo.arquivo_id) + '?visualizacao=original', 'Abrir PDF original da ata')}</div>
      : <p role="alert">O PDF original desta versão está indisponível.</p>)}
    {consulta.isPending && !final && !original && <p role="status">Consultando arquivos…</p>}
    {consulta.isError && !final && !original && <p role="alert">Falha ao consultar a matriz. <Button variant="outline" onClick={() => void consulta.refetch()}>Recarregar arquivos</Button></p>}
    {matriz && !original && <>
      {matriz.estado === 'CONCLUIDO' && matriz.sha256 && <>
        <div>{linkArquivo(secretariaApi.artefatoUrl(documento.id, matriz.id), matriz.reconstrucao ? 'Abrir reconstrução documental' : 'Abrir matriz aprovada')}</div>
        <p className="break-all text-xs">SHA-256 {matriz.sha256}</p>
      </>}
      {matriz.reconstrucao && <p>Reconstrução a partir dos dados preservados da versão.</p>}
      {matriz.estado === 'PENDENTE' && <p role="status">PDF na fila de geração.</p>}
      {matriz.estado === 'PROCESSANDO' && <p role="status">Gerando PDF…</p>}
      {matriz.estado === 'FALHOU' && <p role="alert">Falha na geração do PDF.</p>}
    </>}
    {faltaVia ? <p role="status">Via expedida indisponível para esta versão.</p> :
      consulta.isSuccess && faltaMatriz && <p>PDF arquivado indisponível. A consulta apresenta os dados preservados da versão.</p>}
    {podeGerar && <Button type="button" variant="outline" disabled={solicitar.isPending} onClick={() => solicitar.mutate()}>
      {matriz?.estado === 'FALHOU' ? 'Retomar geração do PDF' : 'Solicitar PDF a partir da fonte preservada'}
    </Button>}
    {solicitar.error && <p role="alert">{solicitar.error.message}</p>}
  </section>
}
