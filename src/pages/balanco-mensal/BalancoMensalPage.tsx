
import { CabecalhoPainel, Metric, ModificadorContexto, CabecalhoArea } from "../../components/shared/Workspace"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { TrendingUp, TrendingDown, Scale, CalendarDays, ArrowRightLeft } from "lucide-react"
import { Button } from "../../components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select"
import { lancamentosApi } from "../../api/lancamentos"
import { TipoTransacao } from "../../types/enums"
import { formatarDataCivil } from "../../lib/membresia-temporal"

const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
]

function currentYear() { return new Date().getFullYear() }
function currentMonth() { return new Date().getMonth() }

export function BalancoMensalPage() {
  const [mes, setMes] = useState(currentMonth())
  const [ano, setAno] = useState(currentYear())

  const { data: balanco, isLoading } = useQuery({
    queryKey: ["lancamentos", "balanco", ano, mes],
    queryFn: () => lancamentosApi.balanco(mes + 1, ano),
  })

  const fmt = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
  const years = Array.from({ length: 5 }, (_, i) => currentYear() - i)

  const totalReceitas = balanco?.total_receitas ?? 0
  const totalDespesas = balanco?.total_despesas ?? 0
  const saldo = balanco?.saldo ?? 0
  const lancamentos = balanco?.lancamentos ?? []
  const saldos = balanco?.saldos_contas ?? []

  return (
    <div className="workspace">
      <CabecalhoArea area="balancoMensal" title="Balanço Mensal" description="Resumo financeiro por mês" />

      <div className="metric-grid md:grid-cols-3 xl:grid-cols-3">
        <Metric icon={TrendingUp} label="Total Receitas" value={balanco ? fmt(totalReceitas) : "—"} />
        <Metric icon={TrendingDown} label="Total Despesas" value={balanco ? fmt(totalDespesas) : "—"} />
        <Metric icon={Scale} label="Saldo" value={balanco ? fmt(saldo) : "—"} />
      </div>

      <ModificadorContexto icone={CalendarDays}><div className="flex flex-wrap items-end gap-3">
        <Select value={String(mes)} onValueChange={(v) => setMes(Number(v))}>
          <SelectTrigger aria-label="Mês de referência" className="w-[180px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            {MESES.map((m, i) => <SelectItem key={i} value={String(i)}>{m}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={String(ano)} onValueChange={(v) => setAno(Number(v))}>
          <SelectTrigger aria-label="Ano de referência" className="w-[120px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            {years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => { setMes(currentMonth()); setAno(currentYear()) }}>
          Mês Atual
        </Button>
      </div></ModificadorContexto>

      {isLoading ? (
        <div className="py-16 text-center text-muted-foreground">Carregando...</div>
      ) : (
        <>
          {saldos.length > 0 && (
            <section className="surface space-y-3" aria-label="Saldos por conta">
              <CabecalhoPainel icone={Scale} titulo="Saldos por conta" />
              <div className="overflow-x-auto">
                <table className="w-full min-w-[580px] text-sm">
                  <thead><tr className="border-b text-muted-foreground">
                    <th scope="col" className="p-2 text-left">Conta</th>
                    <th scope="col" className="p-2 text-right">Saldo anterior</th>
                    <th scope="col" className="p-2 text-right">Transferências recebidas</th>
                    <th scope="col" className="p-2 text-right">Transferências enviadas</th>
                    <th scope="col" className="p-2 text-right">Saldo final</th>
                  </tr></thead>
                  <tbody>
                    {saldos.map(c => <tr key={c.id} className="border-b last:border-0">
                      <th scope="row" className="p-2 text-left font-medium">{c.descricao}</th>
                      <td className="whitespace-nowrap p-2 text-right tabular-nums">{fmt(c.saldo_anterior)}</td>
                      <td className="whitespace-nowrap p-2 text-right tabular-nums">{fmt(c.transferencias_recebidas)}</td>
                      <td className="whitespace-nowrap p-2 text-right tabular-nums">{fmt(c.transferencias_enviadas)}</td>
                      <td className="whitespace-nowrap p-2 text-right font-medium tabular-nums">{fmt(c.saldo_final)}</td>
                    </tr>)}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {lancamentos.length > 0 && (
            <div className="surface space-y-4">
              <CabecalhoPainel icone={ArrowRightLeft} titulo={`Lançamentos de ${MESES[mes]} ${ano}`} />
              <div className="space-y-2">
                {lancamentos.map((l) => {
                  const receita = l.tipo_transacao === TipoTransacao.RECEITA
                  const transferencia = l.tipo_transacao === TipoTransacao.TRANSFERENCIA
                  const descricao = transferencia ? "Transferência" : receita ? l.receitas?.nome ?? "Receita" : l.despesas?.nome ?? "Despesa"
                  const cor = transferencia ? "text-foreground" : receita ? "text-receita" : "text-despesa"
                  return (
                    <div key={l.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                      <div className="flex items-center gap-3">
                        {transferencia
                          ? <ArrowRightLeft size={15} className="shrink-0" aria-hidden="true" />
                          : <div className={`w-2 h-2 rounded-full shrink-0 ${receita ? "bg-receita" : "bg-despesa"}`} />}
                        <div>
                          <p className="text-sm font-medium">{descricao}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatarDataCivil(l.data_transacao)}
                            {transferencia && ` · ${l.contas?.descricao ?? "—"} → ${l.conta_destino?.descricao ?? "—"}`}
                            {l.observacao && ` · ${l.observacao}`}
                          </p>
                        </div>
                      </div>
                      <span className={`shrink-0 font-mono font-medium ${cor}`}>
                        {transferencia ? "" : receita ? "+" : "−"}{fmt(Number(l.valor))}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {lancamentos.length === 0 && !isLoading && (
            <div className="py-16 text-center text-muted-foreground">
              Nenhum lançamento encontrado em {MESES[mes]} {ano}
            </div>
          )}
        </>
      )}
    </div>
  )
}
