import type { MembresiaDashboard } from '../../api/dashboard'
import { ICONES } from '../../lib/icones'
import { mesCurto } from './mes'
import { PainelDashboard } from './PainelDashboard'

const periodos = {
  mensal: { serie: 'evolucao', nome: 'Mensal', detalhes: 'Valores por mês' },
  semestral: { serie: 'evolucao_semestral', nome: 'Semestral', detalhes: 'Valores por semestre' },
  anual: { serie: 'evolucao_anual', nome: 'Anual', detalhes: 'Valores por ano' },
} as const

export type PeriodicidadeMembresia = keyof typeof periodos

function rotuloPeriodo(mes: string, periodicidade: PeriodicidadeMembresia) {
  const [ano, primeiroMes] = mes.split('-')
  if (periodicidade === 'anual') return ano
  if (periodicidade === 'semestral') return (primeiroMes === '01' ? '1º' : '2º') + ' sem. ' + ano
  return mesCurto(mes)
}

export function EvolucaoMembresia({ membresia, periodicidade, selecionarPeriodo }: {
  membresia: MembresiaDashboard
  periodicidade: PeriodicidadeMembresia
  selecionarPeriodo: (periodo: PeriodicidadeMembresia) => void
}) {
  const periodo = periodos[periodicidade]
  const pontos = (membresia[periodo.serie] ?? []).map(({ mes, ativos }) => ({ rotulo: rotuloPeriodo(mes, periodicidade), ativos }))
  const ultimo = pontos[pontos.length - 1]
  const maximo = Math.max(1, ...pontos.map(p => p.ativos))
  const colunas = { gridTemplateColumns: `repeat(${pontos.length}, minmax(0, 1fr))` }
  const seletor = <select aria-label="Periodicidade da evolução da membresia" value={periodicidade}
    onChange={e => selecionarPeriodo(e.target.value as PeriodicidadeMembresia)}
    className="h-9 shrink-0 rounded-lg border border-input bg-background px-2 text-sm">
    {Object.entries(periodos).map(([id, p]) => <option key={id} value={id}>{p.nome}</option>)}
  </select>

  return <PainelDashboard icone={ICONES.rolMembros} titulo="Evolução da membresia" controle={seletor}>
    {ultimo ? <>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <strong className="font-heading text-3xl tabular-nums">{ultimo.ativos}</strong>
        <span className="text-sm text-muted-foreground">{ultimo.ativos === 1 ? 'membro ativo' : 'membros ativos'} · {ultimo.rotulo}</span>
      </div>
      <div aria-hidden="true" className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1">
        <div className="flex flex-col justify-between text-right text-[11px] tabular-nums text-muted-foreground"><span>{maximo}</span><span>0</span></div>
        <div style={colunas} className="grid h-32 items-end gap-1 border-b bg-[repeating-linear-gradient(to_top,transparent_0,transparent_calc(25%-1px),var(--color-border)_25%)] sm:gap-2">
          {pontos.map(p => <div key={p.rotulo} title={p.rotulo + ' · ' + p.ativos}
            className={'mx-auto w-full max-w-10 rounded-t ' + (p === ultimo ? 'bg-purple' : 'bg-purple-light/55')}
            style={{ height: (p.ativos / maximo * 100) + '%' }}/>)}
        </div>
        {periodicidade === 'mensal'
          ? <div className="col-start-2 flex justify-between text-xs text-muted-foreground"><span>{pontos[0].rotulo}</span><span>{ultimo.rotulo}</span></div>
          : <div style={colunas} className="col-start-2 grid gap-1 text-center text-[11px] leading-tight text-muted-foreground sm:gap-2">
            {pontos.map(p => <span key={p.rotulo}>{p.rotulo}</span>)}
          </div>}
      </div>
      <details className="text-sm"><summary className="cursor-pointer font-medium text-purple">{periodo.detalhes}</summary>
        <dl className="mt-2 grid grid-cols-2 gap-x-5">{pontos.map(p => <div key={p.rotulo} className="flex flex-wrap justify-between gap-x-1 border-b py-1">
          <dt>{p.rotulo}</dt><dd className="tabular-nums">{p.ativos}</dd></div>)}</dl>
      </details>
    </> : <p className="text-sm text-muted-foreground">Sem dados para este período.</p>}
  </PainelDashboard>
}
