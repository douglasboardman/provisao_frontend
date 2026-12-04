import { expect, test } from '@playwright/test'

test('formata o telefone ao digitar e mostra o valor salvo ao reabrir a ficha', async ({ page }) => {
  const headers = {
    'Access-Control-Allow-Origin': 'http://127.0.0.1:4179',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'content-type,x-provisao-request',
    'Access-Control-Allow-Methods': 'GET, PATCH, OPTIONS',
  }
  let pessoa = { id: 'pessoa', nome_completo: 'Pessoa de teste', sexo: 'FEMININO', data_nascimento: '1990-01-01', telefone_celular: null as string | null }
  let gravacoes = 0
  await page.route('http://localhost:3000/**', route => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    if (req.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    const responder = (json: unknown) => route.fulfill({ headers, json })
    if (path === '/auth/profile') return responder({ sub: 'u', igreja_id: 'i', perfil: 'ADMINISTRADOR', username: 'Pessoa Teste' })
    if (path === '/autorizacao/navegacao') return responder({ permissoes: { pessoas: ['view', 'edit'] } })
    if (path === '/pessoas/pessoa' && req.method() === 'PATCH') {
      gravacoes++
      pessoa = { ...pessoa, ...req.postDataJSON() }
      return responder(pessoa)
    }
    if (path === '/pessoas') return responder([pessoa])
    return responder([])
  })
  await page.goto('/pessoas')
  const editar = page.getByRole('button', { name: 'Editar Pessoa de teste' })
  const dialogo = page.getByRole('dialog', { name: 'Editar Pessoa' })
  await editar.click()
  const telefone = dialogo.getByLabel('Telefone', { exact: true })
  const salvar = dialogo.getByRole('button', { name: 'Salvar', exact: true })
  await telefone.pressSequentially('5599')
  await salvar.click()
  await expect(dialogo.getByRole('alert')).toHaveText('Informe um telefone com DDD e 10 ou 11 dígitos.')
  expect(gravacoes).toBe(0)
  await telefone.pressSequentially('1234567')
  await expect(telefone).toHaveValue('(55) 99123-4567')
  await salvar.click()
  await expect(dialogo).toBeHidden()
  expect(pessoa.telefone_celular).toBe('55991234567')
  await editar.click()
  await expect(telefone).toHaveValue('(55) 99123-4567')
  await telefone.fill('(55) 3234-5678')
  await salvar.click()
  await expect(dialogo).toBeHidden()
  expect(pessoa.telefone_celular).toBe('5532345678')
  await editar.click()
  await expect(telefone).toHaveValue('(55) 3234-5678')
  await telefone.clear()
  await salvar.click()
  await expect(dialogo).toBeHidden()
  await editar.click()
  await expect(telefone).toHaveValue('')
  expect(pessoa.telefone_celular).toBeNull()
})
