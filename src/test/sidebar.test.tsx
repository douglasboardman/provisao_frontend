import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { autorizacaoApi } from '../api/autorizacao'
import { Sidebar } from '../components/layout/Sidebar'
import { useAuthStore } from '../stores/auth'
import { Perfil } from '../types/enums'

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllEnvs() })

it.each([
  { perfil: Perfil.COMUM, concessoes: [], rotulo: 'Conta comum' },
  { perfil: Perfil.COMUM, concessoes: ['Secretário Conselho'], rotulo: 'Secretário Conselho' },
])('identifica a conta na barra lateral como $rotulo', async ({ perfil, concessoes, rotulo }) => {
  useAuthStore.setState({ status: 'ready', user: { sub: 'conta', igreja_id: 'igreja', username: 'Douglas', login: 'douglas', perfil } })
  vi.spyOn(autorizacaoApi, 'navegacao').mockResolvedValue({ permissoes: {}, perfis_atuacao: concessoes })
  const client = new QueryClient()
  render(<QueryClientProvider client={client}><MemoryRouter><Sidebar /></MemoryRouter></QueryClientProvider>)
  expect(await screen.findByTitle(rotulo)).toBeTruthy()
})

it('oferece Consultar no acervo no menu ao conselheiro com permissão', async () => {
  vi.stubEnv('VITE_FEATURE_SECRETARIA', 'true')
  useAuthStore.setState({ status: 'ready', user: { sub: 'conta', igreja_id: 'igreja', username: 'Ana', login: 'ana', perfil: Perfil.COMUM } })
  vi.spyOn(autorizacaoApi, 'navegacao').mockResolvedValue({ permissoes: { 'consulta-deliberacoes': ['view'] }, perfis_atuacao: [] })
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><Sidebar /></MemoryRouter></QueryClientProvider>)
  expect((await screen.findByRole('link', { name: 'Consultar no acervo' })).getAttribute('href')).toBe('/acervo/deliberacoes')
})
