import { PainelLocal, SecaoPainel } from '../../components/shared/Painel'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { gestaoOrgaosApi } from '../../api/orgaos'
import { ApiRequestError } from '../../api/client'
import { Button } from '../../components/ui/button'
import { Label } from '../../components/ui/label'
import { SeletorPesquisavel } from '../../components/shared/SeletorPesquisavel'
import { useIdempotencia } from './useIdempotencia'

export function ConfiguracaoFuso({ identidade }: { identidade: string }) {
  const [aberto, setAberto] = useState(false)
  const [escolha, setEscolha] = useState<string | null>(null)
  const queryClient = useQueryClient(), chave = useIdempotencia()
  const atual = useQuery({ queryKey: ['orgaos', identidade, 'fuso'], queryFn: gestaoOrgaosApi.fuso, enabled: aberto, staleTime: 0, gcTime: 0 })
  const registrado = atual.data?.configuracao?.fuso_iana ?? ''
  const fuso = escolha ?? registrado
  const disponiveis = new Set(atual.data?.fusos_disponiveis ?? [])
  if (registrado) disponiveis.add(registrado)
  const opcoes = [...disponiveis].map(id => ({ id, nome: id, termosBusca: id.replace(/[/_]/g, ' ') }))
  const salvar = useMutation({
    mutationFn: (fuso_iana: string) => gestaoOrgaosApi.registrarFuso({ fuso_iana, idempotencia: chave.obter(fuso_iana) }),
    onSuccess: async () => {
      chave.limpar()
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['orgaos', identidade, 'fuso'] }),
        queryClient.invalidateQueries({ queryKey: ['orgaos', identidade, 'relogio'] }),
        queryClient.invalidateQueries({ queryKey: ['secretaria', identidade, 'contextos'] }),
      ])
    },
  })
  const podeSalvar = !!fuso && fuso !== registrado && !salvar.isPending && atual.isSuccess
  return <PainelLocal><section className="space-y-3">
    <Button type="button" variant="outline" onClick={() => { setAberto(true); setEscolha(null); salvar.reset() }}>Configurar fuso da igreja</Button>
    {aberto && <SecaoPainel titulo="Fuso horário da igreja" voltar={() => setAberto(false)} ocupado={salvar.isPending}>
      <form className="max-w-2xl space-y-3" onSubmit={e => { e.preventDefault(); if (podeSalvar) salvar.mutate(fuso) }}>
        <div className="space-y-1">
          <Label htmlFor="fuso-iana">Fuso horário</Label>
          <SeletorPesquisavel id="fuso-iana" value={fuso} opcoes={opcoes} placeholder="Buscar por cidade ou fuso IANA"
            disabled={salvar.isPending || !atual.isSuccess} required onChange={id => { setEscolha(id); salvar.reset() }}/>
        </div>
        {atual.isPending && <p role="status">Consultando fusos…</p>}
        {atual.isError && <p role="alert">Não foi possível consultar o fuso.</p>}
        {salvar.isError && <p role="alert">{salvar.error instanceof ApiRequestError ? salvar.error.messages.join(' ') : 'Não foi possível registrar o fuso.'}</p>}
        {salvar.isSuccess && <p role="status">Fuso registrado.</p>}
        <Button type="submit" disabled={!podeSalvar}>Salvar fuso</Button>
      </form>
    </SecaoPainel>}
  </section></PainelLocal>
}
