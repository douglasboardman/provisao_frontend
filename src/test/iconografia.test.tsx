import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { HubCadastros } from '../pages/cadastros/HubCadastros'
import { CADASTROS, type Cadastro } from '../lib/cadastros'
import { Sidebar } from '../components/layout/Sidebar'
import { CabecalhoArea } from '../components/shared/Workspace'
import { AREAS_INTERFACE, type AreaInterface } from '../lib/icones'

vi.mock('../hooks/use-navegacao', () => ({
  useNavegacao: () => ({ data: { permissoes: new Proxy({}, { get: () => ['view'] }), perfis_atuacao: [] } }),
}))
vi.mock('../lib/recursos', () => ({ useRecurso: () => true }))

afterEach(cleanup)

function desenho(svg: SVGElement | null) {
  expect(svg).not.toBeNull()
  return [...svg!.children].map(child => child.outerHTML).join('')
}

describe('identidade visual das áreas', () => {
  it.each(Object.entries(AREAS_INTERFACE).filter(([key]) => key !== 'perfil'))(
    'usa o mesmo desenho na navegação e no cabeçalho de %s', (key, area) => {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      const cadastro = CADASTROS[key as Cadastro]
      const { container } = render(<QueryClientProvider client={client}><MemoryRouter>
        {cadastro ? <HubCadastros hub={cadastro.hub} /> : <Sidebar />}
        <div id="cabecalho-teste"><CabecalhoArea area={key as AreaInterface} /></div>
      </MemoryRouter></QueryClientProvider>)
      const menu = container.querySelector<SVGElement>(`nav a[href="${area.caminho}"] svg`)
      const titulo = container.querySelector<SVGElement>('#cabecalho-teste .hero-icon svg')
      expect(desenho(menu)).toBe(desenho(titulo))
      expect(menu!.getAttribute('stroke-width')).toBe(titulo!.getAttribute('stroke-width'))
    },
  )

  it('mantém o símbolo da área ao personalizar o título', () => {
    const { container, getByRole } = render(<CabecalhoArea area="receitas" title="Categorias de Receita" />)
    expect(getByRole('heading', { name: 'Categorias de Receita' })).toBeTruthy()
    expect(container.querySelector('svg')?.classList.contains('lucide-trending-up')).toBe(true)
  })
})
