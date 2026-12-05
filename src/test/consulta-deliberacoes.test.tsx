import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { secretariaApi } from '../api/secretaria'
import ConsultaDeliberacoes from '../pages/secretaria/ConsultaDeliberacoes'

afterEach(() => { cleanup(); vi.restoreAllMocks() })

it('mantém os filtros aplicados ao recolher e distingue o trecho encontrado da cobertura histórica', async () => {
  vi.spyOn(secretariaApi, 'contextos').mockResolvedValue([])
  vi.spyOn(secretariaApi, 'pessoasDeliberacoes').mockResolvedValue([{
    id: 'p', nome: 'Ana Lima', nomes: ['Ana Lima'], contexto: 'Conselho', numero: '1', data: '2020-04-03', papeis: [],
  }])
  vi.spyOn(secretariaApi, 'consultarDeliberacoes').mockResolvedValue({
    atas: 3, atas_sem_resolucao: 2, cobertura: [{ contexto_id: 'c', orgao: 'Conselho', total: 3,
      com_deliberacoes: 1, apenas_transcricao: 1, a_conferir: 1 }], total: 1, pagina: 0, tamanho: 25,
    transcricoes: { pagina: 0, itens: [], total: 0 }, itens: [{ id: 'r', documento_id: 'd', versao_id: 'v',
      contexto_id: 'c', contexto: 'Conselho', numero: '1', data: '2020-04-03', data_documental: false,
      ordem: 1, assunto: 'Correspondência', resultado: 'APROVADA', eficaz: true, campo: 'Proposta', trecho: 'Carta de Ana.' }],
  })
  render(<QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={['/acervo/deliberacoes?q=Ana&tema=antigo&pessoa=p&de=2020-01-01']}>
      <ConsultaDeliberacoes />
    </MemoryRouter>
  </QueryClientProvider>)
  expect(await screen.findByText(/Menção no texto/)).toHaveProperty('textContent', 'Proposta · Menção no texto · Carta de Ana.')
  expect(screen.queryByLabelText('Tema')).toBeNull()
  expect(vi.mocked(secretariaApi.consultarDeliberacoes).mock.calls[0][0]).toEqual({ contexto: 'conselho', q: 'Ana', pessoa: 'p', de: '2020-01-01' })
  fireEvent.change(screen.getByLabelText('Data inicial'), { target: { value: '2021-01-01' } })
  fireEvent.click(screen.getByRole('button', { name: 'Pessoas e filtros' }))
  await waitFor(() => expect(screen.getByText('Filtros aplicados').parentElement?.textContent).toContain('Ana Lima · Arrolado na ata · A partir de 01/01/2020'))
  fireEvent.click(screen.getByText(/Cobertura do acervo/))
  expect(screen.getByText('Somente com transcrição pesquisável · 1')).toBeTruthy()
  expect(screen.getByText('A conferir para transcrição ou individualização · 1')).toBeTruthy()
})
