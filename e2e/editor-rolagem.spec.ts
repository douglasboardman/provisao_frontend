import { expect, test } from '@playwright/test'

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

for (const [largura, altura] of [[1280, 720], [390, 844]]) {
  test(`mantém as ações na borda da tela ao rolar o painel Dados em ${largura} px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura })
    const headers = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:4179',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'content-type,x-provisao-request',
    }
    const contexto = { id: 'assembleia', nome: 'Assembleia', tipo: 'ASSEMBLEIA_GERAL', pode_gerir_modelos: true, editor_pagina: true }
    const cargos = Array.from({ length: 5 }, (_, i) => ({ id: `cargo-${i}`, codigo: `CARGO_${i}`, nome: `Cargo ${i + 1}` }))
    await page.route('http://localhost:3000/**', route => {
      const caminho = new URL(route.request().url()).pathname
      if (route.request().method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
      if (caminho === '/auth/profile') return route.fulfill({ headers, json: { sub: 's', igreja_id: 'i', perfil: 'ADMINISTRADOR' } })
      if (caminho === '/autorizacao/navegacao') return route.fulfill({ headers, json: { permissoes: { secretaria: ['view'] } } })
      if (caminho === '/secretaria/contextos') return route.fulfill({ headers, json: [contexto] })
      if (caminho.endsWith('/papeis-modelo') || caminho.endsWith('/cargos')) return route.fulfill({ headers, json: cargos })
      return route.fulfill({ headers, json: [] })
    })
    await page.goto('/acervo/assembleia/editor/modelos/novo')
    const alternarDados = page.getByRole('button', { name: 'Dados', exact: true })
    if (largura < 800) await alternarDados.click()
    const painel = page.getByRole('complementary', { name: 'Dados do editor' })
    const rodape = page.locator('footer[aria-label="Ações do editor"]')
    const bordaDaJanela = async () => {
      expect(await page.evaluate(() => window.scrollY)).toBe(0)
      const caixa = (await rodape.boundingBox())!
      expect(caixa.y + caixa.height).toBeCloseTo(altura, 0)
    }
    await bordaDaJanela()

    for (const titulo of [/^Regras$/, /^Quem pode preparar/, /^Assinantes obrigatórios/, /^Quem pode assinar/, /^Assinaturas e série$/]) {
      await painel.locator('summary').filter({ hasText: titulo }).click()
    }
    await expect.poll(() => painel.evaluate(el => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0)
    await painel.hover()
    await painel.evaluate(el => { el.scrollTop = 0 })
    await page.mouse.wheel(0, 5000)
    await expect.poll(() => painel.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(1)
    await page.mouse.wheel(0, 5000)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await bordaDaJanela()
    await expect(page.getByRole('button', { name: 'Salvar rascunho' })).toBeInViewport()
  })
}
