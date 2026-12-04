import { Portal as TooltipPortal } from '@radix-ui/react-tooltip'
import type { ReactElement } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '../../../components/ui/tooltip'

export function DicaFerramenta({ rotulo, desabilitado, children }: {
  rotulo: string; desabilitado?: boolean; children: ReactElement
}) {
  return <Tooltip>
    <TooltipTrigger asChild>
      {desabilitado ? <span className="pagina-ferramenta-inativa">{children}</span> : children}
    </TooltipTrigger>
    <TooltipPortal><TooltipContent side="bottom" sideOffset={6}>{rotulo}</TooltipContent></TooltipPortal>
  </Tooltip>
}
