import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiRequestError } from '../../api/client'
import { secretariaApi, type VersaoInput } from '../../api/secretaria'
import type { ItemCampo, ValorCampo } from '../../api/campos'
import { formatarDataCivil } from '../../lib/membresia-temporal'

export const formatarValor = (campo?: ValorCampo) => {
  if (campo?.valor == null) return 'Em branco'
  const { tipo, valor } = campo
  const exibir = (item: ItemCampo) => tipo === 'data' && typeof item === 'string' ? formatarDataCivil(item) : String(item)
  return Array.isArray(valor) ? valor.map(exibir).join(' · ') || 'Em branco' : exibir(valor)
}

export function useFontesDocumento(versao: VersaoInput, contexto: string, identidade: string | undefined,
  documento: string | undefined, revisao: number | undefined, restrito: boolean, preparar: boolean, habilitado: boolean, incluirHtml: boolean) {
  const chave = JSON.stringify([identidade, contexto, documento, revisao, restrito, preparar, incluirHtml,
    versao.modelo_versao_id, versao.reuniao_id, versao.livro_id, versao.motivador_id])
  const fontes = usePreviaDinamica('secretaria', chave, versao, habilitado, entrada => documento
    ? secretariaApi.previaFontes(documento, entrada, revisao!, incluirHtml)
    : secretariaApi.previaPreparacao(contexto, entrada, restrito, preparar ? 'preparar' : 'criar', incluirHtml))
  return { ...fontes, confirmarAssinatura: async () => {
    if (!habilitado) return undefined
    return (fontes.conferida && fontes.previa ? fontes.previa : await fontes.consultarAgora()).assinatura
  } }
}

export function usePreviaDinamica<T, R>(area: string, escopo: string, edicao: T, habilitada: boolean, resolver: (v: T) => Promise<R>) {
  const client = useQueryClient()
  const [pedido, definirPedido] = useState({ escopo, entrada: edicao })
  useEffect(() => {
    const timer = window.setTimeout(() => definirPedido({ escopo, entrada: edicao }), 350)
    return () => window.clearTimeout(timer)
  }, [escopo, edicao])
  const mesmoEscopo = escopo === pedido.escopo
  const emDia = mesmoEscopo && pedido.entrada === edicao
  const consulta = useQuery({
    queryKey: [area, 'fontes-editor', pedido.escopo, pedido.entrada],
    queryFn: () => resolver(pedido.entrada), enabled: habilitada && mesmoEscopo,
    gcTime: 0, retry: false, networkMode: 'always', refetchOnWindowFocus: 'always',
  })
  const { refetch } = consulta
  useEffect(() => {
    if (!habilitada) return
    const conferir = () => {
      if (emDia) void refetch({ cancelRefetch: false })
      else definirPedido({ escopo, entrada: edicao })
    }
    window.addEventListener('focus', conferir)
    const sair = client.getMutationCache().subscribe(evento => {
      if (evento.type === 'updated' && evento.action.type === 'success') conferir()
    })
    return () => { window.removeEventListener('focus', conferir); sair() }
  }, [escopo, edicao, emDia, habilitada, refetch, client])
  const [ultima, guardar] = useState<{ escopo: string; previa?: R; negado?: boolean }>()
  const negacao = consulta.error instanceof ApiRequestError && [401, 403, 404].includes(consulta.error.statusCode)
  useEffect(() => {
    if (!mesmoEscopo) return
    if (negacao) guardar({ escopo, negado: true })
    else if (habilitada && consulta.isSuccess) guardar({ escopo, previa: consulta.data })
  }, [escopo, mesmoEscopo, consulta.isSuccess, consulta.data, negacao, habilitada])
  const negado = (mesmoEscopo && negacao) || (!!ultima?.negado && !(habilitada && emDia && consulta.isSuccess))
  const previa = habilitada && mesmoEscopo && !negado ? consulta.data ?? (ultima?.escopo === escopo ? ultima.previa : undefined) : undefined
  return { previa, negado, erro: habilitada && mesmoEscopo ? consulta.error : null,
    pendente: habilitada && (!emDia || consulta.isFetching),
    conferida: habilitada && emDia && consulta.isSuccess,
    consultarAgora: () => {
      definirPedido({ escopo, entrada: edicao })
      return client.fetchQuery({ queryKey: [area, 'fontes-editor', escopo, edicao], queryFn: () => resolver(edicao),
        gcTime: 0, retry: false, networkMode: 'always' })
    },
    conferir: () => { if (!emDia) definirPedido({ escopo, entrada: edicao }); else if (habilitada) void refetch() } }
}
