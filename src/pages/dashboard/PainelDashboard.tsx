import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { CabecalhoPainel } from '../../components/shared/Workspace'
import { RolagemComIndicadores } from '../../components/ui/rolagem-com-indicadores'

export function PainelDashboard({ titulo, icone, controle, empilharControleNoCelular = false, children }: {
  titulo: string
  icone: LucideIcon
  controle?: ReactNode
  empilharControleNoCelular?: boolean
  children: ReactNode
}) {
  return <section className="surface space-y-3">
    <div className={'bloco-topo flex flex-wrap items-center justify-between gap-3' + (empilharControleNoCelular ? ' max-sm:flex-col' : '')}>
      <CabecalhoPainel titulo={titulo} icone={icone}/>
      {controle}
    </div>
    <RolagemComIndicadores eixo="vertical" rotulo={titulo} className="painel-rolagem">
      <div className="space-y-4">{children}</div>
    </RolagemComIndicadores>
  </section>
}
