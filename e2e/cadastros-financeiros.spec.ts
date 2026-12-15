import { expect, test } from '@playwright/test'

for (const tipo of ['receita', 'despesa']) {
  test(`cadastra uma categoria e uma ${tipo} a partir do menu Financeiro`, async ({ page }) => {
    const categorias: { id: number; nome: string }[] = []
    const tipos: { id: number; nome: string }[] = []
    const headers = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:4179',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'content-type,x-provisao-request',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    }
    await page.route('http://localhost:3000/**', route => {
      const pedido = route.request()
      if (pedido.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      const path = new URL(pedido.url()).pathname
      if (path === '/auth/profile') return route.fulfill({
        headers, json: { sub: 'u', igreja_id: 'i', perfil: 'COMUM', username: 'Teste', login: 'teste@example.invalid' },
      })
      if (path === '/autorizacao/navegacao') return route.fulfill({ headers, json: {
        permissoes: { ['cat-' + tipo]: ['view', 'create'], [tipo + 's']: ['view', 'create'] },
      } })
      const itens = path === '/cat-' + tipo ? categorias : path === '/' + tipo + 's' ? tipos : undefined
      if (!itens) return route.fulfill({ headers, status: 404 })
      if (pedido.method() === 'POST') {
        const item = { id: itens.length + 1, ...pedido.postDataJSON() }
        itens.push(item)
        return route.fulfill({ headers, status: 201, json: item })
      }
      return route.fulfill({ headers, json: itens })
    })
    await page.goto('/cadastros/financeiro')
    await expect(page.getByRole('main').getByRole('link')).toHaveCount(1)
    await page.getByRole('link', { name: tipo === 'receita' ? 'Receitas' : 'Despesas' }).click()
    await page.getByRole('button', { name: 'Nova categoria' }).click()
    await page.getByLabel('Nome *').fill('Categoria de teste')
    await page.getByRole('button', { name: 'Salvar' }).click()
    await page.getByRole('button', { name: /Categoria de teste/ }).press('Enter')
    await page.getByRole('button', { name: 'Nova ' + tipo }).click()
    await page.getByLabel('Nome *').fill('Tipo de teste')
    await page.getByRole('checkbox', { name: 'Pessoa' }).click()
    await page.getByRole('button', { name: 'Salvar' }).click()
    await expect(page.getByText('Tipo de teste')).toBeVisible()
    expect(tipos[0]).toMatchObject({ ['cat_' + tipo + '_id']: 1, requer_pessoa: true })
    await page.getByRole('link', { name: 'Cadastros financeiros' }).click()
    await expect(page).toHaveURL(/\/cadastros\/financeiro$/)
  })
}
