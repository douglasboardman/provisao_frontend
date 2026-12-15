import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { IgrejaPage } from '../pages/configuracoes/IgrejaPage'
import { igrejaApi } from '../api/igreja'
import { usePermissions } from '../hooks/use-permissions'
import type { Igreja } from '../types/models'

vi.mock('../api/igreja', () => ({ igrejaApi: { getMe: vi.fn(), uploadLogo: vi.fn() } }))
vi.mock('../hooks/use-permissions', () => ({ usePermissions: vi.fn() }))
const igreja = { id: 'igreja', nome: 'Igreja Teste', url_logo: null } as Igreja
afterEach(() => { cleanup(); vi.clearAllMocks() })

function abrir(podeEditar: boolean, url_logo: string | null = null) {
  vi.mocked(igrejaApi.getMe).mockResolvedValue({ ...igreja, url_logo })
  vi.mocked(usePermissions).mockReturnValue({ canEdit: podeEditar, canView: true, canCreate: false, canDelete: false, can: () => false })
  render(<QueryClientProvider client={new QueryClient()}><IgrejaPage /></QueryClientProvider>)
}

it('salva o logo e preserva a edição dos outros campos do cadastro', async () => {
  abrir(true)
  await screen.findByText('Nenhum logo cadastrado.')
  fireEvent.change(screen.getByLabelText('Nome *'), { target: { value: 'Nome em edição' } })
  const url_logo = '/uploads/church-logos/teste.png'
  const arquivo = new File(['imagem'], 'logo.png', { type: 'image/png' })
  vi.mocked(igrejaApi.uploadLogo).mockResolvedValue({ ...igreja, url_logo })
  fireEvent.change(screen.getByLabelText('Selecionar imagem'), { target: { files: [arquivo] } })
  fireEvent.click(screen.getByRole('button', { name: 'Salvar logo' }))
  const imagem = await screen.findByRole('img', { name: 'Logo da Igreja Teste' })
  expect(imagem.getAttribute('src')).toMatch(/\/uploads\/church-logos\/teste\.png$/)
  expect(vi.mocked(igrejaApi.uploadLogo).mock.calls[0][0]).toBe(arquivo)
  expect((screen.getByLabelText('Nome *') as HTMLInputElement).value).toBe('Nome em edição')
})

it('mostra o logo em modo de consulta', async () => {
  abrir(false, '/uploads/church-logos/teste.png')
  await screen.findByRole('img', { name: 'Logo da Igreja Teste' })
  expect(screen.queryByLabelText('Selecionar imagem')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Salvar logo' })).toBeNull()
})

it('exibe um aviso no lugar da imagem indisponível e permite cancelar a seleção sem salvar', async () => {
  abrir(true, '/uploads/church-logos/indisponivel.png')
  fireEvent.error(await screen.findByRole('img', { name: 'Logo da Igreja Teste' }))
  expect(screen.queryByRole('img')).toBeNull()
  expect(screen.getByText('Não foi possível carregar a imagem.')).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Selecionar imagem'), {
    target: { files: [new File(['imagem'], 'nova.png', { type: 'image/png' })] },
  })
  expect(screen.getByText('nova.png')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar seleção' }))
  expect(screen.queryByText('nova.png')).toBeNull()
  expect(screen.getByText('Não foi possível carregar a imagem.')).toBeTruthy()
  expect(igrejaApi.uploadLogo).not.toHaveBeenCalled()
})
