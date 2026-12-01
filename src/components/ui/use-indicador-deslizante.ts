import { useLayoutEffect, type RefObject } from 'react'

/** Mede as opções reais para acomodar textos, fontes e larguras diferentes. */
export function useIndicadorDeslizante(
  lista: RefObject<HTMLDivElement | null>, ativa: string, habilitado = true, opcoes = '',
) {
  useLayoutEffect(() => {
    const elemento = lista.current
    if (!habilitado || !elemento) return
    const atualizar = () => {
      const selecionado = elemento.querySelector<HTMLElement>('[aria-selected="true"], [aria-pressed="true"]')
      if (!selecionado) return
      elemento.style.setProperty('--indicador-x', `${selecionado.offsetLeft}px`)
      elemento.style.setProperty('--indicador-largura', `${selecionado.offsetWidth}px`)
      elemento.dataset.pronto = 'true'
      const viewport = elemento.parentElement
      if (viewport && viewport.clientWidth > 0) {
        const botao = selecionado.getBoundingClientRect()
        const area = viewport.getBoundingClientRect()
        const inicio = botao.left - area.left + viewport.scrollLeft - 6
        const fim = botao.right - area.left + viewport.scrollLeft + 6
        if (inicio < viewport.scrollLeft) viewport.scrollTo?.({ left: Math.max(0, inicio) })
        else if (fim > viewport.scrollLeft + viewport.clientWidth) viewport.scrollTo?.({ left: fim - viewport.clientWidth })
      }
    }
    atualizar()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(atualizar)
    observer.observe(elemento)
    if (elemento.parentElement) observer.observe(elemento.parentElement)
    elemento.querySelectorAll('button').forEach(botao => observer.observe(botao))
    return () => observer.disconnect()
  }, [lista, ativa, habilitado, opcoes])
}
