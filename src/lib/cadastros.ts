import type { PermissoesNavegacao } from '../api/autorizacao'
import type { AreaInterface } from './icones'
import type { Module } from './permissions'

export const HUBS = {
  cadastrosFinanceiro: {
    titulo: 'Cadastros financeiros',
    descricao: 'Classificação das entradas e saídas da igreja.',
  },
  cadastrosSecretaria: {
    titulo: 'Cadastros da Secretaria',
    descricao: 'Referências para o Rol de Membros, as fichas de pessoas e os documentos da igreja.',
  },
} as const

export type Hub = keyof typeof HUBS

export const CADASTROS = {
  receitas: {
    hub: 'cadastrosFinanceiro', modulos: ['cat-receita', 'receitas'],
    descricao: 'Categorias e tipos de receita para os lançamentos de entrada.',
  },
  despesas: {
    hub: 'cadastrosFinanceiro', modulos: ['cat-despesa', 'despesas'],
    descricao: 'Categorias e tipos de despesa para os lançamentos de saída.',
  },
  parametrosMembresia: {
    hub: 'cadastrosSecretaria', modulos: ['regras-relacao-enum'],
    descricao: 'Regras de admissão, demissão e mudança de rol dos membros.',
  },
  profissoes: {
    hub: 'cadastrosSecretaria', modulos: ['profissoes'],
    descricao: 'Lista de profissões disponíveis no cadastro de pessoas.',
  },
  campos: {
    hub: 'cadastrosSecretaria', modulos: ['campos-secretaria'],
    descricao: 'Biblioteca de campos usados nos modelos de documentos.',
  },
} satisfies Partial<Record<AreaInterface, { hub: Hub; modulos: Module[]; descricao: string }>>

export type Cadastro = keyof typeof CADASTROS
export const areasCadastro = Object.keys(CADASTROS) as Cadastro[]

export function cadastrosVisiveis(hub: Hub, permissoes: PermissoesNavegacao | undefined, secretaria: boolean) {
  return areasCadastro.filter(area => CADASTROS[area].hub === hub && (area !== 'campos' || secretaria)
    && CADASTROS[area].modulos.some(modulo => permissoes?.[modulo]?.includes('view')))
}

export const abasAnteriores = new Map<string, Cadastro>([
  ['parametros-membresia', 'parametrosMembresia'],
  ['profissoes', 'profissoes'],
  ['campos', 'campos'],
])
