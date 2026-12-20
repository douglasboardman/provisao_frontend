import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'

const usuario = {
  sub: 'u',
  igreja_id: 'i',
  perfil: 'COMUM',
  username: 'Pessoa de exemplo',
  login: 'pessoa@example.invalid',
}
const contexto = {
  id: 'assembleia',
  nome: 'Assembleia de exemplo',
  sigla: 'AG',
  tipo: 'ASSEMBLEIA_GERAL',
  orgao: null,
  pode_preparar: true,
  pode_gerir_modelos: true,
  pode_editar_ata_legada: true,
}
const versao = {
  id: 'v',
  numero: 1,
  revisao_conteudo: 1,
  assunto: 'Planejamento anual',
  data_documento: '2026-02-10',
  reuniao_id: 'r',
  modelo: null,
  conteudo: { teor: 'Primeiro parágrafo.\n\nSegundo parágrafo.', campos: {} },
  descritores: {},
  arrolados: [],
  resolucoes: [],
  deliberacoes: [],
  anexos: [],
}
const documento = {
  id: 'ata',
  contexto_id: contexto.id,
  versao_atual: 1,
  estado: 'APROVADO',
  tipo: 'ATA',
  revisao: 1,
  numero: 3,
  ano: 2026,
  sigla: 'AG',
  versoes: [versao],
}
const atasConselho = [
  { ...documento, id: 'ata-conselho', contexto_id: 'conselho', estado: 'EM_EDICAO', aprovada_pelos_presentes: true,
    encaminhado_em: '2026-11-15', numero: 162, sigla: 'CIPU', numero_formatado: '162/2026/CIPU', livro: null,
    modelo_nome: 'Ata de reunião regular' },
  { ...documento, id: 'ata-legada', contexto_id: 'conselho', estado: 'LEGADA_CONFERIDA', numero: null,
    livro: { numero: 3, serie: 'ATA_PADRAO' }, versoes: [{ ...versao, numero_original: '161' }] },
  { ...documento, id: 'ata-livro', contexto_id: 'conselho', numero: 160,
    identificacao_livro: 'Ata nº 160 · Livro nº 2 · Conselho · ATA_PADRAO', livro: { numero: 2, serie: 'ATA_PADRAO' } },
  { ...documento, id: 'ata-sem-numero', contexto_id: 'conselho', estado: 'LEGADA_CONFERIDA', numero: null,
    versoes: [{ ...versao, numero_original: null }] },
  { ...documento, id: 'minuta', contexto_id: 'conselho', estado: 'EM_EDICAO', numero: null, numero_formatado: null },
]
const livro = {
  contexto_id: contexto.id,
  id: 'livro',
  numero: 1,
  serie: 'ATA_ASSEMBLEIA',
  titular: contexto.nome,
  estado: 'ABERTO',
  modalidade: 'ELETRONICO',
  perfil: 'LOCAL_V1',
  capacidade_folhas: 50,
  capacidade_faces: 100,
  faces_por_folha: 2,
  reserva_exame: 1,
  termos: [],
  registros: [
    {
      id: 'registro',
      ordem: 1,
      natureza: 'ATA_ORIGINAL',
      estado: 'EFETIVADO',
      versao: { documento_id: documento.id, assunto: versao.assunto, numero: 1 },
      inicio: { folha: 1, face: 'FRENTE' },
      fim: { folha: 2, face: 'VERSO' },
      posicao_inicio: 1,
      posicao_fim: 4,
      numero_visivel_inicio: 1,
    },
  ],
  eventos: [],
  complementos: [],
  totais: {
    total_atas: 2,
    paginas_utilizadas: 10,
    folhas_utilizadas: 5,
    saldo_faces: 90,
    saldo_folhas: 45,
    pendencias: 0,
    ultima_posicao: 10,
  },
}

async function capturar(page: Page, tela: string) {
  const destino = process.env.PROVISAO_CAPTURAS
  if (!destino) return
  await mkdir(destino, { recursive: true })
  await page.screenshot({
    path: join(destino, tela + '-' + page.viewportSize()?.width + '.png'),
    animations: 'disabled',
  })
}

async function preparar(page: Page) {
  const erros: string[] = []
  page.on('pageerror', (erro) => erros.push(erro.message))
  await page.route('http://localhost:3000/**', (route) => {
    const url = new URL(route.request().url())
    const conselho = url.searchParams.get('contexto') === 'conselho'
    const atas = conselho ? atasConselho : url.searchParams.get('contexto') === 'assembleia' ? [documento] : []
    const outros = conselho ? [{ ...documento, id: 'carta', tipo: 'OUTRO', modelo_nome: 'Carta', numero: null }] : []
    const respostas: Record<string, unknown> = {
      '/auth/profile': usuario,
      '/autorizacao/dashboard': { modelo: 'padrao', indicadores: { pessoas: 1, acoes: 0, contas: 0, lancamentos: 0 } },
      '/autorizacao/navegacao': { exibir_data_referencia: true, permissoes: { oficiais: ['view'], orgaos: ['view'], secretaria: ['view'], pessoas: ['view'] } },
      '/oficiais/meu-acesso-sensivel': {},
      '/oficiais': {
        itens: [
          {
            id: 'd',
            ativo: true,
            tipo: 'DIACONO',
            pessoa: { id: 'p', nome_completo: 'Diácono de exemplo' },
          },
        ],
        proximo_cursor: null,
      },
      '/oficiais/mandatos-vigentes': [
        {
          id: 'm',
          data_posse: '2025-01-01',
          termino_previsto: '2027-01-01',
          termino_efetivo: null,
          oficial: { tipo: 'DIACONO', pessoa: { nome_completo: 'Diácono de exemplo' } },
        },
      ],
      '/orgaos': {
        itens: [
          {
            id: 'un',
            tipo: 'UNIDADE_MINISTERIAL',
            constituicao: 'DESIGNACAO',
            ativo: true,
            nome: 'Unidade de exemplo',
            sigla: 'UE',
          },
        ],
        proximo_cursor: null,
      },
      '/orgaos/relogio': { data_operacional: '2026-11-20', fuso_iana: 'America/Sao_Paulo' },
      '/perfil': {
        igreja: 'Igreja de exemplo',
        pessoa: {
          nome_completo: 'Pessoa de exemplo',
          data_nascimento: '1992-01-03',
          email: 'pessoa@example.invalid',
          cidade: 'Cidade de exemplo',
        },
        familia: {
          nome_familia: 'Família de exemplo',
          pessoas: [
            { id: 'p', nome_completo: 'Pessoa de exemplo' },
            { id: 'p2', nome_completo: 'Integrante de exemplo' },
          ],
        },
        contribuicoes: [{ id: 'c', valor: '34.50', data_transacao: '2026-02-10' }],
        eventos: [],
        reunioes: [],
        mandatos: [],
        proposicoes: [],
      },
      '/secretaria/contextos': [
        contexto,
        { ...contexto, id: 'conselho', nome: 'Conselho de exemplo', sigla: 'CIPU', tipo: 'ORGAO', orgao: { tipo: 'CONSELHO', ativo: true } },
      ],
      '/secretaria/documentos': url.searchParams.get('contexto') === 'assembleia' ? [documento] : [],
      '/secretaria/documentos/consulta': {
        itens: url.searchParams.get('estado') ? [] : url.searchParams.get('tipo') === 'ATA' ? atas : outros,
        tem_proxima: false,
      },
      '/secretaria/documentos/ata': documento,
      '/secretaria/cabecalhos-rodapes': { itens: [], tem_proxima: false },
      '/secretaria/reunioes/r': {
        dados: { pauta: 'Revisão do calendário', data: '2026-02-09', local: 'Salão' },
      },
      '/secretaria/livros': [livro],
      '/secretaria/livros/livro': livro,
      '/lancamentos': { data: [], meta: { total: 0 } },
    }
    const headers = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:4179',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'content-type,x-provisao-request',
    }
    return route.request().method() === 'OPTIONS'
      ? route.fulfill({ status: 204, headers })
      : route.fulfill({ headers, json: respostas[url.pathname] ?? [] })
  })
  return erros
}

for (const largura of [320, 390, 768, 1440]) {
  test(`Perfil, navegação e segurança em ${largura}px`, async ({ page }) => {
    const erros = await preparar(page)
    await page.setViewportSize({ width: largura, height: 900 })
    await page.goto('/dashboard')
    if (largura < 992) {
      const menu = page.getByRole('button', { name: 'Abrir menu' })
      await menu.click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(menu).toBeFocused()
    }
    await page.getByRole('button', { name: 'Menu da conta' }).click()
    await page.getByRole('menuitem', { name: 'Meu perfil' }).click()
    await expect(page).toHaveURL(/\/perfil$/)
    await expect(page.getByRole('heading', { name: 'Dados pessoais e contato' })).toBeVisible()
    await capturar(page, 'perfil')
    await page.getByRole('button', { name: 'Vida eclesiástica' }).click()
    await expect(page.getByText('Nenhuma presença registrada.')).toBeVisible()
    await page.getByRole('button', { name: 'Contribuições' }).click()
    await expect(page.getByText(/34,50/)).toBeVisible()
    await page.getByRole('button', { name: 'Segurança' }).click()
    await page.getByLabel('Senha atual', { exact: true }).fill('senha-de-exemplo')
    await page.getByLabel('Nova senha', { exact: true }).fill('nova-de-exemplo')
    await page.getByLabel('Confirmar nova senha').fill('diferente')
    await page.getByRole('button', { name: 'Alterar senha' }).click()
    await expect(page.getByRole('alert')).toContainText('confirmação')
    expect(erros).toEqual([])
  })

  test(`Mandatos, contextos, leitura de ata e acervo em ${largura}px`, async ({ page }) => {
    test.skip(
      process.env.VITE_FEATURE_SECRETARIA !== 'true' ||
        process.env.VITE_FEATURE_GOVERNANCA !== 'true' ||
        process.env.VITE_FEATURE_ORGAOS !== 'true' ||
        process.env.VITE_FEATURE_SECRETARIA_LIVROS !== 'true',
      'Exige módulos institucionais e livros.',
    )
    const erros = await preparar(page)
    await page.setViewportSize({ width: largura, height: 900 })
    await page.goto('/oficiais')
    await page.getByRole('tab', { name: 'Diáconos', exact: true }).click()
    await page.getByLabel('Data de referência').fill('2026-01-01')
    await expect(page.getByRole('progressbar')).toHaveAttribute('value', '50')
    await capturar(page, 'oficiais')
    await page.goto('/orgaos')
    await page.getByLabel('Filtrar por tipo').selectOption('CONSELHO')
    await expect(page.getByText('Nenhum órgão deste tipo nesta página.')).toBeVisible()
    await page.getByLabel('Filtrar por tipo').selectOption('UNIDADE_MINISTERIAL')
    await expect(page.getByText('Unidade de exemplo (UE)')).toBeVisible()
    await capturar(page, 'orgaos')
    await page.goto('/acervo')
    await page.getByLabel('Contexto documental').selectOption('conselho')
    const tabela = page.getByRole('table', { name: 'Atas do contexto' })
    const numeros = tabela.locator('td[data-label="Número"]')
    await expect(numeros).toHaveText(['162', '161', '160', 'S/N', 'S/N'])
    await expect(tabela.locator('th')).toHaveText(['Tipo', 'Número', 'Data', 'Livro Nº', 'Assunto', 'Situação', 'Ações'])
    await expect(tabela.locator('tbody tr').first().locator('td').first()).toHaveText('Ata')
    await expect(tabela.locator('td[data-label="Livro Nº"]')).toHaveText(['—', '003', '002', '—', '—'])
    await expect(page.getByText('Aprovada pelos presentes')).toBeVisible()
    await tabela.scrollIntoViewIfNeeded()
    await capturar(page, 'atas-conselho')
    await page.getByRole('button', { name: 'Outros documentos', exact: true }).click()
    await expect(page.locator('td[data-label="Modelo"]')).toHaveText(['Carta'])
    const outros = page.getByRole('table', { name: 'Outros documentos do contexto' })
    await expect(outros.locator('td').first()).toHaveText('Outro')
    await expect(outros.locator('td').nth(1)).toHaveText('S/N')
    await page.getByRole('button', { name: 'Atas', exact: true }).click()
    await page.getByLabel('Contexto documental').selectOption('assembleia')
    await expect(page.getByRole('button', { name: 'Atas', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(numeros).toHaveText(['003/2026/AG'])
    await page.getByRole('button', { name: 'Outros documentos', exact: true }).click()
    await expect(page).toHaveURL(/tipo=OUTRO/)
    await expect(page.getByText('Nenhum documento encontrado.')).toBeVisible()
    await page.getByRole('button', { name: 'Atas', exact: true }).click()
    await expect(page.getByRole('table', { name: 'Atas do contexto' })).toBeVisible()
    await page.getByLabel('Situação').selectOption('EXPEDIDO')
    await page.getByRole('button', { name: 'Pesquisar' }).click()
    await expect(page).toHaveURL(/estado=EXPEDIDO/)
    await expect(page.getByText('Nenhum documento encontrado.')).toBeVisible()
    await page.getByLabel('Situação').selectOption('andamento')
    await page.getByRole('button', { name: 'Pesquisar' }).click()
    const ficha = page.getByRole('button', { name: 'Visualizar ficha' })
    await expect(ficha).toBeVisible()
    await capturar(page, 'secretaria')
    await ficha.click()
    await expect(page.getByRole('dialog')).toContainText('Revisão do calendário')
    await expect(page.getByRole('dialog')).not.toContainText('Primeiro parágrafo.')
    await page.keyboard.press('Escape')
    await expect(ficha).toBeFocused()
    await page.getByRole('button', { name: 'Abrir documento' }).click()
    await expect(page).toHaveURL(/acervo\/assembleia\/documentos\/ata$/)
    await page.reload()
    await expect(page.getByText('Segundo parágrafo.', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Dados do documento' })).toBeVisible()
    const teor = page.getByText('Segundo parágrafo.', { exact: true })
    await expect(teor).toHaveCSS('font-family', /, serif$/)
    await expect(page.locator('.doc-sheet h3').first()).toHaveCSS('font-family', /, serif$/)
    await page.emulateMedia({ media: 'print' })
    await expect(teor).toHaveCSS('font-family', /, serif$/)
    await page.emulateMedia({ media: 'screen' })
    await capturar(page, 'documento')
    await page.getByRole('button', { name: 'Voltar ao contexto' }).click()
    await page.getByRole('tab', { name: 'Livros' }).click()
    await page.getByRole('button', { name: 'Consultar livro' }).click()
    await expect(page.getByRole('progressbar')).toHaveAttribute('value', '5')
    await capturar(page, 'livro')
    expect(await page.locator('main#conteudo').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    )
    await page.getByRole('tab', { name: 'Registros', exact: true }).click()
    await page.getByRole('region', { name: 'Registros do livro' }).getByRole('button', { name: 'Abrir documento' }).click()
    await expect(page.getByRole('heading', { name: 'Dados do documento' })).toBeVisible()
    await page.getByRole('button', { name: 'Voltar ao contexto' }).click()
    await expect(page.getByRole('button', { name: 'Voltar ao acervo' })).toBeVisible()
    await page.getByRole('button', { name: 'Voltar ao acervo' }).click()
    await expect(page.getByRole('button', { name: 'Consultar livro' })).toBeVisible()
    expect(erros).toEqual([])
  })
}

test('seletores internos destacam a opção ativa e acompanham a navegação pelo teclado', async ({ page }) => {
  test.skip(process.env.VITE_FEATURE_SECRETARIA !== 'true', 'Exige a Secretaria.')
  const erros = await preparar(page)
  await page.setViewportSize({ width: 320, height: 900 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/acervo?contexto=assembleia')
  const principal = page.getByRole('tablist', { name: 'Seções do Acervo Documental' })
  const seletor = page.locator('.controle-segmentado-viewport--dados:visible')
  const indicador = seletor.locator('.controle-segmentado__indicador')
  await expect(principal.locator('.controle-segmentado__indicador')).toHaveCSS('border-bottom-style', 'solid')
  await expect(seletor).toHaveCSS('box-shadow', /inset/)
  await expect(indicador).not.toHaveCSS('box-shadow', 'none')
  await expect(indicador).toHaveCSS('transition-duration', '0s')
  const outros = seletor.getByRole('button', { name: 'Outros documentos' })
  await outros.click()
  await expect(outros).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => indicador.boundingBox()).toEqual(await outros.boundingBox())

  await principal.getByRole('tab', { name: 'Modelos' }).click()
  const modelos = seletor.getByRole('tablist', { name: 'Modelos do contexto' })
  const primeira = modelos.getByRole('tab', { name: 'Modelos cadastrados' })
  const ultima = modelos.getByRole('tab', { name: 'Cabeçalhos e rodapés' })
  const direita = page.getByRole('button', { name: 'Rolar abas Modelos do contexto para a direita' })
  await expect(direita).toBeVisible()
  await primeira.press('End')
  await expect(ultima).toBeFocused()
  await expect(ultima).toHaveAttribute('aria-selected', 'true')
  await expect(ultima).toBeInViewport({ ratio: 1 })
  await expect.poll(() => indicador.boundingBox()).toEqual(await ultima.boundingBox())
  await expect(direita).toBeHidden()
  await capturar(page, 'modelos-seletor')
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(primeira).toBeInViewport({ ratio: 1 })
  await expect(ultima).toBeInViewport({ ratio: 1 })
  await expect(seletor.getByRole('button', { name: /Rolar abas/ })).toHaveCount(0)
  expect(erros).toEqual([])
})

test('secretário corrige dados da ata legada, reunião, arrolados e resoluções sem reenviar o PDF', async ({ page }) => {
  await preparar(page)
  const reuniao = { data: '2026-02-09', local: 'Salão', modalidade: 'AGO', inicio: null, fim: null, pauta: 'Pauta anterior' }
  const legada = { ...versao, numero_original: null, fonte_congelada: { legado: {
    reuniao, autoridade: 'Secretaria', operador: 'Secretário', evidencia: 'Original', conferido_em: '2026-02-10',
  } } }
  const headers = {
    'Access-Control-Allow-Origin': 'http://127.0.0.1:4179', 'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, PATCH, OPTIONS', 'Access-Control-Allow-Headers': 'content-type,x-provisao-request',
  }
  await page.route('**/secretaria/documentos/ata', route => route.fulfill({ headers, json: {
    ...documento, estado: 'LEGADA_CONFERIDA', numero: null, versoes: [legada],
  } }))
  await page.route('**/pessoas', route => route.fulfill({ headers, json: [{ id: 'p1', nome_completo: 'Pessoa de teste' }] }))
  await page.route('**/secretaria/atas-legadas/ata', route => route.request().method() === 'OPTIONS'
    ? route.fulfill({ status: 204, headers }) : route.fulfill({ headers, json: { id: 'ata', revisao: 2 } }))
  await page.goto('/acervo/assembleia/documentos/ata')
  await page.getByRole('button', { name: 'Editar ata legada' }).click()
  await expect(page.getByLabel('Teor conferido')).toHaveValue(versao.conteudo.teor)
  await page.getByLabel('Número original (se houver)').fill('18')
  await page.getByLabel('Teor conferido').fill('Transcrição revisada.')
  await page.getByLabel('Pauta histórica').fill('Pauta revisada')
  await page.getByLabel('Adicionar arrolado').fill('teste')
  await page.getByRole('option', { name: 'Pessoa de teste' }).click()
  await page.getByRole('button', { name: 'Arrolar pessoa' }).click()
  await page.getByRole('button', { name: 'Adicionar resolução' }).click()
  await page.getByLabel('Assunto da resolução').fill('Orçamento')
  await page.getByLabel('Texto deliberado').fill('Aprovação do orçamento.')
  await page.getByRole('dialog').getByRole('button', { name: 'Inserir resolução' }).click()
  const envio = page.waitForRequest(r => r.method() === 'PATCH' && r.url().endsWith('/atas-legadas/ata'))
  await page.getByRole('button', { name: 'Salvar alterações' }).click()
  expect((await envio).postDataJSON()).toMatchObject({
    numero_original: '18', teor: 'Transcrição revisada.', reuniao: { pauta: 'Pauta revisada' },
    arrolados: [{ pessoa_id: 'p1' }], resolucoes: [{ assunto: 'Orçamento' }], revisao: 1,
  })
  await expect(page.getByRole('button', { name: 'Editar ata legada' })).toBeVisible()
})

test('menu responsivo, busca com permissões e foco por teclado', async ({ page }) => {
  const erros = await preparar(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 992, height: 800 })
  await page.goto('/dashboard')
  const menu = page.locator('#menu-fixo')
  const assinatura = page.getByRole('img', { name: 'ProVisão', exact: true })
  await expect(menu).toHaveCSS('width', '250px')
  await assinatura.evaluate((img: HTMLImageElement) => img.decode())
  await expect(assinatura).toHaveAttribute('src', /^data:image\/svg\+xml|\.svg(?:\?|$)/)
  expect(await assinatura.boundingBox()).toMatchObject({ width: 118, height: 22 })
  await page.getByRole('button', { name: 'Recolher menu' }).click()
  await expect(menu).toHaveCSS('width', '0px')
  await page.getByRole('button', { name: 'Exibir menu' }).click()
  await expect(menu).toHaveCSS('width', '250px')
  const busca = page.getByRole('button', { name: 'Buscar no menu' })
  await busca.click()
  await page.getByRole('searchbox').fill('contas')
  await expect(page.getByText('Nenhuma área encontrada.')).toBeVisible()
  await page.getByRole('searchbox').fill('pessoas')
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Pessoas', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(busca).toBeFocused()
  for (const width of [320, 390, 768, 991]) {
    await page.setViewportSize({ width, height: 800 })
    await page.getByRole('button', { name: 'Abrir menu' }).click()
    await expect(page.getByRole('dialog')).toHaveCSS('width', width + 'px')
    expect(await assinatura.boundingBox()).toMatchObject({ width: 118, height: 22 })
    await page.keyboard.press('Escape')
  }
  expect(erros).toEqual([])
})

test('catálogo usa diálogos reais e cancela sem executar a ação', async ({ page }) => {
  await page.goto('/design.html')
  await page.getByRole('button', { name: 'Atualizar' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveCount(0)
  await page.getByRole('button', { name: 'Atualizar' }).click()
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Alterações salvas')
})

test('alinhamento e largura útil nas transições do menu e do login', async ({ page }) => {
  const erros = await preparar(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const rota of ['/login', '/dashboard', '/design.html']) {
    await page.goto(rota)
    await page.locator('h1').first().waitFor()
    await page.evaluate(() => document.fonts.ready)
    for (const width of [320, 360, 390, 575, 576, 640, 767, 768, 800, 991, 992, 1023, 1024, 1199, 1200, 1366, 1440, 1840, 2560]) {
      await page.setViewportSize({ width, height: 840 })
      const excedentes = await page.locator('html, main, .app-content, .workspace, .surface, .acesso-principal')
        .evaluateAll(els => els.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className || el.tagName))
      expect(excedentes, rota + ' em ' + width + 'px').toEqual([])
      if (rota === '/login') {
        expect(await page.locator('.acesso-marca').isVisible()).toBe(width >= 768)
      }
      if (rota === '/dashboard') {
        const medidas = await page.evaluate(() => {
          const caixa = (q: string) => document.querySelector(q)!.getBoundingClientRect()
          return {
            altura: caixa('.barra-superior').height,
            menu: caixa('#menu-fixo').width,
            iconeTitulo: caixa('.workspace-hero .hero-icon svg').width,
            diferenca: Math.abs(caixa('.workspace-hero').left - Array.from(document.querySelectorAll('.barra-superior button')).find(btn => btn.clientWidth)!.getBoundingClientRect().left),
          }
        })
        expect(medidas.altura).toBe(68)
        expect(medidas.menu).toBe(width >= 992 ? 250 : 0)
        expect(medidas.iconeTitulo).toBe(width >= 576 ? 40 : 32)
        expect(medidas.diferenca).toBeLessThan(1)
      }
    }
  }
  expect(erros).toEqual([])
})

test('só recolhe o rótulo de uma ação com ícone quando falta espaço no contêiner', async ({ page }) => {
  await page.goto('/design.html')
  const salvar = page.getByRole('button', { name: 'Salvar', exact: true })
  const atualizar = page.getByRole('button', { name: 'Atualizar', exact: true })
  await expect(salvar).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const largura = await salvar.evaluate(b => b.offsetWidth)
  await salvar.evaluate(b => { b.parentElement!.style.width = '68px' })
  await expect.poll(() => salvar.evaluate(b => b.offsetWidth)).toBeLessThan(60)
  await expect(salvar.locator('svg')).toBeVisible()
  await expect(atualizar).toHaveText('Atualizar')
  await expect(atualizar).toBeVisible()
  await salvar.focus()
  await expect(page.getByRole('tooltip')).toHaveText('Salvar')
  await page.keyboard.press('Escape')
  await salvar.evaluate(b => { b.parentElement!.style.removeProperty('width') })
  await expect.poll(() => salvar.evaluate(b => b.offsetWidth)).toBe(largura)
  await expect(salvar).toBeFocused()
  await salvar.press('Enter')
  await expect(page.getByText('Alterações salvas').first()).toBeVisible()
})
