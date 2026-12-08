import { apiClient } from "./client"
import type { ComprovanteLancamento, Lancamento } from "../types/models"
import type { PaginatedResponse } from "../types/api"

export interface LancamentosFilters {
  tipo?: string
  conta_id?: string
  page?: number
  mes?: number
  ano?: number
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
  if (filters.tipo) params.set("tipo", filters.tipo)
  if (filters.conta_id) params.set("conta_id", filters.conta_id)
  if (filters.page) params.set("page", String(filters.page))
  if (filters.mes !== undefined) params.set("mes", String(filters.mes))
  if (filters.ano !== undefined) params.set("ano", String(filters.ano))
  const qs = params.toString()
  return qs ? `?${qs}` : ""
}

export const lancamentosApi = {
  list: (filters?: LancamentosFilters) =>
    apiClient.get<PaginatedResponse<Lancamento>>(`lancamentos${buildQuery(filters)}`),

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
