import { expect, test } from '@playwright/test'

test('a prévia do logo é independente do cadastro e a UF é mantida ao salvar', async ({ page }) => {
  const headers = {
    'Access-Control-Allow-Origin': 'http://127.0.0.1:4179',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'content-type,x-provisao-request',
    'Access-Control-Allow-Methods': 'GET, PATCH, OPTIONS',
  }
  const igreja = { id: 'i', nome: 'Igreja Teste', estado: 'RS', url_logo: null }
  const gravacoes: unknown[] = []
  await page.route('http://localhost:3000/**', route => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const path = new URL(req.url()).pathname
    if (req.method() !== 'GET') {
      gravacoes.push(path === '/igrejas/me' ? req.postDataJSON() : path)
    }
    if (path === '/auth/profile') return route.fulfill({ headers, json: { sub: 'u', igreja_id: 'i', perfil: 'COMUM', username: 'Teste' } })
    if (path === '/autorizacao/navegacao') return route.fulfill({ headers, json: { permissoes: { igreja: ['view', 'edit'] } } })
    if (path === '/igrejas/me') return route.fulfill({ headers, json: igreja })
    return route.fulfill({ headers, json: [] })
  })

  await page.goto('/configuracoes?aba=igreja')
  await expect(page.getByRole('combobox', { name: 'Estado' })).toHaveText('RS')
  await page.getByLabel('Nome *').fill('Nome atualizado')
  await page.locator('input[type=file]').setInputFiles('src/assets/logo-48.png')
  await expect(page.getByRole('img', { name: 'Prévia do novo logo' })).toBeVisible()
  await page.getByRole('button', { name: 'Cancelar seleção' }).click()
  await expect(page.getByText('Nenhum logo cadastrado.')).toBeVisible()
  await page.getByRole('button', { name: 'Salvar alterações' }).click()
  await expect.poll(() => gravacoes).toEqual([{ nome: 'Nome atualizado', estado: 'RS' }])
})
