import type { FluxoMensal } from '../../api/dashboard'
import { ICONES } from '../../lib/icones'
import { mesCurto } from './mes'
import { PainelDashboard } from './PainelDashboard'

const periodos = [3, 6, 12] as const
export type PeriodoFinanceiro = (typeof periodos)[number]
const series = [
  { tipo: 'receitas', rotulo: 'Receitas', cor: 'text-receita', tracejado: undefined },
  { tipo: 'despesas', rotulo: 'Despesas', cor: 'text-despesa', tracejado: '5 4' },
] as const
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const moedaCompacta = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 2 })
const divisoes = 4
const largura = 600
const altura = 160
const margem = 4

function escalaDosValores(pontos: FluxoMensal[]) {
  const maior = Math.max(1, ...pontos.flatMap(p => [p.receitas, p.despesas]))
  const base = 10 ** Math.floor(Math.log10(maior / divisoes))
  const passo = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(m => m * base >= maior / divisoes) ?? 10
  return Array.from({ length: divisoes + 1 }, (_, i) => (divisoes - i) * passo * base)
}

function GraficoMensal({ pontos }: { pontos: FluxoMensal[] }) {
  const escala = escalaDosValores(pontos)
  const larguraMes = largura / pontos.length
  const posicaoX = (i: number) => (i + .5) * larguraMes
  const posicaoY = (valor: number) => altura - margem - (altura - margem * 2) * valor / escala[0]
  const gradeMeses = { gridTemplateColumns: `repeat(${pontos.length}, minmax(0, 1fr))` }

  return <div aria-hidden="true" className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 sm:gap-x-3">
    <div className="flex flex-col justify-between py-0.5 text-right text-[10px] leading-none text-muted-foreground tabular-nums">
      {escala.map(v => <span key={v}>{moedaCompacta.format(v)}</span>)}
    </div>
    <svg viewBox={`0 0 ${largura} ${altura}`} preserveAspectRatio="none" className="block h-40 w-full overflow-visible">
      {escala.map(v => <line key={v} x1="0" x2={largura} y1={posicaoY(v)} y2={posicaoY(v)}
        className="stroke-border" vectorEffect="non-scaling-stroke"/>)}
      {series.map(({ tipo, cor, tracejado }) => <g key={tipo} className={cor}>
        <polyline points={pontos.map((p, i) => `${posicaoX(i)},${posicaoY(p[tipo])}`).join(' ')}
          fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"
          strokeDasharray={tracejado} vectorEffect="non-scaling-stroke"/>
        {pontos.map((p, i) => <circle key={p.mes} cx={posicaoX(i)} cy={posicaoY(p[tipo])} r="3"
          fill="currentColor" stroke="var(--color-card)" strokeWidth="1" vectorEffect="non-scaling-stroke"/>)}
      </g>)}
      {pontos.map((p, i) => <rect key={p.mes} x={larguraMes * i} y="0" width={larguraMes} height={altura} fill="transparent">
        <title>{`${mesCurto(p.mes)} · Receitas ${moeda.format(p.receitas)} · Despesas ${moeda.format(p.despesas)}`}</title>
      </rect>)}
    </svg>
    <div style={gradeMeses} className="col-start-2 grid text-center text-[10px] leading-tight whitespace-nowrap text-muted-foreground">
      {pontos.map((p, i) => {
        const principal = pontos.length <= 3 || i === 0 || i === pontos.length - 1 || i === Math.floor(pontos.length / 2)
        const intercalado = pontos.length <= 6 || (i % 2 === 0 && i < pontos.length - 2)
        const alinhamento = i === 0 ? 'justify-start' : i === pontos.length - 1 ? 'justify-end' : 'justify-center'
        return <span key={p.mes} className={'flex ' + alinhamento}>{(principal || intercalado) &&
          <span className={principal ? undefined : 'hidden min-[420px]:inline'}>{mesCurto(p.mes)}</span>}</span>
      })}
    </div>
  </div>
}

export function EvolucaoFinanceira({ historico, periodo, selecionarPeriodo }: {
  historico: FluxoMensal[]
  periodo: PeriodoFinanceiro
  selecionarPeriodo: (periodo: PeriodoFinanceiro) => void
}) {
  const pontos = historico.slice(-periodo)
  const seletor = <select aria-label="Período da evolução financeira" value={periodo}
    onChange={e => selecionarPeriodo(Number(e.target.value) as PeriodoFinanceiro)}
    className="h-9 shrink-0 rounded-lg border border-input bg-background px-2 text-sm">
    {periodos.map(meses => <option key={meses} value={meses}>Últimos {meses} meses</option>)}
  </select>

  return <PainelDashboard titulo="Evolução financeira mensal" icone={ICONES.balancoMensal} controle={seletor} empilharControleNoCelular>
    {pontos.length ? <>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {series.map(({ tipo, rotulo, cor, tracejado }) => <span key={tipo} className="flex items-center gap-1.5">
          <i aria-hidden="true" className={`w-4 border-t-2 border-current ${cor} ${tracejado ? 'border-dashed' : ''}`}/>{rotulo}
        </span>)}
      </div>
      <GraficoMensal pontos={pontos}/>
      <details className="text-sm">
        <summary className="cursor-pointer font-medium text-purple">Valores por mês</summary>
        <table className="mt-2 w-full text-xs tabular-nums">
          <thead><tr className="border-b text-muted-foreground">
            <th scope="col" className="py-1 text-left font-medium">Mês</th>
            <th scope="col" className="py-1 text-right font-medium">Receitas</th>
            <th scope="col" className="py-1 text-right font-medium">Despesas</th>
          </tr></thead>
          <tbody className="divide-y">{pontos.map(p => <tr key={p.mes}>
            <th scope="row" className="py-1.5 text-left font-medium"><time dateTime={p.mes}>{mesCurto(p.mes)}</time></th>
            <td className="py-1.5 text-right">{moeda.format(p.receitas)}</td>
            <td className="py-1.5 text-right">{moeda.format(p.despesas)}</td>
          </tr>)}</tbody>
        </table>
      </details>
    </> : <p className="text-sm text-muted-foreground">Sem dados para este período.</p>}
  </PainelDashboard>
}
