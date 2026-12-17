import { AREAS_INTERFACE, type AreaInterface } from '../../lib/icones'
import type { LucideIcon } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { Input } from '../ui/input'
import { useIndicadorDeslizante } from '../ui/use-indicador-deslizante'
import { RolagemComIndicadores } from '../ui/rolagem-com-indicadores'

export function AlternarConteudo<T extends string>({ titulo, opcoes, ativa, selecionar, variante = 'dados', className }: {
  titulo: string
  variante?: 'contexto' | 'dados'
  className?: string
  opcoes: readonly { id: T; nome: string; disabled?: boolean; icone?: LucideIcon }[]
  ativa: T
  selecionar: (id: T) => void
}) {
  const lista = useRef<HTMLDivElement>(null)
  useIndicadorDeslizante(lista, ativa, true, opcoes.map(o => o.id).join('|'))
  return <RolagemComIndicadores rotulo={`opções ${titulo}`} className={`controle-segmentado-viewport controle-segmentado-viewport--${variante} ${className ?? ''}`}>
    <div ref={lista} role="group" aria-label={titulo} className={`controle-segmentado controle-segmentado--${variante}`}>
      <span className="controle-segmentado__indicador" aria-hidden="true" />
      {opcoes.map(({ id, nome, disabled, icone: Icone }) => <button key={id} type="button" disabled={disabled}
        aria-pressed={id === ativa} onClick={() => selecionar(id)}>{Icone && <Icone aria-hidden="true" className="size-4 shrink-0" />}{nome}</button>)}
    </div>
  </RolagemComIndicadores>
}

export function DataReferencia({ id, data, mudar }: {
  id: string
  data: string
  mudar: (data: string) => void
}) {
  return <label htmlFor={id} className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1.5 text-sm font-medium">
    Data de referência
    <Input id={id} type="date" value={data} className="w-auto bg-card" onChange={e => mudar(e.target.value)} />
  </label>
}

export function CabecalhoPainel({ icone: Icone, titulo, children }: {
  icone?: LucideIcon
  titulo: string
  children?: ReactNode
}) {
  return <div className="bloco-titulo flex flex-wrap items-center justify-between gap-3">
    <h2 className="flex items-center gap-2 text-base font-medium leading-7">
      {Icone && <Icone aria-hidden="true" className="size-4 shrink-0 text-primary" />}
      {titulo}
    </h2>
    {children}
  </div>
}

export function ModificadorContexto({ icone: Icone, children }: { icone: LucideIcon; children: ReactNode }) {
  return <div className="surface flex items-center gap-3">
    <span className="rounded-xl bg-purple-muted/55 p-3 text-purple"><Icone aria-hidden="true" className="size-6" /></span>
    <div className="min-w-0 flex-1">{children}</div>
  </div>
}

/** Mantém o símbolo da área igual ao da navegação, inclusive no menu móvel. */
export function CabecalhoArea({ area, title, ...props }: {
  area: AreaInterface
  title?: string
  description?: string
  children?: ReactNode
}) {
  const referencia = AREAS_INTERFACE[area]
  return <WorkspaceHeader icon={referencia.icone} title={title ?? referencia.titulo} {...props} />
}

export function WorkspaceHeader({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon
  title: string
  description?: string
  children?: ReactNode
}) {
  return (
    <header className="workspace-hero">
      <div className="flex items-center gap-3">
        <span className="hero-icon">
          <Icon aria-hidden="true" className="size-8 min-[576px]:size-10" />
        </span>
        <div className="min-w-0">
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
      </div>
      {children}
    </header>
  )
}

export function Metric({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon
  label: string
  value: number | string
}) {
  return (
    <div className="metric">
      <Icon aria-hidden="true" />
      <div>
        <strong>{value}</strong>
        <span>{label}</span>
      </div>
    </div>
  )
}

export function dataCivil(valor?: string | null) {
  return valor ? valor.slice(0, 10).split('-').reverse().join('/') : '—'
}
