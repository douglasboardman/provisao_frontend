import { ICONES } from '../../lib/icones'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'

interface PageHeaderProps {
  title: string
  subtitle?: string
  totalCount?: number
  onNew?: () => void
  newButtonLabel?: string
}

export function PageHeader({ title, subtitle, totalCount, onNew, newButtonLabel = "Novo" }: PageHeaderProps) {
  return <header className="workspace-hero">
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <h1>{title}</h1>
        {totalCount !== undefined && <Badge>{totalCount} registro{totalCount !== 1 && 's'}</Badge>}
      </div>
      {subtitle && <p>{subtitle}</p>}
    </div>
    {onNew && <Button type="button" onClick={onNew}><ICONES.criar />{newButtonLabel}</Button>}
  </header>
}
