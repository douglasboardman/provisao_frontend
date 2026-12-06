import { ICONES } from '../../lib/icones'
import { usePermissions } from '../../hooks/use-permissions'
import { DocumentoLeitura } from './DocumentoLeitura'
import { useAbrirEditor } from './editor/navegacao'
import { ConvocacaoForm, modelosConvocatorios } from './ConvocacaoForm'
import { ModelosContexto } from './ModelosContexto'
import { ListaDocumentos } from './ListaDocumentos'
import { PendenciasDocumentais, RegistrosVinculados } from './RegistrosDocumentais'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { ModificadorContexto, CabecalhoArea } from '../../components/shared/Workspace'
import { Metadados } from './FichaDocumento'
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { secretariaApi, finalidadeTermo, livrosHabilitados, type ContextoSecretaria, type ItemAtuacao } from '../../api/secretaria'
import { pessoasApi } from '../../api/pessoas'
import { useAuthStore } from '../../stores/auth'
import { Perfil } from '../../types/enums'
import { ApiRequestError } from '../../api/client'
import { Button } from '../../components/ui/button'
import { Abas, type Aba } from '../../components/ui/abas'
import { Escolha } from './formulario'
import { ReuniaoForm } from './ReuniaoForm'
import { DocumentoForm } from './DocumentoForm'
import { AtaLegadaForm, AtaLegadaLeitura, VinculoLivroLegado } from './AtaLegadaForm'
import { AssinaturasDocumento } from './AssinaturasDocumento'
import { assinaturasHabilitadas } from '../../api/assinaturas'
import { TramitacaoDocumento } from './TramitacaoDocumento'
import { ArtefatosDocumento } from './ArtefatosDocumento'
import { AdministracaoSecretaria } from './AdministracaoSecretaria'
import { LivrosContexto, type NovoTermo } from './LivrosContexto'
import { ConsultaAtuacao } from './ConsultaAtuacao'

export function SecretariaPage() {
  const user = useAuthStore(s => s.user)
  const identidade = `${user?.igreja_id}:${user?.sub}`
  return <SecretariaConteudo key={identidade} identidade={identidade} admin={user?.perfil === Perfil.ADMINISTRADOR} />
}
function SecretariaConteudo({ identidade, admin }: { identidade: string; admin: boolean }) {
  const consultaDeliberacoes = usePermissions('consulta-deliberacoes')
  const params = useParams()
  const [busca, setBusca] = useSearchParams()
  const navegar = useNavigate()
  const local = useLocation()
  const contextoId = params.contextoId ?? busca.get('contexto')
  const documentoId = params.documentoId
  const abrir = (contexto: string, id: string, versao?: string, editar = false) => navegar(`/acervo/${encodeURIComponent(contexto)}/documentos/${encodeURIComponent(id)}${versao ? '?versao=' + encodeURIComponent(versao) : ''}`, { state: { retorno: documentoId ? local.state?.retorno : local.search, editar } })
  const abrirVersao = (item: ItemAtuacao) => abrir(item.contexto_id, item.documento_id, item.versao_id)
  const contextos = useQuery({ queryKey: ['secretaria', identidade, 'contextos'], queryFn: secretariaApi.contextos, staleTime: 0, gcTime: 0 })
  const contexto = contextos.data?.find(c => c.id === contextoId) ?? (!contextoId ? contextos.data?.[0] : undefined)
  useEffect(() => {
    if (documentoId || busca.get('aba') !== 'reunioes' || !contexto?.orgao_id) return
    const parametros = new URLSearchParams({ orgao: contexto.orgao_id, secao: 'reunioes' })
    const reuniao = busca.get('reuniao')
    if (reuniao) parametros.set('reuniao', reuniao)
    navegar('/orgaos?' + parametros, { replace: true })
  }, [busca, contexto?.orgao_id, documentoId, navegar])
  const acessoGeral = !!contextos.data?.some(c => !c.somente_atas)
  const abaPedida = busca.get('aba') ?? 'documentos'
  const abasContexto = [
    { id: 'documentos', nome: 'Documentos', icone: ICONES.documentos },
    { id: 'modelos', nome: 'Modelos', icone: ICONES.modelos },
    { id: 'livros', nome: 'Livros', icone: ICONES.livros },
  ].filter(a => a.id === 'documentos' || (!contexto?.somente_atas && (a.id !== 'livros' || !contexto?.somente_consulta_documental && livrosHabilitados())))
  const abasExtras = [
    ...(acessoGeral ? ['atuacao', 'pendencias'] : []),
    ...(admin && contextos.data ? ['admin'] : []),
  ]
  const ativa = ((contexto && abasContexto.some(a => a.id === abaPedida)) || abasExtras.includes(abaPedida))
    ? abaPedida : contexto ? 'documentos' : abasExtras[0]
  const retornoReuniao = typeof local.state?.origemReuniao === 'string' && local.state.origemReuniao.startsWith('/orgaos?') ? local.state.origemReuniao : undefined
  const origemConsulta = local.state?.origemConsulta === true
  if (documentoId && contexto) return <div className="workspace space-y-3">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <ICONES.documento aria-hidden="true" className="size-5 shrink-0 text-purple" />
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h1 className="text-lg font-bold">Documento</h1>
          <p className="text-sm text-muted-foreground">{contexto.nome}</p>
        </div>
      </div>
      <Button variant="outline" size="sm" onClick={() => origemConsulta ? navegar(-1) : navegar(retornoReuniao ?? '/acervo' + (local.state?.retorno || '?contexto=' + encodeURIComponent(contexto.id)))}>
        <ArrowLeft />{origemConsulta ? 'Voltar à consulta' : retornoReuniao ? 'Voltar à reunião' : 'Voltar ao contexto'}
      </Button>
    </header>
    <ContextoConteudo key={documentoId} documentoId={documentoId} versaoAberta={busca.get('versao') ?? undefined} identidade={identidade} contexto={contexto} admin={admin} abrir={(id, editar) => abrir(contexto.id, id, undefined, editar)} />
  </div>

  const abas: Aba[] = []
  if (contexto) {
    for (const aba of abasContexto) abas.push({ ...aba, conteudo: <ContextoConteudo key={contexto.id}
      identidade={identidade} contexto={contexto} contextos={contextos.data} admin={admin} abrir={(id, editar) => abrir(contexto.id, id, undefined, editar)} /> })
  }
  if (acessoGeral && contextos.data) abas.push(
    { id: 'atuacao', nome: 'Consultar atuação', icone: ICONES.atuacao, conteudo: <ConsultaAtuacao contextos={contextos.data} identidade={identidade} abrir={abrirVersao} /> },
    { id: 'pendencias', nome: 'Pendências documentais', icone: ICONES.pendencias, conteudo: <PendenciasDocumentais identidade={identidade} /> },
  )
  if (admin && contextos.data) abas.push({
    id: 'admin', nome: 'Administração da secretaria', icone: ICONES.configuracoes,
    conteudo: <section className="surface"><AdministracaoSecretaria identidade={identidade} contextos={contextos.data} /></section>,
  })
  function selecionarAba(aba: string) {
    const parametros = new URLSearchParams(busca)
    if (contexto) parametros.set('contexto', contexto.id)
    parametros.set('aba', aba)
    parametros.delete('livro')
    setBusca(parametros)
  }
  function mudarContexto(id: string) {
    const aba = ativa && abasContexto.some(a => a.id === ativa) ? ativa : 'documentos'
    setBusca({ contexto: id, aba })
  }

  return <div className="workspace">
    <CabecalhoArea area="acervo" title="Acervo Documental" description="Documentos, modelos e livros de cada contexto documental.">
      {consultaDeliberacoes.canView && <Button variant="outline" onClick={() => navegar('/acervo/deliberacoes')}><ICONES.buscar />Consulta de deliberações</Button>}
    </CabecalhoArea>
    {!!contextos.data?.length && <ModificadorContexto icone={ICONES.acervo}>
      <Escolha label="Contexto documental" value={contexto?.id ?? ''} onChange={mudarContexto} required={false}>
        {contextos.data.map(c => <option key={c.id} value={c.id}>{c.nome} ({c.sigla}){c.orgao?.ativo === false && ' · Inativo'}</option>)}
      </Escolha>
    </ModificadorContexto>}
    {contextoId && contextos.isSuccess && !contexto && <p role="alert">Contexto indisponível. Selecione outro contexto.</p>}
    {contextos.isPending && <p>Carregando contextos…</p>}
    {contextos.isError && <p role="alert">Não foi possível consultar o acervo documental. <Button variant="outline" onClick={() => void contextos.refetch()}>Tentar novamente</Button></p>}
    {contextos.data?.length === 0 && (!admin
      ? <p>O acesso depende da conta selecionada e de cargo em exercício no órgão. <a className="underline" href="/minha-atuacao">Consultar minha atuação</a></p>
      : <p>Nenhum contexto preparado. Um administrador pode vinculá-lo a um órgão existente ou preparar a Assembleia Geral.</p>)}
    {ativa && <Abas titulo="Seções do Acervo Documental" abas={abas} ativa={ativa} selecionar={selecionarAba} ocultarSeUnica={ativa === 'documentos'} />}
  </div>
}
function ContextoConteudo({ identidade, contexto, contextos = [contexto], admin, documentoId, versaoAberta, abrir }: { identidade: string; contexto: ContextoSecretaria; contextos?: ContextoSecretaria[]; admin: boolean; documentoId?: string; versaoAberta?: string; abrir: (id: string, editar?: boolean) => void }) {
  const [correcaoSalva, setCorrecaoSalva] = useState(false)
  const vinculos = usePermissions('vinculos-documentais')
  const podeEditarLegada = contexto.pode_editar_ata_legada === true
  const [filtros, definirFiltros] = useSearchParams()
  const abaPedida = contexto.somente_atas ? 'documentos' : filtros.get('aba')
  const aba = abaPedida === 'modelos' || (abaPedida === 'livros' && !contexto.somente_consulta_documental && livrosHabilitados())
    ? abaPedida : 'documentos'
  const setAba = (valor: string) => definirFiltros(anterior => { const p = new URLSearchParams(anterior); p.set('contexto', contexto.id); p.set('aba', valor); p.delete('livro'); return p })
  const abrirEditor = useAbrirEditor(contexto.id)
  const local = useLocation()
  const [form, setForm] = useState<'ata-legada' | 'reuniao' | 'edital' | null>(documentoId && contexto.pode_preparar && local.state?.acaoEditor === 'mesa' ? 'reuniao' : null)
  const [modo, setModo] = useState<'institucional' | null>(documentoId && contexto.pode_aprovar && local.state?.acaoEditor === 'retificar' ? 'institucional' : null)
  const docId = documentoId ?? ''
  const versaoLida = versaoAberta
  function mudarVersao(id?: string) {
    const busca = new URLSearchParams(filtros)
    if (id) busca.set('versao', id)
    else busca.delete('versao')
    definirFiltros(busca, { replace: true, state: local.state })
  }
  const modelos = useQuery({ queryKey: ['secretaria', identidade, contexto.id, 'modelos'], queryFn: () => secretariaApi.modelos(contexto.id), enabled: !contexto.somente_atas, gcTime: 0 })
  const detalhe = useQuery({ queryKey: ['secretaria', identidade, contexto.id, 'documento', docId], queryFn: () => secretariaApi.documento(docId), enabled: !!docId, gcTime: 0 })
  const acessoRevogado = detalhe.error instanceof ApiRequestError && [401, 403, 404].includes(detalhe.error.statusCode)
  const d = !acessoRevogado && detalhe.data?.contexto_id === contexto.id ? detalhe.data : undefined
  const atual = d?.versoes.find(v => v.numero === d.versao_atual)
  const selecionada = d?.versoes.find(v => v.id === versaoLida) ?? atual
  const linha = selecionada?.id === versaoLida ? Number(filtros.get('linha')) || undefined : undefined
  const alvo = selecionada?.resolucoes?.find(r => r.id === filtros.get('deliberacao'))
  useEffect(() => {
    if (!alvo) return
    const quadro = requestAnimationFrame(() => {
      const trecho = document.getElementById('deliberacao-' + alvo.id) ??
        (alvo.referencia_texto_id && selecionada?.conteudo.composicao?.versao_formato !== 2
          ? document.querySelector<HTMLElement>(`[data-deliberacao-texto="${CSS.escape(alvo.referencia_texto_id)}"]`) : null)
      trecho?.focus()
    })
    return () => cancelAnimationFrame(quadro)
  }, [alvo, selecionada])
  const lendoAtual = selecionada?.id === atual?.id
  function editar(destino = '') {
    abrirEditor('documentos', docId, destino ? { campo: destino } : undefined)
  }
  const editando = modo === 'institucional' && !!d && (d.estado === 'LEGADA_CONFERIDA'
    ? podeEditarLegada : contexto.pode_aprovar && ['APROVADO', 'EXPEDIDO', 'ANULADO'].includes(d.estado) && !finalidadeTermo(atual?.modelo?.finalidade))
  const operacoesDocumentais = !contexto.somente_atas && !contexto.somente_consulta_documental
  const exibirTramitacao = operacoesDocumentais && d && atual && lendoAtual && d.estado !== 'LEGADA_CONFERIDA' && !(local.state?.revisaoSalva > d.revisao)
  const reunioes = useQuery({ queryKey: ['secretaria', identidade, contexto.id, 'reunioes', 0], queryFn: () => secretariaApi.reunioes(contexto.id, 0), enabled: operacoesDocumentais && (!!editando && d?.tipo === 'ATA' || form === 'ata-legada'), gcTime: 0 })
  const corrigindoMesa = !!docId && form === 'reuniao'
  const mesa = useQuery({ queryKey: ['secretaria', identidade, contexto.id, 'reuniao-vinculada', atual?.reuniao_id],
    enabled: corrigindoMesa && !!atual?.reuniao_id && !!d && contexto.pode_preparar, queryFn: () => secretariaApi.reuniao(atual!.reuniao_id!), gcTime: 0 })
  const documentos = useQuery({ queryKey: ['secretaria', identidade, contexto.id, 'documentos'], queryFn: () => secretariaApi.documentos(contexto.id), enabled: !!editando && !!d?.versoes.find(v => v.numero === d.versao_atual)?.motivador_id, gcTime: 0 })
  const cargos = useQuery({ queryKey: ['secretaria', identidade, contexto.id, 'cargos'], queryFn: () => secretariaApi.cargos(contexto.id), enabled: !!editando, gcTime: 0 })
  const pessoas = useQuery({ queryKey: ['secretaria', identidade, 'pessoas-opcoes'], queryFn: pessoasApi.list, enabled: (!!editando || form === 'reuniao' || form === 'ata-legada') && (contexto.pode_preparar || contexto.pode_aprovar || admin), gcTime: 0 })
  const pronto = () => { setForm(null); setModo(null) }
  const selecionar = (id: string) => { pronto(); if (id) abrir(id); else setAba('documentos') }
  const criarTermo = (termo: NovoTermo) => abrirEditor('documentos', 'novo', { livro: termo.livro.id, termo: termo.finalidade, ...(termo.modelo && { modelo: termo.modelo }), ...(termo.data && { data: termo.data }) })
  return <section className="space-y-4">{!docId && <>
    {[modelos, reunioes, documentos, cargos].some(q => q.isError) && <p role="alert">Não foi possível carregar todos os dados do contexto. Recarregue a página para continuar.</p>}
    {pessoas.isError && <p role="alert">Não foi possível carregar as pessoas para os formulários.</p>}
    {aba === 'modelos' && <ModelosContexto contexto={contexto} contextos={contextos} gerencia={contexto.orgao?.ativo !== false && contexto.pode_gerir_modelos === true}
      modelos={modelos.data} carregando={modelos.isPending} erro={modelos.error} recarregar={() => void modelos.refetch()}/>}
    {aba === 'livros' && <LivrosContexto contexto={contexto} identidade={identidade} abrirDocumento={selecionar} novoTermo={criarTermo} />}
    {aba === 'documentos' && !form && <ListaDocumentos contexto={contexto} identidade={identidade} modelos={modelos.data ?? []}
      abrir={(id, editar) => editar ? abrirEditor('documentos', id) : abrir(id)}
      acoes={<div className="flex flex-wrap gap-2">
        {contexto.pode_preparar && modelos.data?.some(m => m.estado !== 'EM_EDICAO' && (!m.permissoes || m.permissoes.criar || m.permissoes.preparar)) && <Button onClick={() => abrirEditor('documentos')}>{modelos.data.some(m => !m.permissoes || m.permissoes.criar) ? 'Novo documento' : 'Preparar minuta'}</Button>}
        {contexto.pode_preparar && !!modelosConvocatorios(modelos.data ?? []).length && <Button variant="outline" onClick={() => setForm('edital')}>Criar edital</Button>}
        {contexto.pode_aprovar && <Button variant="outline" onClick={() => setForm('ata-legada')}>Cadastrar ata legada</Button>}
      </div>} />}
    </>}
    {form && <Button variant="outline" onClick={pronto}>Fechar formulário</Button>}
    {form === 'edital' && <ConvocacaoForm contexto={contexto} identidade={identidade} modelos={modelos.data ?? []}/>}
    {form === 'ata-legada' && pessoas.isPending && <p>Carregando pessoas…</p>}
    {form === 'ata-legada' && pessoas.data && <AtaLegadaForm contexto={contexto} reunioes={reunioes.data ?? []} pessoas={pessoas.data} pronto={selecionar} />}
    {corrigindoMesa && contexto.pode_preparar && d && mesa.data && pessoas.data && <ReuniaoForm key={mesa.data.id + ':' + mesa.data.revisao} contexto={contexto} reuniao={mesa.data} pessoas={pessoas.data} pronto={pronto} />}
    {corrigindoMesa && (mesa.isError || pessoas.isError) && <p role="alert">Não foi possível abrir os dados da reunião.</p>}
    {aba === 'documentos' && docId && !corrigindoMesa && <section className="space-y-3 rounded border p-3">{detalhe.isPending && <p>Carregando documento…</p>}{detalhe.isError && <p role="alert">Não foi possível consultar este documento.</p>}<div className="flex flex-wrap items-center gap-2" role="group" aria-label="Ações do documento">
      {d?.estado === 'LEGADA_CONFERIDA' && !contexto.somente_atas && podeEditarLegada && !editando && <Button onClick={() => { setCorrecaoSalva(false); mudarVersao(undefined); setModo('institucional') }}>Editar ata legada</Button>}
      {d && !contexto.somente_atas && !editando && selecionada && <Button variant="outline" onClick={() => abrirEditor('documentos', docId, { versao: selecionada.id })}>{selecionada.congelado_em ? 'Consultar versão' : 'Abrir prévia'}</Button>}
      <Button variant="outline" onClick={() => { setModo(null); void detalhe.refetch() }}>Recarregar documento</Button>
      {d && selecionada?.congelado_em && !editando && <ArtefatosDocumento key={`artefatos:${d.id}`} documento={d} contexto={contexto} identidade={identidade} versaoId={selecionada.id} />}
      {exibirTramitacao && !editando && selecionada?.conteudo.composicao && <Button variant="ghost" onClick={() => document.getElementById('tramitacao-documento')?.focus()}>Tramitação</Button>}
      {d && d.versoes.length > 1 && !editando && <label className="flex flex-wrap items-center gap-2 text-sm sm:ml-auto">
        <span>{d.estado === 'LEGADA_CONFERIDA' ? 'Versão da ata' : 'Versão do documento'}</span>
        <select className="h-10 rounded border bg-background px-2" value={selecionada?.id ?? ''} onChange={e => mudarVersao(e.target.value)}>
          {d.versoes.map(v => <option value={v.id} key={v.id}>Versão {v.numero}{v.numero === d.versao_atual ? ' (atual)' : ''}</option>)}
        </select>
      </label>}
    </div>{detalhe.data && detalhe.data.contexto_id !== contexto.id && <p role="alert">Documento fora do contexto selecionado.</p>}{!acessoRevogado && detalhe.data?.contexto_id === contexto.id && <>
      {selecionada && !selecionada.congelado_em && !editando && <ArtefatosDocumento key={`artefatos:${detalhe.data.id}`} documento={detalhe.data} contexto={contexto} identidade={identidade} versaoId={selecionada.id} />}
      {detalhe.data.estado === 'LEGADA_CONFERIDA' && <>
        {correcaoSalva && !editando && <p role="status">Alterações salvas em uma nova versão da ata.</p>}
        {podeEditarLegada && editando && (pessoas.data && reunioes.data
          ? <AtaLegadaForm documento={detalhe.data} contexto={contexto} pessoas={pessoas.data} reunioes={reunioes.data}
              cancelar={() => setModo(null)} pronto={() => { setModo(null); mudarVersao(undefined); setCorrecaoSalva(true) }} />
          : <p role="status">{pessoas.isError || reunioes.isError ? 'Falha ao carregar pessoas ou reuniões.' : 'Carregando formulário…'}</p>)}
      </>}
      {d && local.state?.revisaoSalva > d.revisao && <p role="status">Carregando a revisão salva para conferência…</p>}
      {!editando && alvo && <p className="rounded border px-4 py-2 text-sm">Deliberação {alvo.ordem} · {alvo.assunto}</p>}
      {!editando && <><div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]"><div className="min-w-0">
      {detalhe.data.estado === 'LEGADA_CONFERIDA'
        ? <article className="doc-sheet"><AtaLegadaLeitura linha={linha} documento={detalhe.data} versaoId={versaoLida} /></article>
        : <DocumentoLeitura linha={linha} referenciaInicial={alvo?.referencia_texto_id} documento={detalhe.data} versaoAberta={versaoLida} />}</div><aside className="doc-aside"><h2 className="flex items-center gap-2 font-semibold"><ICONES.documento size={18} />Dados do documento</h2><Metadados documento={detalhe.data} identidade={identidade} versaoId={versaoLida} contexto={contexto} /></aside></div>
      {detalhe.data.estado === 'LEGADA_CONFERIDA' && livrosHabilitados() && contexto.pode_aprovar
        && <VinculoLivroLegado key={`VinculoLivroLegado:${detalhe.data.id}`} documento={detalhe.data} identidade={identidade} />}
      {operacoesDocumentais && vinculos.canView && detalhe.data.tipo === 'ATA' && <RegistrosVinculados key={`RegistrosVinculados:${detalhe.data.id}`} id={detalhe.data.id} identidade={identidade} />}

      {operacoesDocumentais && selecionada?.congelado_em && detalhe.data.tramitacao?.assinaturas !== false && detalhe.data.estado !== 'LEGADA_CONFERIDA' && assinaturasHabilitadas() && !editando && <AssinaturasDocumento versaoId={selecionada.id} key={`AssinaturasDocumento:${selecionada.id}:${detalhe.data.revisao}`} documento={detalhe.data} contexto={contexto} identidade={identidade} />}
      {exibirTramitacao && d && atual && <TramitacaoDocumento fluxoLeitura={d.tipo === 'ATA' && !!atual.conteudo.numeracao_minuta} key={d.id+':'+d.revisao} documento={d} contexto={contexto} identidade={identidade} corrigir={editar} retificar={() => setModo('institucional')}/>}
      {!contexto.somente_consulta_documental && <HistoricoDocumento key={`HistoricoDocumento:${detalhe.data.id}`} id={detalhe.data.id} identidade={identidade} revisao={detalhe.data.revisao} />}
      </>}
      {lendoAtual && detalhe.data.estado === 'EM_EDICAO' && contexto.pode_preparar && (!detalhe.data.atuacao || detalhe.data.atuacao.criar || detalhe.data.atuacao.preparar) && <Button variant="outline" onClick={() => editando ? setModo(null) : editar()}>{editando ? 'Sair da edição' : 'Editar conteúdo'}</Button>}
      {editando && modo === 'institucional' && <Button variant="outline" onClick={() => setModo(null)}>Sair da correção</Button>}
    </>}</section>}
    {editando && d?.estado !== 'LEGADA_CONFERIDA' && (
      modelos.data && pessoas.data && cargos.data
      ? <DocumentoForm key={d.id} contexto={contexto} identidade={identidade} documento={d}
          retificar modelos={modelos.data} documentos={documentos.data ?? []}
          pessoas={pessoas.data} cargos={cargos.data} atualizarModelos={() => void modelos.refetch()}
          pronto={id => { if (id === docId) pronto(); else selecionar(id) }} />
      : <p role="status">{modelos.error || pessoas.error || cargos.error ? 'Falha ao carregar o editor.' : 'Carregando formulário…'}</p>)}
  </section>
}
function Paginacao({ pagina, set, proxima }: { pagina: number; set: (n: number) => void; proxima: boolean }) { return <div className="flex gap-2"><Button variant="outline" disabled={pagina === 0} onClick={() => set(pagina - 1)}>Anterior</Button><span className="self-center text-sm">Página {pagina + 1}</span><Button variant="outline" disabled={!proxima} onClick={() => set(pagina + 1)}>Próxima</Button></div> }
function HistoricoDocumento({ id, identidade, revisao }: { id: string; identidade: string; revisao: number }) {
  const [pagina, setPagina] = useState(0)
  const q = useQuery({ queryKey: ['secretaria', identidade, 'historico', id, revisao, pagina], queryFn: () => secretariaApi.historico(id, pagina), gcTime: 0 })
  return <details className="space-y-2 rounded border p-3"><summary className="cursor-pointer font-semibold">Histórico de ações</summary>{q.isError && <p role="alert">Não foi possível consultar o histórico.</p>}{q.data?.map(a => <article className="border-b py-2" key={a.id}><p>{a.operacao.toLowerCase().replace(/_/g, ' ')} · {new Date(a.criado_em).toLocaleString('pt-BR')} · {a.operador}</p>{a.autoridade && <p>Autoridade: {a.autoridade}</p>}{a.evidencia && <p>Evidência: {a.evidencia}</p>}</article>)}<Paginacao pagina={pagina} set={setPagina} proxima={q.data?.length === 30} /></details>
}
