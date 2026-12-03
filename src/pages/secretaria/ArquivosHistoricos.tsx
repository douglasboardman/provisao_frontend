import { useState } from 'react'
import { useMutation, type UseQueryResult } from '@tanstack/react-query'
import { Check, ChevronDown } from 'lucide-react'
import { assinaturasApi } from '../../api/assinaturas'
import { secretariaApi, type ArtefatoDocumento, type ContextoSecretaria, type DocumentoDetalhe, type DocumentoVersao } from '../../api/secretaria'
import { Button } from '../../components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '../../components/ui/dropdown-menu'

type AcaoArquivo = { id: string; texto: string; url: string; novaAba?: boolean }

export function ArquivosHistoricos({ documento, versao, contexto, consulta }: {
  documento: DocumentoDetalhe
  versao: DocumentoVersao
  contexto: ContextoSecretaria
  consulta: UseQueryResult<ArtefatoDocumento[]>
}) {
  const [acaoEscolhida, setAcaoEscolhida] = useState<string>()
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
  const matrizDisponivel = !original && matriz?.estado === 'CONCLUIDO' && matriz.sha256 ? matriz : undefined
  const acoes: AcaoArquivo[] = []
  if (final) {
    const url = assinaturasApi.arquivoUrl(documento.id, versao.id, 'final')
    acoes.push({ id: 'abrir', texto: 'Abrir PDF expedido', url: `${url}?visualizacao=pdf`, novaAba: true })
  }
  if (anexo) acoes.push({ id: 'original', texto: 'Abrir PDF original da ata',
    url: `${secretariaApi.anexoUrl(documento.id, versao.id, anexo.arquivo_id)}?visualizacao=original`, novaAba: true })
  if (matrizDisponivel) acoes.push({ id: 'matriz', texto: matrizDisponivel.reconstrucao ? 'Abrir reconstrução documental' : 'Abrir matriz aprovada',
    url: secretariaApi.artefatoUrl(documento.id, matrizDisponivel.id), novaAba: true })
  if (arquivos?.manifesto) acoes.push({ id: 'manifesto', texto: 'Baixar manifesto de expedição',
    url: assinaturasApi.arquivoUrl(documento.id, versao.id, 'manifesto') })
  if (arquivos?.digitalizacao) acoes.push({ id: 'digitalizacao', texto: 'Baixar digitalização original',
    url: assinaturasApi.arquivoUrl(documento.id, versao.id, 'scan') })
  const acao = acoes.find(item => item.id === acaoEscolhida) ?? acoes[0]

  return <section id="arquivos-documento" className="max-w-full space-y-2 text-sm" tabIndex={-1} aria-label="Arquivos do documento">
    {acao && <div className="inline-flex max-w-full" role="group" aria-label={`Arquivos da versão ${versao.numero}`}>
      <Button asChild className="min-w-0 rounded-r-none focus-visible:z-10">
        <a href={acao.url} target={acao.novaAba ? '_blank' : undefined} rel={acao.novaAba ? 'noopener noreferrer' : undefined}>
          <span className="truncate">{acao.texto}</span>
        </a>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" size="icon" className="shrink-0 rounded-l-none border-l border-primary-foreground/30 focus-visible:z-10" aria-label="Escolher ação de arquivo">
            <ChevronDown aria-hidden="true" className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-w-[calc(100vw-2rem)]">
          <DropdownMenuLabel>Arquivos · Versão {versao.numero}</DropdownMenuLabel>
          {acoes.map(item => <DropdownMenuItem key={item.id} role="menuitemradio" aria-checked={item.id === acao.id} onSelect={() => setAcaoEscolhida(item.id)}>
            <Check aria-hidden="true" className={`mr-2 size-4 shrink-0 ${item.id === acao.id ? '' : 'invisible'}`} />
            {item.texto}
          </DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>}
    {original && !anexo && <p role="alert">O PDF original desta versão está indisponível.</p>}
    {consulta.isPending && !final && !original && <p role="status">Consultando arquivos…</p>}
    {consulta.isError && !final && !original && <p role="alert">Falha ao consultar a matriz. <Button variant="outline" onClick={() => void consulta.refetch()}>Recarregar arquivos</Button></p>}
    {matriz && !original && <>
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
