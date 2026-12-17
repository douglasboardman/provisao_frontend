import { expect, test } from '@playwright/test'

const ausente = { pessoa_id: '0', papeis: ['SECRETARIO'], presente: false, pode_propor: true }

test.beforeEach(async ({ page }) => {
  const data = '2026-11-15'
  const orgao = { id: 'conselho', nome: 'Conselho', sigla: 'CON', tipo: 'CONSELHO', constituicao: 'OFICIAL',
    ativo: true, finalidade: 'Administração eclesiástica', data_criacao: null }
  const contexto = { id: 'ctx', nome: orgao.nome, tipo: 'ORGAO', orgao_id: orgao.id, orgao, pode_preparar: true, pode_agendar: true }
  const modelo = { id: 'modelo', finalidade: 'Tratativas administrativas e eclesiásticas', revisao: 1,
    configuracao: { tipo: 'Regular ou Periódica', primeira: 'Composição e maioria absoluta',
      referencia: 'Integrantes do órgão/unidade', fundamentacao: 'Regimento do Conselho' } }
  const pessoas = ['Ana Souza', 'Bento Dias', 'Carlos Alberto Santos de Oliveira', 'Diana Lima']
    .map((nome_completo, i) => ({ id: String(i), nome_completo }))
  const reuniao = { id: 'reuniao', data, revisao: 1, local_efetivo_id: 'local', modalidade: 'REGULAR', contexto_id: contexto.id,
    participantes: [{ ...ausente, retrato: { nome: pessoas[0].nome_completo } }], itens_pauta: [],
    dados: { data, local: 'Sede', situacao: 'AGENDADA', horario_previsto: '11:00', pauta: 'Eleição',
      modelo_reuniao_id: modelo.id, modelo_reuniao: modelo, formato: 'Presencial', carater: 'Regular', convocacao: 'Primeira',
      modalidade: 'REGULAR', universo_informado: 0, quorum_minimo: 0, participantes: [ausente], resultado: '' } }
  const headers = { 'Access-Control-Allow-Origin': 'http://127.0.0.1:4179', 'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'content-type,x-provisao-request', 'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS' }
  await page.route('http://localhost:3000/**', route => {
    const req = route.request()
    const { pathname, searchParams } = new URL(req.url())
    const responder = (json: unknown) => route.fulfill({ headers, json })
    if (req.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    if (pathname === '/auth/profile') return responder({ sub: 'redator', igreja_id: 'igreja', perfil: 'ADMINISTRADOR' })
    if (pathname === '/autorizacao/navegacao') return responder({ permissoes: { orgaos: ['view'], secretaria: ['view'], pessoas: ['view'], 'locais-reuniao': ['view', 'create', 'edit'] } })
    if (pathname === '/orgaos/relogio') return responder({ data_operacional: data, data_utc: data, fuso_iana: 'America/Sao_Paulo', data_no_fuso: data })
    if (pathname === '/orgaos') return responder({ itens: [orgao], proximo_cursor: null })
    if (pathname === '/orgaos/conselho') return responder({ orgao, contexto_id: contexto.id, contexto_modelos_reuniao_id: contexto.id, data_referencia: data,
      vigente_na_data: true, consulta_nominal: true, composicao: null, cargos_configurados: [], politicas: [], ocupacoes: [], participacoes: [] })
    if (pathname === '/secretaria/contextos') return responder([contexto])
    if (pathname === '/pessoas') return responder(pessoas)
    if (pathname.endsWith('/documentos/consulta')) return responder({ itens: [], tem_proxima: false })
    if (pathname.endsWith('/locais')) return responder([{ id: 'local', descritivo: 'Templo', endereco_extenso: 'Rua das Flores, 45, Centro', endereco_declarativo: 'na sede' }])
    if (pathname.endsWith('/modelos-reuniao')) return responder([modelo])
    if (pathname.endsWith('/reunioes')) return responder([{ ...reuniao,
      dados: { ...reuniao.dados, local: 'Sede da igreja, Rua das Flores, 45, Centro, Cidade, RS' } }])
    if (pathname.endsWith('/reunioes/reuniao')) return responder(reuniao)
    if (pathname.endsWith('/reuniao/integrantes')) {
      expect(searchParams.get('data')).toBe(data)
      return responder(pessoas.map(p => p.id))
    }
    if (pathname.endsWith('/reuniao/previa-quorum')) {
      const presentes = req.postDataJSON().presentes.length
      return responder({ presentes, habilitados_presentes: presentes, universo: 4, quorum: { minimo: 3, atingido: presentes >= 3 } })
    }
    return responder([])
  })
})

test('as ações da tabela se adaptam à coluna e mantêm o nome e o foco', async ({ page }) => {
  await page.setViewportSize({ width: 2050, height: 960 })
  await page.goto('/orgaos?orgao=conselho&secao=reunioes')
  const tabela = page.getByRole('table', { name: 'Reuniões cadastradas' })
  const consultar = tabela.getByRole('button', { name: 'Consultar', exact: true })
  const editar = tabela.getByRole('button', { name: 'Editar', exact: true })
  const dica = page.getByRole('tooltip')
  await expect(consultar).toBeVisible()
  await page.evaluate(() => document.fonts.ready)

  async function conferir(compacto: boolean) {
    for (const botao of [consultar, editar]) {
      await expect(botao.locator('svg')).toBeVisible()
      await expect.poll(() => botao.evaluate(b => b.offsetWidth < 50)).toBe(compacto)
      await expect(botao).toHaveCSS('height', '31px')
    }
  }

  await conferir(false)
  await page.setViewportSize({ width: 1799, height: 960 })
  await conferir(true)
  await page.getByRole('button', { name: 'Recolher menu' }).click()
  await conferir(false)
  await page.getByRole('button', { name: 'Exibir menu', exact: true }).click()
  await conferir(true)
  await consultar.hover()
  await expect(dica).toHaveText('Consultar')
  await page.mouse.move(0, 0)
  await consultar.focus()
  await page.keyboard.press('Tab')
  await expect(editar).toBeFocused()
  await expect(dica).toHaveText('Editar')
  await page.keyboard.press('Escape')
  await expect(dica).toBeHidden()

  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await conferir(true)
    await expect.poll(() => tabela.evaluate(t => t.scrollWidth - t.parentElement!.clientWidth)).toBeLessThanOrEqual(1)
  }
  await page.setViewportSize({ width: 2050, height: 960 })
  await conferir(false)
  await expect(editar).toBeFocused()
  await editar.press('Enter')
  await expect(page.getByRole('tab', { name: 'Realização' })).toBeVisible()
})

test('inclui integrantes sem sobrescrever ausências e recalcula a presença e o quórum', async ({ page }) => {
  await page.setViewportSize({ width: 1706, height: 1358 })
  await page.goto('/orgaos?orgao=conselho&secao=reunioes&reuniao=reuniao')
  await page.getByRole('button', { name: 'Editar reunião' }).click()
  await page.getByRole('tab', { name: 'Realização' }).click()
  await page.getByLabel('Situação da reunião').selectOption('ENCERRADA')
  await page.getByRole('button', { name: /Incluir integrantes como presentes/ }).click()
  await expect(page.getByLabel('Total de presentes')).toHaveValue('3')
  await expect(page.getByLabel('Universo de habilitados')).toHaveValue('4')
  await expect(page.getByLabel('Quórum mínimo')).toHaveValue('3')
  await expect(page.getByText(/Quórum atingido/)).toBeVisible()
  const ausenteNaLista = page.getByRole('group', { name: 'Ana Souza' })
  await expect(ausenteNaLista.getByLabel('Presente', { exact: true })).not.toBeChecked()
  await expect(ausenteNaLista.getByLabel('Pode apresentar propostas')).toBeChecked()
  await page.getByRole('button', { name: /Papéis de Bento Dias/ }).click()
  await page.getByRole('menuitemcheckbox', { name: 'Presidente' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /Papéis de Bento Dias/ })).toHaveText('Participante, Presidente')
  const painel = page.getByRole('tabpanel', { name: 'Realização' })
  for (const width of [1706, 900, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(painel).toBeVisible()
    await expect.poll(() => painel.evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1)
  }
  await page.getByRole('group', { name: 'Diana Lima' }).getByLabel('Presente', { exact: true }).uncheck()
  await expect(page.getByLabel('Total de presentes')).toHaveValue('2')
  await expect(page.getByText(/Quórum não atingido/)).toBeVisible()
  await page.getByLabel('Calcular pela lista de presença').uncheck()
  await page.getByLabel('Universo de habilitados').fill('12')
  await page.getByLabel('Total de presentes').fill('7')
  await page.getByRole('button', { name: 'Remover participante Diana Lima' }).click()
  await expect(page.getByLabel('Total de presentes')).toHaveValue('7')
  await page.getByLabel('Calcular pela lista de presença').check()
  await expect(page.getByLabel('Total de presentes')).toHaveValue('2')
  await expect(page.getByLabel('Universo de habilitados')).toHaveValue('4')
  const gravacao = page.waitForRequest(r => r.method() === 'PATCH' && r.url().endsWith('/reunioes/reuniao'))
  await page.getByRole('button', { name: 'Salvar reunião' }).click()
  const { dados } = (await gravacao).postDataJSON()
  expect(dados).toMatchObject({ total_presentes: 2, universo_informado: 4, quorum_minimo: 3, quorum_automatico: true })
  expect(dados.participantes).toHaveLength(3)
  expect(dados.participantes[0]).toEqual(ausente)
})

test('o link de ação com ícone à direita conserva o destino e o nome em tela estreita', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 })
  await page.goto('/orgaos?orgao=conselho')
  const link = page.getByRole('link', { name: 'Abrir contexto documental' })
  await expect(link).toHaveAttribute('href', '/acervo?contexto=ctx')
  await expect(link.locator('svg')).toBeVisible()
  await expect.poll(() => link.evaluate(a => a.offsetWidth)).toBeLessThan(60)
  await link.focus()
  await expect(page.getByRole('tooltip')).toHaveText('Abrir contexto documental')
  await page.setViewportSize({ width: 1600, height: 900 })
  await expect.poll(() => link.evaluate(a => a.offsetWidth)).toBeGreaterThan(200)
  await expect(page.getByRole('tooltip')).toBeHidden()
  await expect(link).toBeFocused()
})
