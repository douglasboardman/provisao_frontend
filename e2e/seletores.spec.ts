import { expect, test } from '@playwright/test'

const local = 'Salão de reuniões da sede administrativa da igreja, edifício anexo, segundo andar, sala do conselho'
const conta = 'Conta ' + 'A'.repeat(100)
const pessoa = 'Pessoa ' + 'B'.repeat(80)

test.beforeEach(async ({ page }) => {
  const headers = {
    'Access-Control-Allow-Origin': 'http://127.0.0.1:4179',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'content-type,x-provisao-request',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  }
  const modelo = { id: 'ata', numero: 7, tipo: 'ATA', finalidade: 'ATA_REUNIAO',
    configuracao: { perfil: 'ATA_PADRAO', campos_obrigatorios: ['ORACAO'], obrigatorios_biblioteca: ['pastor'],
      definicoes: { pastor: { nome: 'Pastor presidente', tipo: 'texto', origem: 'manual', multiplo: false } } } }
  const reunioes = Array.from({ length: 30 }, (_, i) => ({
    id: String(i), modalidade: 'REGULAR', data: '2026-12-01', dados: { participantes: [], local: i ? 'Sede' : local }, participantes: [],
  }))
  await page.route('http://localhost:3000/**', route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    const { pathname, searchParams } = new URL(route.request().url())
    const enviar = (json: unknown) => route.fulfill({ headers, json })
    if (pathname === '/auth/profile') return enviar({ sub: 'u', igreja_id: 'i', perfil: 'ADMINISTRADOR' })
    if (pathname === '/autorizacao/navegacao') return enviar({ permissoes: { secretaria: ['view'], lancamentos: ['view'] } })
    if (pathname === '/secretaria/contextos') return enviar([{ id: 'conselho', nome: 'Conselho', tipo: 'ORGAO',
      editor_pagina: true, pode_preparar: true, pode_classificar_ata: true, orgao: { tipo: 'CONSELHO' } }])
    if (pathname.endsWith('/modelos')) return enviar([{ id: 'm', nome: 'Ata Reunião Regular Conselho', estado: 'PUBLICADO', versoes: [modelo] }])
    if (pathname.endsWith('/reunioes')) return enviar(searchParams.get('pagina') === '1' ? [] : reunioes)
    if (pathname.endsWith('/reunioes/0')) return enviar(reunioes[0])
    if (pathname.endsWith('/motivadores')) return enviar({ contextos: [{ id: 'conselho', nome: local }], itens: [], tem_proxima: false })
    if (pathname.endsWith('/previa-fontes')) return enviar({ descritores: {}, valores: {}, campos_texto: {}, apresentacoes: [],
      pendencias: [{ campo_id: 'pastor', motivo: 'obrigatorio_vazio', mensagem: 'Campo obrigatório: Pastor presidente.' }],
      pendencia_leitura: 'Inclua os comparecentes da ata.', destino_pendencia: 'comparecentes' })
    if (pathname === '/lancamentos/filtros') return enviar({ contas: [{ id: '1', descricao: conta }],
      pessoas: [{ id: '2', nome_completo: pessoa }], categorias_receita: [], categorias_despesa: [] })
    if (pathname === '/lancamentos') return enviar({ data: [], meta: { page: 1, per_page: 20, total: 0, total_pages: 0 } })
    return enviar([])
  })
})

test('as opções longas não alargam o formulário de preparação da ata', async ({ page }) => {
  await page.setViewportSize({ width: 1792, height: 1000 })
  await page.goto('/acervo/conselho/editor/documentos/novo')
  const modelo = page.getByLabel('Modelo e versão')
  await modelo.selectOption('ata')
  const reuniao = page.getByLabel('Reunião da ata')
  const painel = page.locator('.espaco-preparacao .surface')
  const detalhe = painel.locator('#reuniao p')
  await expect(reuniao.locator('option')).toHaveCount(31)
  async function conferirPainel() {
    const referencia = (await modelo.boundingBox())!
    const campo = (await reuniao.boundingBox())!
    expect(campo.x).toBeCloseTo(referencia.x, 0)
    expect(campo.width).toBeCloseTo(referencia.width, 0)
    expect(await painel.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0)
  }
  await conferirPainel()
  await expect(detalhe).toHaveCount(0)
  await expect(reuniao).toHaveCSS('text-overflow', 'ellipsis')
  await reuniao.selectOption('0')
  await expect(reuniao).toHaveValue('0')
  await expect(detalhe).toHaveText(await reuniao.locator('option:checked').innerText())
  await expect(detalhe).toBeVisible()
  await conferirPainel()
  await reuniao.selectOption('1')
  await expect(detalhe).toHaveCount(0)
  await page.setViewportSize({ width: 320, height: 720 })
  await expect(detalhe).toContainText('Sede')
  await conferirPainel()
  await reuniao.selectOption('')
  await expect(detalhe).toHaveCount(0)
  await conferirPainel()
  await painel.getByRole('button', { name: 'Selecionar', exact: true }).click()
  const dialogo = page.getByRole('dialog', { name: 'Selecionar documento' })
  await expect(dialogo.getByLabel('Contexto documental')).toContainText(local)
  expect(await dialogo.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0)
})

test('a preparação da ata mostra datas brasileiras e pendências sem os atalhos de edição', async ({ page }) => {
  await page.goto('/acervo/conselho/editor/documentos/novo')
  await page.getByLabel('Modelo e versão').selectOption('ata')
  const painel = page.locator('.espaco-preparacao .surface')
  const reuniao = painel.getByLabel('Reunião da ata')
  await expect(reuniao.locator('option[value="0"]')).toHaveText('01/12/2026 · Reunião regular ou periódica do Conselho · ' + local)
  await reuniao.selectOption('0')
  await expect(painel.getByLabel('Data do ato')).toHaveValue('2026-12-01')
  await expect(painel.getByText('Campos a preencher antes de encaminhar: ORACAO.')).toBeVisible()
  await expect(painel.getByText('Campo obrigatório: Pastor presidente.')).toBeVisible()
  await expect(painel.getByText('Inclua os comparecentes da ata.')).toBeVisible()
  await expect(painel.getByRole('button', { name: /^Conferir / })).toHaveCount(0)
  await painel.getByRole('button', { name: 'Mais reuniões' }).click()
  await expect(reuniao.locator('option:checked')).toHaveText('01/12/2026 · ' + local)
  await expect(reuniao).toHaveValue('0')
})

test('os filtros de lançamentos acomodam contas e pessoas com nomes sem espaços', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/lancamentos')
  const filtro = page.getByLabel('Conta', { exact: true })
  await filtro.click()
  const opcao = page.getByRole('option', { name: conta })
  await expect(opcao).toBeVisible()
  const menu = page.getByRole('listbox')
  const caixa = (await menu.boundingBox())!
  expect(caixa.width).toBeCloseTo((await filtro.boundingBox())!.width, 0)
  expect(caixa.x).toBeGreaterThanOrEqual(0)
  expect(caixa.x + caixa.width).toBeLessThanOrEqual(390)
  expect(await opcao.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0)
  await opcao.click()
  await expect(filtro).toHaveText(conta)
  expect(await filtro.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0)
  await page.getByLabel('Pessoa', { exact: true }).click()
  const sugestao = page.getByRole('option', { name: pessoa })
  await expect(sugestao).toBeVisible()
  expect(await sugestao.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0)
})
