import { deliberacoesNaPagina } from './deliberacoes'
import { dadosLeitura } from './editor/dadosLeitura'
import { LerResolucoes, prepararResolucoes } from './ResolucoesDocumento'
import { preencherPagina } from '../../api/pagina'
import { EditorPagina } from './editor/EditorPagina'
import { dataCivil } from '../../components/shared/Workspace'
import { TeorDocumento } from './FichaDocumento'
import { secretariaApi, numeroDaVersao, type DocumentoDetalhe } from '../../api/secretaria'
import { carimbosDasAssinaturas } from '../../api/assinaturas'
import { AssinaturasClassicas, LeituraEstrutura } from './Compositor'

export function DocumentoLeitura({ documento: d, versaoAberta, mudarVersao, menuAtivo, referenciaInicial, linha }: { linha?: number; referenciaInicial?: string; menuAtivo: boolean; documento: DocumentoDetalhe; versaoAberta?: string; mudarVersao?: (id: string) => void }) {
  const selecionada = d.versoes.find(v => v.id === versaoAberta) ?? d.versoes.find(v => v.numero === d.versao_atual)
  const carimbos = carimbosDasAssinaturas(selecionada?.evidencias)
  const retratos = new Map(selecionada?.arrolados.map(p => [p.pessoa_id, p.retrato]))
  function cargosDaPessoa(id: string) {
    const retrato = retratos.get(id)
    return [...new Set([...(retrato?.titulo_institucional ? [retrato.titulo_institucional] : []), ...(retrato?.cargos?.map(c => c.nome) ?? (retrato?.cargo ? [retrato.cargo.nome] : []))])]
  }
  const leitura = selecionada && dadosLeitura(selecionada.arrolados, prepararResolucoes(selecionada.resolucoes),
    id => retratos.get(id)?.nome ?? '', cargosDaPessoa, selecionada.modelo?.finalidade, selecionada.conteudo.campos,
    selecionada.fonte_congelada?.registro_livro?.numero_visivel_inicio,
    !selecionada.congelado_em || !!selecionada.fonte_congelada?.resolucoes_somente_deliberado, carimbos)
  const usaPaginaPaginada = selecionada?.conteudo.composicao?.versao_formato === 2
  const signatarios = carimbos.size > 0 && !usaPaginaPaginada ? leitura?.signatarios : undefined
  const estrutura = selecionada?.conteudo.estrutura
  const temBlocoDeAssinaturas = estrutura && [...estrutura.cabecalho, ...estrutura.corpo, ...estrutura.rodape].some(b => b.tipo === 'ASSINATURAS')
  const v = selecionada
  const conteudo = v && <article className={mudarVersao ? 'doc-sheet mt-3' : 'doc-sheet pt-2 sm:pt-2'}>
      {mudarVersao ? <header className="doc-heading">
        {v.congelado_em && <p className="text-sm">Leitura do conteúdo preservado</p>}
        <div className="mx-auto mb-3 h-1 w-10 bg-purple" />
        {v.fonte_congelada?.igreja?.nome && <p className="font-semibold">{v.fonte_congelada.igreja.nome}</p>}
        <p className="text-sm">{v.fonte_congelada?.contexto?.nome}</p><p className="mt-3 text-sm">{numeroDaVersao(d, v)}</p>
        <h3 className="my-2 text-2xl font-bold">{v.assunto}</h3><time className="text-sm">{dataCivil(v.data_documento)}</time>
      </header> : <header className="text-center text-base leading-tight">
        {v.fonte_congelada?.igreja?.nome && <p className="font-semibold">{v.fonte_congelada.igreja.nome}</p>}
        {v.fonte_congelada?.contexto?.nome && <p>{v.fonte_congelada.contexto.nome}</p>}
        <div aria-hidden="true" className="mx-auto my-2 h-1 w-10 bg-purple" />
        <h3 className="font-semibold">{v.assunto}</h3>
        <p>{numeroDaVersao(d, v)}{' - '}<time dateTime={v.data_documento.slice(0, 10)}>{dataCivil(v.data_documento)}</time></p>
      </header>}
      {v.conteudo.estrutura && <LeituraEstrutura documentoId={d.id} versao={v} secaoUnica="cabecalho" valor={v.conteudo.estrutura} campos={v.conteudo.campos} tipos={v.modelo?.configuracao.tipos_campos} signatarios={signatarios} />}
      {v.conteudo.antecedente && <p>Documento anterior · {v.conteudo.antecedente.identificacao}</p>}
      {v.conteudo.composicao ? <EditorPagina referenciaInicial={referenciaInicial} dadosLeitura={leitura} imagemUrl={id => secretariaApi.anexoUrl(d.id, v.id, id) + '?visualizacao=imagem'} acoesDocumento={menuAtivo && <button type="button" onClick={() => document.getElementById('tramitacao-documento')?.focus()}>Tramitação</button>} margensConcilio={v.livro?.perfil === 'CONCILIO_IPB_2025'} valor={preencherPagina(v.conteudo.composicao, v.conteudo.campos, v.modelo?.configuracao.tipos_campos)} valores={v.conteudo.valores ?? {}} /> : <TeorDocumento linha={linha} texto={v.conteudo.teor} />}
      {!v.conteudo.teor && !v.conteudo.composicao && !v.conteudo.estrutura && <p>Esta versão não contém texto transcrito.</p>}
      {v.conteudo.estrutura && <LeituraEstrutura documentoId={d.id} versao={v} secaoUnica="corpo" valor={v.conteudo.estrutura} campos={v.conteudo.campos} tipos={v.modelo?.configuracao.tipos_campos} signatarios={signatarios} />}
      {v.conteudo.composicao?.versao_formato !== 2 && !deliberacoesNaPagina(v.conteudo.composicao, v.conteudo.valores) && <LerResolucoes resolucoes={(v.resolucoes ?? []).filter(r => !r.referencia_texto_id)} />}
      {v.conteudo.estrutura && <LeituraEstrutura documentoId={d.id} versao={v} secaoUnica="rodape" valor={v.conteudo.estrutura} campos={v.conteudo.campos} tipos={v.modelo?.configuracao.tipos_campos} signatarios={signatarios} />}
      {signatarios && !temBlocoDeAssinaturas && <AssinaturasClassicas signatarios={signatarios} />}
      {v.arrolados.length > 0 && <footer className="border-t pt-4"><h4 className="font-semibold">Pessoas e responsabilidades</h4>{v.arrolados.map(p => <p key={p.pessoa_id}>{p.retrato.nome}{cargosDaPessoa(p.pessoa_id).length > 0 && ' (' + cargosDaPessoa(p.pessoa_id).join(', ') + ')'} · {p.papeis.join(', ')}{p.responsavel && ' · Responsável'}{p.assina ? p.obrigatorio ? ' · Signatário obrigatório' : ' · Signatário' : ' · Sem assinatura'}</p>)}</footer>}
      {v.anexos.map(f => <p key={f.arquivo_id}><a className="underline" href={secretariaApi.anexoUrl(d.id, v.id, f.arquivo_id)}>{f.nome}</a> · {f.arquivo.tamanho} bytes</p>)}
    </article>
  if (!mudarVersao) return conteudo
  return <div className="space-y-3">{d.versoes.map(v => <details key={v.id} open={v.id === selecionada?.id} className="doc-version">
    <summary onClick={e => { e.preventDefault(); mudarVersao(v.id) }} className="rounded-xl border bg-white px-4 py-3 text-sm font-semibold">Versão {v.numero}: {v.assunto}{v.congelado_em ? ' · Conteúdo congelado' : ''}</summary>
    {v.id === selecionada?.id && conteudo}
  </details>)}</div>
}
