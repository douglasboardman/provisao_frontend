import { expect, test } from '@playwright/test'
import type { ConfiguracaoModelo, VersaoInput } from '../src/api/secretaria'

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

test('edita a página do modelo, pagina o corpo, reabre e conserva o texto após falha no salvamento', async ({ page, context }) => {
  const ctx = { id: 'assembleia', nome: 'Assembleia', tipo: 'ASSEMBLEIA_GERAL', sigla: 'AG', pode_preparar: true, pode_gerir_modelos: true, editor_pagina: true }
  let salvo: ConfiguracaoModelo | undefined
  let publicado = false
  let revisao = 0
  let falhar = false
  let offline = true
  const comandos: string[] = []
  let edicao: VersaoInput | undefined
  const erros: string[] = []
  page.on('pageerror', e => erros.push(e.message))
  const headers = {
    'Access-Control-Allow-Origin': 'http://127.0.0.1:4179',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'content-type,x-provisao-request',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  }
  await page.route('http://localhost:3000/**', route => route.request().method() === 'OPTIONS'
    ? route.fulfill({ headers, status: 204 })
    : route.fulfill({ headers, json: [] }))
  await page.route('http://localhost:3000/secretaria/**', async route => {
    const req = route.request()
    if (req.isNavigationRequest()) return route.continue()
    const path = new URL(req.url()).pathname
    if (req.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    if (path.endsWith('/previa-fontes')) {
      const { versao } = req.postDataJSON() as { versao: VersaoInput }
      return route.fulfill({ headers, json: { assinatura: 'a'.repeat(64), impressao: { regra: 1, sha256: 'a'.repeat(64) },
        descritores: {}, valores: versao.conteudo.valores ?? {}, campos_texto: versao.conteudo.campos, apresentacoes: [], pendencias: [] } })
    }
    if (['POST', 'PATCH'].includes(req.method()) && path.includes('modelos')) {
      if (falhar) return route.fulfill({ headers, status: 409, json: { message: 'Revisão desatualizada.' } })
      salvo = req.postDataJSON().configuracao
      publicado = path.endsWith('/publicar') || req.postDataJSON().publicar === true
      return route.fulfill({ headers, json: { id: 'modelo', revisao: ++revisao, estado: publicado ? 'PUBLICADO' : 'EM_EDICAO' } })
    }
    if (req.method() === 'POST' && path.endsWith('/documentos')) {
      comandos.push(req.postDataJSON().idempotencia)
      edicao ??= req.postDataJSON().versao
      if (offline) { offline = false; return route.abort('internetdisconnected') }
      return route.fulfill({ headers, json: { id: 'documento', revisao: 1 } })
    }
    if (path.endsWith('/papeis-modelo')) return route.fulfill({ headers, json: [
      { id: 'secretario', codigo: 'SECRETARIO', nome: 'Secretário' },
      { id: 'presidente', codigo: 'PRESIDENTE', nome: 'Presidente' },
    ] })
    if (path.endsWith('/campos')) return route.fulfill({ headers, json: [
      { id: 'data-reuniao', nome: 'Data da reunião', ativo: true, tipo: 'data', multiplo: false, origem: 'data_prevista_reuniao',
        mapeamento: { cadastro: 'reuniao', propriedade: 'data', transformacao: null } },
      { id: 'nome-igreja', nome: 'Nome da igreja', ativo: true, tipo: 'texto', multiplo: false, origem: 'igreja',
        mapeamento: { cadastro: 'igreja', propriedade: 'nome', transformacao: null } },
    ] })
    if (path.endsWith('/documentos/consulta')) {
      const filtros = new URL(req.url()).searchParams
      const itens = edicao && filtros.get('tipo') === 'OUTRO' && filtros.get('visao') === 'andamento' ? [{
        id: 'documento', estado: 'EM_EDICAO', tipo: 'OUTRO', versao_atual: 1, numero: null, modelo_nome: 'Ofício', versoes: [{ ...edicao, numero: 1 }],
      }] : []
      return route.fulfill({ headers, json: { itens, tem_proxima: false } })
    }
    if (req.method() === 'PATCH' && path.endsWith('/documentos/documento')) {
      edicao = req.postDataJSON().versao
      return route.fulfill({ headers, json: { id: 'documento', revisao: 2 } })
    }
    if (path.endsWith('/documentos/documento') && edicao) return route.fulfill({ headers, json: {
      id: 'documento', contexto_id: ctx.id, versao_atual: 1, revisao: 1, estado: 'EM_EDICAO', tipo: 'OUTRO',
      versoes: [{ ...edicao, descritores: {}, id: 'vd1', numero: 1, deliberacoes: [], arrolados: [], anexos: [], resolucoes: [] }],
    } })
    return route.fulfill({ headers, json: path.endsWith('/contextos') ? [ctx] : path.endsWith('/modelos') && salvo
      ? [{ id: 'modelo', nome: 'Ofício', revisao, estado: publicado ? 'PUBLICADO' : 'EM_EDICAO',
        rascunho: publicado ? null : { nome: 'Ofício', tipo: 'OUTRO', finalidade: 'OFICIO', configuracao: salvo },
        versoes: publicado ? [{ id: 'v1', numero: 1, tipo: 'OUTRO', finalidade: 'OFICIO', configuracao: salvo }] : [] }] : [] })
  })
  await page.route('**/auth/profile', route => route.fulfill({ headers, json: { sub: 's', igreja_id: 'i', perfil: 'ADMINISTRADOR', username: 'Responsável pela edição' } }))
  await page.route('**/autorizacao/navegacao', route => route.fulfill({ headers, json: { permissoes: { secretaria: ['view'] } } }))
  await page.route('**/pessoas', route => route.fulfill({ headers, json: [] }))
  await page.goto('/acervo?contexto=assembleia&aba=modelos')
  await page.getByRole('button', { name: 'Novo modelo' }).click()
  const dadosEditor = page.getByRole('button', { name: 'Dados', exact: true })
  const nomeModelo = page.getByLabel('Nome do modelo')
  const logo = page.getByRole('img', { name: 'ProVisão' })
  const voltar = page.getByRole('button', { name: 'Voltar ao Acervo Documental' })
  const ferramentas = page.getByRole('toolbar', { name: 'Edição da página' })
  const salvarFerramenta = ferramentas.getByRole('button', { name: 'Salvar', exact: true })
  const ordemFerramentas = [
    'Salvar', 'Desfazer', 'Refazer', 'Fonte', 'Tamanho da fonte',
    'Negrito', 'Itálico', 'Sublinhado', 'Alinhar à esquerda', 'Centralizar', 'Alinhar à direita', 'Justificar',
    'separator', 'Inserir campo', 'Inserir imagem', 'Inserir linha separadora',
    'Criar entrada de nota de rodapé', 'Atribuir nota de rodapé', 'Ordenar notas de rodapé',
    'Numeração de linhas', 'Configuração da página',
  ]
  const controles = ferramentas.locator('button, select, [role="separator"]')
  await expect(controles).toHaveCount(ordemFerramentas.length)
  expect(await controles.evaluateAll(elementos => elementos.map(el => el.getAttribute('aria-label') ?? el.getAttribute('role')))).toEqual(ordemFerramentas)
  const conferirTamanhosDasFerramentas = async () => {
    const { width, height } = (await salvarFerramenta.boundingBox())!
    for (const botao of await ferramentas.getByRole('button').all()) {
      expect(await botao.boundingBox()).toMatchObject({ width, height })
    }
    for (const seletor of await ferramentas.getByRole('combobox').all()) {
      expect(await seletor.boundingBox()).toMatchObject({ height })
    }
  }
  await conferirTamanhosDasFerramentas()
  for (const [indice, rotulo] of ordemFerramentas.entries()) {
    if (rotulo === 'separator') continue
    const controle = controles.nth(indice)
    await (await controle.isDisabled() ? controle.locator('..') : controle).hover()
    await expect(page.getByRole('tooltip')).toHaveText(rotulo)
  }
  await page.mouse.move(0, 0)
  await ferramentas.getByRole('combobox', { name: 'Fonte', exact: true }).focus()
  await expect(page.getByRole('tooltip')).toHaveText('Fonte')
  await ferramentas.getByRole('combobox', { name: 'Fonte', exact: true }).press('Escape')
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  const conferirRecuos = async () => {
    await expect(nomeModelo).toBeVisible()
    const recuo = (await logo.boundingBox())!.x
    const limite = page.viewportSize()!.width - recuo
    const painel = (await page.getByRole('complementary', { name: 'Dados do editor' }).boundingBox())!
    expect((await nomeModelo.boundingBox())!.x).toBeCloseTo(painel.x + recuo, 0)
    for (const elemento of [page.getByRole('heading', { name: 'Novo modelo' }), page.locator('.espaco-acoes > p')]) {
      expect((await elemento.boundingBox())!.x, elemento.toString()).toBeCloseTo(recuo, 0)
    }
    for (const elemento of [voltar, dadosEditor, nomeModelo, page.getByRole('button', { name: 'Recolher' }), page.getByRole('button', { name: 'Publicar modelo' })]) {
      const { x, width } = (await elemento.boundingBox())!
      expect(x + width, elemento.toString()).toBeCloseTo(limite, 0)
    }
  }
  const conferirRecuoDaFolha = async () => {
    const identidade = page.getByRole('region', { name: 'Cabeçalho e rodapé do modelo' })
    const folha = page.getByRole('region', { name: 'Página de trabalho' })
    const recuo = (await logo.boundingBox())!.x
    expect((await identidade.getByText('Cabeçalho e rodapé', { exact: true }).boundingBox())!.x).toBeCloseTo(recuo, 0)
    expect((await salvarFerramenta.boundingBox())!.x).toBeCloseTo(recuo, 0)
    const { x, width } = (await identidade.getByRole('button', { name: /Escolher modelo/ }).boundingBox())!
    const coluna = (await folha.boundingBox())!
    expect(x + width).toBeCloseTo(coluna.x + coluna.width - recuo, 0)
  }
  await conferirRecuos()
  await conferirRecuoDaFolha()
  const tamanhoDesktop = page.viewportSize()!
  await page.setViewportSize({ width: 1822, height: 1240 })
  await conferirRecuos()
  await conferirRecuoDaFolha()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(dadosEditor).toHaveAttribute('aria-expanded', 'false')
  await conferirRecuoDaFolha()
  await conferirTamanhosDasFerramentas()
  await dadosEditor.click()
  await conferirRecuos()
  await page.setViewportSize(tamanhoDesktop)
  await page.getByText('Encadeamento', { exact: true }).click()
  const cadastroOrigem = page.getByLabel('Cadastro de origem')
  const camposMapeados = page.getByRole('list', { name: 'Campos mapeados' })
  await expect(cadastroOrigem).toHaveValue('reuniao')
  await expect(camposMapeados).toHaveText('Data da reunião')
  await cadastroOrigem.selectOption({ label: 'Igreja' })
  await expect(camposMapeados).toHaveText('Nome da igreja')
  await expect(page.getByLabel('Modelo do documento anterior')).toBeVisible()
  await page.getByText('Encadeamento', { exact: true }).click()
  await page.locator('summary').filter({ hasText: /^Regras$/ }).click()
  const publicarModelo = page.getByRole('button', { name: 'Publicar modelo' })
  await page.getByRole('group', { name: 'Quem pode criar este documento?' }).getByRole('checkbox', { name: 'Secretário' }).check()
  await expect(publicarModelo).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Salvar rascunho' })).toBeEnabled()
  await page.locator('summary').filter({ hasText: /^Quem pode assinar\?/ }).click()
  await page.getByRole('group', { name: 'Quem pode assinar?' }).getByRole('checkbox', { name: 'Presidente' }).check()
  await expect(publicarModelo).toBeDisabled()
  await page.locator('summary').filter({ hasText: /^Assinantes obrigatórios/ }).click()
  const cargoAssinante = page.getByRole('group', { name: 'Assinantes obrigatórios' }).getByRole('checkbox', { name: 'Secretário' })
  await cargoAssinante.check()
  await expect(publicarModelo).toBeEnabled()
  await cargoAssinante.uncheck()
  const regraAssinatura = page.getByLabel('Regra de assinatura da ata')
  await regraAssinatura.selectOption({ label: 'Todos os presentes na reunião' })
  await expect(publicarModelo).toBeEnabled()
  await regraAssinatura.selectOption('MESA')
  await expect(publicarModelo).toBeEnabled()
  await page.locator('summary').filter({ hasText: /^Regras$/ }).click()
  await nomeModelo.fill('Ofício')
  const body = page.getByRole('textbox', { name: 'Corpo', exact: true })
  await expect(body).toHaveCSS('font-family', /Noto Serif/)
  await body.fill('Conteúdo do ofício')
  await page.getByRole('button', { name: 'Prévia', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Negrito', exact: true })).toHaveCount(0)
  await expect(page.locator('.pagina-regiao.corpo .ProseMirror').first()).toHaveCSS('font-family', /Noto Serif/)
  const estiloSobra = await page.addStyleTag({ content: `
    .pagina-regiao.corpo .ProseMirror[data-sobra]::after {
      content: ''; position: absolute; left: 100%; top: 0; width: 6px; height: 1px;
    }
  ` })
  // Reproduz a sobra horizontal observada no Firefox, mesmo em uma só coluna.
  const previaInicial = page.locator('.pagina-regiao.corpo .ProseMirror:visible')
  const sobra = await previaInicial.evaluate(async (corpo: HTMLElement) => {
    corpo.dataset.sobra = ''
    await new Promise<void>(pronto => requestAnimationFrame(() => requestAnimationFrame(() => pronto())))
    return corpo.scrollWidth - corpo.parentElement!.clientWidth
  })
  expect(sobra).toBeGreaterThan(1)
  await expect(page.locator('.pagina-navegacao:visible').getByRole('button', { name: 'Próxima' })).toBeDisabled()
  await estiloSobra.evaluate(el => el.remove())
  await page.getByRole('button', { name: 'Editar', exact: true }).click()
  await expect(body).toHaveText('Conteúdo do ofício')
  await body.focus()
  await body.press('Control+a')
  await page.getByRole('button', { name: 'Negrito', exact: true }).click()
  await page.getByLabel('Fonte', { exact: true }).selectOption('Liberation Serif')
  await page.getByRole('button', { name: 'Justificar', exact: true }).click()
  await expect(body.locator('strong')).toHaveText('Conteúdo do ofício')
  await page.getByRole('textbox', { name: 'Cabeçalho' }).fill('Secretaria')
  const alturaInicial = (await body.boundingBox())!.height
  const header = page.getByRole('textbox', { name: 'Cabeçalho' })
  await header.press('End')
  await header.press('Enter')
  await expect.poll(async () => (await body.boundingBox())!.height).toBeLessThan(alturaInicial)
  await header.press('Control+z')
  await expect.poll(async () => (await body.boundingBox())!.height).toBeCloseTo(alturaInicial, 0)
  await header.fill('Secretaria')
  await page.getByRole('textbox', { name: 'Rodapé' }).fill('Arquivo da igreja')
  await page.getByRole('button', { name: 'Configuração da página' }).click()
  await page.getByRole('group', { name: 'Margens da página' }).getByLabel('esquerda').fill('2.5')
  await page.getByRole('button', { name: 'Aplicar' }).click()
  await context.grantPermissions(['clipboard-read','clipboard-write'])
  await page.evaluate(() => navigator.clipboard.writeText(Array.from({length: 60}, (_, i) => 'Linha '+(i+1)).join('\n')))
  await body.press('Control+End')
  await body.press('Enter')
  await body.press('Control+v')
  await expect(body).toContainText('Linha 60')
  await expect(page.getByText(/Página \d+ de [2-9]/)).toBeVisible()
  await body.press('Control+s')
  await expect(page).toHaveURL(/editor\/modelos\/modelo$/)
  expect(salvo?.composicao_padrao?.pagina.margens_cm.esquerda).toBe(2.5)
  expect(salvo?.atuacao?.assinar_opcional).toEqual(['presidente'])
  await page.getByRole('button', { name: 'Voltar ao Acervo Documental' }).click()
  await page.getByRole('button', { name: 'Continuar edição' }).click()
  await expect(body.locator('strong').first()).toContainText('Conteúdo do ofício')
  await expect(body).toContainText('Linha 60')
  await expect(page.getByRole('textbox', { name: 'Cabeçalho' })).toHaveText('Secretaria')
  await expect(page.getByRole('textbox', { name: 'Rodapé' })).toHaveText('Arquivo da igreja')
  falhar = true
  await page.getByRole('button', { name: 'Salvar rascunho' }).click()
  await expect(page.getByRole('alert')).toContainText('Revisão desatualizada')
  await expect(body).toContainText('Linha 60')
  falhar = false
  await page.locator('summary').filter({ hasText: /^Regras$/ }).click()
  await page.getByRole('group', { name: 'Quem pode criar este documento?' }).getByRole('checkbox', { name: 'Secretário' }).check()
  await page.getByText('Encadeamento', { exact: true }).click()
  await page.getByRole('group', { name: 'Vínculo com reunião' }).getByRole('radio', { name: 'Não se aplica' }).check()
  await page.getByRole('button', { name: 'Publicar modelo' }).click()
  await page.getByRole('tab', { name: 'Documentos', exact: true }).click()
  await page.getByRole('button', { name: 'Outros documentos', exact: true }).click()
  await page.getByRole('button', { name: 'Novo documento' }).click()
  await page.getByLabel('Modelo e versão').selectOption('v1')
  await expect(body).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Corpo', exact: true })).toContainText('Conteúdo do ofício')
  await page.getByLabel('Assunto', { exact: true }).fill('Comunicação')
  await page.getByRole('button', { name: 'Criar documento' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByLabel('Assunto', { exact: true })).toHaveValue('Comunicação')
  await page.getByRole('button', { name: 'Criar documento' }).click()
  await expect(page).toHaveURL(/documentos\/documento/)
  expect(comandos).toHaveLength(2)
  expect(comandos[0]).toBeTruthy()
  expect(comandos[1]).toBe(comandos[0])
  await expect(body).toContainText('Conteúdo do ofício')
  await body.fill('Texto preservado')
  await page.getByRole('button', { name: 'Salvar documento' }).click()
  await expect(page.getByText('Minuta salva')).toBeVisible()
  await page.getByRole('button', { name: 'Prévia', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Corpo', exact: true })).toHaveText('Texto preservado')
  await page.getByRole('button', { name: 'Voltar ao Acervo Documental' }).click()
  await page.getByLabel('Situação').selectOption('andamento')
  await page.getByRole('button', { name: 'Pesquisar' }).click()
  await page.getByRole('button', { name: 'Retomar edição' }).click()
  await expect(body).toHaveText('Texto preservado')
  await body.fill('Primeira segunda terceira')
  const inserir = page.getByRole('button', { name: 'Criar entrada de nota de rodapé', exact: true })
  const atribuir = page.getByRole('button', { name: 'Atribuir nota de rodapé', exact: true })
  await inserir.hover()
  await expect(page.getByRole('tooltip')).toHaveText('Criar entrada de nota de rodapé')
  const notas = page.getByRole('complementary', { name: 'Notas desta página' })
  async function posicionar(palavra: string) {
    await expect(page.getByRole('dialog')).toHaveCount(0)
    const paragrafo = body.locator('p').filter({ hasText: palavra }).first()
    await paragrafo.evaluate(el => el.scrollIntoView({ block: 'center' }))
    const ponto = await body.evaluate((el, busca) => {
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const p = n.textContent!.indexOf(busca)
        if (p >= 0) {
          const range = document.createRange()
          range.setStart(n, p + 1)
          range.setEnd(n, p + 2)
          const caixa = range.getBoundingClientRect()
          return { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 }
        }
      }
      throw new Error('Palavra ausente no corpo: ' + busca)
    }, palavra)
    await page.mouse.click(ponto.x, ponto.y)
  }
  async function criar(teor: string) {
    await inserir.click()
    const modal = page.getByRole('dialog', { name: 'Criar entrada de nota de rodapé' })
    await modal.getByRole('textbox', { name: 'Texto da nota' }).fill(teor)
    await modal.getByRole('button', { name: 'Inserir entrada' }).click()
  }
  async function anotar(teor: string, palavra: string, reatribuicao = false) {
    await posicionar(palavra)
    await atribuir.click()
    const modal = page.getByRole('dialog', { name: 'Atribuir nota de rodapé' })
    const entrada = modal.getByRole('option', { name: new RegExp(teor) })
    await expect(entrada).toHaveAttribute('data-atribuida', String(reatribuicao))
    await entrada.click()
    await modal.getByRole('button', { name: 'Atribuir', exact: true }).click()
  }
  await criar('Fonte inicial.')
  await criar('Fonte final.')
  await criar('Fonte intermediária.')
  const pendentes = page.getByRole('complementary', { name: 'Notas sem atribuição' })
  await expect(pendentes.locator('p')).toHaveText(['1 Fonte inicial.', '2 Fonte final.', '3 Fonte intermediária.'])
  await expect(body.locator('sup[data-nota]')).toHaveCount(0)
  await anotar('Fonte inicial', 'Primeira')
  await anotar('Fonte final', 'terceira')
  await anotar('Fonte intermediária', 'segunda')
  await expect(notas.locator('p')).toHaveText(['¹ Fonte inicial.', '² Fonte final.', '³ Fonte intermediária.'])
  await page.getByRole('button', { name: 'Ordenar notas de rodapé' }).click()
  const ordem = page.getByRole('dialog', { name: 'Ordenar notas de rodapé' })
  const entradaOrdenavel = ordem.locator('[draggable="true"]')
  await entradaOrdenavel.filter({ hasText: 'Fonte intermediária.' }).dragTo(entradaOrdenavel.filter({ hasText: 'Fonte final.' }))
  await ordem.getByRole('button', { name: 'Aplicar ordem' }).click()
  await expect(notas.locator('p')).toHaveText(['¹ Fonte inicial.', '² Fonte intermediária.', '³ Fonte final.'])
  await expect(body.locator('sup[data-nota]')).toHaveCount(3)
  await body.locator('sup[data-numero="2"]').click()
  await page.getByRole('textbox', { name: 'Texto da nota' }).fill('Fonte revisada.')
  await page.getByRole('button', { name: 'Salvar entrada' }).click()
  await expect(notas).toContainText('² Fonte revisada.')
  await anotar('Fonte inicial', 'terceira', true)
  await expect(body.locator('sup[data-nota]')).toHaveCount(3)
  await body.press('Control+z')
  await body.locator('sup[data-numero="3"]').press('Delete')
  await expect(body.locator('sup[data-nota]')).toHaveCount(2)
  await expect(pendentes).toContainText('Fonte final.')
  await body.press('Control+z')
  await expect(notas.locator('p')).toHaveText(['¹ Fonte inicial.', '² Fonte revisada.', '³ Fonte final.'])
  await body.press('Control+Home')
  await page.evaluate(() => navigator.clipboard.writeText(Array.from({length:60}, (_,i) => 'Pauta ' + i).join('\n') + '\n'))
  await body.press('Control+v')
  await expect(page.locator('.pagina-navegacao:visible').getByText('Página 2 de 2')).toBeVisible()
  await expect(notas).toContainText('³ Fonte final.')
  await page.getByRole('button', { name: 'Salvar documento' }).click()
  await expect(page.getByText('Minuta salva')).toBeVisible()
  await page.getByRole('button', { name: 'Prévia', exact: true }).click()
  const leitura = page.getByRole('region', { name: 'Corpo', exact: true })
  await expect(leitura).toBeVisible()
  await expect(notas).toHaveCount(0)
  await page.locator('.pagina-navegacao:visible').getByRole('button', { name: 'Próxima' }).click()
  await expect(notas).toContainText('² Fonte revisada.')
  await page.setViewportSize({ width: 390, height: 850 })
  await expect(page.locator('.pagina-navegacao:visible').getByText('Página 2 de 2')).toBeVisible()
  await expect(notas).toContainText('³ Fonte final.')
  await page.getByRole('button', { name: 'Tamanho real' }).click()
  await expect(page.locator('.pagina-navegacao:visible').getByText('Página 2 de 2')).toBeVisible()
  await expect(notas).toContainText('³ Fonte final.')
  expect(Object.keys(edicao!.conteudo.composicao!.notas)).toHaveLength(3)
  await page.getByRole('button', { name: 'Editar', exact: true }).click()
  const numeracao = page.getByRole('button', { name: 'Numeração de linhas' })
  const numeros = page.locator('.numeros-da-folha span:visible')
  const navegacao = page.locator('.pagina-navegacao:visible')
  await numeracao.click()
  await page.getByRole('menuitemradio', { name: 'Sequência contínua' }).click()
  await expect(numeros.first()).toHaveText('1')
  await navegacao.getByRole('button', { name: 'Próxima' }).click()
  await expect(navegacao.getByText('Página 2 de 2')).toBeVisible()
  await expect.poll(async () => Number(await numeros.first().textContent())).toBeGreaterThan(1)
  const distancia = await numeros.first().evaluate(numero => {
    const corpo = numero.closest('.corpo')!
    const folha = numero.closest('.pagina-folha')!
    const zoom = folha.getBoundingClientRect().width / parseFloat(getComputedStyle(folha).width)
    return (corpo.getBoundingClientRect().left - numero.getBoundingClientRect().right) / zoom * 2.54 / 96
  })
  expect(distancia).toBeCloseTo(.5, 2)
  await numeracao.click()
  await page.getByRole('menuitemradio', { name: 'Reiniciar a cada página' }).click()
  await expect(numeros.first()).toHaveText('1')
  await page.getByRole('button', { name: 'Salvar documento' }).click()
  await expect(page.getByText('Minuta salva')).toBeVisible()
  expect(edicao!.conteudo.composicao!.pagina.numeracao_linhas).toBe('por_pagina')
  await page.getByRole('button', { name: 'Prévia', exact: true }).click()
  await expect(numeros.first()).toHaveText('1')
  await navegacao.getByRole('button', { name: 'Próxima' }).click()
  await expect(numeros.first()).toHaveText('1')
  await page.getByRole('button', { name: 'Editar', exact: true }).click()
  await numeracao.click()
  await page.getByRole('menuitemradio', { name: 'Sem numeração' }).click()
  await expect(numeros).toHaveCount(0)
  expect(erros).toEqual([])
})
