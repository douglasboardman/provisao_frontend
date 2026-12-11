import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { autorizacaoApi } from '../api/autorizacao'
import { PerfisAtuacaoPage } from '../pages/configuracoes/PerfisAtuacaoPage'

afterEach(() => { cleanup(); vi.restoreAllMocks() })

it.each([false, true])('confirma e revoga um perfil de acesso com sobreposição total %s', async sobreposta => {
  const acao = { acao: 'PESSOAS_CONSULTAR', rotulo: 'Consultar pessoas' }
  vi.spyOn(autorizacaoApi, 'perfisAtuacao').mockResolvedValue({
    pode_criar: false, modelos: [{ id: 'perfil', dashboard: 'padrao', nome: 'Presidente da Igreja', requisito: 'Vínculo pastoral em exercício', acoes: [acao] }],
  })
  vi.spyOn(autorizacaoApi, 'concessoesPerfil').mockResolvedValue({
    contas: [{ id: 'nova', nome_usuario: 'Conta elegível', email_login: 'nova@example.invalid' }],
    concessoes: [{
      id: 'concessao', usuario_id: 'conta', nome_usuario: 'Conta existente', email_login: 'conta@example.invalid',
      inicio: '2026-01-01T00:00:00.000Z', fim: null, vigente: true,
    }],
  })
  const previa = vi.spyOn(autorizacaoApi, 'previaConcessaoPerfil').mockResolvedValue({
    previa: 'previa', fim: null, itens: [{ ...acao, sobreposta }],
  })
  const conceder = vi.spyOn(autorizacaoApi, 'concederPerfil').mockResolvedValue({ id: 'nova-concessao', atribuidas: sobreposta ? 0 : 1 })
  const revogar = vi.spyOn(autorizacaoApi, 'revogarPerfil').mockResolvedValue({})
  render(<QueryClientProvider client={new QueryClient()}><PerfisAtuacaoPage /></QueryClientProvider>)

  fireEvent.change(await screen.findByLabelText('Conta de atuação elegível'), { target: { value: 'nova' } })
  fireEvent.click(screen.getByRole('button', { name: 'Gerar prévia' }))
  const confirmar = await screen.findByRole('button', { name: 'Confirmar concessão' }) as HTMLButtonElement
  expect(previa).toHaveBeenCalledWith('perfil', 'nova')
  expect(screen.queryByLabelText('Fundamento da concessão')).toBeNull()
  if (sobreposta) expect(screen.getByText(/vincula o perfil e preserva essas atribuições/)).toBeTruthy()
  expect(confirmar.disabled).toBe(false)
  fireEvent.click(confirmar)
  await screen.findByText('Perfil atribuído.')
  expect(conceder).toHaveBeenCalledWith('perfil', 'nova', 'previa')

  fireEvent.click(screen.getByRole('button', { name: 'Revogar concessão de Conta existente' }))
  const dialogo = within(await screen.findByRole('dialog'))
  expect(dialogo.queryByLabelText('Fundamento da revogação')).toBeNull()
  fireEvent.click(dialogo.getByRole('button', { name: 'Revogar concessão' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(revogar).toHaveBeenCalledWith('concessao')
})

it('salva o dashboard no perfil selecionado e carrega a configuração do próximo perfil', async () => {
  const modelos: Awaited<ReturnType<typeof autorizacaoApi.perfisAtuacao>>['modelos'] = [
    { id: 's', nome: 'Secretário', requisito: 'Secretaria do Conselho', acoes: [], dashboard: 'padrao' },
    { id: 'p', nome: 'Presidente', requisito: 'Presidência', acoes: [], dashboard: 'pastoral' },
  ]
  vi.spyOn(autorizacaoApi, 'perfisAtuacao').mockImplementation(async () => ({ modelos: modelos.map(m => ({ ...m })), pode_criar: true }))
  vi.spyOn(autorizacaoApi, 'concessoesPerfil').mockResolvedValue({ contas: [], concessoes: [] })
  const salvar = vi.spyOn(autorizacaoApi, 'alterarDashboard').mockImplementation(async (id, dashboard) => {
    modelos.find(m => m.id === id)!.dashboard = dashboard
    return { dashboard }
  })
  render(<QueryClientProvider client={new QueryClient()}><PerfisAtuacaoPage /></QueryClientProvider>)
  const seletor = await screen.findByLabelText('Modelo de dashboard')
  fireEvent.change(seletor, { target: { value: 'institucional' } })
  fireEvent.click(screen.getByRole('button', { name: 'Salvar dashboard' }))
  await screen.findByText('Dashboard atualizado.')
  expect(salvar).toHaveBeenCalledWith('s', 'institucional')
  fireEvent.change(screen.getByRole('combobox', { name: 'Perfil' }), { target: { value: 'p' } })
  expect((screen.getByLabelText('Modelo de dashboard') as HTMLSelectElement).value).toBe('pastoral')
})
