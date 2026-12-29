vi.mock('../hooks/use-navegacao', () => ({ useNavegacao: () => ({ data: { permissoes: {secretaria:['view'], 'campos-secretaria':['view','create','edit'], 'locais-reuniao':['view','create','edit','delete'], 'vinculos-documentais':['view','edit'], pessoas:['view']} }, isPending: false }) }))
import { useState } from 'react'
import type { ValorCampo } from '../api/campos'
import { DialogoItensCampo } from '../pages/secretaria/DialogoItensCampo'
import { formatarValor } from '../pages/secretaria/AtualizarFontes'
import { EntradaCampo } from '../pages/secretaria/ValoresCampos'
import { novaPagina } from '../api/pagina'
import EditorSecretariaPage from '../pages/secretaria/editor/EditorSecretariaPage'
import { dadosLeitura, signatariosParaLeitura } from '../pages/secretaria/editor/dadosLeitura'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { OrgaosPage } from '../pages/orgaos/OrgaosPage'
import { CamposEfetivosAta } from '../pages/secretaria/CamposEfetivosAta'
import { assembleiasApi } from '../api/assembleias'
import { orgaosApi } from '../api/orgaos'
import { SecretariaPage } from '../pages/secretaria/SecretariaPage'
import { secretariaApi, type ContextoSecretaria, type PreviaFontes, type VersaoInput, type DocumentoDetalhe, type ModeloDocumento, type ModeloReuniao } from '../api/secretaria'
import { pessoasApi } from '../api/pessoas'
import { useAuthStore } from '../stores/auth'
import { Perfil } from '../types/enums'
import { ApiRequestError } from '../api/client'

const contexto: ContextoSecretaria = { id: 'ctx', nome: 'Assembleia Geral', sigla: 'AG', tipo: 'ASSEMBLEIA_GERAL', orgao_id: 'assembleia', orgao: { ativo: true, tipo: 'ASSEMBLEIA_GERAL', constituicao: 'OFICIAL' }, pode_gerir_modelos: true, pode_agendar: true, pode_preparar: true, pode_aprovar: false, pode_deliberar: false, pode_consultar_restritos: false }
const modelo: ModeloDocumento = { id: 'm', nome: 'Carta', revisao: 1, versoes: [{ id: 'mv', numero: 1, tipo: 'OUTRO', finalidade: 'CARTA', configuracao: { perfil: 'CARTA', contexto: 'ASSEMBLEIA_GERAL', tipos_orgao: [], constituicoes: [], motivador: 'OPCIONAL', resolucoes: 'OPCIONAL', registro_livro: false, campos_obrigatorios: [], papeis_obrigatorios: [], cargos_obrigatorios: [] } }] }
function documento(): DocumentoDetalhe { return { id: 'doc', contexto_id: 'ctx', revisao: 1, estado: 'EM_EDICAO', versao_atual: 1, restrito: false, tipo: 'OUTRO', numero: null, ano: null, sigla: null, encaminhado_em: null, versoes: [{ descritores: {}, id: 'v1', numero: 1, revisao_conteudo: 1, assunto: 'Carta antiga', data_documento: '2026-01-10', modelo_versao_id: 'mv', reuniao_id: null, motivador_id: null, retifica_versao_id: null, modelo: modelo.versoes[0], congelado_em: null, fonte_congelada: null, conteudo: { teor: 'Conteúdo original', campos: {}, arrolados: [], anexos: [] }, arrolados: [], anexos: [], deliberacoes: [] }] } }
function montar(perfil = Perfil.COMUM, entrada = '/acervo') {
  useAuthStore.setState({ status: 'ready', user: { sub: 'u', igreja_id: 'i', perfil, username: 'Pessoa', login: 'x' } })
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><RouterProvider router={createMemoryRouter([
    { path: '/acervo', element: <SecretariaPage/> },
    { path: '/orgaos', element: <OrgaosPage/> },
    { path: '/acervo/:contextoId/documentos/:documentoId', element: <SecretariaPage/> },
    { path: '/acervo/:contextoId/editor/:entidade/:id', element: <EditorSecretariaPage/> },
  ], { initialEntries: [entrada] })}/></QueryClientProvider>)
}
async function selecionarContexto() { fireEvent.change(await screen.findByLabelText('Contexto documental'), { target: { value: 'ctx' } }); await screen.findByRole('button', { name: 'Novo documento' }) }
function respostaFontes(v: VersaoInput): PreviaFontes {
  return { descritores: {}, assinatura: 'a'.repeat(64), valores: v.conteudo.valores ?? {}, campos_texto: v.conteudo.campos, arrolados: {},
    pendencias: [], apresentacoes: [], impressao: { regra: 1, sha256: 'b'.repeat(64) } }
}
beforeEach(() => {
  vi.spyOn(secretariaApi, 'abrirEditor').mockResolvedValue()
  vi.spyOn(secretariaApi, 'fecharEditor').mockResolvedValue()
  vi.spyOn(secretariaApi, 'previaFontes').mockImplementation(async (_, v) => respostaFontes(v))
  vi.spyOn(secretariaApi, 'previaPreparacao').mockImplementation(async (_, v) => respostaFontes(v))
  vi.spyOn(orgaosApi, 'relogio').mockResolvedValue({ data_operacional: '2026-12-01', data_utc: '2026-12-01', fuso_iana: 'America/Sao_Paulo', data_no_fuso: '2026-12-01' })
  vi.spyOn(orgaosApi, 'listar').mockImplementation(async () => ({ itens: (await secretariaApi.contextos()).map(c => ({ id: c.orgao_id!, nome: c.nome, sigla: c.sigla, tipo: c.orgao!.tipo, constituicao: c.orgao!.constituicao, ativo: true })), proximo_cursor: null }))
  vi.spyOn(orgaosApi, 'detalhe').mockImplementation(async (id, data) => {
    const c = (await secretariaApi.contextos()).find(c => c.orgao_id === id)!
    return { orgao: { id, nome: c.nome, sigla: c.sigla, tipo: c.orgao!.tipo, constituicao: c.orgao!.constituicao, ativo: true, finalidade: '', data_criacao: null }, contexto_id: c.id, contexto_modelos_reuniao_id: c.id,
      data_referencia: data, vigente_na_data: true, consulta_nominal: true, composicao: null, cargos_configurados: [], cargos_limitados: false, politicas: [], politicas_limitadas: false, ultima_ordem_designacao: null, ordem_designacao_indeterminada: false, ocupacoes: [], ocupacoes_limitadas: false, proximo_cursor_ocupacao: null, participacoes: [], participacoes_limitadas: false, proximo_cursor_participacao: null }
  })
  vi.spyOn(secretariaApi, 'pessoasDoContexto').mockResolvedValue([{ id: 'p', nome_completo: 'Pessoa da igreja' }] as Awaited<ReturnType<typeof secretariaApi.pessoasDoContexto>>)
  vi.spyOn(secretariaApi, 'historico').mockResolvedValue([])
  vi.spyOn(secretariaApi, 'artefatos').mockResolvedValue([])
  vi.spyOn(secretariaApi, 'contextos').mockResolvedValue([contexto])
  vi.spyOn(secretariaApi, 'modelos').mockResolvedValue([modelo])
  vi.spyOn(secretariaApi, 'reunioes').mockResolvedValue([])
  vi.spyOn(secretariaApi, 'documentos').mockResolvedValue([])
  vi.spyOn(secretariaApi, 'consultarDocumentos').mockResolvedValue({ itens: [], tem_proxima: false })
  vi.spyOn(secretariaApi, 'documento').mockResolvedValue(documento())
  vi.spyOn(secretariaApi, 'cargos').mockResolvedValue([])
  vi.spyOn(pessoasApi, 'list').mockResolvedValue([{ id: 'p', nome_completo: 'Pessoa da igreja' }] as Awaited<ReturnType<typeof pessoasApi.list>>)
})
afterEach(() => { cleanup(); vi.restoreAllMocks() })
describe('Reuniões na ficha do órgão', () => {
  it('permite confirmar na ata o local da sessão ou declarar outro local', () => {
    const alterar = vi.fn()
    render(<CamposEfetivosAta valor={{}} alterar={alterar} localRegistrado="Auditório"/>)
    const local = screen.getByLabelText('Local efetivo')
    expect((local as HTMLInputElement).value).toBe('Auditório')
    expect(local.hasAttribute('readonly')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Editar local efetivo' }))
    expect(document.activeElement).toBe(local)
    expect(local.hasAttribute('readonly')).toBe(false)
    fireEvent.change(screen.getByLabelText('Local efetivo'), { target: { value: 'Videoconferência' } })
    expect(alterar).toHaveBeenLastCalledWith({ local: 'Videoconferência' })
    fireEvent.blur(local)
    expect(local.hasAttribute('readonly')).toBe(true)
  })
  it('cadastra um local nas configurações do Conselho e o oferece nas reuniões de outra unidade', async () => {
    const conselho: ContextoSecretaria = { ...contexto, id: 'conselho', nome: 'Conselho', sigla: '', tipo: 'ORGAO', orgao_id: 'conselho', pode_agendar: false,
      orgao: { tipo: 'CONSELHO', constituicao: 'OFICIAL' } }
    const unidade: ContextoSecretaria = { ...conselho, id: 'unidade', nome: 'Ministério', orgao_id: 'unidade', pode_agendar: true,
      orgao: { tipo: 'UNIDADE_MINISTERIAL', constituicao: 'DESIGNACAO' } }
    vi.mocked(secretariaApi.contextos).mockResolvedValue([conselho, unidade])
    vi.spyOn(secretariaApi, 'modelosReuniao').mockResolvedValue([])
    const consultar = vi.spyOn(secretariaApi, 'locais').mockResolvedValue([])
    const cadastrar = vi.spyOn(secretariaApi, 'criarLocal').mockImplementation(async () => {
      consultar.mockResolvedValue([{
        id: 'sala', revisao: 1, descritivo: 'Sala de reuniões',
        endereco_logradouro: 'Rua Central', endereco_numero: '100', endereco_complemento: '', endereco_bairro: '',
        endereco_cidade: '', endereco_uf: '', endereco_cep: '', endereco_extenso: 'Rua Central, 100',
        endereco_declarativo: '', declarativo_personalizado: '', extenso_personalizado: '',
      }])
      return { id: 'sala' }
    })
    montar(Perfil.COMUM, '/orgaos?orgao=conselho&secao=reunioes')
    await screen.findByText('Nenhuma reunião nesta página.')
    expect(screen.queryByRole('button', { name: 'Nova reunião' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Configuração e cadastro' }))
    await screen.findByText('Nenhum local cadastrado.')
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar local' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Cadastrar local de reunião' })
    fireEvent.change(within(dialogo).getByLabelText('Nome ou descritivo'), { target: { value: 'Sala de reuniões' } })
    fireEvent.change(within(dialogo).getByLabelText('Logradouro'), { target: { value: 'Rua Central' } })
    fireEvent.change(within(dialogo).getByLabelText('Número'), { target: { value: '100' } })
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar local' }))
    expect(await screen.findByText('Rua Central, 100')).toBeTruthy()
    expect(cadastrar).toHaveBeenCalledWith({
      idempotencia: expect.any(String),
      local: expect.objectContaining({ descritivo: 'Sala de reuniões', endereco_logradouro: 'Rua Central', endereco_numero: '100' }),
    })

    fireEvent.click(screen.getByRole('button', { name: 'Todos os órgãos' }))
    const card = (await screen.findByRole('heading', { name: 'Ministério' })).closest('article')!
    fireEvent.click(within(card).getByRole('button', { name: 'Consultar' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Configuração e cadastro' }))
    expect(await screen.findByText('Sala de reuniões')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Reuniões' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Nova reunião' }))
    expect(await within(await screen.findByLabelText('Local previsto')).findByRole('option', { name: 'Sala de reuniões' })).toBeTruthy()
  })
  it('retira a navegação de reuniões do Acervo', async () => {
    montar()
    await screen.findByRole('tab', { name: 'Documentos' })
    expect(screen.queryByRole('tab', { name: 'Reuniões' })).toBeNull()
  })
  it('edita e exclui um local pela lista e mostra quando uma minuta impede a exclusão', async () => {
    let local = { id: 'sala', revisao: 1, descritivo: 'Sala do Conselho',
      endereco_logradouro: 'Rua Central', endereco_numero: '100', endereco_complemento: '', endereco_bairro: '',
      endereco_cidade: '', endereco_uf: '', endereco_cep: '', endereco_extenso: 'Rua Central, 100',
      endereco_declarativo: '', declarativo_personalizado: '', extenso_personalizado: '' }
    const locais = vi.spyOn(secretariaApi, 'locais').mockResolvedValue([local])
    const editar = vi.spyOn(secretariaApi, 'editarLocal').mockImplementation(async () => {
      local = { ...local, revisao: 2, endereco_numero: '120', endereco_extenso: 'Rua Central, 120' }
      locais.mockResolvedValue([local])
      return { id: local.id, revisao: local.revisao }
    })
    const excluir = vi.spyOn(secretariaApi, 'excluirLocal')
      .mockRejectedValueOnce(new Error('Este local é usado como campo em um documento em edição.'))
      .mockImplementation(async () => { locais.mockResolvedValue([]); return { id: local.id, revisao: 3 } })
    montar(Perfil.COMUM, '/orgaos?orgao=assembleia')
    fireEvent.click(await screen.findByRole('button', { name: 'Configuração e cadastro' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Editar local Sala do Conselho' }))
    const edicao = await screen.findByRole('dialog', { name: 'Editar local de reunião' })
    fireEvent.change(within(edicao).getByLabelText('Número'), { target: { value: '120' } })
    fireEvent.click(within(edicao).getByRole('button', { name: 'Salvar local' }))
    await screen.findByText('Rua Central, 120')
    expect(editar).toHaveBeenCalledWith('sala', expect.objectContaining({ revisao: 1, local: expect.objectContaining({ endereco_numero: '120' }) }))
    fireEvent.click(screen.getByRole('button', { name: 'Excluir local Sala do Conselho' }))
    const confirmacao = await screen.findByRole('dialog', { name: 'Excluir local de reunião' })
    const confirmar = within(confirmacao).getByRole('button', { name: 'Excluir local' })
    expect(excluir).not.toHaveBeenCalled()
    fireEvent.click(confirmar)
    expect((await within(confirmacao).findByRole('alert')).textContent).toContain('documento em edição')
    expect(excluir).toHaveBeenLastCalledWith('sala', { revisao: 2, idempotencia: expect.any(String) })
    fireEvent.click(confirmar)
    await screen.findByText('Nenhum local cadastrado.')
  })
  it('redireciona o link anterior do Acervo para o órgão e preserva a reunião', async () => {
    vi.spyOn(secretariaApi, 'reuniao').mockResolvedValue({ id: 'r-antiga', contexto_id: 'ctx', data: '2026-11-22', modalidade: 'AGO', revisao: 1, participantes: [],
      dados: { data: '2026-11-22', modalidade: 'AGO', local: 'Salão', restrito: false, inicio: null, fim: null, pauta: 'Reunião do link anterior', competencia: '', universo_informado: 0, quorum_minimo: 0, quorum_conferido: false, fundamento_quorum: '', resultado: '', participantes: [] } })
    montar(Perfil.AUDITOR, '/acervo?contexto=ctx&aba=reunioes&reuniao=r-antiga')
    await screen.findByText('Reunião do link anterior')
    expect(screen.getByRole('heading', { name: 'Órgãos internos' })).toBeTruthy()
    expect(secretariaApi.reuniao).toHaveBeenCalledWith('r-antiga')
  })
  it('abre a mesa instalada da reunião indicada pelo editor da ata', async () => {
    vi.spyOn(secretariaApi, 'reuniao').mockResolvedValue({ id: 'r-mesa', contexto_id: 'ctx', data: '2026-11-22', modalidade: 'AGO', revisao: 1, participantes: [],
      instalacao_formal: true, dados: { data: '2026-11-22', modalidade: 'AGO', local: 'Salão', restrito: false, inicio: null, fim: null,
        pauta: '', competencia: '', universo_informado: 3, quorum_minimo: 2, quorum_conferido: true, fundamento_quorum: '', resultado: '', participantes: [] } })
    const ficha = vi.spyOn(assembleiasApi, 'ficha').mockResolvedValue({ pode_gerar: true, pode_instalar: false, institucional: null, folhas: [], oficiais: [],
      mesas: [{ id: 'mesa', ordem: 1, vigente_desde: '2026-11-22T12:00:00Z', presidente_nome: 'Ana', secretario_nome: 'Beto', presidente_oficial_id: 'a',
        secretario_id: 'b', fundamento: 'Eleição', motivo: 'OUTRO', operador: { nome_usuario: 'Secretaria' } }] })
    montar(Perfil.AUDITOR, '/orgaos?orgao=assembleia&secao=reunioes&reuniao=r-mesa&painel=mesa')
    expect(await screen.findByText('Presidente: Ana · Secretário: Beto')).toBeTruthy()
    expect(ficha).toHaveBeenCalledWith('r-mesa')
    expect(screen.queryByRole('button', { name: 'Instalar mesa' })).toBeNull()
  })
  it('mostra documentos relacionados, abre a ficha e o documento e retorna à reunião sem switches internos', async () => {
    const reuniao = { id: 'r-relacionada', contexto_id: 'ctx', data: '2026-11-22', modalidade: 'AGO' as const, revisao: 1, participantes: [],
      dados: { data: '2026-11-22', modalidade: 'AGO' as const, local: 'Templo', restrito: false, inicio: null, fim: null, pauta: 'Pauta com documentos', competencia: '', universo_informado: 0, quorum_minimo: 0, quorum_conferido: false, fundamento_quorum: '', resultado: '', participantes: [] } }
    vi.spyOn(secretariaApi, 'reuniao').mockResolvedValue(reuniao)
    vi.mocked(secretariaApi.reunioes).mockResolvedValue([reuniao])
    vi.mocked(secretariaApi.consultarDocumentos).mockResolvedValue({ itens: [documento()], tem_proxima: false })
    montar(Perfil.AUDITOR, '/orgaos?orgao=assembleia&secao=reunioes&reuniao=r-relacionada')
    const tabela = await screen.findByRole('table', { name: 'Documentos relacionados' })
    expect(within(tabela).getByText('Carta antiga')).toBeTruthy()
    expect(screen.queryByRole('tablist', { name: 'Reuniões do órgão' })).toBeNull()
    expect(vi.mocked(secretariaApi.consultarDocumentos).mock.calls.some(([f]) => f.get('reuniao') === reuniao.id && f.get('contexto') === 'ctx' && !f.has('tipo'))).toBe(true)
    fireEvent.click(within(tabela).getByRole('button', { name: 'Visualizar ficha' }))
    const ficha = await screen.findByRole('dialog', { name: 'Ficha do documento' })
    expect(await within(ficha).findByText('Carta antiga')).toBeTruthy()
    fireEvent.click(within(ficha).getByRole('button', { name: 'Fechar' }))
    fireEvent.click(within(tabela).getByRole('button', { name: 'Abrir documento' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Voltar à reunião' }))
    await screen.findByText('Pauta com documentos')
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    await screen.findByRole('table', { name: 'Reuniões cadastradas' })
  })
  it('abre os modelos no modal e permite ao administrador salvar no contexto do órgão', async () => {
    vi.spyOn(secretariaApi, 'modelosReuniao').mockResolvedValue([])
    const salvar = vi.spyOn(secretariaApi, 'salvarModeloReuniao').mockImplementation(async (_contexto, entrada) => ({ ...(entrada as Pick<ModeloReuniao, 'finalidade' | 'configuracao'>), id: 'novo-modelo', revisao: 1 }))
    montar(Perfil.ADMINISTRADOR, '/orgaos?orgao=assembleia&secao=reunioes')
    await screen.findByRole('button', { name: 'Gerenciar modelos de reunião' })
    expect(screen.queryByRole('button', { name: 'Reuniões cadastradas' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Gerenciar modelos de reunião' }))
    const modal = await screen.findByRole('dialog', { name: 'Modelos de reunião · Assembleia Geral' })
    fireEvent.click(within(modal).getByRole('button', { name: 'Criar modelo de reunião' }))
    fireEvent.change(within(modal).getByLabelText('Finalidade'), { target: { value: 'Reunião extraordinária' } })
    fireEvent.change(within(modal).getByLabelText('Fundamentação referente ao quórum'), { target: { value: 'Regimento' } })
    fireEvent.submit(within(modal).getByRole('button', { name: 'Salvar modelo' }).closest('form')!)
    await waitFor(() => expect(salvar).toHaveBeenCalledWith('ctx', expect.objectContaining({ finalidade: 'Reunião extraordinária' })))
    fireEvent.click(within(modal).getByRole('button', { name: 'Fechar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
  it('oculta Nova reunião sem autorização, mantendo a consulta de modelos', async () => {
    vi.mocked(secretariaApi.contextos).mockResolvedValue([{ ...contexto, pode_agendar: false }])
    vi.spyOn(secretariaApi, 'modelosReuniao').mockResolvedValue([])
    montar(Perfil.COMUM, '/orgaos?orgao=assembleia&secao=reunioes')
    fireEvent.click(await screen.findByRole('button', { name: 'Gerenciar modelos de reunião' }))
    const modal = await screen.findByRole('dialog')
    expect(within(modal).queryByRole('button', { name: 'Criar modelo de reunião' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Nova reunião' })).toBeNull()
  })
})
describe('Edição de ata legada por atuação institucional', () => {
  function legada() {
    const d = documento()
    d.estado = 'LEGADA_CONFERIDA'
    d.tipo = 'ATA'
    d.versoes[0].modelo = null
    d.versoes[0].modelo_versao_id = null
    return d
  }
  it.each(['/acervo/ctx/documentos/doc', '/acervo/ctx/editor/documentos/doc?versao=v1'])(
    'identifica a ata do Conselho e exibe os horários do original em %s', async entrada => {
      const d = legada()
      const v = d.versoes[0]
      v.numero_original = '161'
      v.congelado_em = '2026-11-14'
      v.data_documento = '2026-11-13'
      v.fonte_congelada = { numero: null, contexto: { nome: 'Conselho IPU' }, legado: {
        reuniao: { data: '2026-11-13', local: null, modalidade: null, pauta: null, inicio: '2026-11-13T19:15:00-03:00', fim: '2026-11-13T20:50:00-03:00' },
        autoridade: 'Conselho', evidencia: 'Original', conferido_em: v.congelado_em, operador: 'Secretário', arquivo_id: 'a', sha256: 'a'.repeat(64),
      } }
      vi.mocked(secretariaApi.contextos).mockResolvedValue([{ ...contexto, tipo: 'ORGAO', orgao: { tipo: 'CONSELHO', constituicao: 'OFICIAL' } }])
      vi.mocked(secretariaApi.documento).mockResolvedValue(d)
      montar(Perfil.ADMINISTRADOR, entrada)
      expect(await screen.findByRole('heading', { name: 'Ata nº 161 - 13/11/2026 - Conselho IPU' })).toBeDefined()
      expect(screen.getByText('Início 13/11/2026 19:15:00')).toBeDefined()
      expect(screen.getByText('Fim 13/11/2026 20:50:00')).toBeDefined()
      expect(document.body.textContent).not.toContain('-03:00')
    },
  )
  it('exibe a edição para a conta comum habilitada no contexto', async () => {
    vi.mocked(secretariaApi.contextos).mockResolvedValue([{ ...contexto, pode_editar_ata_legada: true }])
    vi.mocked(secretariaApi.documento).mockResolvedValue(legada())
    montar(Perfil.COMUM, '/acervo/ctx/documentos/doc')
    expect(await screen.findByRole('button', { name: 'Editar ata legada' })).toBeTruthy()
  })
  it('oculta a edição quando a API não reconhece secretaria vigente', async () => {
    vi.mocked(secretariaApi.contextos).mockResolvedValue([{ ...contexto, pode_editar_ata_legada: false }])
    vi.mocked(secretariaApi.documento).mockResolvedValue(legada())
    montar(Perfil.COMUM, '/acervo/ctx/documentos/doc')
    await screen.findByRole('button', { name: 'Recarregar documento' })
    expect(screen.queryByRole('button', { name: 'Editar ata legada' })).toBeNull()
  })
})

describe('E04: interface da secretaria', () => {
  it('exibe datas em dd/mm/aaaa na comparação de fontes e preserva campos de texto', () => {
    const data: ValorCampo = { tipo: 'data', valor: '2026-12-04', multiplo: false, origem: { tipo: 'manual' }, ajustado_manualmente: false }
    expect(formatarValor(data)).toBe('04/12/2026')
    expect(formatarValor({ ...data, multiplo: true, valor: ['2026-12-04', '2026-12-05'] })).toBe('04/12/2026 · 05/12/2026')
    expect(formatarValor({ ...data, tipo: 'texto' })).toBe('2026-12-04')
  })
  it('confirma a exclusão de uma minuta e permite repetir após outro redator sair', async () => {
    const d = { ...documento(), pode_excluir: true }
    const listar = vi.mocked(secretariaApi.consultarDocumentos).mockResolvedValue({ itens: [d], tem_proxima: false })
    const excluir = vi.spyOn(secretariaApi, 'excluirMinuta').mockRejectedValueOnce(new Error('Outro usuário está editando esta minuta.'))
      .mockImplementationOnce(async () => { listar.mockResolvedValue({ itens: [], tem_proxima: false }) })
    montar()
    await selecionarContexto()
    fireEvent.click(await screen.findByRole('button', { name: 'Excluir minuta' }))
    const modal = await screen.findByRole('dialog', { name: 'Excluir minuta?' })
    expect(excluir).not.toHaveBeenCalled()
    fireEvent.click(within(modal).getByRole('button', { name: 'Excluir minuta' }))
    expect((await within(modal).findByRole('alert')).textContent).toContain('Outro usuário')
    fireEvent.click(within(modal).getByRole('button', { name: 'Excluir minuta' }))
    await screen.findByText('Nenhum documento encontrado.')
    expect(excluir).toHaveBeenLastCalledWith('doc', 1)
  })

  it('mostra a classificação ao mandatário autorizado e preserva a leitura de atas sem consultas aos demais cadastros', async () => {
    vi.mocked(secretariaApi.contextos).mockResolvedValue([{ ...contexto, somente_atas: true, pode_preparar: false, pode_classificar_ata: true }])
    const ata = { ...documento(), tipo: 'ATA' as const }
    vi.mocked(secretariaApi.documento).mockImplementation(async () => ({ ...ata }))
    const comando = vi.spyOn(secretariaApi, 'comando').mockImplementation(async () => {
      ata.restrito = true
      return { id: ata.id, revisao: ++ata.revisao }
    })
    montar(Perfil.COMUM, '/acervo/ctx/documentos/doc')
    fireEvent.click(await screen.findByRole('button', { name: 'Restringir ata' }))
    await screen.findByRole('button', { name: 'Retirar restrição da ata' })
    expect(comando).toHaveBeenCalledWith('doc', 'sigilo', expect.objectContaining({ revisao: 1, restrito: true, idempotencia: expect.any(String) }))
    expect(secretariaApi.modelos).not.toHaveBeenCalled()
    expect(secretariaApi.reunioes).not.toHaveBeenCalled()
    expect(pessoasApi.list).not.toHaveBeenCalled()
    cleanup()
    vi.mocked(secretariaApi.contextos).mockResolvedValue([{ ...contexto, pode_consultar_restritos: true, pode_classificar_ata: false }])
    montar(Perfil.ADMINISTRADOR, '/acervo/ctx/documentos/doc')
    await screen.findByText('Conteúdo original')
    expect(screen.queryByRole('button', { name: 'Retirar restrição da ata' })).toBeNull()
  })
  it('alterna catálogo, campos e consulta sem empilhar o editor nem perder a identificação do modelo', async () => {
    vi.spyOn(secretariaApi, 'camposBiblioteca').mockResolvedValue([])
    const v2 = { ...modelo.versoes[0], id: 'v2', numero: 2 }
    vi.mocked(secretariaApi.modelos).mockResolvedValue([{ ...modelo, versoes: [v2, ...modelo.versoes] }])
    montar()
    fireEvent.click(await screen.findByRole('tab', { name: 'Modelos' }))
    const tabela = await screen.findByRole('table', { name: 'Modelos cadastrados' })
    expect(within(tabela).getAllByRole('row')).toHaveLength(2)
    fireEvent.click(within(tabela).getByRole('button', { name: 'Consultar' }))
    await screen.findByText('Versão publicada 2')
    fireEvent.change(screen.getByLabelText('Versão publicada'), { target: { value: modelo.versoes[0].id } })
    await screen.findByText('Versão publicada 1')
    fireEvent.click(screen.getByRole('button', { name: 'Voltar ao Acervo Documental' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Novo modelo' }))
    const nome = await screen.findByRole('textbox', { name: 'Nome do modelo' })
    fireEvent.change(nome, { target: { value: 'Ata de teste' } })
    fireEvent.click(screen.getByRole('button', { name: 'Prévia' }))
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    expect((nome as HTMLInputElement).value).toBe('Ata de teste')
    fireEvent.click(screen.getByRole('button', { name: 'Voltar ao Acervo Documental' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar editando' }))
    expect((nome as HTMLInputElement).value).toBe('Ata de teste')
    fireEvent.click(screen.getByRole('button', { name: 'Voltar ao Acervo Documental' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Descartar' }))
    await screen.findByRole('table', { name: 'Modelos cadastrados' })
  })
  it('salva e sai somente após a confirmação do servidor, inclusive depois de uma falha', async () => {
    const criar = vi.spyOn(secretariaApi, 'criarModelo').mockRejectedValueOnce(new Error('Servidor indisponível')).mockResolvedValue({ id: 'novo-id', revisao: 1, estado: 'EM_EDICAO' })
    vi.spyOn(secretariaApi, 'camposBiblioteca').mockResolvedValue([])
    montar(Perfil.COMUM, '/acervo?contexto=ctx&aba=modelos')
    fireEvent.click(await screen.findByRole('button', { name: 'Novo modelo' }))
    const nome = await screen.findByLabelText('Nome do modelo')
    expect(criar).not.toHaveBeenCalled()
    fireEvent.change(nome, { target: { value: 'Minuta' } })
    async function sair() {
      fireEvent.click(await screen.findByRole('button', { name: 'Voltar ao Acervo Documental' }))
      fireEvent.click(await screen.findByRole('button', { name: 'Salvar e sair' }))
    }
    await sair()
    await screen.findByText('Servidor indisponível')
    expect((nome as HTMLInputElement).value).toBe('Minuta')
    await sair()
    await screen.findByRole('table', { name: 'Modelos cadastrados' })
    expect(criar).toHaveBeenCalledTimes(2)
  })
  it('protege a criação por link direto em contexto de leitura', async () => {
    vi.mocked(secretariaApi.contextos).mockResolvedValue([{ ...contexto, pode_preparar: false }])
    montar(Perfil.AUDITOR, '/acervo/ctx/editor/documentos/novo')
    await screen.findByText('Você não tem permissão para editar neste contexto.')
    expect(secretariaApi.modelos).not.toHaveBeenCalled()
    expect(pessoasApi.list).not.toHaveBeenCalled()
  })
  it('preserva a consulta no contexto inativo e bloqueia criação por link direto para o administrador', async () => {
    vi.mocked(secretariaApi.contextos).mockResolvedValue([{ ...contexto, nome: 'SAF', sigla: 'SAF', tipo: 'ORGAO',
      orgao_id: 'sociedade', orgao: { tipo: 'SOCIEDADE_INTERNA', constituicao: 'ELEICAO', ativo: false }, pode_preparar: false }])
    montar(Perfil.ADMINISTRADOR, '/acervo?contexto=ctx&aba=modelos')
    await screen.findByRole('table', { name: 'Modelos cadastrados' })
    expect(screen.queryByRole('button', { name: 'Novo modelo' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Consultar' })).toBeTruthy()
    cleanup()
    montar(Perfil.ADMINISTRADOR, '/acervo/ctx/editor/modelos/novo')
    await screen.findByText('Você não tem permissão para editar neste contexto.')
  })
  it('seleciona, remove e exige um campo da biblioteca antes de editar o texto', async () => {
    const campo = { id: 'campo-data', codigo: null, nome: 'Data prevista', tipo: 'data', origem: 'manual', ativo: true, revisao: 1, multiplo: false } as const
    vi.spyOn(secretariaApi, 'camposBiblioteca').mockResolvedValue([campo])
    const salvar = vi.spyOn(secretariaApi, 'criarModelo').mockResolvedValue({ id: 'm2', revisao: 1, estado: 'EM_EDICAO' })
    montar()
    fireEvent.click(await screen.findByRole('tab', { name: 'Modelos' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Novo modelo' }))
    fireEvent.change(await screen.findByLabelText('Nome do modelo'), { target: { value: 'Ata nova' } })
    fireEvent.click(screen.getByText('Regras', { selector: 'summary' }))
    const busca = screen.getByRole('combobox', { name: 'Pesquisar campo da biblioteca' })
    async function incluir() {
      fireEvent.change(busca, { target: { value: 'prevista' } })
      fireEvent.click(await screen.findByRole('option', { name: campo.nome }))
      fireEvent.click(screen.getByRole('button', { name: 'Incluir' }))
    }
    await incluir()
    fireEvent.click(screen.getByRole('button', { name: 'Remover Data prevista' }))
    expect(screen.queryByRole('cell', { name: campo.nome })).toBeNull()
    await incluir()
    fireEvent.click(within(screen.getByRole('group', { name: 'Resoluções' })).getByRole('radio', { name: 'Não se aplica' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }))
    await waitFor(() => expect(salvar).toHaveBeenCalledWith(expect.objectContaining({
      configuracao: expect.objectContaining({ obrigatorios_biblioteca: [campo.id], campos_obrigatorios: [], resolucoes: 'NAO_PERMITE' }),
    })))
  })
  it('consulta a reunião pela linha correspondente com permissão de leitura', async () => {
    vi.mocked(secretariaApi.contextos).mockResolvedValue([{ ...contexto, pode_preparar: false }])
    vi.mocked(secretariaApi.reunioes).mockResolvedValue(['Templo', 'Salão'].map((local, i) => ({
      id: 'r' + i, data: '2026-11-22', modalidade: 'AGO', revisao: 1, horario_inicio_reuniao: '19:30', participantes: [],
      dados: { data: '2026-11-22', modalidade: 'AGO', local, restrito: false, inicio: null, fim: null, pauta: 'Pauta do ' + local,
        competencia: '', universo_informado: 0, quorum_minimo: 0, quorum_conferido: false, fundamento_quorum: '', resultado: '', participantes: [] },
    })))
    montar(Perfil.AUDITOR, '/orgaos?orgao=assembleia&secao=reunioes')
    const tabela = await screen.findByRole('table', { name: 'Reuniões cadastradas' })
    const linha = within(tabela).getByRole('row', { name: /Salão/ })
    expect(within(linha).getByText('22/11/2026')).toBeTruthy()
    expect(within(linha).getByText('19:30')).toBeTruthy()
    expect(within(tabela).queryByRole('button', { name: 'Editar' })).toBeNull()
    fireEvent.click(within(linha).getByRole('button', { name: 'Consultar' }))
    await screen.findByText('Pauta do Salão')
  })
  it.each(['ficha', 'documentos'])('abre o edital da reunião a partir de %s', async (origem) => {
    const edital = { ...modelo, nome: 'Edital do Conselho', estado: 'PUBLICADO' as const, permissoes: { criar: true, preparar: false },
      versoes: [{ ...modelo.versoes[0], finalidade: 'CONVOCACAO' }] }
    const reuniao = { id: 'reuniao', data: '2027-01-10', modalidade: 'AGO' as const, revisao: 1, participantes: [],
      dados: { data: '2027-01-10', modalidade: 'AGO' as const, situacao: 'AGENDADA' as const, local: 'Salão', restrito: false, inicio: null, fim: null,
        pauta: 'Visitas', competencia: '', universo_informado: 0, quorum_minimo: 0, quorum_conferido: false, fundamento_quorum: '', resultado: '', participantes: [] } }
    vi.mocked(secretariaApi.modelos).mockResolvedValue([edital])
    vi.mocked(secretariaApi.reunioes).mockResolvedValue([reuniao])
    vi.spyOn(secretariaApi, 'reuniao').mockResolvedValue(reuniao)
    const criar = vi.spyOn(secretariaApi, 'criarDocumento').mockResolvedValue({ id: 'doc', revisao: 1 })
    montar(Perfil.COMUM, origem === 'ficha' ? '/orgaos?orgao=assembleia&secao=reunioes' : '/acervo')
    if (origem === 'ficha') {
      fireEvent.click(await screen.findByRole('button', { name: 'Consultar' }))
      const acoes = await screen.findByRole('region', { name: /^Ações$/ })
      fireEvent.click(await within(acoes).findByRole('button', { name: 'Gerar convocação' }))
    } else {
      fireEvent.click(await screen.findByRole('button', { name: 'Criar edital' }))
      await screen.findByRole('option', { name: /Salão/ })
      fireEvent.change(screen.getByLabelText('Reunião a convocar'), { target: { value: reuniao.id } })
    }
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir edital no editor' }))
    await screen.findByRole('button', { name: 'Voltar ao Acervo Documental' })
    expect(criar).toHaveBeenCalledWith(expect.objectContaining({ contexto_id: contexto.id, retomar_convocacao: true,
      versao: expect.objectContaining({ reuniao_id: reuniao.id, modelo_versao_id: edital.versoes[0].id }) }))
  })
  it('reúne as ações e abre a ata no editor com o modelo escolhido e os campos da reunião', async () => {
    const horarios = { inicio: '2027-01-10T11:05:00.000Z', fim: '2027-01-10T11:25:00.000Z' }
    const reuniao = { id: 'reuniao-ata', contexto_id: 'ctx', data: '2027-01-10', modalidade: 'AGO' as const, revisao: 1, participantes: [],
      dados_das_atas: [
        { documento_id: 'ata-expedida-1', versao: 1, assunto: 'Ata da manhã', campos: [{ id: 'hora', nome: 'Horário informado', valor: '09:30' }] },
        { documento_id: 'ata-expedida-2', versao: 2, assunto: 'Ata da tarde', campos: [{ id: 'hora', nome: 'Horário informado', valor: '19:30' }] },
      ],
      dados: { data: '2027-01-10', modalidade: 'AGO' as const, situacao: 'ENCERRADA' as const, local: 'Salão', restrito: false, horario_previsto: '11:00', ...horarios,
        pauta: 'Visitas', competencia: '', universo_informado: 0, quorum_minimo: 0, quorum_conferido: false, fundamento_quorum: '', resultado: '', participantes: [] } }
    vi.spyOn(secretariaApi, 'reuniao').mockResolvedValue(reuniao)
    vi.mocked(secretariaApi.reunioes).mockResolvedValue([reuniao])
    const pagina = novaPagina()
    pagina.corpo = [{ tipo: 'paragrafo', alinhamento: 'esquerda', trechos: [{ tipo: 'campo', campo_id: 'data-reuniao', apresentacao: 'individual' }] }]
    const ata = { ...modelo.versoes[0], numero: 2, id: 'ata-v2', tipo: 'ATA' as const, finalidade: 'ATA_AGO',
      configuracao: { ...modelo.versoes[0].configuracao, composicao_padrao: pagina,
        definicoes: { 'data-reuniao': { nome: 'Data prevista da reunião', origem: 'data_prevista_reuniao' as const, tipo: 'data' as const, multiplo: false } } } }
    vi.mocked(secretariaApi.modelos).mockResolvedValue([
      modelo,
      { ...modelo, id: 'ata', nome: 'Ata da assembleia', estado: 'PUBLICADO', versoes: [{ ...ata, id: 'ata-v1', numero: 1 }, ata] },
      { ...modelo, id: 'rascunho', nome: 'Ata em edição', estado: 'EM_EDICAO', versoes: [{ ...ata, id: 'ata-rascunho' }] },
      { ...modelo, id: 'restrita', nome: 'Ata sem permissão', permissoes: { criar: false, preparar: false }, versoes: [{ ...ata, id: 'ata-restrita' }] },
    ])
    vi.mocked(secretariaApi.previaPreparacao).mockImplementation(async (_, versao) => ({ ...respostaFontes(versao), valores: {
      'data-reuniao': { tipo: 'data', multiplo: false, valor: reuniao.data, origem: { tipo: 'sistema', chave: 'data_prevista_reuniao', cadastro: 'reuniao', registro_id: reuniao.id }, ajustado_manualmente: false },
    } }))
    const criar = vi.spyOn(secretariaApi, 'criarDocumento').mockResolvedValue({ id: 'doc' })
    montar(Perfil.COMUM, '/orgaos?orgao=assembleia&secao=reunioes&reuniao=' + reuniao.id)
    const acoes = await screen.findByRole('region', { name: /^Ações$/ })
    const dadosDaAta = await screen.findByRole('region', { name: 'Dados registrados nas atas' })
    expect(within(dadosDaAta).getByText('Ata da manhã · Versão 1')).toBeTruthy()
    expect(within(dadosDaAta).getByText('09:30')).toBeTruthy()
    expect(within(dadosDaAta).getByText('Ata da tarde · Versão 2')).toBeTruthy()
    expect(within(dadosDaAta).getByText('19:30')).toBeTruthy()
    expect(screen.getByText('Realização').compareDocumentPosition(acoes) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(acoes).getByRole('button', { name: 'Editar reunião' })).toBeTruthy()
    fireEvent.click(within(acoes).getByRole('button', { name: 'Criar ata da reunião' }))
    const modal = await screen.findByRole('dialog', { name: 'Criar ata da reunião' })
    const selecionar = within(modal).getByLabelText('Modelo de ata') as HTMLSelectElement
    expect([...selecionar.options].map(opcao => opcao.value)).toEqual(['', ata.id])
    fireEvent.click(within(modal).getByRole('button', { name: 'Abrir editor' }))
    const folha = await screen.findByRole('region', { name: 'Página de trabalho' })
    await within(folha).findByText('10/01/2027')
    expect((screen.getByLabelText('Modelo e versão') as HTMLSelectElement).value).toBe(ata.id)
    expect((screen.getByLabelText('Reunião da ata') as HTMLSelectElement).value).toBe(reuniao.id)
    expect((screen.getByLabelText('Data e hora de início (UTC)') as HTMLInputElement).value).toBe('2027-01-10T11:05')
    const encerramento = screen.getByLabelText('Data e hora de encerramento (UTC)') as HTMLInputElement
    expect(encerramento.value).toBe('2027-01-10T11:25')
    expect(secretariaApi.previaPreparacao).toHaveBeenCalledWith(contexto.id, expect.objectContaining({
      modelo_versao_id: ata.id, reuniao_id: reuniao.id, conteudo: expect.objectContaining({ composicao: pagina, efetivos: horarios }),
    }), false, 'criar', false)
    expect(criar).not.toHaveBeenCalled()
    fireEvent.change(encerramento, { target: { value: '2027-01-10T11:30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar minuta da ata' }))
    await waitFor(() => expect(criar).toHaveBeenCalledWith(expect.objectContaining({ versao: expect.objectContaining({
      reuniao_id: reuniao.id, modelo_versao_id: ata.id,
      conteudo: expect.objectContaining({ efetivos: { inicio: horarios.inicio, fim: '2027-01-10T11:30:00.000Z' } }),
    }) })))
  })
  it('muda de órgão na aba Reuniões e renumera os itens com seus proponentes', async () => {
    const conselho: ContextoSecretaria = { ...contexto, id: 'conselho', nome: 'Conselho', tipo: 'ORGAO', orgao_id: 'orgao', orgao: { tipo: 'CONSELHO', constituicao: 'OFICIAL' } }
    const junta: ContextoSecretaria = { ...conselho, id: 'junta', orgao_id: 'orgao-junta', nome: 'Junta Diaconal', orgao: { tipo: 'JUNTA', constituicao: 'OFICIAL' } }
    vi.mocked(secretariaApi.contextos).mockResolvedValue([contexto, conselho, junta])
    vi.spyOn(secretariaApi,'modelosReuniao').mockImplementation(async id=>[{id:id+'-modelo',revisao:1,finalidade:id==='conselho'?'Tribunal eclesiástico':'Ordinária da junta',configuracao:{
      tipo:id==='conselho'?'Excepcional':'Ordinária',natureza:id==='conselho'?'Disciplinar':'Administrativa',obrigatoria:true,periodicidade:'Trimestral',referencia:'Integrantes do órgão/unidade',
      orgaos_participantes:[],primeira:'Maioria absoluta',segunda:'Não prevista',colegiado:'Colegiado',fundamentacao:'Regimento',observacao:'',
      antecedencia_dias:null,intervalo_minutos:null,minimo_anual:null}}])
    vi.spyOn(secretariaApi, 'locais').mockResolvedValue([{ id: 'templo', descritivo: 'Templo', endereco_extenso: 'Rua Central, 100' }] as Awaited<ReturnType<typeof secretariaApi.locais>>)
    const salvar = vi.spyOn(secretariaApi, 'criarReuniao').mockResolvedValue({ id: 'r', revisao: 1 })
    montar(Perfil.COMUM, '/orgaos')
    for (const id of ['conselho','junta']) {
      const card = (await screen.findByRole('heading', { name: id === 'conselho' ? 'Conselho (AG)' : 'Junta Diaconal (AG)' })).closest('article')!
      fireEvent.click(within(card).getByRole('button', { name: 'Consultar' }))
      fireEvent.click(await screen.findByRole('button', { name: 'Reuniões' }))
      fireEvent.click(await screen.findByRole('button', { name: 'Nova reunião' }))
      await screen.findByRole('option',{name:id==='conselho'?'Tribunal eclesiástico · Excepcional':'Ordinária da junta · Ordinária'})
      fireEvent.change(screen.getByLabelText('Modelo de reunião'),{target:{value:id+'-modelo'}})
      if (id === 'conselho') fireEvent.click(screen.getByRole('button', { name: 'Todos os órgãos' }))
    }
    await screen.findByRole('option', { name: 'Templo' })
    fireEvent.change(screen.getByLabelText('Local previsto'), { target: { value: 'templo' } })
    await screen.findByText('Rua Central, 100')
    fireEvent.change(screen.getByLabelText('Horário previsto'), { target: { value: '19:00' } })
    expect(screen.queryByText('Presença e mesa')).toBeNull()
    fireEvent.click(screen.getByText('Adicionar item de pauta'))
    fireEvent.change(screen.getByLabelText('Descrição do item 2'), { target: { value: 'Visitas às famílias' } })
    fireEvent.focus(screen.getByLabelText('Proponente do item 2 (opcional)'))
    fireEvent.click(await screen.findByRole('option', { name: 'Pessoa da igreja' }))
    fireEvent.click(screen.getByText('Remover item 1'))
    expect((screen.getByLabelText('Descrição do item 1') as HTMLTextAreaElement).value).toBe('Visitas às famílias')
    fireEvent.submit(screen.getByText('Salvar reunião').closest('form')!)
    await waitFor(() => expect(salvar).toHaveBeenCalledWith(expect.objectContaining({ contexto_id: 'junta', local_id: 'templo', dados: expect.objectContaining({
      modelo_reuniao_id:'junta-modelo', formato:'Presencial', carater:'Regular',convocacao:'Primeira',modalidade:'ORDINARIA', situacao: 'AGENDADA', horario_previsto: '19:00', inicio: null, fim: null, itens_pauta: [{ descricao: 'Visitas às famílias', proponente_id: 'p' }],
    }) })))
  })
  it('usa a ordem da matriz ao ler a ata e vincula os carimbos às pessoas, inclusive com nomes iguais', () => {
    const pessoas = ['a', 'b', 'c', 'd'].map(id => ({ id: 'arrolado-' + id, pessoa_id: id, assina: id !== 'c' }))
    const assinantes = signatariosParaLeitura(pessoas, ['d', 'b', 'a'])
    const carimbos = new Map(pessoas.map(p => [p.id, { data: '2026-01-10', texto: p.pessoa_id }]))
    const leitura = dadosLeitura(assinantes, [], () => 'Homônimo', () => [], undefined, {}, null, true, carimbos)
    expect(leitura.signatarios.map(s => s.carimbo?.texto)).toEqual(['d', 'b', 'a'])
    expect(signatariosParaLeitura(pessoas).map(p => p.pessoa_id)).toEqual(['a', 'b', 'd'])
  })
  it('permite escolher o redator ao criar a ata, independentemente dos arrolados', async () => {
    vi.mocked(secretariaApi.reunioes).mockResolvedValue([{ id: 'reuniao', contexto_id: 'ctx', revisao: 1, data: '2027-01-10', modalidade: 'AGO',
      dados: { modalidade: 'AGO', data: '2027-01-10', situacao: 'AGENDADA', horario_previsto: '19:30', local: 'Templo', restrito: false,
        inicio: null, fim: null, pauta: 'Prestação de contas', competencia: '', universo_informado: 0, quorum_minimo: 0, quorum_conferido: false,
        fundamento_quorum: '', resultado: '', participantes: [] }, participantes: [] }])
    const ata = { ...modelo.versoes[0], tipo: 'ATA' as const }
    vi.mocked(secretariaApi.modelos).mockResolvedValue([{ ...modelo, nome: 'Ata', versoes: [ata] }])
    const criar = vi.spyOn(secretariaApi, 'criarDocumento').mockResolvedValue({ id: 'doc' })
    montar()
    await selecionarContexto()
    fireEvent.click(screen.getByRole('button', { name: 'Novo documento' }))
    fireEvent.change(await screen.findByLabelText('Modelo e versão'), { target: { value: 'mv' } })
    await screen.findByRole('option', { name: /^10\/01\/2027 ·/ })
    fireEvent.change(screen.getByLabelText('Reunião da ata'), { target: { value: 'reuniao' } })
    expect((screen.getByLabelText('Data do ato') as HTMLInputElement).value).toBe('2027-01-10')
    fireEvent.click(screen.getByText('Redator da ata (opcional na preparação)'))
    const seletor = await screen.findByLabelText('Redator da ata')
    expect((seletor as HTMLInputElement).value).toBe('')
    fireEvent.focus(seletor)
    fireEvent.click(await screen.findByRole('option', { name: 'Pessoa da igreja' }))
    expect(screen.getByRole('button', { name: 'Incluir redator como signatário obrigatório' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', {name:'Salvar minuta da ata'}))
    await waitFor(() => expect(criar).toHaveBeenCalledWith(expect.objectContaining({ versao: expect.objectContaining({
      conteudo: expect.objectContaining({ redator_ata: { pessoa_id: 'p', nome: 'Pessoa da igreja' }, arrolados: [], efetivos: undefined }) }) })))
  })
  it('torna obrigatória a assinatura do redator sem duplicá-lo nem perder os papéis já informados', async () => {
    const d = documento(), v = d.versoes[0]
    const ata = { ...modelo.versoes[0], tipo: 'ATA' as const, finalidade: 'ATA_REUNIAO' }
    d.tipo = 'ATA'
    v.modelo = ata
    v.conteudo.redator_ata = { pessoa_id: 'p', nome: 'Pessoa da igreja' }
    const arrolado = { pessoa_id: 'p', papeis: ['SECRETARIO'], cargo_id: null, cargos_ids: [], assina: true,
      obrigatorio: false, responsavel: true, fundamento: 'Eleição' }
    v.conteudo.arrolados = [arrolado]
    vi.mocked(secretariaApi.modelos).mockResolvedValue([{ ...modelo, versoes: [ata] }])
    vi.mocked(secretariaApi.documento).mockResolvedValue(d)
    const editar = vi.spyOn(secretariaApi, 'editarDocumento').mockResolvedValue({ id: d.id })
    montar(Perfil.COMUM, '/acervo/ctx/editor/documentos/doc')
    fireEvent.click(await screen.findByRole('button', { name: 'Incluir redator como signatário obrigatório' }))
    expect(screen.queryByText('Incluir redator como signatário obrigatório')).toBeNull()
    fireEvent.submit(screen.getByRole('button', { name: 'Salvar minuta da ata' }).closest('form')!)
    await waitFor(() => expect(editar).toHaveBeenCalledWith(d.id, expect.objectContaining({ versao: expect.objectContaining({
      conteudo: expect.objectContaining({ arrolados: [{ ...arrolado, obrigatorio: true }] }),
    }) })))
  })
  it('durante a pausa oferece a versão clássica e abre o teor no formulário anterior', async () => {
    const v1 = modelo.versoes[0]
    const v2 = { ...v1, id: 'v2', numero: 2, configuracao: { ...v1.configuracao, composicao_padrao: novaPagina('Página publicada') } }
    vi.mocked(secretariaApi.contextos).mockResolvedValue([{ ...contexto, editor_pagina: false }])
    vi.mocked(secretariaApi.modelos).mockResolvedValue([{ ...modelo, revisao: 2, versoes: [v2, v1] }])
    montar()
    await selecionarContexto()
    fireEvent.click(screen.getByRole('button', { name: 'Novo documento' }))
    const seletor = await screen.findByRole('combobox', { name: 'Modelo e versão' })
    expect(within(seletor).queryByText('Carta — v2')).toBeNull()
    fireEvent.change(seletor, { target: { value: v1.id } })
    expect(screen.getByRole('textbox', { name: 'Teor' })).toBeDefined()
    expect(screen.queryByRole('button', { name: 'Usar editor de página' })).toBeNull()
  })
  it('auditor consulta conteúdo e versões sem controles de preparação, aprovação ou assinatura', async () => {
    vi.mocked(secretariaApi.contextos).mockResolvedValue([{ ...contexto, pode_preparar: false }])
    const d = documento(); d.estado = 'APROVADO'; d.versoes[0].congelado_em = '2026-01-10T12:00:00Z'
    vi.mocked(secretariaApi.consultarDocumentos).mockResolvedValue({ itens: [d], tem_proxima: false }); vi.mocked(secretariaApi.documento).mockResolvedValue(d)
    montar(Perfil.AUDITOR)
    fireEvent.change(await screen.findByLabelText('Contexto documental'), { target: { value: 'ctx' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir documento' }))
    await screen.findByText('Conteúdo original')
    expect(screen.queryByRole('button', { name: 'Novo documento' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Editar conteúdo' })).toBeNull()
    expect(screen.queryByLabelText('Ação documental')).toBeNull()
    expect(screen.queryByRole('button', { name: /assinar|expedir/i })).toBeNull()
    expect(pessoasApi.list).not.toHaveBeenCalled()
  })
  it('abre a correção indicada e só encaminha a revisão conferida depois de salvar', async () => {
    let d = documento()
    d.tramitacao = { pendencias: [{ destino: 'arrolados', mensagem: 'Indique o responsável.' }], livros: false, assinaturas: false, data_futura: false }
    vi.mocked(secretariaApi.consultarDocumentos).mockResolvedValue({ itens: [d], tem_proxima: false })
    vi.mocked(secretariaApi.documento).mockImplementation(async () => d)
    const salvar = vi.spyOn(secretariaApi, 'editarDocumento').mockImplementation(async () => {
      d = { ...d, revisao: 2, tramitacao: { ...d.tramitacao!, pendencias: [] } }
      return { id: d.id, revisao: 2 }
    })
    const encaminhar = vi.spyOn(secretariaApi, 'comando').mockResolvedValue({ id: d.id, revisao: 3 })
    montar(); await selecionarContexto()
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir documento' }))
    expect((await screen.findByRole('button', { name: 'Encaminhar para aprovação' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Corrigir' }))
    await screen.findByLabelText('Adicionar arrolado')
    expect(document.getElementById('arrolados')?.contains(document.activeElement)).toBe(true)
    fireEvent.change(screen.getByLabelText('Assunto'), { target: { value: 'Carta conferida' } })
    fireEvent.click(screen.getByText('Tramitação e assinaturas', { selector: 'summary' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar e conferir tramitação' }))
    await screen.findByText('Tramitação · Versão 1 · Revisão 2')
    expect(salvar).toHaveBeenCalledOnce()
    expect(encaminhar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Encaminhar para aprovação' }))
    fireEvent.change(screen.getByLabelText('Autoridade da ação'), { target: { value: 'Mesa' } })
    fireEvent.change(screen.getByLabelText('Fundamento e evidência da ação'), { target: { value: 'Revisão conferida' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar · Encaminhar para aprovação' }))
    await waitFor(() => expect(encaminhar).toHaveBeenCalledWith('doc', 'encaminhar', expect.objectContaining({ revisao: 2, idempotencia: expect.any(String) })))
  })
  it('consulta a via expedida da versão com a data preservada no fuso de origem', async () => {
    const d = documento()
    d.estado = 'ANULADO'
    d.tipo = 'ATA'
    d.numero = 99
    const v = d.versoes[0]
    v.congelado_em = '2026-01-11'
    v.reuniao_id = 'reuniao-corrigida'
    v.conteudo.efetivos = { inicio: '2026-01-11T01:30:00Z', local: 'Templo antigo' }
    v.fonte_congelada = { numero: '004/2026/ANT', contexto: { nome: 'Órgão na data do ato' },
      igreja: { nome: 'Igreja na data do ato' }, fuso_iana: 'America/Sao_Paulo' }
    v.evidencias = { fuso_iana: 'UTC', via_final: true, manifesto: true, digitalizacao: true }
    vi.mocked(secretariaApi.documento).mockResolvedValue(d)
    const carregarReuniao = vi.spyOn(secretariaApi, 'reuniao')
    montar(Perfil.ADMINISTRADOR, '/acervo/ctx/documentos/doc')
    const acoes = await screen.findByRole('group', { name: 'Ações do documento' })
    const arquivo = await within(acoes).findByRole('link', { name: 'Abrir PDF expedido' })
    expect(arquivo.getAttribute('href')).toMatch(/\/assinaturas\/v1\/arquivos\/final\?visualizacao=pdf$/)
    fireEvent.keyDown(within(acoes).getByRole('button', { name: 'Escolher ação de arquivo' }), { key: 'Enter' })
    const menu = await screen.findByRole('menu')
    expect(within(menu).getByRole('menuitemradio', { name: 'Baixar digitalização original' })).toBeDefined()
    fireEvent.click(within(menu).getByRole('menuitemradio', { name: 'Baixar manifesto de expedição' }))
    expect((await within(acoes).findByRole('link', { name: 'Baixar manifesto de expedição' })).getAttribute('href'))
      .toMatch(/\/assinaturas\/v1\/arquivos\/manifesto$/)
    expect(screen.getByText('10/01/2026, 22:30')).toBeDefined()
    expect(screen.getByRole('heading', { name: 'Ata nº 004/2026 - 10/01/2026 - Órgão na data do ato' })).toBeDefined()
    expect(screen.getByText('Templo antigo')).toBeDefined()
    expect(screen.getByText('004/2026/ANT · v1')).toBeDefined()
    expect(screen.getByText('Pauta histórica indisponível.')).toBeDefined()
    expect(carregarReuniao).not.toHaveBeenCalled()
  })
  it('exige novo aceite ao atualizar a conferência e envia a impressão do PDF exibido', async () => {
    const d = { ...documento(), numero: 1, encaminhado_em: '2026-01-10',
      tramitacao: { pendencias: [], livros: false, assinaturas: false, data_futura: false } }
    vi.mocked(secretariaApi.contextos).mockResolvedValue([{ ...contexto, pode_aprovar: true }])
    vi.mocked(secretariaApi.consultarDocumentos).mockResolvedValue({ itens: [d], tem_proxima: false })
    vi.mocked(secretariaApi.documento).mockResolvedValue(d)
    const partes = { signatarios: '1'.repeat(64), anexos: '2'.repeat(64), livro: '3'.repeat(64) }
    const previa = (letra: string) => ({ conferencia: { sha256: letra.repeat(64), partes }, numero: '1/2026', anexos: [], pdf: btoa('%PDF-') })
    const primeira = previa('a'), segunda = previa('b')
    const consultar = vi.spyOn(secretariaApi, 'conferencia').mockResolvedValueOnce(primeira).mockResolvedValue(segunda)
    const registrar = vi.spyOn(secretariaApi, 'comando').mockResolvedValue({ id: d.id, revisao: 2 })
    const urls = vi.fn().mockReturnValue('blob:conferencia')
    const revogar = vi.fn()
    class UrlTeste extends URL { static createObjectURL = urls; static revokeObjectURL = revogar }
    vi.stubGlobal('URL', UrlTeste)
    try {
      montar(); await selecionarContexto()
      fireEvent.click(await screen.findByRole('button', { name: 'Abrir documento' }))
      fireEvent.click(await screen.findByRole('button', { name: 'Aprovar tecnicamente' }))
      const confirmar = screen.getByRole('button', { name: 'Confirmar · Aprovar tecnicamente' }) as HTMLButtonElement
      expect(confirmar.disabled).toBe(true)
      fireEvent.click(await screen.findByLabelText('Conferi esta revisão do documento'))
      expect(confirmar.disabled).toBe(false)
      fireEvent.click(screen.getByRole('button', { name: 'Atualizar conferência' }))
      await waitFor(() => expect(urls).toHaveBeenCalledTimes(2))
      expect(revogar).toHaveBeenCalled()
      expect(confirmar.disabled).toBe(true)
      expect(consultar).toHaveBeenCalledWith(d.id, d.revisao, 'aprovar')
      fireEvent.click(await screen.findByLabelText('Conferi esta revisão do documento'))
      fireEvent.change(screen.getByLabelText('Autoridade da ação'), { target: { value: 'Conselho' } })
      fireEvent.change(screen.getByLabelText('Fundamento e evidência da ação'), { target: { value: 'Conferência integral' } })
      fireEvent.click(confirmar)
      await waitFor(() => expect(registrar).toHaveBeenCalledWith(d.id, 'aprovar', expect.objectContaining({ conferencia: segunda.conferencia })))
    } finally { cleanup(); vi.unstubAllGlobals() }
  })
  it('mostra a expedição direta da convocação ao emissor sem competência de aprovação', async () => {
    vi.stubEnv('VITE_FEATURE_SECRETARIA_ASSINATURAS', 'true')
    try {
      const d = {
        ...documento(),
        atuacao: { criar: true, preparar: true },
        tramitacao: { pendencias: [], livros: false, assinaturas: true, data_futura: false, pode_expedir_convocacao: true },
      }
      d.versoes[0].modelo = { ...modelo.versoes[0], finalidade: 'CONVOCACAO' }
      vi.mocked(secretariaApi.contextos).mockResolvedValue([{ ...contexto, tipo: 'ORGAO', orgao: { tipo: 'CONSELHO', ativo: true, constituicao: 'OFICIAL' } }])
      vi.mocked(secretariaApi.documento).mockResolvedValue(d)
      montar(Perfil.COMUM, '/acervo/ctx/editor/documentos/doc?painel=tramitacao')
      expect(await screen.findByRole('button', { name: 'Expedir documento' })).toHaveProperty('disabled', false)
      expect(screen.queryByRole('button', { name: 'Encaminhar para aprovação' })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Aprovar tecnicamente' })).toBeNull()
    } finally {
      vi.unstubAllEnvs()
    }
  })
  it('oferece Expedir documento ao lado de Salvar e abre a conferência da revisão que acabou de salvar', async () => {
    vi.stubEnv('VITE_FEATURE_SECRETARIA_ASSINATURAS', 'true')
    try {
      const d = {
        ...documento(),
        atuacao: { criar: true, preparar: true },
        tramitacao: { pendencias: [], livros: false, assinaturas: true, data_futura: false, pode_expedir_convocacao: true },
      }
      d.versoes[0].modelo = { ...modelo.versoes[0], finalidade: 'CONVOCACAO' }
      vi.mocked(secretariaApi.contextos).mockResolvedValue([{ ...contexto, tipo: 'ORGAO', orgao: { tipo: 'CONSELHO', ativo: true, constituicao: 'OFICIAL' } }])
      vi.mocked(secretariaApi.modelos).mockResolvedValue([])
      const detalhe = vi.mocked(secretariaApi.documento).mockResolvedValue(d)
      vi.mocked(secretariaApi.previaFontes).mockImplementation(async (_, entrada) => ({
        ...respostaFontes(entrada),
        pendencia_leitura: entrada.assunto === 'Carta antiga' ? 'Indique o responsável pelo documento.' : null,
      }))
      const salvar = vi.spyOn(secretariaApi, 'editarDocumento').mockImplementation(async () => {
        detalhe.mockResolvedValue({ ...d, revisao: 2 })
        return { id: d.id, revisao: 2 }
      })
      const conferencia = vi.spyOn(secretariaApi, 'conferencia').mockRejectedValue(new Error('Fim da simulação'))

      montar(Perfil.COMUM, '/acervo/ctx/editor/documentos/doc')
      await screen.findByText('Indique o responsável pelo documento.')
      const rodape = within(screen.getByRole('contentinfo', { name: 'Ações do editor' }))
      expect(rodape.queryByRole('button', { name: 'Expedir documento' })).toBeNull()
      fireEvent.change(screen.getByLabelText('Assunto'), { target: { value: 'Convocação atualizada' } })
      expect(rodape.getByRole('button', { name: 'Salvar documento' })).toBeTruthy()
      fireEvent.click(await rodape.findByRole('button', { name: 'Expedir documento' }))
      await waitFor(() => expect(salvar).toHaveBeenCalledWith(d.id, expect.objectContaining({
        revisao: 1, versao: expect.objectContaining({ assunto: 'Convocação atualizada' }),
      })))
      await waitFor(() => expect(conferencia).toHaveBeenCalledWith(d.id, 2, 'expedir-convocacao'))
    } finally {
      vi.unstubAllEnvs()
    }
  })
  it('protege a aprovação de ata por revisão, deliberação e medição do livro', async () => {
    vi.stubEnv('VITE_FEATURE_SECRETARIA_LIVROS', 'true')
    try {
      const d = documento(); d.tipo = 'ATA'; d.revisao = 5; d.numero = 1; d.encaminhado_em = '2026-01-10'
      d.versoes[0].livro_id = 'livro'; d.versoes[0].revisao_conteudo = 3
      d.versoes[0].deliberacoes = [{ resultado: 'APROVADA', data: '2026-01-10', autoridade: 'Mesa', evidencia: 'Ata', revisao_conteudo: 2 }]
      vi.mocked(secretariaApi.contextos).mockResolvedValue([{ ...contexto, pode_aprovar: true, pode_deliberar: true }])
      vi.mocked(secretariaApi.consultarDocumentos).mockResolvedValue({ itens: [d], tem_proxima: false })
      vi.mocked(secretariaApi.documento).mockResolvedValue(d)
      montar(Perfil.COMUM); await selecionarContexto()
      fireEvent.click(await screen.findByRole('button', { name: 'Abrir documento' }))
      const aprovar = await screen.findByRole('button', { name: 'Aprovar tecnicamente' }) as HTMLButtonElement
      expect(aprovar.disabled).toBe(true)
      expect(screen.getByText('Aguarda deliberação favorável desta revisão.')).toBeDefined()
      vi.mocked(secretariaApi.documento).mockResolvedValue({ ...d, versoes: [{ ...d.versoes[0], deliberacoes: [{ ...d.versoes[0].deliberacoes[0], revisao_conteudo: 3 }] }] })
      vi.mocked(secretariaApi.artefatos).mockResolvedValue([{ id: 'antiga', versao_id: 'v1', revisao_documento: 4, finalidade: 'MEDICAO_LIVRO', estado: 'CONCLUIDO', sha256: null, tamanho: null }])
      fireEvent.click(screen.getByRole('button', { name: 'Recarregar documento' }))
      expect(await screen.findByText('Aguarda medição das páginas desta revisão.')).toBeDefined()
      expect(aprovar.disabled).toBe(true)
    } finally { vi.unstubAllEnvs() }
  })
  it('inicia pela versão vigente, pede cada campo uma vez e deixa os dados complementares para o editor', async () => {
    const v1 = modelo.versoes[0]
    const v2 = { ...v1, numero: 2, id: 'v2', configuracao: { ...v1.configuracao,
      campos_obrigatorios: ['ASSUNTO', 'REFERENCIA'], tipos_campos: { ASSUNTO: 'TEXTO' as const, REFERENCIA: 'TEXTO' as const, OPCIONAL: 'TEXTO' as const } } }
    vi.mocked(secretariaApi.modelos).mockResolvedValue([{ ...modelo, revisao: 8, versoes: [v1, v2] },
      { ...modelo, id: 'rascunho', nome: 'Em revisão', estado: 'EM_EDICAO', versoes: [v1] }])
    const criar = vi.spyOn(secretariaApi, 'criarDocumento').mockResolvedValue({ id: 'doc', revisao: 1 })
    montar()
    await selecionarContexto()
    fireEvent.click(screen.getByRole('button', { name: 'Novo documento' }))
    const modelos = await screen.findByRole('combobox', { name: 'Modelo e versão' })
    expect(within(modelos).queryByText('Carta — v1')).toBeNull()
    expect(within(modelos).queryByText('Em revisão — v1')).toBeNull()
    expect(screen.queryByLabelText('Assunto')).toBeNull()
    fireEvent.change(modelos, { target: { value: 'v2' } })
    fireEvent.change(screen.getByLabelText('Assunto'), { target: { value: 'Ofício' } })
    fireEvent.change(screen.getByLabelText('Campo: referencia'), { target: { value: 'Secretaria' } })
    expect(screen.queryByLabelText('Campo: assunto')).toBeNull()
    expect(screen.queryByLabelText('Campo: opcional')).toBeNull()
    expect(screen.queryByLabelText('Adicionar arrolado')).toBeNull()
    expect(secretariaApi.reunioes).not.toHaveBeenCalled()
    expect(pessoasApi.list).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Criar documento' }))
    await waitFor(() => expect(criar).toHaveBeenCalledWith(expect.objectContaining({
      usar_modelo_vigente: true, versao: expect.objectContaining({ modelo_versao_id: 'v2', assunto: 'Ofício', conteudo: expect.objectContaining({ campos: { ASSUNTO: 'Ofício', REFERENCIA: 'Secretaria' } }) }),
    })))
  })
  it('arrola uma pessoa com vários papéis e registra separadamente responsabilidade e assinatura', async () => {
    vi.mocked(secretariaApi.cargos).mockResolvedValue([{ id: 'cargo1', nome: 'Secretário titular' }, { id: 'cargo2', nome: 'Tesoureiro' }])
    const criar = vi.spyOn(secretariaApi, 'criarDocumento').mockResolvedValue({ id: 'doc', revisao: 1 })
    const editar = vi.spyOn(secretariaApi, 'editarDocumento').mockResolvedValue({ id: 'doc', revisao: 2 })
    montar(); await selecionarContexto()
    fireEvent.click(screen.getByRole('button', { name: 'Novo documento' }))
    fireEvent.change(await screen.findByLabelText('Modelo e versão'), { target: { value: 'mv' } })
    fireEvent.change(screen.getByLabelText('Assunto'), { target: { value: 'Carta nova' } })
    expect(screen.queryByLabelText('Teor')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Criar documento' }))
    await waitFor(() => expect(criar).toHaveBeenCalledWith(expect.objectContaining({ contexto_id: 'ctx', usar_modelo_vigente: true, versao: expect.objectContaining({ assunto: 'Carta nova' }) })))
    fireEvent.change(await screen.findByLabelText('Teor'), { target: { value: 'Teor da carta' } })
    fireEvent.change(screen.getByLabelText('Adicionar arrolado'), { target: { value: 'igreja' } })
    fireEvent.click(await screen.findByRole('option', { name: 'Pessoa da igreja' }))
    fireEvent.click(screen.getByRole('button', { name: 'Arrolar pessoa' }))
    fireEvent.change(screen.getByLabelText('Papéis no documento (separados por vírgula)'), { target: { value: 'Presidente, Secretário' } })
    fireEvent.click(screen.getByLabelText('Responsável pelo documento'))
    fireEvent.click(screen.getByLabelText('Assinatura obrigatória'))
    fireEvent.click(screen.getByLabelText('Secretário titular'))
    fireEvent.click(screen.getByLabelText('Tesoureiro'))
    expect(screen.queryByLabelText('Fundamento do papel e da competência')).toBeNull()
    fireEvent.focus(screen.getByLabelText('Adicionar arrolado'))
    expect(screen.queryByRole('option', { name: 'Pessoa da igreja' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar documento' }))
    await waitFor(() => expect(editar).toHaveBeenCalledWith('doc', expect.objectContaining({ revisao: 1, idempotencia: expect.any(String), versao: expect.objectContaining({ conteudo: expect.objectContaining({ arrolados: [{ pessoa_id: 'p', papeis: ['PRESIDENTE', 'SECRETARIO'], cargo_id: null, cargos_ids: ['cargo1', 'cargo2'], assina: true, obrigatorio: true, responsavel: true, fundamento: '' }] }) }) })))
  })
  it('permite preencher os destinatários quando a versão vinculada à minuta está fora da lista de modelos', async () => {
    const destinatarios = { tipo: 'texto', nome: 'Destinatários', origem: 'manual', multiplo: true } as const
    const d = documento()
    const v = d.versoes[0]
    v.modelo = { ...modelo.versoes[0], finalidade: 'CONVOCACAO', configuracao: {
      ...modelo.versoes[0].configuracao, definicoes: { destinatarios }, obrigatorios_biblioteca: ['destinatarios'],
    } }
    vi.mocked(secretariaApi.modelos).mockResolvedValue([])
    vi.mocked(secretariaApi.documento).mockResolvedValue({ ...d, atuacao: { criar: true, preparar: true } })
    const opcoes = vi.spyOn(secretariaApi, 'opcoesDestinatarios').mockResolvedValue({
      campo_id: 'destinatarios', pessoas: [], orgaos: [{ id: 'conselho', nome: 'Conselho' }],
    })
    const salvar = vi.spyOn(secretariaApi, 'editarDocumento').mockResolvedValue({ id: d.id, revisao: 2 })
    montar(Perfil.COMUM, '/acervo/ctx/editor/documentos/doc')
    const campo = await screen.findByLabelText('Todos os integrantes do órgão')
    expect(screen.queryByText('Deliberações da reunião')).toBeNull()
    fireEvent.change(campo, { target: { value: 'Conselho' } })
    fireEvent.click(await screen.findByRole('option', { name: 'Conselho' }))
    expect(opcoes).toHaveBeenCalledWith('ctx', v.modelo_versao_id)
    fireEvent.click(screen.getByRole('button', { name: 'Salvar documento' }))
    await waitFor(() => expect(salvar).toHaveBeenCalledWith(d.id, expect.objectContaining({ versao: expect.objectContaining({
      modelo_versao_id: v.modelo_versao_id,
      conteudo: expect.objectContaining({ valores: { destinatarios: expect.objectContaining({
        origem: { tipo: 'manual', destinatarios: { orgaos_ids: ['conselho'], pessoas_ids: [], textos: [] } },
      }) } }),
    }) })))
  })
  it('identifica o modelo de origem no autocomplete e o vínculo opcional na preparação', async () => {
    const campo = { nome: 'Pauta', tipo: 'texto', origem: 'manual', multiplo: false, codigo: null, ativo: true, revisao: 1 } as const
    const campos = [{ ...campo, id: 'recebida' }, { ...campo, id: 'local' }]
    const pagina = novaPagina()
    pagina.corpo = [{ tipo: 'paragrafo', alinhamento: 'esquerda', trechos: [{ tipo: 'campo', campo_id: 'recebida', apresentacao: 'individual' }] }]
    const config = { ...modelo.versoes[0].configuracao, composicao_padrao: pagina, definicoes: Object.fromEntries(campos.map(c => [c.id, c.id === 'recebida' ? { ...c, preenchimento_manual: true as const } : c])),
      antecedentes: [{ modelo_id: 'edital', campos: { recebida: 'itens' } }] }
    const versao = { ...modelo.versoes[0], configuracao: config, usos_campos: [{ campo_id: 'recebida', escopo: 'biblioteca' as const,
      definicao: campo, exigencia: 'opcional' as const, referencias: [], fonte: { tipo: 'documento_anterior' as const,
        vinculos: [{ modelo_id: 'edital', campo_id: 'itens' }], sem_vinculo: { tipo: 'manual' as const, modo: 'redator' as const } } }] }
    vi.mocked(secretariaApi.previaPreparacao).mockImplementation(async (_, v) => ({ ...respostaFontes(v), descritores: {
      recebida: { escopo: 'biblioteca', fonte: 'documento_anterior', redacao: false, origem: null, procedencia: 'aguardando_origem',
        preenchido: false, exigencia: 'opcional', obrigatorio: false, no_texto: true, acao: 'preencher' },
    } }))
    const m = { ...modelo, estado: 'EM_EDICAO' as const, rascunho: { ...versao, nome: 'Ata' }, versoes: [versao] }
    const edital = { ...modelo, id: 'edital', nome: 'Edital de convocação', versoes: [] }
    vi.mocked(secretariaApi.modelos).mockResolvedValue([m, edital])
    vi.spyOn(secretariaApi, 'camposBiblioteca').mockResolvedValue(campos)
    montar(Perfil.COMUM, '/acervo/ctx/editor/modelos/m')
    await waitFor(() => expect(document.querySelector('[data-editor=corpo] [data-campo=recebida]')?.getAttribute('data-procedencia')).toBe('A receber'))
    fireEvent.click(await screen.findByRole('button', { name: /^Inserir campo$/ }))
    fireEvent.change(await screen.findByRole('combobox', { name: 'Pesquisar campo' }), { target: { value: 'pauta' } })
    const seletor = await screen.findByRole('dialog', { name: 'Inserir campo' })
    const recebida = within(seletor).getByRole('option', { name: /Pauta.*Biblioteca da igreja.*A receber de Edital de convocação/ })
    expect(recebida.getAttribute('aria-selected')).toBe('true')
    expect(within(seletor).getByRole('option', { name: /Pauta.*Biblioteca da igreja.*Preenchido nos metadados/ })).toBeTruthy()
    fireEvent.change(within(seletor).getByLabelText('Filtrar campos'), { target: { value: 'manuais' } })
    expect(within(seletor).queryByRole('option', { name: /A receber de Edital/ })).toBeNull()
    fireEvent.click(within(seletor).getByRole('button', { name: 'Cancelar' }))
    cleanup()
    vi.mocked(secretariaApi.modelos).mockResolvedValue([{ ...m, estado: 'PUBLICADO', rascunho: null }, edital])
    montar(Perfil.COMUM, '/acervo/ctx/editor/documentos/novo')
    fireEvent.change(await screen.findByLabelText('Modelo e versão'), { target: { value: versao.id } })
    await screen.findByRole('textbox', { name: 'Pauta', description: 'A receber de Edital de convocação · Vínculo opcional em aberto' })
  })
  it('mantém a identidade de itens recebidos ao remover, reordenar, alterar a redação e acrescentar outro', () => {
    const alterar = vi.fn()
    const campo = { nome: 'Assuntos', tipo: 'texto', origem: 'manual', multiplo: true } as const
    function ListaRecebida() {
      const [valor, definir] = useState<ValorCampo>({ ...campo, origem: { tipo: 'documento_anterior', versao_id: 'edital', campo_id: 'pauta' },
        valor: ['Duplicado', 'Segundo', 'Duplicado'], ajustado_manualmente: false, lista: { chaves: [0, 1, 2] } })
      return <EntradaCampo id="campo" campo={campo} valor={valor} exigencia="opcional" pendente={false} ajustarTexto
        alterar={novo => { definir(novo); alterar(novo) }}/>
    }
    render(<ListaRecebida/>)
    fireEvent.click(screen.getAllByRole('button', { name: 'Remover' })[1])
    fireEvent.click(screen.getByRole('button', { name: 'Subir item 2' }))
    expect(alterar).toHaveBeenLastCalledWith(expect.objectContaining({ ajustado_manualmente: false, lista: { chaves: [0, 1, 2], selecao: [2, 0] } }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Assuntos · item 1' }), { target: { value: 'Revisado' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar item' }))
    expect(alterar).toHaveBeenLastCalledWith(expect.objectContaining({ valor: ['Revisado', 'Duplicado', ''], ajustado_manualmente: true,
      lista: { chaves: [0, 1, 2], selecao: [2, 0, expect.stringMatching(/^local:/)], editados: [2] } }))
  })
  it('identifica a resolução afetada ao retirar o assunto e libera a seleção ao recolocá-lo', () => {
    const itens = [{ chave: 'a', valor: 'Abertura' }, { chave: 'b', valor: 'Eleição' }]
    const origem = { tipo: 'sistema', chave: 'pauta_reuniao', registro_id: 'reuniao' } as const
    const descritor: PreviaFontes['descritores'][string] = { escopo: 'biblioteca', fonte: 'sistema', procedencia: 'sistema', acao: 'consultar',
      origem, preenchido: true, redacao: false, exigencia: 'opcional', no_texto: true, obrigatorio: false,
      operacoes_lista: ['selecionar_itens', 'ajustar_redacao'], itens_disponiveis: itens }
    const valor: ValorCampo = { tipo: 'texto', multiplo: true, origem, ajustado_manualmente: false, lista: { chaves: ['a', 'b'] }, valor: itens.map(i => i.valor) }
    const aplicar = vi.fn()
    render(<DialogoItensCampo campo={{ tipo: 'texto', nome: 'Pauta', multiplo: true, origem: 'pauta_reuniao' }}
      edicao={{ id: 'pauta', descritor, valor, devolverFoco: vi.fn() }} atual={descritor} indisponivel={false}
      vinculos={[{ chave: 'b', descricao: 'Resolução 1 · Eleição' }]} aplicar={aplicar} fechar={vi.fn()}/>)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Incluir Eleição' }))
    expect(screen.getByRole('alert').textContent).toContain('Resolução 1 · Eleição')
    expect(screen.getByRole('button', { name: 'Aplicar' })).toHaveProperty('disabled', true)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Incluir Eleição' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Incluir Abertura' }))
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }))
    expect(aplicar).toHaveBeenCalledWith(expect.objectContaining({ valor: ['Eleição'], lista: expect.objectContaining({ selecao: ['b'] }) }))
    fireEvent.click(screen.getByRole('button', { name: 'Editar redação do item 1' }))
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Redação do item 1' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Redação do item 1' }), { target: { value: 'Eleição da mesa' } })
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }))
    expect(aplicar).toHaveBeenLastCalledWith(expect.objectContaining({ valor: ['Eleição da mesa'], ajustado_manualmente: true,
      lista: expect.objectContaining({ selecao: ['b'], editados: ['b'] }) }))
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar item' }))
    const novo = screen.getByRole('textbox', { name: 'Redação do item 2' })
    expect(document.activeElement).toBe(novo)
    fireEvent.change(novo, { target: { value: 'Reparo do telhado' } })
    fireEvent.click(screen.getByRole('button', { name: 'Subir item 2' }))
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }))
    expect(aplicar).toHaveBeenLastCalledWith(expect.objectContaining({ valor: ['Reparo do telhado', 'Eleição da mesa'], origem,
      lista: expect.objectContaining({ chaves: ['a', 'b'], selecao: [expect.stringMatching(/^local:/), 'b'], editados: ['b'] }) }))
    fireEvent.click(screen.getByRole('button', { name: 'Restaurar lista da origem' }))
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }))
    expect(aplicar).toHaveBeenLastCalledWith(expect.objectContaining(valor))
  })
  it('permite conferir uma ocorrência sem identidade antes de associá-la à pauta da reunião', () => {
    const origem = { tipo: 'documento_anterior', reuniao_pauta_id: 'reuniao', versao_id: 'convite', campo_id: 'itens' } as const
    const valor: ValorCampo = { tipo: 'texto', multiplo: true, origem, ajustado_manualmente: false,
      lista: { chaves: [0, 1] }, valor: ['Orçamento', 'Orçamento'] }
    const descritor: PreviaFontes['descritores'][string] = { escopo: 'biblioteca', fonte: 'documento_anterior', procedencia: 'recebido',
      acao: 'consultar', origem, preenchido: true, redacao: false, exigencia: 'opcional', no_texto: true, obrigatorio: false,
      operacoes_lista: ['selecionar_itens'], itens_disponiveis: [0, 1].map(chave => ({ chave, valor: 'Orçamento' })) }
    const aplicar = vi.fn()
    render(<DialogoItensCampo campo={{ tipo: 'texto', nome: 'Assuntos', multiplo: true, origem: 'manual' }}
      edicao={{ id: 'campo', descritor, valor, devolverFoco: vi.fn() }} atual={descritor} indisponivel={false}
      pautaParaAssociar={[{ id: 'b', descricao: 'Orçamento', ordem: 2 }]} aplicar={aplicar} fechar={vi.fn()}/>)
    const seletores = screen.getAllByRole('combobox', { name: /Associar à pauta/ })
    fireEvent.change(seletores[1], { target: { value: 'b' } })
    expect(within(seletores[0]).getByRole('option', { name: '2. Orçamento' })).toHaveProperty('disabled', true)
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }))
    expect(aplicar).toHaveBeenCalledWith(expect.objectContaining({ lista: expect.objectContaining({
      vinculos_pauta: [{ ocorrencia: 1, item_id: 'b' }] }) }))
  })
  it('edita a mesma lista tipada pela tag e pelo painel e só grava ao salvar o documento', async () => {
    const d = documento(), v = d.versoes[0]
    const campo = { nome: 'Votos', tipo: 'sim_nao', multiplo: true, origem: 'manual' } as const
    const origem = { tipo: 'documento_anterior', versao_id: 'edital', campo_id: 'votacao' } as const
    const pagina = novaPagina()
    pagina.corpo = [{ tipo: 'paragrafo', alinhamento: 'esquerda', trechos: [{ tipo: 'campo', campo_id: 'votos', apresentacao: 'lista_numerada' }] }]
    v.modelo = { ...modelo.versoes[0], configuracao: { ...modelo.versoes[0].configuracao, definicoes: { votos: campo }, composicao_padrao: pagina } }
    v.motivador_id = origem.versao_id
    v.conteudo.composicao = pagina
    v.conteudo.antecedente = { versao_id: origem.versao_id, identificacao: 'Edital' }
    const votos = [false, true, false]
    v.conteudo.valores = { votos: { tipo: campo.tipo, multiplo: true, valor: votos, origem, ajustado_manualmente: false, lista: { chaves: [0, 1, 2] } } }
    vi.mocked(secretariaApi.modelos).mockResolvedValue([{ ...modelo, versoes: [v.modelo] }])
    vi.mocked(secretariaApi.documento).mockResolvedValue(d)
    vi.mocked(secretariaApi.previaFontes).mockImplementation(async (_, versao) => ({
      ...respostaFontes(versao), descritores: { votos: { escopo: 'biblioteca', fonte: 'documento_anterior', acao: 'ajustar', procedencia: 'recebido',
        origem, preenchido: true, redacao: false, exigencia: 'opcional', no_texto: true, obrigatorio: false, operacoes_lista: ['selecionar_itens', 'ajustar_redacao'],
        itens_disponiveis: votos.map((valor, chave) => ({ chave, valor })) } },
    }))
    const salvar = vi.spyOn(secretariaApi, 'editarDocumento').mockResolvedValue({ id: 'doc', revisao: 2 })
    montar(Perfil.COMUM, '/acervo/ctx/editor/documentos/doc')
    const peloPainel = await screen.findByRole('button', { name: 'Editar itens de Votos' })
    const tag = () => screen.getByRole('button', { name: /^Votos ·/ })
    fireEvent.click(tag())
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Incluir Não' })[0])
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(tag().textContent).toBe('1. Não\n2. Sim\n3. Não')
    fireEvent.click(peloPainel)
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Incluir Não' })[0])
    fireEvent.click(screen.getByRole('button', { name: 'Subir item 2' }))
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }))
    await waitFor(() => expect(tag().textContent).toBe('1. Não\n2. Sim'))
    expect(salvar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar documento' }))
    await waitFor(() => expect(salvar).toHaveBeenCalledWith('doc', expect.objectContaining({
      versao: expect.objectContaining({ conteudo: expect.objectContaining({ valores: { votos: expect.objectContaining({
        valor: [false, true], lista: expect.objectContaining({ selecao: [2, 1] }),
      }) } }) }),
    })))
  })
  it('distingue na folha e no painel a pauta local e a recepcionada, e mostra apenas os valores na prévia', async () => {
    const d = documento(), v = d.versoes[0]
    const definicao = { nome: 'Pauta', tipo: 'texto', multiplo: false, origem: 'manual' } as const
    const pagina = novaPagina()
    pagina.corpo = [{ tipo: 'paragrafo', alinhamento: 'esquerda', trechos: [
      { tipo: 'campo', campo_id: 'local', apresentacao: 'individual' },
      { tipo: 'texto', texto: ' / ' },
      { tipo: 'campo', campo_id: 'recebida', apresentacao: 'individual' },
    ] }]
    const config = { ...modelo.versoes[0].configuracao, composicao_padrao: pagina, definicoes: { local: definicao, recebida: definicao },
      antecedentes: [{ modelo_id: 'edital', campos: { recebida: 'itens' } }] }
    const m = { ...modelo, versoes: [{ ...modelo.versoes[0], configuracao: config }] }
    v.modelo = m.versoes[0]
    v.motivador_id = 'edital-v1'
    v.conteudo.composicao = pagina
    v.conteudo.antecedente = { versao_id: 'edital-v1', identificacao: '001/2026/AG · Edital de convocação · v1' }
    v.conteudo.valores = {
      local: { ...definicao, valor: 'Dízimos', origem: { tipo: 'manual' }, ajustado_manualmente: true },
      recebida: { ...definicao, valor: 'Obras', origem: { tipo: 'documento_anterior', versao_id: 'edital-v1', campo_id: 'itens' }, ajustado_manualmente: false },
    }
    const comum = { escopo: 'biblioteca' as const, preenchido: true, redacao: false, exigencia: 'opcional' as const, no_texto: true, obrigatorio: false }
    v.descritores = { local: { ...comum, fonte: 'manual', procedencia: 'manual', origem: v.conteudo.valores.local.origem, acao: 'consultar' },
      recebida: { ...comum, fonte: 'documento_anterior', procedencia: 'recebido', origem: v.conteudo.valores.recebida.origem, acao: 'consultar' } }
    vi.mocked(secretariaApi.previaFontes).mockImplementation(async (_, versao) => ({ ...respostaFontes(versao), descritores: {
      local: { ...v.descritores.local, acao: 'preencher' }, recebida: { ...v.descritores.recebida, acao: 'ajustar' },
    } }))
    vi.mocked(secretariaApi.modelos).mockResolvedValue([m])
    vi.mocked(secretariaApi.documento).mockResolvedValue(d)
    montar(Perfil.COMUM, '/acervo/ctx/editor/documentos/doc')
    const salvar = vi.spyOn(secretariaApi, 'editarDocumento').mockResolvedValue({ id: 'doc', revisao: 2 })
    const origem = 'Recepcionado de ' + v.conteudo.antecedente.identificacao
    const painel = await screen.findByRole('region', { name: 'Dados para conferência' })
    const ajustar = await within(painel).findByRole('button', { name: 'Ajustar Pauta', description: origem })
    expect(within(painel).getByText('Obras')).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Pauta', description: 'Campo local do modelo' })).toHaveProperty('value', 'Dízimos')
    expect(document.querySelector('[data-campo="recebida"]')?.getAttribute('title')).toBe(origem)
    fireEvent.click(ajustar)
    fireEvent.change(within(painel).getByRole('textbox', { name: 'Pauta' }), { target: { value: 'Obras e manutenção' } })
    fireEvent.click(within(painel).getByRole('button', { name: 'Concluir ajuste' }))
    expect(document.querySelector('[data-campo="recebida"]')?.getAttribute('data-procedencia')).toBe('Recepcionado · ajustado')
    expect(document.querySelector('[data-campo="local"]')?.getAttribute('data-procedencia')).toBe('Local')
    fireEvent.click(screen.getByRole('button', { name: 'Prévia' }))
    const previa = screen.getByRole('region', { name: 'Corpo' })
    expect(previa.textContent).toContain('Dízimos / Obras e manutenção')
    expect(previa.querySelector('[data-procedencia]')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar documento' }))
    await waitFor(() => expect(salvar).toHaveBeenCalledWith('doc', expect.objectContaining({
      versao: expect.objectContaining({ conteudo: expect.objectContaining({ valores: expect.objectContaining({
        recebida: expect.objectContaining({ valor: 'Obras e manutenção', ajustado_manualmente: true, origem: v.conteudo.valores!.recebida.origem }),
      }) }) }),
    })))
  })
  it('confere a nova origem antes de trocar um valor manual e preserva o rascunho ao cancelar', async () => {
    const d = documento(), v = d.versoes[0]
    const config = { ...modelo.versoes[0].configuracao, antecedentes: [{ modelo_id: 'edital', campos: { pauta: 'itens' } }],
      definicoes: { pauta: { nome: 'Pauta', tipo: 'texto' as const, multiplo: false, origem: 'manual' as const } } }
    const m = { ...modelo, versoes: [{ ...modelo.versoes[0], configuracao: config }] }
    v.modelo = m.versoes[0]
    v.motivador_id = 'origem1'
    v.conteudo.antecedente = { versao_id: 'origem1', identificacao: 'Primeiro edital' }
    v.conteudo.valores = { pauta: { tipo: 'texto', multiplo: false, valor: 'Minha edição', origem: { tipo: 'documento_anterior', versao_id: 'origem1', campo_id: 'itens' }, ajustado_manualmente: true } }
    vi.mocked(secretariaApi.modelos).mockResolvedValue([m])
    vi.mocked(secretariaApi.consultarDocumentos).mockResolvedValue({ itens: [d], tem_proxima: false })
    vi.mocked(secretariaApi.documento).mockResolvedValue(d)
    vi.spyOn(secretariaApi, 'selecaoMotivadores').mockResolvedValue({ contextos: [contexto], tem_proxima: false, itens: [{
      documento_id: 'd2', versao_id: 'origem2', versao: 1, data: '2026-01-10', assunto: 'Segundo edital', numero: 2, ano: 2026, sigla: 'AG', estado: 'EXPEDIDO', contexto: contexto.nome, contexto_id: contexto.id, pauta: '', arrolados: [], resolucoes: [],
    }] })
    vi.spyOn(secretariaApi, 'previaOrigem').mockResolvedValue({ antecedente: { versao_id: 'origem2', identificacao: 'Segundo edital' },
      valores: { pauta: { ...v.conteudo.valores.pauta, valor: 'Nova pauta', origem: { tipo: 'documento_anterior', versao_id: 'origem2', campo_id: 'itens' }, ajustado_manualmente: false } } })
    montar(); await selecionarContexto()
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir documento' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Editar conteúdo' }))
    fireEvent.click(await screen.findByText('Modelo e documento anterior', { selector: 'summary' }))
    async function escolher() {
      fireEvent.click(await screen.findByRole('button', { name: /^Selecionar$/ }))
      const linha = await screen.findByRole('row', { name: /Segundo edital/ })
      fireEvent.click(within(linha).getByRole('button', { name: 'Selecionar' }))
      await within(await screen.findByRole('dialog', { name: 'Conferir documento anterior' })).findByText('Nova pauta')
    }
    await escolher()
    expect(screen.getByRole('dialog').textContent).toContain('Minha edição')
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }))
    expect(within(screen.getByRole('region', { name: 'Dados para conferência' })).getByText('Minha edição')).toBeTruthy()
    await escolher()
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar substituição' }))
    expect(within(screen.getByRole('region', { name: 'Dados para conferência' })).getByText('Nova pauta')).toBeTruthy()
    expect((screen.getByLabelText('Documento anterior') as HTMLInputElement).value).toBe('Segundo edital')
    vi.mocked(secretariaApi.previaFontes).mockRejectedValue(new ApiRequestError(403, ['Origem indisponível']))
    fireEvent(window, new Event('focus'))
    await screen.findByText(/A origem está indisponível para esta conta/)
    expect(screen.queryByLabelText('Documento anterior')).toBeNull()
    expect(screen.queryByText('Nova pauta')).toBeNull()
    expect(screen.queryByText(/Segundo edital/)).toBeNull()
  })
  it('mantém a edição quando o servidor detecta conflito e oferece recarga explícita', async () => {
    vi.mocked(secretariaApi.consultarDocumentos).mockResolvedValue({ itens: [documento()], tem_proxima: false })
    const editar = vi.spyOn(secretariaApi, 'editarDocumento').mockRejectedValue(new ApiRequestError(409, ['Registro alterado por outra operação. Recarregue antes de continuar.']))
    montar(); await selecionarContexto()
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir documento' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Editar conteúdo' }))
    fireEvent.change(await screen.findByLabelText('Assunto'), { target: { value: 'Minha alteração' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar documento' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Recarregue')
    expect((screen.getByLabelText('Assunto') as HTMLInputElement).value).toBe('Minha alteração')
    expect(editar).toHaveBeenCalledWith('doc', expect.objectContaining({ revisao: 1 }))
    expect(screen.getByRole('button', { name: 'Recarregar documento' })).toBeTruthy()
  })
})

describe('E06: livros da secretaria', () => {
  afterEach(() => vi.unstubAllEnvs())

  const livro: Awaited<ReturnType<typeof secretariaApi.livro>> = {
    id: 'livro-1', contexto_id: contexto.id, titular: contexto.nome, serie: 'ATA_ASSEMBLEIA', numero: 1, estado: 'EM_PREPARACAO',
    revisao: 1, restrito: false, capacidade_folhas: 50, faces_por_folha: 2, modalidade: 'PARA_ENCADERNACAO',
    perfil: 'LOCAL_V1', capacidade_faces: 100, fonte_normativa: 'Regimento local', reserva_exame: 2,
    aberto_em: null, encerrado_em: null, motivo_encerramento: null, manifesto_sha256: null,
    arquivo_historico_id: null, data_historica: null,
    totais: { paginas_utilizadas: 0, folhas_utilizadas: 0, saldo_folhas: 50, saldo_faces: 100, total_atas: 0, pendencias: 0, ultima_posicao: 0 },
    registros: [], termos: [], eventos: [], complementos: [],
  }
  const termo: ModeloDocumento = { ...modelo, id: 'm-termo', nome: 'Termo de abertura', versoes: [{
    ...modelo.versoes[0], id: 'mv-termo', finalidade: 'TERMO_ABERTURA',
    configuracao: { ...modelo.versoes[0].configuracao, campos_obrigatorios: ['NUMERO_LIVRO'] },
  }] }
  it('mostra os livros sem switches e permite abrir e fechar o cadastro diretamente', async () => {
    vi.stubEnv('VITE_FEATURE_SECRETARIA_LIVROS', 'true')
    vi.spyOn(secretariaApi, 'livros').mockResolvedValue([])
    montar(Perfil.COMUM, '/acervo?contexto=ctx&aba=livros')
    await screen.findByText('Nenhum livro cadastrado nesta página.')
    expect(screen.queryByRole('tab', { name: 'Acervo' })).toBeNull()
    expect(screen.queryByRole('tablist', { name: 'Livros de atas' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Novo livro' }))
    expect(await screen.findByLabelText('Número do livro')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar aos livros' }))
    expect(await screen.findByText('Nenhum livro cadastrado nesta página.')).toBeTruthy()
  })
  it('abre a preparação do termo pelo livro e envia seu vínculo no documento', async () => {
    vi.stubEnv('VITE_FEATURE_SECRETARIA_LIVROS', 'true')
    const versao = { modelo_versao_id: 'mv-termo', livro_id: livro.id, assunto: 'Abertura do livro de atas', data_documento: '2026-11-24', reuniao_id: null, motivador_id: null,
      conteudo: { teor: 'Livro nº 1', campos: { NUMERO_LIVRO: '1' }, arrolados: [], anexos: [] } }
    vi.spyOn(secretariaApi, 'previaAbertura').mockResolvedValue({ versao, conferencia: 'chave', preparador: { pessoa_id: 'a', nome: 'Maria' },
      secretario: { pessoa_id: 'b', nome: 'José' }, presidente: null, pendencias: [] })
    vi.mocked(secretariaApi.modelos).mockResolvedValue([modelo, termo])
    vi.spyOn(secretariaApi, 'livros').mockResolvedValue([livro])
    vi.spyOn(secretariaApi, 'livro').mockResolvedValue(livro)
    const criar = vi.spyOn(secretariaApi, 'criarDocumento').mockResolvedValue({ id: 'doc' })
    montar()
    await selecionarContexto()
    fireEvent.click(screen.getByRole('tab', { name: 'Livros' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Consultar livro' }))
    await screen.findByText(/capacidade declarada de 50 folhas e 100 faces/i)
    fireEvent.click(screen.getByRole('tab', { name: 'Termos' }))
    fireEvent.click(screen.getByRole('button', { name: 'Criar termo de abertura' }))
    await screen.findByLabelText('Modelo e versão')
    fireEvent.click(screen.getByRole('button', { name: 'Voltar ao Acervo Documental' }))
    const painelTermos = await screen.findByRole('tabpanel', { name: 'Termos' })
    fireEvent.click(within(painelTermos).getByRole('button', { name: 'Criar termo de abertura' }))
    const modelos = await screen.findByLabelText('Modelo e versão')
    expect(within(modelos).queryByRole('option', { name: /carta/i })).toBeNull()
    expect((modelos as HTMLSelectElement).value).toBe('mv-termo')
    expect(await screen.findByText('Preparado por: Maria')).toBeTruthy()
    expect(screen.getByText('Secretário responsável: José')).toBeTruthy()
    expect(criar).not.toHaveBeenCalled()
    expect(screen.queryByLabelText(/campo: numero livro/i)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar documento' }))
    await waitFor(() => expect(criar).toHaveBeenCalledWith(expect.objectContaining({
      contexto_id: contexto.id, conferencia_abertura: 'chave', versao: expect.objectContaining({ modelo_versao_id: 'mv-termo', livro_id: livro.id }),
    })))
  })
  it('explica por que um modelo publicado está indisponível para a conta sem pessoa vinculada', async () => {
    vi.stubEnv('VITE_FEATURE_SECRETARIA_LIVROS', 'true')
    vi.mocked(secretariaApi.modelos).mockResolvedValue([{ ...termo, estado: 'PUBLICADO', permissoes: { criar: false, preparar: false, sem_pessoa_vinculada: true } }])
    vi.spyOn(secretariaApi, 'livros').mockResolvedValue([livro])
    vi.spyOn(secretariaApi, 'livro').mockResolvedValue(livro)
    montar(Perfil.COMUM, '/acervo?contexto=ctx&aba=livros&livro=livro-1&secaoLivro=termos')
    expect(await screen.findByText(/vincular sua conta ao cadastro de pessoa/)).toBeTruthy()
    for (const nome of ['Criar termo de abertura', 'Criar termo de encerramento']) {
      expect((screen.getByRole('button', { name: nome }) as HTMLButtonElement).disabled).toBe(true)
    }
  })

  it('abre o encerramento com o modelo escolhido e os campos do inventário do livro', async () => {
    vi.stubEnv('VITE_FEATURE_SECRETARIA_LIVROS', 'true')
    const fechando = { ...livro, estado: 'EM_ENCERRAMENTO' as const }
    const encerramento: ModeloDocumento = { ...termo, nome: 'Termo de encerramento',
      versoes: [{ ...termo.versoes[0], finalidade: 'TERMO_ENCERRAMENTO' }] }
    vi.mocked(secretariaApi.modelos).mockResolvedValue([encerramento])
    vi.spyOn(secretariaApi, 'livros').mockResolvedValue([fechando])
    vi.spyOn(secretariaApi, 'livro').mockResolvedValue(fechando)
    const previa = vi.spyOn(secretariaApi, 'previaEncerramento').mockResolvedValue({ versao: {
      modelo_versao_id: 'mv-termo', livro_id: fechando.id, reuniao_id: null, motivador_id: null, assunto: 'Encerramento do livro de atas', data_documento: '2026-11-24',
      conteudo: { teor: 'Livro nº 1 com 10 atas.', campos: { NUMERO_LIVRO: '1', TOTAL_ATAS: '10' }, anexos: [], arrolados: [] },
    } })
    const criar = vi.spyOn(secretariaApi, 'criarDocumento').mockResolvedValue({ id: 'doc' })
    montar()
    await selecionarContexto()
    fireEvent.click(screen.getByRole('tab', { name: 'Livros' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Consultar livro' }))
    fireEvent.click(await screen.findByRole('tab', { name: 'Termos' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Criar termo de encerramento' }))
    await waitFor(() => expect(previa).toHaveBeenCalledWith(fechando.id, 'mv-termo', 'criar', undefined))
    expect(await screen.findByDisplayValue('Encerramento do livro de atas')).toBeTruthy()
    expect(criar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar documento' }))
    await waitFor(() => expect(criar).toHaveBeenCalledWith(expect.objectContaining({ versao: expect.objectContaining({
      livro_id: fechando.id, conteudo: expect.objectContaining({ campos: expect.objectContaining({ TOTAL_ATAS: '10' }) }),
    }) })))
  })

  it('pagina as atas e o histórico no próprio livro e restaura a página ao voltar de uma ata', async () => {
    vi.stubEnv('VITE_FEATURE_SECRETARIA_LIVROS', 'true')
    const legado = { ...livro, estado: 'ENCERRADO' as const, modalidade: 'FISICO_DIGITALIZADO' as const,
      perfil: 'ACERVO_HISTORICO' as const, totais: null,
      termos_legados: [{ natureza: 'ABERTURA' as const, assinante: 'Assinante original', teor: 'Teor do termo legado.',
        data_original: '2010-01-17', cargo_assinante: null, observacoes: null }],
      atas_legadas: Array.from({ length: 13 }, (_, i) => ({
        documento_id: 'ata-' + (i + 1), numero_original: String(i + 1), assunto: 'Ata histórica ' + (i + 1),
        data_documento: '2010-01-20', folhas_legadas: null,
      })),
      eventos: Array.from({ length: 7 }, (_, i) => ({ id: 'evento-' + i, tipo: 'IMPORTAR_ACERVO',
        motivo: 'Evento histórico ' + (i + 1), autoridade: 'Secretaria', evidencia: 'PDF do original',
        criado_em: '2026-12-02T04:56:39Z', retrato: { nome: 'Operador' } })),
    }
    vi.spyOn(secretariaApi, 'livros').mockResolvedValue([legado])
    vi.spyOn(secretariaApi, 'livro').mockResolvedValue(legado)
    montar(Perfil.COMUM, '/acervo?contexto=ctx&aba=livros&livro=livro-1')
    expect(await screen.findByRole('tabpanel', { name: 'Visão geral' })).toBeTruthy()
    expect(screen.queryByText('Ata nº 1 · Ata histórica 1')).toBeNull()
    fireEvent.click(screen.getByRole('tab', { name: 'Termos' }))
    expect(within(screen.getByRole('tabpanel', { name: 'Termos' })).getByRole('link', { name: 'Baixar PDF original' })).toBeTruthy()
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Termos' }), { key: 'ArrowRight' })
    const atas = () => within(screen.getByRole('tabpanel', { name: 'Atas' }))
    expect(atas().getAllByRole('button', { name: 'Abrir ata' })).toHaveLength(6)
    expect(atas().getByText('1–6 de 13')).toBeTruthy()
    fireEvent.click(atas().getByRole('button', { name: 'Próxima' }))
    expect(atas().getByText('7–12 de 13')).toBeTruthy()
    fireEvent.click(atas().getAllByRole('button', { name: 'Abrir ata' })[0])
    fireEvent.click(await screen.findByRole('button', { name: 'Voltar ao contexto' }))
    expect(await screen.findByText('7–12 de 13')).toBeTruthy()
    fireEvent.click(atas().getByRole('button', { name: 'Próxima' }))
    expect(atas().getByText('13–13 de 13')).toBeTruthy()
    expect(atas().getAllByRole('button', { name: 'Abrir ata' })).toHaveLength(1)
    expect((atas().getByRole('button', { name: 'Próxima' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('tab', { name: 'Histórico' }))
    const historico = () => within(screen.getByRole('tabpanel', { name: 'Histórico' }))
    expect(historico().getByText('Evento histórico 1')).toBeTruthy()
    expect(historico().queryByText('Evento histórico 7')).toBeNull()
    fireEvent.click(historico().getByRole('button', { name: 'Próxima' }))
    expect(historico().getByText('Evento histórico 7')).toBeTruthy()
  })
})

describe('E08: resoluções e atuação', () => {
  it('conserva a seleção da reunião B quando a prévia da reunião A chega depois', async () => {
    const d = documento(), atual = d.versoes[0]
    const ata = { ...modelo.versoes[0], tipo: 'ATA' as const, finalidade: 'ATA_REUNIAO' }
    d.tipo = 'ATA'
    atual.modelo = ata
    atual.reuniao_id = 'A'
    atual.conteudo.efetivos = { inicio: '2026-01-10T14:10:00.000Z', fim: '2026-01-10T15:30:00.000Z' }
    vi.mocked(secretariaApi.contextos).mockResolvedValue([{ ...contexto, fuso_iana: 'America/Sao_Paulo' }])
    vi.mocked(secretariaApi.modelos).mockResolvedValue([{ ...modelo, versoes: [ata] }])
    vi.mocked(secretariaApi.documento).mockResolvedValue(d)
    vi.mocked(secretariaApi.reunioes).mockResolvedValue(['A', 'B'].map(id => ({ id, revisao: 1, data: '2026-01-10',
      modalidade: 'AGO', participantes: [], dados: { data: '2026-01-10', modalidade: 'AGO', local: id, situacao: 'EM_ANDAMENTO',
        restrito: false, inicio: '2026-01-10T17:05:00.000Z', fim: null, pauta: '', competencia: '', fundamento_quorum: '', quorum_minimo: 0,
        quorum_conferido: false, universo_informado: 0, resultado: '', participantes: [] } })))
    vi.spyOn(secretariaApi, 'pessoasParaCampos').mockResolvedValue([])
    let liberarA!: () => void
    const atraso = new Promise<void>(resolve => { liberarA = resolve })
    vi.mocked(secretariaApi.previaFontes).mockImplementation(async (_, entrada) => {
      const id = entrada.reuniao_id!
      if (id === 'A') await atraso
      return { ...respostaFontes(entrada), comparecimento: entrada.conteudo.comparecimento ??
        { automatico: false, listas: { geral: [id] }, nomes: { [id]: 'Pessoa ' + id } } }
    })
    montar(Perfil.COMUM, '/acervo/ctx/editor/documentos/doc')
    await waitFor(() => expect(secretariaApi.previaFontes).toHaveBeenCalledWith('doc', expect.objectContaining({ reuniao_id: 'A' }), 1, false))
    expect(screen.getByText('Deliberações da reunião')).toBeTruthy()
    const inicio = screen.getByLabelText(/Data e hora de início/) as HTMLInputElement
    const fim = screen.getByLabelText(/Data e hora de encerramento/) as HTMLInputElement
    expect(inicio.value).toBe('2026-01-10T11:10')
    expect(fim.value).toBe('2026-01-10T12:30')
    fireEvent.change(await screen.findByLabelText('Reunião da ata'), { target: { value: 'B' } })
    expect(inicio.value).toBe('2026-01-10T14:05')
    expect(fim.value).toBe('')
    fireEvent.click(await screen.findByRole('button', { name: /Lista geral de comparecentes/ }))
    const grupo = within(await screen.findByRole('dialog', { name: 'Lista geral de comparecentes' }))
    await grupo.findByText('Pessoa B')
    fireEvent.click(grupo.getByRole('button', { name: /Remover/ }))
    liberarA()
    await waitFor(() => expect(secretariaApi.previaFontes).toHaveBeenCalledWith('doc', expect.objectContaining({ reuniao_id: 'B',
      conteudo: expect.objectContaining({ efetivos: { inicio: '2026-01-10T17:05:00.000Z' }, comparecimento: expect.objectContaining({ listas: { geral: [] } }) }) }), 1, false))
    expect(grupo.getByText('Nenhum comparecente incluído.')).toBeTruthy()
  })

  it('atualiza a origem ao abrir e retomar o foco, preservando o texto, o cursor e a última prévia durante uma falha de rede', async () => {
    const d = documento(), v = d.versoes[0]
    const campo = { nome: 'Sede', tipo: 'texto', multiplo: false, origem: 'local_reuniao' } as const
    const valor = (nome: string) => ({ tipo: campo.tipo, multiplo: false, ajustado_manualmente: false,
      valor: nome, origem: { tipo: 'sistema' as const, chave: campo.origem } })
    v.conteudo.valores = { local: valor('Sede antiga') }
    const m = { ...modelo, versoes: [{ ...modelo.versoes[0], configuracao: { ...modelo.versoes[0].configuracao, definicoes: { local: campo } } }] }
    v.modelo = m.versoes[0]
    vi.mocked(secretariaApi.modelos).mockResolvedValue([m])
    vi.mocked(secretariaApi.documento).mockResolvedValue(d)
    let atual = 'Sede A', offline = false, negado = false
    vi.mocked(secretariaApi.previaFontes).mockImplementation(async (_, entrada) => {
      if (negado) throw new ApiRequestError(404, ['Origem indisponível'])
      if (offline) throw new TypeError('Falha de conexão')
      return { ...respostaFontes(entrada), valores: { local: valor(atual) } }
    })
    montar(Perfil.COMUM, '/acervo/ctx/editor/documentos/doc')
    const teor = await screen.findByLabelText('Teor') as HTMLTextAreaElement
    const alteracoes = await screen.findByText('Diferenças entre a minuta e a prévia (1)', { selector: 'summary' })
    expect(alteracoes.closest('aside')).toBeTruthy()
    expect(alteracoes.closest('footer')).toBeNull()
    const comparacao = within(alteracoes.closest('details')!)
    expect(comparacao.getByText('Sede antiga')).toBeTruthy()
    fireEvent.change(teor, { target: { value: 'Parágrafo ainda em edição' } })
    teor.focus()
    teor.setSelectionRange(7, 7)
    atual = 'Sede B'
    fireEvent(window, new Event('focus'))
    await comparacao.findByText('Sede B')
    expect(document.activeElement).toBe(teor)
    expect(teor.selectionStart).toBe(7)
    offline = true
    fireEvent(window, new Event('focus'))
    await screen.findByText(/Exibindo a última prévia conhecida/)
    expect(within(screen.getByRole('region', { name: 'Dados para conferência' })).getByText('Sede B')).toBeTruthy()
    expect(teor.value).toBe('Parágrafo ainda em edição')
    offline = false
    negado = true
    fireEvent(window, new Event('focus'))
    await screen.findByText(/A origem está indisponível para esta conta/)
    expect(screen.queryByLabelText('Teor')).toBeNull()
    expect(screen.queryByText(/Sede B/)).toBeNull()
    expect(screen.queryByText('Modelo e documento anterior')).toBeNull()
    negado = false
    fireEvent.click(screen.getByRole('button', { name: 'Consultar novamente' }))
    expect((await screen.findByLabelText('Teor') as HTMLTextAreaElement).value).toBe('Parágrafo ainda em edição')
  })

  it('atualiza o campo de deliberações na folha ao redigir, mover e retirar decisões', async () => {
    const d = documento(), v = d.versoes[0]
    const pagina = novaPagina()
    pagina.corpo = [{ tipo: 'paragrafo', alinhamento: 'esquerda', trechos: [
      { tipo: 'campo', campo_id: 'decisoes', apresentacao: 'em_linha' },
    ] }]
    const config = { ...modelo.versoes[0].configuracao, composicao_padrao: pagina,
      definicoes: { decisoes: { nome: 'Deliberações da reunião', tipo: 'texto', multiplo: true, origem: 'deliberacoes_reuniao' } as const } }
    const m = { ...modelo, versoes: [{ ...modelo.versoes[0], configuracao: config }] }
    v.modelo = m.versoes[0]
    v.conteudo.composicao = pagina
    vi.mocked(secretariaApi.modelos).mockResolvedValue([m])
    vi.mocked(secretariaApi.documento).mockResolvedValue(d)
    vi.mocked(secretariaApi.previaFontes).mockImplementation(async (_, entrada) => ({
      ...respostaFontes(entrada), valores: { decisoes: { tipo: 'texto', multiplo: true, ajustado_manualmente: false,
        origem: { tipo: 'sistema', chave: 'deliberacoes_reuniao' }, valor: (entrada.resolucoes ?? []).map(r => r.texto_deliberado!) } },
    }))
    montar(Perfil.COMUM, '/acervo/ctx/editor/documentos/doc')
    const adicionar = await screen.findByRole('button', { name: 'Adicionar resolução' })
    for (const assunto of ['Orçamento', 'Obras']) {
      fireEvent.click(adicionar)
      const modal = within(screen.getByRole('dialog'))
      fireEvent.change(modal.getByLabelText('Assunto da resolução'), { target: { value: assunto } })
      fireEvent.change(modal.getByLabelText('Texto deliberado'), { target: { value: assunto + ' aprovado' } })
      fireEvent.click(modal.getByRole('button', { name: 'Inserir resolução' }))
    }
    const folha = () => document.querySelector('[data-campo="decisoes"]')?.textContent
    await waitFor(() => expect(folha()).toBe('Orçamento aprovado e Obras aprovado'))
    fireEvent.click(screen.getAllByRole('button', { name: 'Mover para cima' })[1])
    await waitFor(() => expect(folha()).toBe('Obras aprovado e Orçamento aprovado'))
    fireEvent.click(screen.getAllByRole('button', { name: 'Retirar resolução' })[0])
    await waitFor(() => expect(folha()).toBe('Orçamento aprovado'))
    fireEvent.click(screen.getByRole('button', { name: 'Prévia' }))
    expect(screen.getByRole('region', { name: 'Corpo' }).textContent).toContain('Orçamento aprovado')
  })

  it('salva uma resolução rejeitada com apuração secreta e autoria vazia', async () => {
    const editar = vi.spyOn(secretariaApi, 'editarDocumento').mockResolvedValue({ id: 'doc' })
    vi.mocked(secretariaApi.consultarDocumentos).mockResolvedValue({ itens: [documento()], tem_proxima: false })
    montar()
    await selecionarContexto()
    fireEvent.click(await screen.findByRole('button', { name: 'Retomar edição' }))
    await screen.findByText('Editando documento')
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar resolução' }))
    fireEvent.change(screen.getByLabelText('Assunto da resolução'), { target: { value: 'Relatório mensal' } })
    fireEvent.change(screen.getByLabelText('Resultado da resolução'), { target: { value: 'REJEITADA' } })
    fireEvent.change(screen.getByLabelText('Texto deliberado'), { target: { value: 'O relatório foi rejeitado.' } })
    fireEvent.click(screen.getByText('Votação, apuração e eficácia'))
    fireEvent.click(screen.getByLabelText('Votação secreta'))
    fireEvent.change(screen.getByLabelText('Contrários'), { target: { value: '4' } })
    expect(screen.getByText('Sem proponente informado')).toBeTruthy()
    expect(screen.queryByLabelText('Registrar eficácia da decisão')).toBeNull()
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Inserir resolução' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar documento' }))
    await waitFor(() => expect(editar).toHaveBeenCalledWith('doc', expect.objectContaining({
      versao: expect.objectContaining({ resolucoes: [expect.objectContaining({
        ordem: 1, resultado: 'REJEITADA', eficaz: false, votacao_secreta: true,
        proponentes_pessoas_ids: [], dissidentes_pessoas_ids: [], apuracao: { contrarios: 4 },
      })] }),
    })))
  })

  it('filtra a atuação e abre a versão histórica indicada pelo resultado', async () => {
    const d = documento()
    d.versao_atual = 2
    d.versoes.push({ ...d.versoes[0], id: 'v2', numero: 2, assunto: 'Versão atual da carta' })
    vi.mocked(secretariaApi.documento).mockResolvedValue(d)
    const consulta = vi.spyOn(secretariaApi, 'atuacao').mockResolvedValue({
      pagina: 0, tamanho: 30, totais: { total: 1, autoria: 0, coautoria: 0, dissidencia: 0, presenca: 1, assinatura: 0 },
      itens: [{
        documento_id: d.id, versao_id: 'v1', contexto_id: 'ctx', versao: 1, versao_atual: false,
        contexto: 'Assembleia Geral', numero: '001/2026/AG', data: '2026-01-10', estado: 'APROVADO',
        resolucao_id: 'resolucao1', assunto: 'Relatório mensal', resultado: 'REJEITADA', ordem: 1,
        eficaz: false, proponentes: null, dissidentes: null,
        autoria: false, coautoria: false, dissidencia: false, assinatura: false, presenca: true,
      }],
    })
    montar(Perfil.AUDITOR)
    fireEvent.click(await screen.findByRole('tab', { name: 'Consultar atuação' }))
    fireEvent.change(screen.getByLabelText('Pessoa'), { target: { value: 'igreja' } })
    fireEvent.click(await screen.findByRole('option', { name: 'Pessoa da igreja' }))
    fireEvent.click(screen.getByRole('button', { name: 'Filtros' }))
    fireEvent.change(screen.getByLabelText('Resultado da resolução'), { target: { value: 'REJEITADA' } })
    fireEvent.click(screen.getByRole('button', { name: 'Pesquisar' }))
    await waitFor(() => expect(consulta).toHaveBeenLastCalledWith({ tipo: 'resolucoes', pessoa: 'p', resultado: 'REJEITADA' }, 0))
    expect(await screen.findByText('Sem proponente informado')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Abrir versão' }))
    const versao = await screen.findByRole<HTMLSelectElement>('combobox', { name: 'Versão do documento' })
    expect(versao.value).toBe('v1')
    expect(screen.queryByText('Versão 1: Carta antiga')).toBeNull()
    expect(screen.queryByRole('region', { name: 'Tramitação da versão salva' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Editar conteúdo' })).toBeNull()
    fireEvent.change(versao, { target: { value: 'v2' } })
    const titulos = await screen.findAllByRole('heading', { name: 'Versão atual da carta' })
    expect(titulos.some(titulo => titulo.closest('.doc-sheet'))).toBe(true)
  })
})

it('abre a versão histórica referenciada mesmo sem campos ou transcrição no acervo', async () => {
  const d = documento()
  d.estado = 'APROVADO'
  const antiga = { ...d.versoes[0], assunto: 'Ata histórica referenciada', conteudo: JSON.parse('{}') }
  d.versao_atual = 2
  d.versoes = [antiga, { ...d.versoes[0], id: 'v2', numero: 2 }]
  vi.mocked(secretariaApi.documento).mockResolvedValue(d)
  montar(Perfil.COMUM, '/acervo/ctx/documentos/doc?versao=v1')
  expect(await screen.findByText('Esta versão não contém texto transcrito.')).toBeTruthy()
  expect(screen.getAllByRole('heading', { name: 'Ata histórica referenciada' }).length).toBeGreaterThan(0)
})

it.each([
  ['ATA', '/acervo/ctx/editor/documentos/doc?versao=v1'],
  ['OUTRO', '/acervo/ctx/editor/documentos/doc?versao=v1'],
  ['OUTRO', '/acervo/ctx/documentos/doc?versao=v1'],
] as const)('exibe cabeçalho compacto e mantém a troca de versão para %s em %s', async (tipo, rota) => {
  const d = documento()
  d.tipo = tipo
  vi.mocked(secretariaApi.contextos).mockResolvedValue([{ ...contexto, tipo: 'ORGAO', orgao: { tipo: 'CONSELHO', constituicao: 'OFICIAL' } }])
  d.estado = 'APROVADO'
  d.versao_atual = 2
  d.versoes[0].congelado_em = '2026-01-10'
  d.versoes[0].fonte_congelada = { numero: '001/2026/CIPU', contexto: { nome: 'Conselho IPU' },
    igreja: { nome: 'Igreja Presbiteriana de Uruguaiana' } }
  d.versoes.push({ ...d.versoes[0], id: 'v2', numero: 2, assunto: 'Versão atual',
    conteudo: { ...d.versoes[0].conteudo, teor: 'Conteúdo da versão atual' } })
  vi.mocked(secretariaApi.documento).mockResolvedValue(d)
  montar(Perfil.COMUM, rota)

  const original = await screen.findByText('Conteúdo original')
  expect(original.closest('.doc-sheet')?.parentElement?.tagName).not.toBe('DETAILS')
  expect(screen.queryByText('Versão 1: Carta antiga · Conteúdo congelado')).toBeNull()
  const cabecalho = original.closest('.doc-sheet')!.querySelector('header')!
  expect(within(cabecalho).getByText('Igreja Presbiteriana de Uruguaiana')).toBeTruthy()
  expect(within(cabecalho).queryByText('Leitura do conteúdo preservado')).toBeNull()
  expect(within(cabecalho).getByText('10/01/2026').parentElement?.textContent).toBe(
    tipo === 'ATA' ? 'Ata nº 001 - 10/01/2026 - Conselho IPU' : '001/2026/CIPU - 10/01/2026',
  )
  fireEvent.change(screen.getByLabelText('Versão do documento'), { target: { value: 'v2' } })
  expect(await screen.findByText('Conteúdo da versão atual')).toBeTruthy()
})
