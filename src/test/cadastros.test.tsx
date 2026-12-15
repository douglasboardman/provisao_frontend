import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import App from '../App'
import { autorizacaoApi, type PermissoesNavegacao } from '../api/autorizacao'
import { catReceitaApi } from '../api/cat-receita'
import { catDespesaApi } from '../api/cat-despesa'
import { despesasApi } from '../api/despesas'
import { profissoesApi } from '../api/profissoes'
import { receitasApi } from '../api/receitas'
import { regrasRelacaoEnumApi } from '../api/regras-relacao-enum'
import { secretariaApi } from '../api/secretaria'
import { useAuthStore } from '../stores/auth'
import { Perfil } from '../types/enums'

vi.mock('../pages/dashboard/DashboardPage', () => ({ DashboardPage: () => <h1>Início</h1> }))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  useAuthStore.setState({ user: null, status: 'unknown' })
})

function abrir(rota: string, permissoes: PermissoesNavegacao, secretaria = true, perfil = Perfil.COMUM) {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  vi.stubEnv('VITE_FEATURE_SECRETARIA', 'true')
  useAuthStore.setState({ status: 'ready', user: {
    sub: 'conta', igreja_id: 'igreja', username: 'Teste', login: 'teste', perfil,
    recursos: { secretaria, orgaos: false, governanca: false },
  } })
  vi.spyOn(autorizacaoApi, 'navegacao').mockResolvedValue({ permissoes })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[rota]}><App /></MemoryRouter></QueryClientProvider>)
}

it('agrupa os cadastros disponíveis, mantém Ações e sinaliza o hub da página aberta', async () => {
  vi.spyOn(profissoesApi, 'list').mockResolvedValue([{ id: 'p', nome: 'Músico' }])
  abrir('/cadastros/financeiro', { 'cat-receita': ['view'], profissoes: ['view'], acoes: ['view'] })
  const menu = within(await screen.findByRole('complementary'))
  expect(await screen.findByRole('link', { name: 'Receitas' })).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Despesas' })).toBeNull()
  expect(menu.queryByRole('link', { name: 'Receitas' })).toBeNull()
  expect(menu.getByRole('link', { name: 'Ações' }).getAttribute('href')).toBe('/acoes')
  expect(menu.queryByRole('link', { name: 'Configurações' })).toBeNull()
  fireEvent.click(menu.getByRole('link', { name: 'Secretaria' }))
  const conteudo = within(screen.getByRole('main'))
  expect(conteudo.getAllByRole('link')).toHaveLength(1)
  fireEvent.click(conteudo.getByRole('link', { name: 'Profissões' }))
  expect(await screen.findByText('Músico')).toBeTruthy()
  expect(menu.getByRole('link', { name: 'Secretaria' }).getAttribute('aria-current')).toBe('page')
  expect(screen.queryByRole('button', { name: /Nova profissão|Editar|Excluir/ })).toBeNull()
  fireEvent.click(screen.getByRole('link', { name: 'Cadastros da Secretaria' }))
  expect(screen.getByRole('heading', { name: 'Cadastros da Secretaria' })).toBeTruthy()
})

it.each([
  ['/cat-receita', 'Receitas', 'cat-receita'],
  ['/cat-despesa', 'Despesas', 'cat-despesa'],
  ['/configuracoes?aba=parametros-membresia', 'Parâmetros Membresia', 'regras-relacao-enum'],
  ['/configuracoes?aba=profissoes', 'Profissões', 'profissoes'],
  ['/configuracoes?aba=campos', 'Biblioteca de Campos', 'campos-secretaria'],
])('redireciona o favorito %s com permissão exclusiva de consulta', async (rota, titulo, modulo) => {
  vi.spyOn(catReceitaApi, 'list').mockResolvedValue([])
  vi.spyOn(catDespesaApi, 'list').mockResolvedValue([])
  vi.spyOn(receitasApi, 'list').mockResolvedValue([])
  vi.spyOn(despesasApi, 'list').mockResolvedValue([])
  vi.spyOn(profissoesApi, 'list').mockResolvedValue([])
  vi.spyOn(regrasRelacaoEnumApi, 'getByModulo').mockResolvedValue([])
  vi.spyOn(secretariaApi, 'camposBiblioteca').mockResolvedValue([])
  abrir(rota, { [modulo]: ['view'] })
  expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /^Nov[ao] / })).toBeNull()
  expect(receitasApi.list).not.toHaveBeenCalled()
  expect(despesasApi.list).not.toHaveBeenCalled()
})

it('permite consultar os tipos sem fazer uma requisição de categorias sem acesso', async () => {
  vi.spyOn(despesasApi, 'list').mockResolvedValue([])
  vi.spyOn(catDespesaApi, 'list').mockResolvedValue([])
  abrir('/cadastros/financeiro/despesas', { despesas: ['view'] })
  expect(await screen.findByText('Nenhum tipo de despesa cadastrado')).toBeTruthy()
  expect(catDespesaApi.list).not.toHaveBeenCalled()
})

it.each([Perfil.COMUM, Perfil.ADMINISTRADOR])('protege a URL de Campos com a Secretaria desativada para %s', async perfil => {
  vi.spyOn(secretariaApi, 'camposBiblioteca').mockResolvedValue([])
  abrir('/cadastros/secretaria/campos', { 'campos-secretaria': ['view'], 'cat-receita': ['view'] }, false, perfil)
  expect(await screen.findByRole('heading', { name: 'Início' })).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Secretaria' })).toBeNull()
  expect(secretariaApi.camposBiblioteca).not.toHaveBeenCalled()
})

it('recusa acesso direto a outro cadastro do mesmo hub', async () => {
  vi.spyOn(profissoesApi, 'list').mockResolvedValue([])
  abrir('/cadastros/secretaria/profissoes', { 'regras-relacao-enum': ['view'] })
  expect(await screen.findByRole('heading', { name: 'Início' })).toBeTruthy()
  expect(profissoesApi.list).not.toHaveBeenCalled()
})
