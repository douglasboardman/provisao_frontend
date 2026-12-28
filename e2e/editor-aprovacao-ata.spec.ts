import { expect, test } from '@playwright/test'
import { novaPagina } from '../src/api/pagina'

test('o redator registra a aprovação dos presentes e pode reabrir a minuta antes da coleta', async ({ page }) => {
  const data = '2026-01-20'
  const contexto = { id: 'conselho', nome: 'Conselho', tipo: 'ORGAO', editor_pagina: true, pode_preparar: true,
    pode_deliberar: false, pode_aprovar: false, orgao: { tipo: 'CONSELHO', constituicao: 'OFICIAL' } }
  const modelo = { id: 'modelo-ata', numero: 1, tipo: 'ATA', finalidade: 'ATA_REUNIAO',
    configuracao: { perfil: 'ATA_PADRAO', campos_obrigatorios: [], obrigatorios_biblioteca: [], resolucoes: 'OPCIONAL' } }
  const conteudo = { campos: {}, teor: 'Ata da reunião.', arrolados: [{ pessoa_id: 'ana', papeis: ['PARTICIPANTE'],
    cargo_id: null, cargos_ids: [], assina: false, obrigatorio: false, responsavel: false, fundamento: '' }], anexos: [], composicao: novaPagina(),
    comparecimento: { automatico: false, listas: { geral: ['ana', 'paulo'] }, nomes: { ana: 'Ana', paulo: 'Paulo' } },
    efetivos: { presentes: 2, fim: '2099-01-20T21:30:00.000Z' },
    mesa_ata: {} as Record<string, string>, numeracao_minuta: { modo: 'SEQUENCIAL', numero: 162 } }
  const reuniao = { id: 'reuniao', data, modalidade: 'ORDINARIA', revisao: 1, itens_pauta: [],
    participantes: [{ pessoa_id: 'beatriz', presente: true, papeis: ['PRESIDENTE'], retrato: { nome: 'Beatriz' } }],
    dados: { data, local: 'Sede', situacao: 'ENCERRADA', participantes: [] } }
  let aprovada = false
  let revisao = 1
  let recusarGravacao = true
  const erroGravacao = 'Seleção inválida para o campo Responsável pela oração de encerramento.'
  const errosColeta = ['Ana: informe um e-mail individual válido no cadastro de Pessoas.', 'Paulo: informe um e-mail individual válido no cadastro de Pessoas.']
  const headers = { 'Access-Control-Allow-Origin': 'http://127.0.0.1:4179', 'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'content-type,x-provisao-request', 'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS' }
  await page.route('http://localhost:3000/**', route => {
    const { pathname } = new URL(route.request().url())
    const responder = (json: unknown) => route.fulfill({ headers, json })
    if (route.request().method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    if (pathname === '/auth/profile') return responder({ sub: 'redator', igreja_id: 'igreja', perfil: 'ADMINISTRADOR' })
    if (pathname === '/autorizacao/navegacao') return responder({ permissoes: { secretaria: ['view'] } })
    if (pathname === '/secretaria/contextos') return responder([contexto])
    if (pathname.endsWith('/reunioes')) return responder([reuniao])
    if (pathname.endsWith('/reunioes/reuniao')) return responder(reuniao)
    if (pathname.endsWith('/modelos')) return responder([{ id: 'modelo', nome: 'Ata', estado: 'PUBLICADO', versoes: [modelo] }])
    if (pathname.endsWith('/conferencia')) return responder({ numero: '162', pdf: 'JVBERg==', anexos: [], conferencia: { sha256: 'a'.repeat(64), partes: {} } })
    if (pathname.endsWith('/coletar-ata')) return route.fulfill({ headers, status: 409, json: { message: errosColeta } })
    if (pathname.endsWith('/aprovar-leitura') || pathname.endsWith('/retomar-ata')) {
      aprovada = pathname.endsWith('/aprovar-leitura')
      return responder({ id: 'minuta', revisao: ++revisao })
    }
    if (pathname.endsWith('/documentos/minuta') && route.request().method() === 'PATCH') {
      if (recusarGravacao) {
        recusarGravacao = false
        return route.fulfill({ headers, status: 400, json: { message: erroGravacao } })
      }
      const salvo = route.request().postDataJSON().versao.conteudo
      conteudo.mesa_ata = salvo.mesa_ata
      conteudo.efetivos = salvo.efetivos
      return responder({ id: 'minuta', revisao: ++revisao })
    }
    if (pathname.endsWith('/documentos/minuta')) return responder({ id: 'minuta', contexto_id: contexto.id, estado: 'EM_EDICAO', tipo: 'ATA', revisao, versao_atual: 1,
      atuacao: { criar: false, preparar: true }, tramitacao: { pendencias: [], assinaturas: true }, encaminhado_em: aprovada ? data : null,
      versoes: [{ descritores: {}, id: 'versao', numero: 1, revisao_conteudo: revisao, modelo_versao_id: modelo.id, modelo, assunto: 'Ata do conselho',
        data_documento: data, reuniao_id: reuniao.id, deliberacoes: aprovada ? [{ resultado: 'APROVADA', revisao_conteudo: revisao, impressao_conferida: 'a'.repeat(64) }] : [],
        arrolados: [{ ...conteudo.arrolados[0], retrato: { nome: 'Ana', cargos: [] } }], anexos: [], resolucoes: [], conteudo }] })
    if (pathname.endsWith('/previa-fontes')) {
      const { mesa_ata: mesa, efetivos } = route.request().postDataJSON().versao.conteudo
      const faltaMesa = !mesa.PRESIDENTE || !mesa.SECRETARIO
      const futuro = efetivos?.fim === '2099-01-20T21:30:00.000Z'
      return responder({ destino_pendencia: faltaMesa ? 'mesa-PRESIDENTE' : futuro ? 'encerramento-ata' : undefined,
        pendencia_leitura: faltaMesa ? 'Confira a mesa da reunião.' : futuro ? 'O encerramento informado ainda está no futuro.' : null,
        numero_previa: 162, assinatura: 'a'.repeat(64),
      impressao: { regra: 1, sha256: 'a'.repeat(64) }, descritores: {}, valores: {}, campos_texto: {}, apresentacoes: [], pendencias: [] })
    }
    return responder([])
  })
  await page.goto('/acervo/conselho/editor/documentos/minuta')
  await expect(page.getByLabel('Número da ata', { exact: true })).toHaveValue('162')
  const painel = page.getByRole('complementary', { name: 'Dados do editor' })
  await expect(painel.getByText('Confira a mesa da reunião.')).toBeVisible()
  await expect(page.locator('footer')).not.toContainText('Confira a mesa')
  await expect(page.getByRole('button', { name: 'Aprovar ata', exact: true })).toBeDisabled()
  await painel.getByRole('button', { name: 'Conferir mesa da reunião' }).click()
  await expect(painel.getByLabel('Presidente efetivo da mesa')).toBeFocused()
  await expect(painel.locator('p').filter({ hasText: 'Passam a presentes · Ana, Paulo' })).toBeVisible()
  await expect(painel.locator('p').filter({ hasText: 'Passam a ausentes · Beatriz' })).toBeVisible()
  await expect(painel.getByLabel('Presidente efetivo da mesa').locator('option[value="beatriz"]')).toHaveCount(0)
  await painel.getByLabel('Presidente efetivo da mesa').selectOption('ana')
  await painel.getByLabel('Secretário efetivo da mesa').selectOption('paulo')
  await painel.getByText('Participantes e anexos', { exact: true }).click()
  const arrolados = painel.locator('#arrolados')
  await expect(arrolados.getByText('Presidente efetivo da mesa')).toBeVisible()
  await painel.getByLabel('Presidente efetivo da mesa').selectOption('paulo')
  await expect(arrolados.getByText('Presidente efetivo da mesa')).toHaveCount(0)
  await painel.getByLabel('Presidente efetivo da mesa').selectOption('ana')
  await expect(painel.getByText('O encerramento informado ainda está no futuro.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Aprovar ata', exact: true })).toBeDisabled()
  await painel.getByRole('button', { name: 'Conferir data e hora de encerramento' }).click()
  const encerramento = painel.getByLabel('Data e hora de encerramento (UTC)')
  await expect(encerramento).toBeFocused()
  await encerramento.fill('2026-01-20T21:30')
  await painel.getByRole('button', { name: 'Recolher' }).click()
  await expect(painel).toBeHidden()
  const rodape = page.locator('footer')
  const salvar = rodape.getByRole('button', { name: 'Salvar minuta da ata' })
  const aprovar = rodape.getByRole('button', { name: 'Aprovar ata', exact: true })
  const aviso = rodape.getByText('Registro salvo.', { exact: true })
  await salvar.click()
  const pendencias = painel.locator('details').filter({ has: page.locator('summary', { hasText: /^Pendências$/ }) })
  await expect(pendencias.getByRole('alert')).toHaveText(erroGravacao)
  await expect(pendencias.getByRole('alert').locator('..')).toBeFocused()
  for (const width of [1120, 360]) {
    await page.setViewportSize({ width, height: 900 })
    if (width < 768) {
      await expect(painel).toBeHidden()
      await page.getByRole('button', { name: 'Dados', exact: true }).click()
    }
    await expect(pendencias.getByRole('alert')).toBeVisible()
    expect(await pendencias.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  }
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(rodape).not.toContainText(erroGravacao)
  await expect(aviso).toBeHidden()
  await expect(encerramento).toHaveValue('2026-01-20T21:30')
  await aprovar.click()
  const modal = page.getByRole('dialog', { name: 'Aprovar ata' })
  await modal.getByLabel('Conferi esta revisão do documento').check()
  await modal.getByLabel('A ata foi lida e aprovada pelos presentes na reunião.').check()
  await modal.getByRole('button', { name: 'Registrar aprovação dos presentes' }).click()
  await expect(page.getByRole('button', { name: 'Retomar edição', exact: true })).toBeVisible()
  if (process.env.VITE_FEATURE_SECRETARIA_ASSINATURAS === 'true') {
    const enviar = 'Encaminhar para assinaturas eletrônicas'
    await page.getByRole('button', { name: enviar }).click()
    const coleta = page.getByRole('dialog', { name: enviar })
    await coleta.getByLabel('Conferi esta revisão do documento').check()
    await coleta.getByRole('button', { name: enviar }).click()
    await expect(coleta.getByRole('alert').getByRole('listitem')).toHaveText(errosColeta)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Encaminhar para assinatura física' })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Retomar edição', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Salvar minuta da ata' })).toBeVisible()
  expect(conteudo.mesa_ata).toEqual({ PRESIDENTE: 'ana', SECRETARIO: 'paulo' })
  expect(aprovada).toBe(false)

  const medirAcoes = () => Promise.all([rodape.boundingBox(), salvar.boundingBox(), aprovar.boundingBox()])
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 800 })
    const antes = await medirAcoes()
    await salvar.click()
    await expect(aviso).toBeVisible()
    await expect(aviso).toHaveClass(/text-emerald-800/)
    expect(await medirAcoes()).toEqual(antes)
    const mensagem = (await aviso.boundingBox())!
    const botao = (await salvar.boundingBox())!
    expect(mensagem.x + mensagem.width).toBeLessThan(botao.x)
    expect(mensagem.y + mensagem.height / 2).toBeCloseTo(botao.y + botao.height / 2, 0)
    expect(await rodape.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await expect(aviso).toBeHidden()
  }
})
