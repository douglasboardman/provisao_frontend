import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation, useNavigate } from 'react-router'
import { estadosDocumento, numeroDocumento, secretariaApi, type ContextoSecretaria } from '../../api/secretaria'
import { dataCivil } from '../../components/shared/Workspace'
import { Button } from '../../components/ui/button'
import { ICONES } from '../../lib/icones'
import { FichaDocumento } from './FichaDocumento'
import { colunaDetalhe, TabelaSecretaria } from './TabelaSecretaria'
import { useAbrirEditor } from './editor/navegacao'

export function DocumentosReuniao({ reuniao, contexto, identidade }: {
  reuniao: string; contexto: ContextoSecretaria; identidade: string
}) {
  const [pagina, paginar] = useState(0)
  const [ficha, mostrarFicha] = useState<string>()
  const origem = useRef<HTMLButtonElement | null>(null)
  const navegar = useNavigate()
  const local = useLocation()
  const abrirEditor = useAbrirEditor(contexto.id)
  const filtros = new URLSearchParams({ contexto: contexto.id, reuniao, visao: 'todos', pagina: String(pagina) })
  const documentos = useQuery({ queryKey: ['secretaria', identidade, 'documentos-reuniao', contexto.id, reuniao, pagina],
    queryFn: () => secretariaApi.consultarDocumentos(filtros), gcTime: 0 })

  return <section className="surface min-w-0 space-y-4" aria-label="Documentos relacionados">
    <h3 className="flex items-center gap-2 font-semibold"><ICONES.documentos aria-hidden="true" className="size-5 text-purple"/>Documentos relacionados</h3>
    {documentos.isPending && <p role="status">Carregando documentos relacionados…</p>}
    {documentos.isError && <div role="alert" className="space-y-2"><p>Não foi possível consultar os documentos relacionados.</p>
      <Button variant="outline" onClick={() => void documentos.refetch()}>Tentar novamente</Button></div>}
    {documentos.data?.itens.length === 0 && <p className="text-sm text-muted-foreground">Nenhum documento relacionado disponível para esta reunião.</p>}
    {!!documentos.data?.itens.length && <TabelaSecretaria nome="Documentos relacionados" colunas={['Número', 'Data', 'Tipo', 'Assunto', 'Situação', 'Ações']} principais={['Assunto', 'Ações']}>
      {documentos.data.itens.map(d => <tr key={d.id}>
        <td className={colunaDetalhe}>{numeroDocumento(d)}</td>
        <td className={colunaDetalhe}>{dataCivil(d.versoes[0]?.data_documento)}</td>
        <td className={colunaDetalhe}>{d.tipo === 'ATA' ? 'Ata' : 'Outro documento'}</td>
        <td className="[overflow-wrap:anywhere]">{d.versoes[0]?.assunto ?? 'Sem assunto'}{d.restrito && <span className="ml-2 text-xs text-muted-foreground">Restrito</span>}
          <p className="mt-1 text-xs text-muted-foreground md:hidden">{numeroDocumento(d)} · {dataCivil(d.versoes[0]?.data_documento)}</p></td>
        <td className={colunaDetalhe}>{d.estado === 'EM_EDICAO' && d.encaminhado_em ? 'Encaminhado' : estadosDocumento[d.estado]}</td>
        <td><div className="flex w-max items-center gap-1">
          <Button type="button" size="icon" variant="ghost" title="Visualizar ficha" aria-label="Visualizar ficha" onClick={evento => { origem.current = evento.currentTarget; mostrarFicha(d.id) }}><ICONES.visualizar aria-hidden="true"/></Button>
          <Button type="button" size="icon" variant="ghost" title="Abrir documento" aria-label="Abrir documento" onClick={() => navegar(`/acervo/${encodeURIComponent(contexto.id)}/documentos/${encodeURIComponent(d.id)}`, {
            state: { origemReuniao: local.pathname + local.search },
          })}><ICONES.documento aria-hidden="true"/></Button>
        </div></td>
      </tr>)}
    </TabelaSecretaria>}
    {(pagina > 0 || documentos.data?.tem_proxima) && <nav aria-label="Paginação de documentos relacionados" className="flex flex-wrap items-center justify-end gap-2 text-sm">
      <Button variant="outline" disabled={!pagina} onClick={() => paginar(pagina - 1)}>Anterior</Button><span>Página {pagina + 1}</span>
      <Button variant="outline" disabled={!documentos.data?.tem_proxima} onClick={() => paginar(pagina + 1)}>Próxima</Button>
    </nav>}
    {ficha && <FichaDocumento id={ficha} contexto={contexto} identidade={identidade} fechar={() => mostrarFicha(undefined)} origem={origem.current}
      abrirPrevia={versao => abrirEditor('documentos', ficha, { versao })}/>}
  </section>
}
