import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Tokyo' })

test('confere o PDF pelo teclado, revê a aprovação em conflito e abre a via arquivada', async ({ page }) => {
  const contexto = { id: 'conselho', nome: 'Conselho', tipo: 'ORGAO', sigla: 'CS', pode_aprovar: true, pode_preparar: true,
    orgao: { ativo: true, tipo: 'CONSELHO', constituicao: 'OFICIAL' } }
  const v = { id: 'v1', numero: 1, assunto: 'Ofício de homologação', data_documento: '2026-01-10', arrolados: [],
    deliberacoes: [], anexos: [], resolucoes: [], conteudo: { teor: 'Redação da primeira versão', campos: {}, arrolados: [], anexos: [] } }
  const d = { id: 'doc', contexto_id: contexto.id, estado: 'EM_EDICAO', revisao: 2, versao_atual: 1,
    tipo: 'OUTRO', numero: 1, ano: 2026, sigla: 'CS', encaminhado_em: '2026-01-10', versoes: [v],
    tramitacao: { pendencias: [], livros: false, assinaturas: false, data_futura: false } }
  const hash = (s: string) => s.repeat(64)
  const partes = { signatarios: hash('a'), anexos: hash('b'), livro: hash('c') }
  const pdf = Buffer.from('%PDF-1.4\n%%EOF')
  const headers = {
    'Access-Control-Allow-Origin': 'http://127.0.0.1:4179', 'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'content-type,x-provisao-request', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  }
  let pedido = 0
  let arquivada = false
  await page.context().route('http://localhost:3000/**', async route => {
    const req = route.request()
    const caminho = new URL(req.url()).pathname
    if (req.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    if (caminho.endsWith('/conferencia')) {
      return route.fulfill({ headers, json: { numero: pedido === 0 ? '001/2026/CS' : '001/2026/CS · apresentação atualizada',
        pdf: pdf.toString('base64'), anexos: [], conferencia: { sha256: hash(pedido === 0 ? 'a' : 'b'), partes } } })
    }
    if (caminho.endsWith('/aprovar')) {
      expect(req.postDataJSON().conferencia.sha256).toBe(hash(pedido === 0 ? 'a' : 'b'))
      pedido++
      if (pedido === 1) return route.fulfill({ headers, status: 409, json: { statusCode: 409, message: 'A apresentação mudou.' } })
      return route.fulfill({ headers, status: 201, json: { id: d.id, revisao: 3 } })
    }
    if (caminho.endsWith('/arquivos/final')) return route.fulfill({ headers, contentType: 'application/pdf', body: pdf })
    if (caminho === '/secretaria/documentos/doc') return route.fulfill({ headers, json: arquivada ? {
      ...d, estado: 'ANULADO', versoes: [{
        ...v, congelado_em: '2026-01-10', fonte_congelada: {
          numero: '001/2026/CS', contexto: { nome: 'Conselho na data do ato' }, fuso_iana: 'America/Sao_Paulo',
          reuniao: { dados: { inicio: '2026-01-11T01:30:00Z', data: '2026-01-10', pauta: 'Teor preservado' } },
        }, evidencias: { via_final: true, manifesto: false, digitalizacao: false, fuso_iana: 'America/Sao_Paulo' },
      }],
    } : d })
    if (caminho === '/auth/profile') return route.fulfill({ headers, json: { sub: 's', igreja_id: 'i', perfil: 'ADMINISTRADOR', username: 'Aprovador' } })
    if (caminho === '/autorizacao/navegacao') return route.fulfill({ headers, json: { permissoes: { secretaria: ['view'] } } })
    return route.fulfill({ headers, json: caminho === '/secretaria/contextos' ? [contexto] : [] })
  })

  await page.goto('/acervo/conselho/documentos/doc')
  await page.getByRole('button', { name: 'Aprovar tecnicamente' }).press('Enter')
  const confirmar = page.getByRole('button', { name: 'Confirmar · Aprovar tecnicamente' })
  const aceite = page.getByRole('checkbox', { name: 'Conferi esta revisão do documento' })
  await expect(confirmar).toBeDisabled()
  const link = page.getByRole('link', { name: 'Abrir PDF para conferência' })
  await link.focus()
  await expect(link).toBeFocused()
  const blob = (await link.getAttribute('href'))!
  expect(await page.evaluate(async url => (await (await fetch(url)).text()).slice(0, 4), blob)).toBe('%PDF')
  await page.keyboard.press('Tab')
  await expect(aceite).toBeFocused()
  await page.keyboard.press('Space')
  await page.getByLabel('Autoridade da ação').fill('Conselho')
  await page.getByLabel('Fundamento e evidência da ação').fill('Conferência da revisão')
  await confirmar.press('Enter')
  await expect(page.getByRole('alert')).toContainText('A apresentação mudou.')
  await expect(page.getByText('001/2026/CS · apresentação atualizada')).toBeVisible()
  await expect(aceite).not.toBeChecked()
  await expect(confirmar).toBeDisabled()
  await aceite.press('Space')
  await confirmar.press('Enter')
  await expect.poll(() => pedido).toBe(2)

  arquivada = true
  await page.reload()
  await expect(page.getByText(/10\/01\/2026.*22:30.*America\/Sao_Paulo/)).toBeVisible()
  const expedido = page.getByRole('link', { name: 'Abrir PDF expedido' })
  await expect(expedido).toBeVisible()
  await expect(expedido).toHaveAttribute('href', /\/assinaturas\/v1\/arquivos\/final\?visualizacao=pdf$/)
  const [resposta] = await Promise.all([page.context().waitForEvent('response', {
    predicate: r => r.url().includes('/arquivos/final') && r.ok(),
  }), expedido.press('Enter')])
  expect(resposta.headers()['content-type']).toContain('application/pdf')
})
