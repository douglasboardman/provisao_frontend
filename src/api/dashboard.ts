import { apiClient } from './client'
import type { OficialResumo } from './oficiais'
import type { MembresiaRol, MotivacaoEvento, TipoTransacao } from '../types/enums'

export const modelosDashboard = {
  padrao: 'Padrão', pastoral: 'Pastoral', financeiro: 'Financeiro', institucional: 'Institucional', diaconal: 'Diaconia',
} as const
export type ModeloDashboard = keyof typeof modelosDashboard
type PontoMembresia = { mes: string; ativos: number }
export interface MembresiaDashboard {
  composicao: Record<MembresiaRol, number>
  evolucao: PontoMembresia[]
  evolucao_semestral: PontoMembresia[]
  evolucao_anual: PontoMembresia[]
  admissoes: { id: string; nome: string; data: string; forma: MotivacaoEvento }[]
  pendentes: number
}
export interface OficialDashboard {
  id: string
  nome: string
  tipo: OficialResumo['tipo']
  vigente: boolean
  posse: string | null
  termino: string | null
}
export interface MembroDiaconia {
  id: string
  nome: string
  posse: string
  termino: string
  cargos: string[]
  revisao_pendente: boolean
}
export type FluxoMensal = { mes: string; receitas: number; despesas: number }
type IndicadoresDashboard =
  | { modelo: 'institucional'; indicadores: Record<'pessoas' | 'membros' | 'orgaos' | 'oficiais', number | null> }
  | { modelo: Exclude<ModeloDashboard, 'institucional'>; indicadores: Record<'pessoas' | 'acoes' | 'contas' | 'lancamentos', number | null> }
export type Dashboard = IndicadoresDashboard & {
  dia: string
  pagina: { receitas: number; despesas: number } | null
  mes_corrente: FluxoMensal | null
  fluxo: FluxoMensal[] | null
  evolucao_financeira?: FluxoMensal[] | null
  recentes: { id: string; observacao: string | null; tipo_transacao: TipoTransacao; data_transacao: string; valor: number }[] | null
  membresia: MembresiaDashboard | null
  oficiais: OficialDashboard[] | null
  diaconia: MembroDiaconia[] | null
  orgaos: { id: string; nome: string; sigla: string | null; integrantes: number | null }[] | null
  reunioes: { id: string; data: string; modalidade: string; orgao: { id: string; nome: string } }[] | null
  documentos: { id: string; assunto: string; numero: string | null; contexto_id: string; orgao: string; data: string; data_de_expedicao: boolean }[] | null
}
export const dashboardApi = { consultar: () => apiClient.get<Dashboard>('autorizacao/dashboard') }
