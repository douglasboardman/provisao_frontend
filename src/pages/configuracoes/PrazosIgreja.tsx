import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { gestaoOrgaosApi, prazosTransicao, type CalendarioIgreja, type PrazoTransicao } from '../../api/orgaos'
import { ApiRequestError } from '../../api/client'
import { CabecalhoPainel } from '../../components/shared/Workspace'
import { Button } from '../../components/ui/button'
import { Label } from '../../components/ui/label'
import { SeletorPesquisavel } from '../../components/shared/SeletorPesquisavel'
import { ICONES } from '../../lib/icones'
import { useAuthStore } from '../../stores/auth'
import { useIdempotencia } from '../orgaos/useIdempotencia'

export function PrazosIgreja() {
  const identidade = useAuthStore(s => `${s.user?.igreja_id}:${s.user?.sub}`)
  const [escolha, setEscolha] = useState<string | null>(null)
  const [prazo, setPrazo] = useState<PrazoTransicao | null>(null)
  const queryClient = useQueryClient(), chave = useIdempotencia()
  const atual = useQuery({ queryKey: ['orgaos', identidade, 'fuso'], queryFn: gestaoOrgaosApi.fuso, staleTime: 0, gcTime: 0 })
  const registrado = atual.data?.configuracao?.fuso_iana ?? 'UTC'
  const prazoAtual = atual.data?.dias_transicao_mandato ?? 60
  const fuso = escolha ?? registrado
  const dias = prazo ?? prazoAtual
  const disponiveis = new Set(atual.data?.fusos_disponiveis ?? [])
  disponiveis.add(registrado)
  const opcoes = [...disponiveis].map(id => ({ id, nome: id, termosBusca: id.replace(/[/_]/g, ' ') }))
  const salvar = useMutation({
    mutationFn: (dados: CalendarioIgreja) => gestaoOrgaosApi.registrarFuso({ ...dados, idempotencia: chave.obter(dados) }),
    onSuccess: async () => {
      chave.limpar()
      await Promise.all(['orgaos', 'secretaria', 'navegacao', 'dashboard', 'autorizacao'].map(chave =>
        queryClient.invalidateQueries({ queryKey: [chave] })))
      setPrazo(null)
      setEscolha(null)
    },
  })
  const podeSalvar = !!fuso && (fuso !== registrado || dias !== prazoAtual) && !salvar.isPending && atual.isSuccess
  return <section className="surface space-y-5">
    <CabecalhoPainel icone={ICONES.mandatos} titulo="Prazos e fuso horário" />
    {atual.isPending && <p role="status">Consultando configurações…</p>}
    {atual.isError && <p role="alert">Não foi possível consultar as configurações. <button type="button" className="underline" onClick={() => void atual.refetch()}>Tentar novamente</button></p>}
    {atual.isSuccess && <form className="space-y-5" onSubmit={e => {
      e.preventDefault()
      if (podeSalvar) salvar.mutate({ fuso_iana: fuso, dias_transicao_mandato: dias })
    }}>
      <fieldset disabled={salvar.isPending} className="min-w-0 max-w-3xl space-y-3">
        <legend className="font-medium">Período de transição dos mandatos</legend>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Após o vencimento do mandato, o titular mantém as permissões pelo prazo escolhido ou até a posse do sucessor ou a recondução. A mudança também vale para mandatos já vencidos.
        </p>
        <div className="grid max-w-xl grid-cols-2 gap-2 sm:grid-cols-4">
          {prazosTransicao.map(valor => <label key={valor} className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-2 py-3 text-sm font-medium has-checked:border-primary has-checked:bg-accent has-checked:text-primary">
            <input type="radio" className="accent-primary" name="prazo" value={valor} checked={dias === valor}
              onChange={() => { setPrazo(valor); salvar.reset() }} />
            {valor} dias
          </label>)}
        </div>
        <p className="text-sm text-muted-foreground">O aviso no login aparece nos últimos <strong>{dias === 30 ? 15 : 30} dias</strong> da transição.</p>
      </fieldset>
      <div className="space-y-2 border-t pt-5">
        <Label htmlFor="fuso-iana">Fuso horário da igreja</Label>
        <p className="text-sm text-muted-foreground">O sistema usa a data local da igreja para contar os prazos e registrar os atos.</p>
        <div className="max-w-xl">
          <SeletorPesquisavel id="fuso-iana" value={fuso} opcoes={opcoes} placeholder="Buscar por cidade ou fuso IANA"
            disabled={salvar.isPending} required onChange={id => { setEscolha(id); salvar.reset() }} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t pt-5">
        <Button type="submit" disabled={!podeSalvar}><ICONES.salvar aria-hidden />{salvar.isPending ? 'Salvando…' : 'Salvar alterações'}</Button>
        {salvar.isError && <p className="text-sm text-destructive" role="alert">{salvar.error instanceof ApiRequestError ? salvar.error.messages.join(' ') : 'Não foi possível salvar as alterações.'}</p>}
        {salvar.isSuccess && <p className="text-sm" role="status">Configurações salvas.</p>}
      </div>
    </form>}
  </section>
}
