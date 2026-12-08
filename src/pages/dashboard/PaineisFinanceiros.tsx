import { useState } from 'react'
import type { Dashboard } from '../../api/dashboard'
import { MosaicoDashboard } from './MosaicoDashboard'
import { PainelDashboard } from './PainelDashboard'
import { ICONES } from '../../lib/icones'
import { formatarDataCivil } from '../../lib/membresia-temporal'
import { mesCurto } from './mes'
import { EvolucaoFinanceira, type PeriodoFinanceiro } from './EvolucaoFinanceira'

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

function ValorFinanceiro({ tipo, periodo, valor }: { tipo: 'receitas' | 'despesas' | 'balancoMensal'; periodo: string; valor: number }) {
  const Icone = ICONES[tipo]
  const titulo = { receitas: 'Receitas', despesas: 'Despesas', balancoMensal: 'Resultado' }[tipo]
  const cor = tipo === 'balancoMensal' ? 'text-purple' : tipo === 'receitas' ? 'text-receita' : 'text-despesa'
  return <section className="surface min-w-0 space-y-3">
    <h2 className="flex items-center gap-2 text-sm font-semibold"><Icone aria-hidden="true" size={18} className={cor}/>{titulo} {periodo}</h2>
    <p className={'break-words font-heading text-2xl font-bold tabular-nums xl:text-3xl ' + cor}>{moeda.format(valor)}</p>
  </section>
}

export function PaineisFinanceiros({ dados }: { dados: Dashboard }) {
  const { fluxo, pagina, recentes, evolucao_financeira } = dados
  const [periodo, selecionarPeriodo] = useState<PeriodoFinanceiro>(6)
  const painelEvolucao = dados.modelo === 'financeiro' && evolucao_financeira && <EvolucaoFinanceira
    key="evolucao-financeira" historico={evolucao_financeira} periodo={periodo} selecionarPeriodo={selecionarPeriodo}/>
  const atual = fluxo?.[fluxo.length - 1]
  const painelRecentes = recentes && (recentes.length > 0 || dados.modelo === 'financeiro') && <PainelDashboard key="recentes" icone={ICONES.lancamentos} titulo="Últimos lançamentos">
    {recentes.length ? <ul className="divide-y">{recentes.map(l => {
      const receita = l.tipo_transacao === 'RECEITA'
      const transferencia = l.tipo_transacao === 'TRANSFERENCIA'
      return <li key={l.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3 text-sm">
        <div className="min-w-0"><p className="break-words font-medium">{l.observacao || (transferencia ? 'Transferência' : receita ? 'Receita' : 'Despesa')}</p>
          <p className="text-xs text-muted-foreground">{formatarDataCivil(l.data_transacao)}</p></div>
        <strong className={'tabular-nums ' + (transferencia ? 'text-foreground' : receita ? 'text-receita' : 'text-despesa')}>{transferencia ? '' : receita ? '+' : '−'}{moeda.format(l.valor)}</strong>
      </li>
    })}</ul> : <p className="text-sm text-muted-foreground">Nenhum lançamento registrado.</p>}
  </PainelDashboard>

  return <MosaicoDashboard pares={[
    [null, painelEvolucao],
    [pagina && <ValorFinanceiro key="receitas-pagina" tipo="receitas" periodo="(página atual)" valor={pagina.receitas}/>,
      pagina && <ValorFinanceiro key="despesas-pagina" tipo="despesas" periodo="(página atual)" valor={pagina.despesas}/>],
    [atual && <ValorFinanceiro key="receitas-mes" tipo="receitas" periodo="do mês" valor={atual.receitas}/>,
      atual && <ValorFinanceiro key="despesas-mes" tipo="despesas" periodo="do mês" valor={atual.despesas}/>],
    [atual && <ValorFinanceiro key="resultado" tipo="balancoMensal" periodo="do mês" valor={atual.receitas - atual.despesas}/>,
      fluxo && <PainelFluxoMensal key="fluxo" fluxo={fluxo} titulo="Fluxo financeiro"/>],
    [painelRecentes, null],
  ]}/>
}

export function PainelFluxoMensal({ fluxo, titulo = 'Arrecadação e gastos mensais' }: { fluxo: NonNullable<Dashboard['fluxo']>; titulo?: string }) {
  const teto = Math.max(1, ...fluxo.flatMap(m => [m.receitas, m.despesas]))
  return <PainelDashboard icone={ICONES.balancoMensal} titulo={titulo}>
    <div className="flex flex-wrap gap-x-4 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-receita"/>Receitas</span>
      <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-despesa"/>Despesas</span>
    </div>
    <ul className="divide-y">{fluxo.map(m => <li key={m.mes} className="grid grid-cols-[3.6rem_minmax(0,1fr)] items-center gap-x-3 py-2">
      <time dateTime={m.mes} className="text-xs font-medium">{mesCurto(m.mes)}</time>
      <div className="grid grid-cols-[minmax(1rem,1fr)_auto] items-center gap-x-2 gap-y-1">
        {(['receitas', 'despesas'] as const).map(tipo => <LinhaFluxo key={tipo} tipo={tipo} valor={m[tipo]} teto={teto}/>)}
      </div>
    </li>)}</ul>
  </PainelDashboard>
}

function LinhaFluxo({ tipo, valor, teto }: { tipo: 'receitas' | 'despesas'; valor: number; teto: number }) {
  return <>
    <div aria-hidden="true" className="h-1.5 rounded-full bg-muted"><div className={'h-full rounded-full ' + (tipo === 'receitas' ? 'bg-receita' : 'bg-despesa')}
      style={{ width: (valor * 100 / teto) + '%' }}/></div>
    <span className="text-right text-xs tabular-nums"><span className="sr-only">{tipo} </span>{moeda.format(valor)}</span>
  </>
}
