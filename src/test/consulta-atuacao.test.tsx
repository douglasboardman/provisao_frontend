import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ConsultaAtuacao } from '../pages/secretaria/ConsultaAtuacao'
import { pessoasApi } from '../api/pessoas'
import { secretariaApi, type ContextoSecretaria, type ItemAtuacao } from '../api/secretaria'

const contexto: ContextoSecretaria = { id: 'ctx', nome: 'Conselho', sigla: 'CIPU', tipo: 'ORGAO', orgao_id: 'org', orgao: { ativo: true, tipo: 'CONSELHO', constituicao: 'OFICIAL' }, pode_gerir_modelos: false, pode_preparar: false, pode_aprovar: false, pode_deliberar: false, pode_consultar_restritos: false }
const item: ItemAtuacao = {
  documento_id: 'doc', contexto_id: 'ctx', versao_id: 'antiga', versao: 1, versao_atual: false,
  contexto: 'Conselho', numero: '001/2026', data: '2026-01-10', estado: 'APROVADO',
  resolucao_id: 'r', assunto: 'Eleição da secretaria', ordem: 1, resultado: 'APROVADA', eficaz: true,
  proponentes: 'Maria', dissidentes: 'João', autoria: true, coautoria: false, dissidencia: false, presenca: true, assinatura: false,
}
const abrir = vi.fn()
function montar() {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
    <ConsultaAtuacao contextos={[contexto]} identidade="igreja:conta" abrir={abrir}/>
  </QueryClientProvider>)
}
beforeEach(() => {
  abrir.mockReset()
  vi.spyOn(pessoasApi, 'list').mockResolvedValue([{ id: 'p', nome_completo: 'Maria' }] as Awaited<ReturnType<typeof pessoasApi.list>>)
  vi.spyOn(secretariaApi, 'atuacao').mockImplementation(async (_filtros, pagina) => ({
    pagina, tamanho: 1, totais: { total: 2, autoria: 1, coautoria: 0, dissidencia: 0, presenca: 1, assinatura: 0 }, itens: [item],
  }))
})
afterEach(() => { cleanup(); vi.restoreAllMocks() })

it('começa apenas com a busca por pessoa e apresenta os resultados em tabela', async () => {
  montar()
  expect(screen.getByRole('combobox', { name: 'Pessoa' })).toBeTruthy()
  expect(screen.queryByLabelText('Consultar')).toBeNull()
  expect(screen.queryByLabelText('Data inicial do documento')).toBeNull()
  expect(screen.getByRole('button', { name: 'Filtros' }).getAttribute('aria-expanded')).toBe('false')
  const tabela = await screen.findByRole('table', { name: 'Resultados da consulta de atuação' })
  expect(within(tabela).getAllByRole('row')).toHaveLength(2)
  expect(within(tabela).getByText('Histórica')).toBeTruthy()
  expect(within(tabela).getByText('10/01/2026')).toBeTruthy()
  fireEvent.click(within(tabela).getByRole('button', { name: 'Abrir versão' }))
  expect(abrir).toHaveBeenCalledWith(item)
})

it('aplica os filtros, conserva seus valores ao recolher e permite limpar a consulta', async () => {
  montar()
  await screen.findByRole('table')
  fireEvent.click(screen.getByRole('button', { name: 'Filtros' }))
  fireEvent.change(screen.getByLabelText('Órgão ou Assembleia Geral'), { target: { value: 'ctx' } })
  fireEvent.change(screen.getByLabelText('Resultado da resolução'), { target: { value: 'APROVADA' } })
  fireEvent.click(screen.getByRole('button', { name: 'Pesquisar' }))
  await waitFor(() => expect(secretariaApi.atuacao).toHaveBeenLastCalledWith({ tipo: 'resolucoes', contexto: 'ctx', resultado: 'APROVADA' }, 0))
  fireEvent.click(screen.getByRole('button', { name: /Ocultar filtros/ }))
  expect(screen.queryByLabelText('Resultado da resolução')).toBeNull()
  expect(screen.getByText('2 filtros adicionais aplicados.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /^Filtros/ }))
  expect((screen.getByLabelText('Resultado da resolução') as HTMLSelectElement).value).toBe('APROVADA')
  fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }))
  await waitFor(() => expect(secretariaApi.atuacao).toHaveBeenLastCalledWith({ tipo: 'resolucoes' }, 0))
})

it('remove o resultado da resolução ao mudar a consulta para registros documentais', async () => {
  montar()
  await screen.findByRole('table')
  fireEvent.click(screen.getByRole('button', { name: 'Filtros' }))
  fireEvent.change(screen.getByLabelText('Resultado da resolução'), { target: { value: 'APROVADA' } })
  fireEvent.change(screen.getByLabelText('Consultar'), { target: { value: 'registros' } })
  expect(screen.queryByLabelText('Resultado da resolução')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Pesquisar' }))
  await waitFor(() => expect(secretariaApi.atuacao).toHaveBeenLastCalledWith({ tipo: 'registros' }, 0))
})

it('reinicia a paginação ao pesquisar por uma pessoa', async () => {
  montar()
  fireEvent.click(await screen.findByRole('button', { name: 'Próxima' }))
  await waitFor(() => expect(secretariaApi.atuacao).toHaveBeenLastCalledWith({ tipo: 'resolucoes' }, 1))
  fireEvent.change(screen.getByRole('combobox', { name: 'Pessoa' }), { target: { value: 'Maria' } })
  fireEvent.click(await screen.findByRole('option', { name: 'Maria' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Pesquisar' }).hasAttribute('disabled')).toBe(false))
  fireEvent.click(screen.getByRole('button', { name: 'Pesquisar' }))
  await waitFor(() => expect(secretariaApi.atuacao).toHaveBeenLastCalledWith({ tipo: 'resolucoes', pessoa: 'p' }, 0))
  expect(await screen.findByLabelText('Totais da consulta')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Anterior' }).hasAttribute('disabled')).toBe(true)
})

it('exporta os filtros pesquisados, mesmo com mudanças ainda não aplicadas no formulário', async () => {
  const exportar = vi.spyOn(secretariaApi, 'exportarAtuacao').mockRejectedValue(new Error('Falha de exportação de teste'))
  montar()
  await screen.findByRole('table')
  fireEvent.click(screen.getByRole('button', { name: 'Filtros' }))
  fireEvent.change(screen.getByLabelText('Assunto da resolução'), { target: { value: 'Novo assunto não aplicado' } })
  fireEvent.click(screen.getByRole('button', { name: 'Exportar CSV' }))
  await waitFor(() => expect(exportar).toHaveBeenCalledWith({ tipo: 'resolucoes' }, expect.anything()))
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Falha de exportação de teste')
})

it('apresenta o estado vazio e mantém a exportação indisponível sem resultados', async () => {
  vi.mocked(secretariaApi.atuacao).mockResolvedValue({ pagina: 0, tamanho: 30, totais: { total: 0, autoria: 0, coautoria: 0, dissidencia: 0, presenca: 0, assinatura: 0 }, itens: [] })
  montar()
  expect(await screen.findByText('Nenhum registro encontrado.')).toBeTruthy()
  expect(screen.queryByRole('table')).toBeNull()
  expect(screen.getByRole('button', { name: 'Exportar CSV' }).hasAttribute('disabled')).toBe(true)
})
