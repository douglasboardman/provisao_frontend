import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react'
import { cn } from '../../lib/utils'
import './rolagem-com-indicadores.css'

/** Mantém a rolagem nativa e sinaliza apenas as bordas com conteúdo oculto. */
export function RolagemComIndicadores({ children, eixo = 'horizontal', rotulo, className, viewportClassName }: {
  children: ReactNode
  eixo?: 'horizontal' | 'vertical'
  rotulo: string
  className?: string
  viewportClassName?: string
}) {
  const id = useId()
  const viewport = useRef<HTMLDivElement>(null)
  const [bordas, definirBordas] = useState({ inicio: false, fim: false })
  const vertical = eixo === 'vertical'

  useLayoutEffect(() => {
    const area = viewport.current
    if (!area) return
    const atualizar = () => {
      const posicao = vertical ? area.scrollTop : area.scrollLeft
      const limite = vertical ? area.scrollHeight - area.clientHeight : area.scrollWidth - area.clientWidth
      const inicio = posicao > 1
      const fim = limite - posicao > 1
      definirBordas(anterior => anterior.inicio === inicio && anterior.fim === fim ? anterior : { inicio, fim })
    }
    atualizar()
    area.addEventListener('scroll', atualizar, { passive: true })
    window.addEventListener('resize', atualizar)
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(atualizar)
    observer?.observe(area)
    if (area.firstElementChild) observer?.observe(area.firstElementChild)
    return () => {
      area.removeEventListener('scroll', atualizar)
      window.removeEventListener('resize', atualizar)
      observer?.disconnect()
    }
  }, [vertical, children])

  function rolar(sentido: number) {
    const area = viewport.current
    if (!area) return
    const tamanho = vertical ? area.clientHeight : area.clientWidth
    const posicao = vertical ? area.scrollTop : area.scrollLeft
    const movimentoReduzido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    area.scrollTo({
      [vertical ? 'top' : 'left']: posicao + sentido * tamanho * .8,
      behavior: movimentoReduzido ? 'auto' : 'smooth',
    })
  }

  const IconeInicio = vertical ? ChevronUp : ChevronLeft
  const IconeFim = vertical ? ChevronDown : ChevronRight
  return <div className={cn('rolagem-indicada', `rolagem-indicada--${eixo}`, className)}>
    <div id={id} ref={viewport} className={cn('rolagem-indicada__viewport', viewportClassName)}>{children}</div>
    <div className="rolagem-indicada__borda rolagem-indicada__borda--inicio" hidden={!bordas.inicio}>
      <button type="button" aria-controls={id} aria-label={`Rolar ${rotulo} para ${vertical ? 'cima' : 'a esquerda'}`}
        onClick={() => rolar(-1)}><IconeInicio aria-hidden="true" /></button>
    </div>
    <div className="rolagem-indicada__borda rolagem-indicada__borda--fim" hidden={!bordas.fim}>
      <button type="button" aria-controls={id} aria-label={`Rolar ${rotulo} para ${vertical ? 'baixo' : 'a direita'}`}
        onClick={() => rolar(1)}><IconeFim aria-hidden="true" /></button>
    </div>
  </div>
}
