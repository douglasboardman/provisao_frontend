import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CabecalhoArea } from '../../components/shared/Workspace'
import { ErrorState } from '../../components/shared/ErrorState'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { ICONES } from '../../lib/icones'
import { dataCivilLocal } from '../../lib/membresia-temporal'
import { useAuthStore } from '../../stores/auth'
import { relatoriosFinanceirosApi } from '../../api/relatorios-financeiros'
import { FolhaFinanceira, modelos, meses, type Modelo } from './FolhaFinanceira'
import './relatorios.css'

export default function RelatoriosFinanceiros() {
  const identidade = useAuthStore(s => [s.user?.igreja_id, s.user?.sub].join('/'))
  return <Pagina key={identidade} identidade={identidade} />
}

function Pagina({ identidade }: { identidade: string }) {
  const hoje = dataCivilLocal(new Date())
  const [modelo, selecionar] = useState<Modelo>('anual')
  const [detalhado, setDetalhado] = useState(false)
  const [anoAnual, setAnoAnual] = useState('')
  const [anoMensal, setAnoMensal] = useState(hoje.slice(0, 4))
  const [mes, setMes] = useState(hoje.slice(5, 7))
  const [inicio, setInicio] = useState(hoje.slice(0, 7) + '-01')
  const [fim, setFim] = useState(hoje)
  const [periodo, emitir] = useState<{ inicio: string; fim: string }>()
  const anos = useQuery({ queryKey: ['anos-relatorios-financeiros', identidade], queryFn: relatoriosFinanceirosApi.anos, enabled: modelo === 'anual' })
  const ano = anoAnual || String(anos.data?.[0] ?? '')
  const previa = useQuery({
    queryKey: ['relatorio-financeiro', identidade, periodo],
    queryFn: () => relatoriosFinanceirosApi.consultar(periodo!.inicio, periodo!.fim),
    enabled: !!periodo, refetchOnWindowFocus: false,
  })

  function gerar(evento: FormEvent) {
    evento.preventDefault()
    let intervalo = { inicio, fim }
    if (modelo === 'anual') intervalo = { inicio: ano + '-01-01', fim: ano + '-12-31' }
    if (modelo === 'mensal') {
      const ultimoDia = new Date(anoMensal + '-' + mes + '-01T00:00:00Z')
      ultimoDia.setUTCMonth(ultimoDia.getUTCMonth() + 1, 0)
      intervalo = { inicio: anoMensal + '-' + mes + '-01', fim: ultimoDia.toISOString().slice(0, 10) }
    }
    if (intervalo.inicio === periodo?.inicio && intervalo.fim === periodo.fim) void previa.refetch()
    else emitir(intervalo)
  }

  const anualIndisponivel = modelo === 'anual' && (!ano || anos.isError || anos.isPending)
  return <div className="workspace">
    <CabecalhoArea area="relatoriosFinanceiros" title="Relatórios financeiros" description="Consulte e imprima os demonstrativos da tesouraria." />
    <form className="surface space-y-5" onSubmit={gerar} onChange={() => emitir(undefined)}>
      <fieldset><legend className="mb-3 font-heading text-lg font-semibold">Modelo de relatório</legend>
        <div className="grid gap-3 lg:grid-cols-3">{(Object.keys(modelos) as Modelo[]).map(id =>
          <label key={id} className="flex cursor-pointer items-start gap-3 rounded-xl border p-4 has-[:checked]:border-purple has-[:checked]:bg-purple-muted/25">
            <input type="radio" name="modelo" className="mt-1 accent-purple" checked={modelo === id} onChange={() => selecionar(id)} />
            <span><strong className="block text-sm">{modelos[id].titulo}</strong><span className="text-sm text-muted-foreground">{modelos[id].descricao}</span></span>
          </label>)}</div>
      </fieldset>
      <div className="grid min-w-0 gap-3 sm:flex sm:flex-wrap sm:items-end">
        {modelo === 'anual' && <label className="rf-campo">Ano<select value={ano} disabled={!anos.data?.length} onChange={e => setAnoAnual(e.target.value)}>
          {!anos.data?.length && <option value="">—</option>}{anos.data?.map(a => <option key={a}>{a}</option>)}</select></label>}
        {modelo === 'mensal' && <>
          <label className="rf-campo">Ano<Input type="number" required min="1000" max="9999" value={anoMensal} onChange={e => setAnoMensal(e.target.value)} /></label>
          <label className="rf-campo">Mês<select value={mes} onChange={e => setMes(e.target.value)}>
            {meses.map((m, i) => <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>)}</select></label>
        </>}
        {modelo === 'periodo' && <>
          <label className="rf-campo">Data inicial<Input type="date" required max={fim || undefined} value={inicio} onChange={e => setInicio(e.target.value)} /></label>
          <label className="rf-campo">Data final<Input type="date" required min={inicio || undefined} value={fim} onChange={e => setFim(e.target.value)} /></label>
        </>}
        <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="size-4 accent-purple" checked={detalhado} onChange={e => setDetalhado(e.target.checked)} />
          Detalhado
        </label>
        <Button disabled={anualIndisponivel || (modelo === 'periodo' && (!inicio || !fim || inicio > fim)) || (!!periodo && previa.isFetching)}>Gerar prévia</Button>
        {periodo && previa.data && !previa.isError && !previa.isFetching && <Button variant="outline" type="button" onClick={() => window.print()}><ICONES.imprimir size={16} />Imprimir / salvar PDF</Button>}
      </div>
      {modelo === 'anual' && anos.isSuccess && !anos.data.length && <p>Nenhum ano com lançamentos cadastrados.</p>}
      {modelo === 'anual' && anos.isError && <ErrorState error={anos.error} onRetry={() => anos.refetch()} />}
    </form>
    {periodo && previa.isFetching && <p role="status">Gerando relatório…</p>}
    {periodo && previa.isError && <ErrorState error={previa.error} onRetry={() => previa.refetch()} />}
    {periodo && previa.data && !previa.isError && <FolhaFinanceira modelo={modelo} dados={previa.data} detalhado={detalhado} />}
  </div>
}
