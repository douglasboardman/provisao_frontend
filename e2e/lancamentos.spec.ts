import { expect, test } from '@playwright/test'

test('o paginador da tabela percorre todos os lançamentos filtrados', async ({ page }) => {
  const headers = {
    'Access-Control-Allow-Origin': 'http://127.0.0.1:4179',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'content-type,x-provisao-request',
  }
  const lancamentos = Array.from({ length: 53 }, (_, indice) => ({
    id: String(indice + 1),
    data_transacao: indice < 32 ? '2026-12-02' : '2026-11-30',
    tipo_transacao: 'RECEITA',
    valor: 100,
    contas: { descricao: `Conta ${indice + 1}` },
  }))
  await page.route('http://localhost:3000/**', route => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    if (request.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    const responder = (json: unknown) => route.fulfill({ headers, json })
    if (pathname === '/auth/profile') {
      return responder({ sub: 'u', igreja_id: 'i', perfil: 'ADMINISTRADOR', username: 'Pessoa Teste' })
    }
    if (pathname === '/autorizacao/navegacao') return responder({ permissoes: { lancamentos: ['view'] } })
    if (pathname === '/lancamentos/filtros') {
      return responder({ contas: [], pessoas: [], categorias_receita: [], categorias_despesa: [] })
    }
    if (pathname === '/lancamentos') {
      const pagina = Number(searchParams.get('page') ?? 1)
      const tamanho = Number(searchParams.get('per_page') ?? 20)
      const dataInicial = searchParams.get('de')
      const filtrados = dataInicial ? lancamentos.filter(item => item.data_transacao >= dataInicial) : lancamentos
      const inicio = (pagina - 1) * tamanho
      return responder({
        data: filtrados.slice(inicio, inicio + tamanho),
        meta: { page: pagina, per_page: tamanho, total: filtrados.length, total_pages: Math.ceil(filtrados.length / tamanho) },
      })
    }
    return responder([])
  })

  await page.goto('/lancamentos')
  const tabela = page.getByRole('table')
  const tamanho = page.getByLabel('Registros por página')
  const proxima = page.getByRole('button', { name: 'Próxima página', exact: true })
  const ultima = page.getByRole('button', { name: 'Última página', exact: true })
  await expect(tamanho).toHaveValue('10')
  await expect(page.getByText('1–10 de 53')).toBeVisible()
  await expect(page.getByText('Página 1 de 3', { exact: true })).toHaveCount(0)
  await proxima.click()
  await expect(page.getByText('11–20 de 53')).toBeVisible()
  await expect(tabela.getByText('Conta 11', { exact: true })).toBeVisible()
  await ultima.click()
  await expect(page.getByText('51–53 de 53')).toBeVisible()
  await expect(tabela.getByRole('row')).toHaveCount(4)
  await expect(proxima).toBeDisabled()

  await page.setViewportSize({ width: 390, height: 844 })
  await tamanho.selectOption('25')
  await expect(page.getByText('1–25 de 53')).toBeVisible()
  await expect(tabela.getByRole('row')).toHaveCount(26)
  await ultima.click()
  await expect(page.getByText('51–53 de 53')).toBeVisible()
  await page.getByLabel('Data inicial').fill('2026-12-01')
  await expect(page.getByText('1–25 de 32')).toBeVisible()
  await expect(tamanho).toHaveValue('25')
})
