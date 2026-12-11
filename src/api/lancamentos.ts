import { apiClient } from "./client"
import type { ComprovanteLancamento, Lancamento, Conta, Pessoa } from "../types/models"
import type { PaginatedResponse } from "../types/api"
import type { TipoTransacao } from "../types/enums"

export interface LancamentosFilters {
  tipo?: TipoTransacao
  conta_id?: string
  pessoa_id?: string
  cat_receita_id?: number
  cat_despesa_id?: number
  de?: string
  ate?: string
  page?: number
  per_page?: number
  mes?: number
  ano?: number
}

export interface OpcoesFiltrosLancamentos {
  contas: Pick<Conta, "id" | "descricao">[]
  pessoas: Pick<Pessoa, "id" | "nome_completo">[]
  categorias_receita: { id: number; nome: string }[]
  categorias_despesa: { id: number; nome: string }[]
}

export interface BalancoMensal {
  mes: number
  ano: number
  total_receitas: number
  total_despesas: number
  saldo: number
  lancamentos: Lancamento[]
  saldos_contas?: {
    id: string
    descricao: string
    saldo_anterior: number
    saldo_final: number
    transferencias_recebidas: number
    transferencias_enviadas: number
  }[]
}

function buildQuery(filters?: LancamentosFilters): string {
  if (!filters) return ""
  const params = new URLSearchParams()
  for (const [chave, valor] of Object.entries(filters)) {
    if (valor !== undefined && valor !== "") params.set(chave, String(valor))
  }
  const qs = params.toString()
  return qs ? `?${qs}` : ""
}

export const lancamentosApi = {
  list: (filters?: LancamentosFilters) =>
    apiClient.get<PaginatedResponse<Lancamento>>(`lancamentos${buildQuery(filters)}`),

  opcoesDeFiltro: () => apiClient.get<OpcoesFiltrosLancamentos>("lancamentos/filtros"),

  balanco: (mes: number, ano: number) =>
    apiClient.get<BalancoMensal>(`lancamentos/balanco?mes=${mes}&ano=${ano}`),

  get: (id: string) =>
    apiClient.get<Lancamento>(`lancamentos/${id}`),

  create: (data: Partial<Lancamento>) =>
    apiClient.post<Lancamento>("lancamentos", data),

  update: (id: string, data: Partial<Lancamento>) =>
    apiClient.patch<Lancamento>(`lancamentos/${id}`, data),

  remove: (id: string) =>
    apiClient.delete<Lancamento>(`lancamentos/${id}`),

  listarComprovantes: (busca: string, page: number) => {
    const params = new URLSearchParams({ busca, page: String(page) })
    return apiClient.get<PaginatedResponse<ComprovanteLancamento>>(`lancamentos/comprovantes?${params}`)
  },

  enviarComprovante: (arquivo: File, lancamentoId?: string) => {
    const form = new FormData()
    form.append("file", arquivo)
    const path = lancamentoId ? `lancamentos/${lancamentoId}/comprovantes` : "lancamentos/comprovantes"
    return apiClient.postForm<ComprovanteLancamento>(path, form)
  },

  urlComprovante: (id: string) =>
    `${import.meta.env.VITE_API_URL || "http://localhost:3000"}/lancamentos/comprovantes/${encodeURIComponent(id)}`,
}
