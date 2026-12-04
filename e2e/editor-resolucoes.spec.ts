import { expect, test } from '@playwright/test'
import { novaPagina } from '../src/api/pagina'
import type { VersaoInput } from '../src/api/secretaria'
import type { SessaoAssembleia } from '../src/api/minha-assembleia'

test('mantém a tag da ata e o registro de resolução sincronizados', async ({ page }) => {
  const contexto = { id: 'conselho', nome: 'Conselho', tipo: 'ORGAO', editor_pagina: true, pode_preparar: true,
    orgao: { tipo: 'CONSELHO', constituicao: 'OFICIAL' } }
  const reuniao = { id: 'reuniao', data: '2026-12-03', modalidade: 'ORDINARIA', revisao: 1,
    dados: { data: '2026-12-03', local: 'Sede', situacao: 'ENCERRADA', restrito: false, participantes: [] },
    itens_pauta: [{ id: 'pauta-1', ordem: 1, descricao: 'Orçamento ' + 'da próxima reunião '.repeat(12) }], participantes: [] }
  const modelo = { id: 'modelo-v1', numero: 1, tipo: 'ATA', finalidade: 'ATA_REUNIAO',
    configuracao: { resolucoes: 'OPCIONAL', perfil: 'ATA_PADRAO', campos_obrigatorios: [] } }
  let gravacoes = 0
  let minuta: VersaoInput | undefined
  const headers = { 'Access-Control-Allow-Origin': 'http://127.0.0.1:4179', 'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'content-type,x-provisao-request', 'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS' }
  await page.route('http://localhost:3000/**', route => {
    const req = route.request()
    const { pathname } = new URL(req.url())
    if (req.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    const responder = (json: unknown) => route.fulfill({ headers, json })
    if (pathname === '/auth/profile') return responder({ sub: 'admin', igreja_id: 'igreja', perfil: 'ADMINISTRADOR' })
    if (pathname === '/autorizacao/navegacao') return responder({ permissoes: { secretaria: ['view'] } })
    if (pathname === '/secretaria/contextos') return responder([contexto])
    if (pathname.endsWith('/reunioes')) return responder([reuniao])
    if (pathname.endsWith('/reunioes/reuniao')) return responder(reuniao)
    if (pathname === '/secretaria/modelos') return responder([{ id: 'modelo', nome: 'Ata de teste', estado: 'PUBLICADO', versoes: [modelo] }])
    if (pathname.endsWith('/documentos/minuta') && req.method() === 'PATCH') {
      gravacoes++
      minuta = req.postDataJSON().versao
      return responder({ id: 'minuta', revisao: 2 })
    }
    if (pathname.endsWith('/documentos/minuta')) return responder({
      id: 'minuta', contexto_id: 'conselho', estado: 'EM_EDICAO', tipo: 'ATA', revisao: minuta ? 2 : 1, versao_atual: 1,
      versoes: [{ descritores: {}, id: 'documento-v1', numero: 1, modelo_versao_id: modelo.id, modelo, assunto: 'Ata de teste',
        data_documento: '2026-12-03', reuniao_id: reuniao.id, deliberacoes: [], arrolados: [], anexos: [],
        resolucoes: minuta?.resolucoes?.map(r => ({ ...r, id: r.referencia_texto_id, proponentes: [], dissidentes: [] })) ?? [],
        conteudo: minuta?.conteudo ?? { campos: {}, teor: '', arrolados: [], anexos: [], composicao: novaPagina() } }],
    })
    if (pathname.endsWith('/previa-fontes')) return responder({ assinatura: 'a'.repeat(64), impressao: { regra: 1, sha256: 'a'.repeat(64) },
      descritores: {}, valores: {}, campos_texto: {}, apresentacoes: [], pendencias: [] })
    return responder([])
  })

  await page.goto('/acervo/conselho/editor/documentos/minuta')
  const corpo = page.getByRole('textbox', { name: 'Corpo', exact: true })
  await corpo.fill('O Conselho deliberou. ')
  await corpo.press('End')
  const inserir = page.getByRole('button', { name: 'Inserir resolução', exact: true })
  await inserir.click()
  const modal = page.getByRole('dialog', { name: 'Inserir resolução' })
  await expect(modal.getByRole('combobox', { name: 'Adicionar proponente' })).toBeVisible()
  await modal.getByLabel('Item de pauta').selectOption('pauta-1')
  await expect(modal.getByLabel('Assunto da resolução')).toHaveCount(0)
  await expect(modal.getByLabel('Favoráveis')).toBeHidden()
  await page.setViewportSize({ width: 390, height: 800 })
  await expect.poll(() => modal.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.setViewportSize({ width: 1280, height: 800 })
  await modal.getByLabel('Resultado da resolução').selectOption('APROVADA_COM_ALTERACOES')
  await modal.getByLabel('Texto deliberado').fill('A dotação foi aprovada.')
  await modal.getByRole('button', { name: 'Inserir resolução' }).click()
  const tag = corpo.locator('[data-resolucao]')
  await expect(tag).toHaveText('A dotação foi aprovada.')
  await expect(tag).toHaveAttribute('contenteditable', 'false')
  await tag.click()
  const edicao = page.getByRole('dialog', { name: 'Editar resolução' })
  await expect(edicao.getByRole('combobox', { name: 'Adicionar proponente' })).toBeVisible()
  await expect(edicao.getByLabel('Texto deliberado')).toHaveValue('A dotação foi aprovada.')
  await edicao.getByLabel('Item de pauta').selectOption({ label: 'Sem item de pauta vinculado' })
  await edicao.getByLabel('Assunto da resolução').fill('Decisão orçamentária')
  await edicao.getByRole('button', { name: 'Aplicar' }).click()

  await page.getByText('Deliberações da reunião', { exact: true }).click()
  const registro = page.getByRole('group', { name: 'Resolução 1', exact: true })
  await registro.getByRole('button', { name: 'Editar resolução' }).click()
  await expect(edicao.getByLabel('Item de pauta')).toHaveValue('')
  await edicao.getByLabel('Texto deliberado').fill('A dotação revisada foi aprovada.')
  await edicao.getByRole('button', { name: 'Aplicar' }).click()
  await expect(tag).toHaveText('A dotação revisada foi aprovada.')
  await page.getByRole('button', { name: 'Prévia', exact: true }).click()
  const previa = page.getByRole('region', { name: 'Corpo', exact: true })
  await expect(previa).toContainText('O Conselho deliberou. A dotação revisada foi aprovada.')
  await expect(previa.getByText('Resoluções', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Editar', exact: true }).click()
  await page.getByRole('button', { name: 'Salvar minuta da ata' }).click()
  await expect.poll(() => minuta?.resolucoes).toEqual([expect.objectContaining({
    item_pauta_id: null, assunto: 'Decisão orçamentária', texto_deliberado: 'A dotação revisada foi aprovada.',
  })])
  const referencia = minuta!.resolucoes![0].referencia_texto_id
  expect(minuta!.conteudo.composicao?.corpo[0]).toMatchObject({ trechos: expect.arrayContaining([
    { tipo: 'referencia_resolucao', referencia_id: referencia },
  ]) })
  await page.goto('/acervo/conselho/editor/documentos/minuta')
  await expect(tag).toHaveText('A dotação revisada foi aprovada.')
  // Exercita o serializador do editor e o leitor do navegador.
  await corpo.press('Control+End')
  await corpo.press('Shift+ArrowLeft')
  const recorte = await corpo.evaluate(el => {
    const dados = new DataTransfer()
    el.dispatchEvent(new ClipboardEvent('cut', { clipboardData: dados, bubbles: true, cancelable: true }))
    return dados.getData('text/html')
  })
  await expect(tag).toHaveCount(0)
  await corpo.press('Control+Home')
  await corpo.evaluate((el, html) => {
    const dados = new DataTransfer()
    dados.setData('text/html', html)
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dados, bubbles: true, cancelable: true }))
  }, recorte)
  await expect(tag).toHaveAttribute('data-resolucao', referencia!)
  await corpo.press('Control+End')
  await corpo.evaluate((el, html) => {
    const dados = new DataTransfer()
    dados.setData('text/html', html)
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dados, bubbles: true, cancelable: true }))
  }, recorte)
  await expect(tag).toHaveCount(1)
  await expect(corpo).toContainText(/A dotação revisada.*A dotação revisada/s)
  await page.getByRole('button', { name: 'Salvar minuta da ata' }).click()
  await expect.poll(() => gravacoes).toBe(2)
  expect(minuta?.resolucoes?.map(r => r.referencia_texto_id)).toEqual([referencia])
  await page.reload()
  await expect(tag).toHaveAttribute('data-resolucao', referencia!)
  await tag.evaluate(el => {
    const range = document.createRange()
    range.setStartAfter(el)
    range.collapse(true)
    el.closest<HTMLElement>('[contenteditable=true]')!.focus()
    const selecao = window.getSelection()!
    selecao.removeAllRanges()
    selecao.addRange(range)
    document.dispatchEvent(new Event('selectionchange'))
  })
  await corpo.press('Backspace')
  await expect(tag).toHaveCount(0)
  await corpo.press('Control+z')
  await expect(tag).toBeVisible()
  await corpo.press('Control+y')
  await expect(tag).toHaveCount(0)
  await page.getByText('Deliberações da reunião', { exact: true }).click()
  await expect(registro).toHaveCount(0)
  await page.getByRole('button', { name: 'Salvar minuta da ata' }).click()
  await expect.poll(() => minuta?.resolucoes).toEqual([])
})

test('o redator salva e consulta a resolução no corpo pela Minha Assembleia', async ({ page }) => {
  const base = novaPagina()
  let sessao: SessaoAssembleia = {
    acesso: 'acesso', versao: 'versao', revisao: 1, revisao_reuniao: 1,
    titulo: 'Assembleia de teste', local: 'Sede', data: '2026-12-03', presidente: 'Ana', secretario: 'João',
    titulares: [], expira: '2027-01-01', pessoas: [], universo: 10, minimo: 5, conferir: false, competencia: '', fundamento: '',
    encerrada: false, fim: null, encaminhada: false, decisao: null,
    descritores: {}, teor: '', margens_concilio: false, signatarios: [], campos: {}, politica: 'OBRIGATORIO',
    composicao: { ...base, versao_formato: 2, pagina: { ...base.pagina, altura_minima_cm: { cabecalho: 0, rodape: 0 } } },
    resolucoes: [], pauta: [{ id: 'pauta', ordem: 1, descricao: 'Relatório anual' }], anexos: [],
  }
  const headers = { 'Access-Control-Allow-Origin': 'http://127.0.0.1:4179', 'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'content-type,x-provisao-request', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' }
  await page.route('http://localhost:3000/**', route => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    const responder = (json: unknown) => route.fulfill({ headers, json })
    switch (new URL(req.url()).pathname) {
      case '/minha-assembleia': return responder(sessao)
      case '/minha-assembleia/previa': return responder({ descritores: {}, valores: {}, arrolados: {} })
      case '/minha-assembleia/salvar': {
        const { composicao, resolucoes } = req.postDataJSON()
        sessao = { ...sessao, revisao: sessao.revisao + 1, composicao, resolucoes }
        return responder({ ok: true })
      }
      default: return responder({})
    }
  })
  await page.goto('/minha-assembleia?acesso=acesso')
  await page.getByText('Editar ata', { exact: true }).click()
  await page.getByRole('button', { name: 'Adicionar resolução' }).click()
  const modal = page.getByRole('dialog', { name: 'Inserir resolução' })
  await modal.getByLabel('Item de pauta').selectOption('pauta')
  await modal.getByLabel('Texto deliberado').fill('O relatório anual foi aceito.')
  await modal.getByRole('button', { name: 'Inserir resolução' }).click()
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByText('Registro salvo.', { exact: true })).toBeVisible()
  expect(sessao.resolucoes).toMatchObject([{ assunto: 'Relatório anual', item_pauta_id: 'pauta' }])
  await expect(page.getByRole('button', { name: /Editar resolução: O relatório anual foi aceito/ })).toBeVisible()
  await page.getByRole('button', { name: 'Prévia da ata' }).click()
  await expect(page.getByText('O relatório anual foi aceito.', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Resoluções', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Voltar à edição' }).click()
  await page.getByRole('button', { name: 'Retirar resolução' }).click()
  await expect(page.getByRole('button', { name: /Editar resolução: O relatório anual foi aceito/ })).toHaveCount(0)
  await page.getByRole('textbox', { name: 'Corpo', exact: true }).press('Control+s')
  await expect.poll(() => sessao.resolucoes).toEqual([])
})
