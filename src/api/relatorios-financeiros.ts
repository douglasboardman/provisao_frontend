import { apiClient } from './client'
import type { Igreja } from '../types/models'

export interface Classificacao {
  total: number
  categorias: { nome: string | null; subtotal: number; itens: { nome: string | null; valor: number }[] }[]
}

// Valores monetários inteiros, em centavos.
export interface RelatorioFinanceiro {
  igreja: Pick<Igreja, 'nome' | 'cnpj' | 'url_logo' | 'logradouro' | 'numero' | 'complemento' | 'bairro' | 'cidade' | 'estado'> & { cep: string | null }
  responsaveis: { referencia: string; presidente: string | null; tesoureiro: string | null }
  inicio: string
  fim: string
  emitido: string
  receitas: Classificacao
  despesas: Classificacao
  transferencias: { origem: string; destino: string; quantidade: number; valor: number }[]
  contas: { id: string; nome: string; anterior: number; final: number }[]
  mensal: Record<string, { receitas: number; despesas: number }>
  resultado: number
  total_transferencias: number
  saldo_anterior: number
  saldo_final: number
}

export const relatoriosFinanceirosApi = {
  anos: () => apiClient.get<number[]>('lancamentos/relatorios/anos'),
  consultar: (inicio: string, fim: string) =>
    apiClient.get<RelatorioFinanceiro>('lancamentos/relatorios?' + new URLSearchParams({ inicio, fim })),
}
