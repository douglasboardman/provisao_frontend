import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { RolagemComIndicadores } from '../components/ui/rolagem-com-indicadores'

let largura: number, conteudo: number
let notificarResize: () => void
const originalScrollTo = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollTo')

beforeEach(() => {
  largura = 200
  conteudo = 600
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(200)
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(() => conteudo)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => largura)
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(() => conteudo)
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { notificarResize = callback }
    observe() {}
    disconnect() {}
  })
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', { configurable: true, value: vi.fn(function (this: HTMLElement, opcoes: ScrollToOptions) {
    this.scrollLeft = Math.min(conteudo - 200, Math.max(0, opcoes.left ?? this.scrollLeft))
    this.scrollTop = Math.min(conteudo - largura, Math.max(0, opcoes.top ?? this.scrollTop))
    fireEvent.scroll(this)
  }) })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  if (originalScrollTo) Object.defineProperty(HTMLElement.prototype, 'scrollTo', originalScrollTo)
  else delete (HTMLElement.prototype as { scrollTo?: unknown }).scrollTo
})

it('mostra apenas a direção com conteúdo oculto no início, no meio e no fim', () => {
  render(<RolagemComIndicadores rotulo="abas"><div>Opções</div></RolagemComIndicadores>)
  expect(screen.queryByRole('button', { name: 'Rolar abas para a esquerda' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Rolar abas para a direita' }))
  expect(screen.getByRole('button', { name: 'Rolar abas para a esquerda' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Rolar abas para a direita' }))
  fireEvent.click(screen.getByRole('button', { name: 'Rolar abas para a direita' }))
  expect(screen.queryByRole('button', { name: 'Rolar abas para a direita' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Rolar abas para a esquerda' }))
  expect(screen.getByRole('button', { name: 'Rolar abas para a direita' })).toBeTruthy()
})

it('acompanha a rolagem nativa da sidebar nos dois sentidos', () => {
  const { container } = render(<RolagemComIndicadores eixo="vertical" rotulo="menu"><nav>Links</nav></RolagemComIndicadores>)
  const area = container.querySelector<HTMLElement>('.rolagem-indicada__viewport')!
  expect(screen.queryByRole('button', { name: 'Rolar menu para cima' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Rolar menu para baixo' }))
  expect(area.scrollTop).toBe(160)
  area.scrollTop = 400
  fireEvent.scroll(area)
  expect(screen.queryByRole('button', { name: 'Rolar menu para baixo' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Rolar menu para cima' })).toBeTruthy()
})

it('retira os indicadores quando todo o conteúdo cabe após redimensionamento', () => {
  render(<RolagemComIndicadores rotulo="abas"><div>Opções</div></RolagemComIndicadores>)
  expect(screen.getAllByRole('button')).toHaveLength(1)
  conteudo = 200
  act(() => notificarResize())
  expect(screen.queryByRole('button')).toBeNull()
  conteudo = 600
  act(() => notificarResize())
  expect(screen.getByRole('button', { name: 'Rolar abas para a direita' })).toBeTruthy()
})

it('reavalia o conteúdo quando as opções permitidas mudam', () => {
  conteudo = 200
  const { rerender } = render(<RolagemComIndicadores rotulo="abas"><div>Uma opção</div></RolagemComIndicadores>)
  expect(screen.queryByRole('button')).toBeNull()
  conteudo = 600
  rerender(<RolagemComIndicadores rotulo="abas"><div>Mais opções</div></RolagemComIndicadores>)
  expect(screen.getByRole('button', { name: 'Rolar abas para a direita' })).toBeTruthy()
})

it('respeita a preferência por movimento reduzido', () => {
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })))
  render(<RolagemComIndicadores rotulo="abas"><div>Opções</div></RolagemComIndicadores>)
  fireEvent.click(screen.getByRole('button', { name: 'Rolar abas para a direita' }))
  expect(HTMLElement.prototype.scrollTo).toHaveBeenCalledWith({ left: 160, behavior: 'auto' })
})
