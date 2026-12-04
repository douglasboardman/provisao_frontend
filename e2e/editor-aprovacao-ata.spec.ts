import { expect, test } from '@playwright/test'
import { novaPagina } from '../src/api/pagina'

test('o redator registra a aprovação dos presentes e pode reabrir a minuta antes da coleta', async ({ page }) => {
  const data = '2026-01-20'
  const contexto = { id: 'conselho', nome: 'Conselho', tipo: 'ORGAO', editor_pagina: true, pode_preparar: true,
    pode_deliberar: false, pode_aprovar: false, orgao: { tipo: 'CONSELHO', constituicao: 'OFICIAL' } }
  const modelo = { id: 'modelo-ata', numero: 1, tipo: 'ATA', finalidade: 'ATA_REUNIAO',
    configuracao: { perfil: 'ATA_PADRAO', campos_obrigatorios: [], obrigatorios_biblioteca: [], resolucoes: 'OPCIONAL' } }
  const conteudo = { campos: {}, teor: 'Ata da reunião.', arrolados: [], anexos: [], composicao: novaPagina(),
    comparecimento: { automatico: false, listas: { geral: ['ana', 'paulo'] }, nomes: { ana: 'Ana', paulo: 'Paulo' } },
    mesa_ata: {} as Record<string, string>, numeracao_minuta: { modo: 'SEQUENCIAL', numero: 162 } }
  const reuniao = { id: 'reuniao', data, modalidade: 'ORDINARIA', revisao: 1, participantes: [], itens_pauta: [],
    dados: { data, local: 'Sede', situacao: 'ENCERRADA', participantes: [] } }
  let aprovada = false
  let revisao = 1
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
    if (pathname.endsWith('/aprovar-leitura') || pathname.endsWith('/retomar-ata')) {
      aprovada = pathname.endsWith('/aprovar-leitura')
      return responder({ id: 'minuta', revisao: ++revisao })
    }
    if (pathname.endsWith('/documentos/minuta') && route.request().method() === 'PATCH') {
      conteudo.mesa_ata = route.request().postDataJSON().versao.conteudo.mesa_ata
      return responder({ id: 'minuta', revisao: ++revisao })
    }
    if (pathname.endsWith('/documentos/minuta')) return responder({ id: 'minuta', contexto_id: contexto.id, estado: 'EM_EDICAO', tipo: 'ATA', revisao, versao_atual: 1,
      atuacao: { criar: false, preparar: true }, tramitacao: { pendencias: [], assinaturas: true }, encaminhado_em: aprovada ? data : null,
      versoes: [{ descritores: {}, id: 'versao', numero: 1, revisao_conteudo: revisao, modelo_versao_id: modelo.id, modelo, assunto: 'Ata do conselho',
        data_documento: data, reuniao_id: reuniao.id, deliberacoes: aprovada ? [{ resultado: 'APROVADA', revisao_conteudo: revisao, impressao_conferida: 'a'.repeat(64) }] : [],
        arrolados: [], anexos: [], resolucoes: [], conteudo }] })
    if (pathname.endsWith('/previa-fontes')) {
      const mesa = route.request().postDataJSON().versao.conteudo.mesa_ata
      return responder({ destino_pendencia: 'mesa-PRESIDENTE',
        pendencia_leitura: mesa.PRESIDENTE && mesa.SECRETARIO ? null : 'Confira a mesa da reunião.', numero_previa: 162, assinatura: 'a'.repeat(64),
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
  await painel.getByLabel('Presidente efetivo da mesa').selectOption('ana')
  await painel.getByLabel('Secretário efetivo da mesa').selectOption('paulo')
  await page.getByRole('button', { name: 'Aprovar ata', exact: true }).click()
  const modal = page.getByRole('dialog', { name: 'Aprovar ata' })
  await modal.getByLabel('Conferi esta revisão do documento').check()
  await modal.getByLabel('A ata foi lida e aprovada pelos presentes na reunião.').check()
  await modal.getByRole('button', { name: 'Registrar aprovação dos presentes' }).click()
  await expect(page.getByRole('button', { name: 'Retomar edição', exact: true })).toBeVisible()
  if (process.env.VITE_FEATURE_SECRETARIA_ASSINATURAS === 'true') {
    await expect(page.getByRole('button', { name: 'Encaminhar para assinaturas eletrônicas' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Encaminhar para assinatura física' })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Retomar edição', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Salvar minuta da ata' })).toBeVisible()
  expect(conteudo.mesa_ata).toEqual({ PRESIDENTE: 'ana', SECRETARIO: 'paulo' })
  expect(aprovada).toBe(false)
})
