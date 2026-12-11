import { apiClient } from "./client"
import type { Pessoa } from "../types/models"

export type FichaPessoa = Omit<Pessoa, 'grupos_familiares' | 'tratamentos' | 'conjuge'> & {
  grupos_familiares: { nome_familia: string; pessoas: Pick<Pessoa, 'id' | 'nome_completo'>[] } | null
  tratamentos: { descricao: string } | null
  profissao: { nome: string } | null
  conjuge: string | null
}

export const pessoasApi = {
  ficha: (id: string) => apiClient.get<FichaPessoa>(`pessoas/${encodeURIComponent(id)}/ficha`),

  list: () =>
    apiClient.get<Pessoa[]>("pessoas"),

  get: (id: string) =>
    apiClient.get<Pessoa>(`pessoas/${id}`),

  create: (data: Partial<Pessoa>) =>
    apiClient.post<Pessoa>("pessoas", data),

  update: (id: string, data: Partial<Pessoa>) =>
    apiClient.patch<Pessoa>(`pessoas/${id}`, data),

  remove: (id: string) =>
    apiClient.delete<Pessoa>(`pessoas/${id}`),

  uploadFoto: (id: string, file: File) =>
    apiClient.upload<Pessoa>(`pessoas/atrib-foto-pessoa/${id}`, file),

  setFamilia: (idPessoa: string, idFamilia: string) =>
    apiClient.patch<Pessoa>(`pessoas/atrib-grupo-familiar/${idPessoa}/${idFamilia}`),
}
