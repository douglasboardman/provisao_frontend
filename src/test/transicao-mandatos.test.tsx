import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { gestaoOrgaosApi } from '../api/orgaos'
import { PrazosIgreja } from '../pages/configuracoes/PrazosIgreja'
import { AvisosTransicao } from '../pages/dashboard/AvisosTransicao'
import { useAuthStore } from '../stores/auth'
import { Perfil } from '../types/enums'

const conta = { sub: 'u', igreja_id: 'igreja', perfil: Perfil.COMUM, username: 'Teste', login: 'teste@example.invalid' }
const aviso = { cargo: 'Secretário', contexto: 'Conselho', tipo_orgao: 'CONSELHO', ata: 'Ata nº 42',
  encerramento: '2026-11-19', ultimo_dia: '2027-01-18', dias_restantes: 30, alertar_login: true }
const outro = { ...aviso, cargo: 'Presbítero regente', ata: null, dias_restantes: 45, alertar_login: false }

describe('transição dos mandatos', () => {
  beforeEach(() => useAuthStore.getState().setAuth(conta))
  afterEach(() => { cleanup(); vi.restoreAllMocks() })

  it('reúne os avisos no painel e exibe os urgentes uma única vez por login', () => {
    const painel = <AvisosTransicao avisos={[aviso, outro]} />
    const tela = render(painel)
    const modal = screen.getByRole('dialog', { name: 'Fim do período de transição' })
    expect(within(modal).getByText('Secretário do Conselho')).toBeTruthy()
    expect(within(modal).queryByText('Presbítero regente do Conselho')).toBeNull()
    fireEvent.click(within(modal).getByText('Entendi'))
    expect(screen.queryByRole('dialog')).toBeNull()
    const regiao = screen.getByRole('region', { name: 'Período de Transição' })
    expect(regiao.textContent).toContain('19/11/2026 (cf. Ata nº 42)')
    expect(regiao.textContent).toContain('em 30 dias (18/01/2027)')
    expect(regiao.textContent).toContain('Presbítero regente do Conselho')
    tela.unmount()
    const retorno = render(painel)
    expect(screen.queryByRole('dialog')).toBeNull()
    retorno.unmount()
    useAuthStore.getState().setAuth(conta)
    render(painel)
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('mantém só o painel antes do alerta e não interrompe a sessão quando o prazo muda', () => {
    const tela = render(<AvisosTransicao avisos={[outro]} />)
    expect(screen.queryByRole('dialog')).toBeNull()
    tela.rerender(<AvisosTransicao avisos={[{ ...aviso, dias_restantes: 1 }]} />)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('hoje (18/01/2027)')).toBeTruthy()
    tela.rerender(<AvisosTransicao avisos={[]} />)
    expect(screen.queryByRole('region')).toBeNull()
  })

  it('oferece apenas os quatro prazos e mantém a chave de reenvio ao salvar prazo e fuso', async () => {
    useAuthStore.getState().setAuth({ ...conta, perfil: Perfil.ADMINISTRADOR })
    const resposta = { configuracao: null, dias_transicao_mandato: 60, em_uso_pelos_orgaos: true,
      fusos_disponiveis: ['America/Sao_Paulo', 'Europe/Lisbon', 'UTC'] } as const
    vi.spyOn(gestaoOrgaosApi, 'fuso').mockResolvedValue({ ...resposta, fusos_disponiveis: [...resposta.fusos_disponiveis] })
    const salvar = vi.spyOn(gestaoOrgaosApi, 'registrarFuso').mockRejectedValueOnce(new Error('falha temporária'))
      .mockResolvedValue({ id: 'igreja', fuso_iana: 'America/Sao_Paulo', dias_transicao_mandato: 30 })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    render(<QueryClientProvider client={client}><PrazosIgreja /></QueryClientProvider>)
    const pesquisa = await screen.findByRole('combobox', { name: 'Fuso horário da igreja' })
    expect(screen.getAllByRole('radio').map(r => (r as HTMLInputElement).value)).toEqual(['30', '60', '90', '120'])
    expect((screen.getByLabelText('60 dias') as HTMLInputElement).checked).toBe(true)
    const botao = screen.getByRole('button', { name: 'Salvar alterações' })
    expect((botao as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(pesquisa, { target: { value: 'São Paulo' } })
    expect(screen.getAllByRole('option').map(opcao => opcao.textContent)).toEqual(['America/Sao_Paulo'])
    fireEvent.keyDown(pesquisa, { key: 'Enter' })
    fireEvent.click(screen.getByLabelText('30 dias'))
    expect(screen.getByText('15 dias')).toBeTruthy()
    fireEvent.click(botao)
    await screen.findByRole('alert')
    fireEvent.click(botao)
    await screen.findByText('Configurações salvas.')
    expect(salvar.mock.calls).toHaveLength(2)
    expect(salvar.mock.calls[0][0]).toEqual({ fuso_iana: 'America/Sao_Paulo', dias_transicao_mandato: 30, idempotencia: expect.any(String) })
    expect(salvar.mock.calls[1][0]).toEqual(salvar.mock.calls[0][0])
  })
})
