import { expect, test, type Locator } from '@playwright/test'
import { paragrafosPagina, type PaginaTexto } from '../src/api/pagina'
import type { ConfiguracaoModelo, VersaoInput } from '../src/api/secretaria'

async function selecionarCampo(campo: Locator) {
  await campo.evaluate(el => {
    el.closest<HTMLElement>('.ProseMirror')?.focus()
    const faixa = document.createRange()
    faixa.selectNode(el)
    const selecao = window.getSelection()!
    selecao.removeAllRanges()
    selecao.addRange(faixa)
    document.dispatchEvent(new Event('selectionchange'))
  })
}

function campoAntesDaNota(pagina?: PaginaTexto) {
  for (const p of paragrafosPagina(pagina?.corpo ?? [])) {
    const indice = p.trechos.findIndex(t => t.tipo === 'referencia_nota')
    const campo = p.trechos[indice - 1]
    if (campo?.tipo === 'campo') return campo.campo_id
  }
}

for (const tipo of ['ATA', 'OUTRO'] as const) {
  test(`cria e preenche campos manuais em ${tipo}`, async ({ page }) => {
    const contexto = { id: 'conselho', nome: 'Conselho', tipo: 'ORGAO', editor_pagina: true, pode_gerir_modelos: true,
      pode_preparar: true, orgao: { tipo: 'CONSELHO', constituicao: 'OFICIAL' } }
    const reuniao = { id: 'reuniao', data: '2026-12-03', revisao: 1, modalidade: 'ORDINARIA',
      dados: { data: '2026-12-03', local: 'Sede', situacao: 'AGENDADA', restrito: false,
        participantes: [{ pessoa_id: 'ana', presente: true, papeis: ['PARTICIPANTE'] }] },
      participantes: [
        { pessoa_id: 'ana', presente: true, papeis: ['PARTICIPANTE'], retrato: { nome: 'Ana Souza' } },
        { pessoa_id: 'joao', presente: false, papeis: ['PARTICIPANTE'], retrato: { nome: 'João Dias' } },
      ] }
    let config: ConfiguracaoModelo | undefined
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
      if (pathname.endsWith('/papeis-modelo')) return responder([{ id: 'secretario', codigo: 'SECRETARIO', nome: 'Secretário' }])
      if (pathname.endsWith('/campos')) return responder([
        { id: 'igreja', nome: 'Nome da igreja', ativo: true, origem: 'igreja', tipo: 'texto', multiplo: false },
        { id: 'manual-antigo', nome: 'Campo manual antigo', ativo: true, origem: 'manual', tipo: 'texto', multiplo: false },
      ])
      if (pathname.endsWith('/pessoas-para-campos')) return responder([{ id: 'ana', nome_completo: 'Ana Souza' }, { id: 'joao', nome_completo: 'João Dias' }])
      if (pathname.endsWith('/reunioes') && tipo === 'ATA') return responder([reuniao])
      if (pathname.endsWith('/reunioes/reuniao')) return responder(reuniao)
      if (pathname === '/secretaria/modelos' && req.method() === 'POST') {
        config = req.postDataJSON().configuracao
        return responder({ id: 'modelo', revisao: 1, estado: 'PUBLICADO' })
      }
      const versao = { id: 'modelo-v1', numero: 1, tipo, finalidade: tipo === 'ATA' ? 'ATA_REUNIAO' : 'OUTRO', configuracao: config }
      if (pathname === '/secretaria/modelos') return responder(config ? [{ id: 'modelo', nome: 'Modelo manual', revisao: 1, estado: 'PUBLICADO', versoes: [versao] }] : [])
      if (pathname.endsWith('/documentos/minuta') && req.method() === 'PATCH') {
        minuta = req.postDataJSON().versao
        return responder({ id: 'minuta', revisao: 2 })
      }
      if (pathname.endsWith('/documentos/minuta')) return responder({
        id: 'minuta', contexto_id: 'conselho', estado: 'EM_EDICAO', tipo, revisao: minuta ? 2 : 1, versao_atual: 1,
        versoes: [{ id: 'documento-v1', numero: 1, modelo_versao_id: versao.id, modelo: versao, assunto: 'Minuta manual',
          data_documento: '2026-12-03', reuniao_id: tipo === 'ATA' ? reuniao.id : null, deliberacoes: [], resolucoes: [], arrolados: [], anexos: [],
          conteudo: minuta?.conteudo ?? { campos: {}, teor: '', arrolados: [], anexos: [], composicao: config?.composicao_padrao } }],
      })
      if (pathname.endsWith('/previa-fontes')) {
        const { versao } = req.postDataJSON() as { versao: VersaoInput }
        const automatico = versao.conteudo.comparecimento?.automatico
        return responder({ ...(automatico && { quorum_apurado: { minimo: 2, atingido: true } }), assinatura: 'a'.repeat(64), impressao: { regra: 1, sha256: 'a'.repeat(64) },
          valores: { ...versao.conteudo.valores, ...(config?.definicoes?.igreja && {
            igreja: { tipo: 'texto', multiplo: false, valor: 'Igreja de teste', origem: { tipo: 'sistema', chave: 'igreja', cadastro: 'igreja' } },
          }) }, campos_texto: {}, apresentacoes: [], pendencias: [] })
      }
      return responder([])
    })

    await page.goto('/acervo/conselho/editor/modelos/novo')
    await page.getByLabel('Nome do modelo').fill('Modelo manual')
    if (tipo === 'OUTRO') await page.getByLabel('Tipo documental').selectOption('OUTRO')
    const corpo = page.getByRole('textbox', { name: 'Corpo', exact: true })
    await corpo.press('{')
    const dinamicos = page.getByRole('dialog', { name: 'Inserir campo dinâmico' })
    await expect(dinamicos.getByRole('option', { name: 'Nome da igreja' })).toBeVisible()
    await expect(dinamicos.getByRole('option', { name: 'Campo manual antigo' })).toHaveCount(0)
    await dinamicos.getByRole('button', { name: 'Cancelar' }).click()
    const tipoPessoa = tipo === 'ATA' ? 'pessoa_presente' : 'pessoa'
    for (const [nome, campo] of [['Responsável citado', tipoPessoa], ['Horário informado', 'horario'], ['Campo manual antigo', 'texto']]) {
      await corpo.press('End')
      await corpo.press('[')
      const manual = page.getByRole('dialog', { name: 'Inserir campo manual' })
      const seletor = manual.getByLabel('Tipo do campo manual')
      await expect(seletor.locator('option')).toHaveCount(3)
      await expect(seletor.locator(`option[value="${tipo === 'ATA' ? 'pessoa' : 'pessoa_presente'}"]`)).toHaveCount(0)
      if (nome === 'Campo manual antigo') {
        await manual.getByText('Usar campo manual existente').click()
        await manual.getByLabel('Campo manual existente').selectOption({ label: nome })
        await manual.getByRole('button', { name: 'Usar campo existente' }).click()
      } else {
        await manual.getByLabel('Nome do campo').fill(nome)
        await seletor.selectOption(campo)
        await manual.getByRole('button', { name: 'Inserir campo', exact: true }).click()
      }
      await expect(corpo.locator('.campo-manual').getByText(`[${nome}]`)).toBeVisible()
    }
    await page.getByText('Regras', { exact: true }).click()
    await page.getByRole('group', { name: 'Quem pode criar este documento?' }).getByRole('checkbox', { name: 'Secretário' }).check()
    if (tipo === 'ATA') {
      await page.getByLabel('Nome da lista', { exact: true }).fill('Presbíteros presentes')
      await page.getByRole('button', { name: 'Adicionar lista' }).click()
      await page.getByLabel('Regra de assinatura da ata').selectOption('PRESENTES')
      await corpo.press('Control+Home')
      await corpo.press('[')
      const inserirLista = page.getByRole('dialog', { name: 'Inserir campo manual' })
      await inserirLista.getByText('Usar campo manual existente').click()
      await inserirLista.getByLabel('Campo manual existente').selectOption({ label: 'Presbíteros presentes' })
      await expect(inserirLista.getByRole('radio', { name: 'Em linha', exact: true })).toBeChecked()
      await inserirLista.getByRole('radio', { name: 'Lista com marcadores' }).check()
      await expect(inserirLista.getByTestId('amostra-campo')).toHaveText('• Ana\n• Bruno\n• Carla')
      await inserirLista.getByRole('button', { name: 'Usar campo existente' }).click()
      await corpo.getByText('[Presbíteros presentes]', { exact: true }).click()
      const editarLista = page.getByRole('dialog', { name: 'Editar campo manual' })
      await expect(editarLista.getByRole('radio', { name: 'Lista com marcadores' })).toBeChecked()
      await editarLista.getByRole('radio', { name: 'Em linha com numeração' }).check()
      await editarLista.getByRole('button', { name: 'Aplicar' }).click()
      await corpo.press('Control+Home')
      await page.keyboard.insertText('Reunião ')
      await corpo.press('{')
      await dinamicos.getByRole('option', { name: 'Nome da igreja' }).click()
      await dinamicos.getByRole('button', { name: 'Inserir', exact: true }).click()
      await page.getByRole('button', { name: 'Criar entrada de nota de rodapé' }).click()
      const nota = page.getByRole('dialog', { name: 'Criar entrada de nota de rodapé' })
      const texto = nota.getByRole('textbox', { name: 'Texto da nota' })
      await texto.fill('Dados da ata ')
      await texto.press('End')
      await texto.press('{')
      await dinamicos.getByRole('option', { name: 'Nome da igreja' }).click()
      await dinamicos.getByRole('button', { name: 'Inserir', exact: true }).click()
      await texto.press('End')
      await page.keyboard.insertText(' às ')
      await texto.press('[')
      const manual = page.getByRole('dialog', { name: 'Inserir campo manual' })
      await manual.getByText('Usar campo manual existente').click()
      await manual.getByLabel('Campo manual existente').selectOption({ label: 'Horário informado' })
      await manual.getByRole('button', { name: 'Usar campo existente' }).click()
      await texto.press('End')
      await texto.press('[')
      await manual.getByText('Usar campo manual existente').click()
      await manual.getByLabel('Campo manual existente').selectOption({ label: 'Presbíteros presentes' })
      await manual.getByRole('button', { name: 'Usar campo existente' }).click()
      await texto.getByText('[Presbíteros presentes]', { exact: true }).click()
      await editarLista.getByRole('radio', { name: 'Lista numerada' }).check()
      await editarLista.getByRole('button', { name: 'Aplicar' }).click()
      await nota.getByRole('button', { name: 'Inserir entrada' }).click()
      await expect(page.getByText('Atribua todas as notas de rodapé no corpo do modelo antes de publicar.')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Publicar modelo' })).toBeDisabled()
      await selecionarCampo(corpo.locator('[data-campo="igreja"]'))
      await page.getByRole('button', { name: 'Atribuir nota de rodapé' }).click()
      const atribuir = page.getByRole('dialog', { name: 'Atribuir nota de rodapé' })
      await atribuir.getByRole('option').click()
      await atribuir.getByRole('button', { name: 'Atribuir', exact: true }).click()
      await expect(corpo.locator('sup[data-nota]')).toHaveCount(1)
    }
    await page.getByRole('button', { name: 'Publicar modelo' }).click()
    await expect.poll(() => Object.values(config?.definicoes ?? {}).map(campo => campo.tipo).sort()).toEqual([
      ...(tipo === 'ATA' ? ['texto', 'texto'] : []), tipoPessoa, 'horario', 'texto',
    ].sort())
    if (tipo === 'ATA') expect(campoAntesDaNota(config?.composicao_padrao)).toBe('igreja')

    await page.goto('/acervo/conselho/editor/documentos/minuta')
    const manuais = page.getByRole('region', { name: 'Campos manuais' })
    const tags = corpo.locator('.campo-manual')
    // O modal oculta o editor da árvore de acessibilidade enquanto a lista é preenchida.
    const tagLista = page.locator('[data-editor="corpo"] [contenteditable="true"] [data-campo="' + config?.listas_comparecentes?.[0]?.id + '"]')
    if (tipo === 'ATA') await expect(tagLista).toHaveText('[Presbíteros presentes]')
    const pessoas = manuais.getByRole('combobox', { name: 'Responsável citado' })
    await pessoas.click()
    const lista = manuais.getByRole('listbox', { name: 'Sugestões' })
    await expect(lista.getByRole('option', { name: 'João Dias' })).toHaveCount(tipo === 'ATA' ? 0 : 1)
    await lista.getByRole('option', { name: 'Ana Souza' }).click()
    await expect(tags.filter({ hasText: /^Ana Souza$/ })).toHaveCount(1)
    if (tipo === 'ATA') {
      await manuais.getByRole('button', { name: /Presbíteros presentes/ }).click()
      const grupo = page.getByRole('dialog', { name: 'Presbíteros presentes' })
      const busca = grupo.getByRole('combobox', { name: 'Pesquisar pessoa' })
      await busca.fill('Ana')
      await grupo.getByRole('option', { name: 'Ana Souza' }).click()
      await expect(tagLista).toHaveText('1) Ana Souza')
      await expect(grupo.getByRole('cell', { name: 'Ana Souza', exact: true })).toBeVisible()
      await grupo.getByRole('button', { name: 'Remover Ana Souza' }).click()
      await expect(tagLista).toHaveText('[Presbíteros presentes]')
      await expect(grupo.getByText('Nenhum comparecente incluído.')).toBeVisible()
      await busca.fill('Ana')
      await grupo.getByRole('option', { name: 'Ana Souza' }).click()
      await busca.fill('João')
      await grupo.getByRole('option', { name: 'João Dias' }).click()
      await expect(tagLista).toHaveText('1) Ana Souza; 2) João Dias')
      await grupo.getByRole('button', { name: 'Concluir' }).click()
      await expect(manuais.getByRole('button', { name: /Lista geral de comparecentes/ })).toContainText('1')
      await page.getByLabel('Obter pela lista de comparecentes').check()
      const total = page.getByLabel('Total de presentes na lista de presença')
      const detalhar = page.getByRole('button', { name: 'Detalhar presenças e quórum' })
      await expect(total).toBeHidden()
      await expect(detalhar).toHaveAttribute('aria-expanded', 'false')
      await expect(page.getByText('Quórum mínimo: 2 · Atingido')).toBeVisible()
      await detalhar.click()
      await expect(total).toBeVisible()
      await expect(total).toHaveAttribute('readonly', '')
      await page.getByLabel('Obter pela lista de comparecentes').uncheck()
      await expect(total).toBeEditable()
      await page.getByLabel('Obter pela lista de comparecentes').check()
      await expect(total).toBeHidden()
      const secoes = await page.locator('aside').locator('section[aria-label="Campos manuais"], summary, section[aria-label="Metadados da ata"]')
        .evaluateAll(els => els.map(el => el.getAttribute('aria-label') ?? el.textContent))
      expect(secoes.indexOf('Campos manuais')).toBeGreaterThanOrEqual(0)
      expect(secoes.indexOf('Deliberações da reunião')).toBe(secoes.indexOf('Campos manuais') + 1)
      expect(secoes.at(-1)).toBe('Metadados da ata')
    }
    await manuais.getByLabel('Horário informado').fill('19:30')
    const campoTexto = manuais.getByRole('textbox', { name: 'Campo manual antigo', exact: true })
    await expect(campoTexto).toHaveAttribute('readonly', '')
    const editarTexto = manuais.getByRole('button', { name: 'Editar Campo manual antigo' })
    await editarTexto.click()
    const modalTexto = page.getByRole('dialog', { name: 'Editar Campo manual antigo' })
    const textoManual = modalTexto.getByRole('textbox', { name: 'Campo manual antigo' })
    await expect(textoManual).toBeFocused()
    await textoManual.fill('Primeira linha\nSegunda linha')
    await modalTexto.getByRole('button', { name: 'Concluir' }).click()
    await expect(tags.filter({ hasText: 'Primeira linha' })).toHaveText('Primeira linha\nSegunda linha')
    await editarTexto.click()
    await expect(textoManual).toHaveValue('Primeira linha\nSegunda linha')
    await textoManual.fill('')
    await textoManual.press('Escape')
    await expect(tags.filter({ hasText: '[Campo manual antigo]' })).toHaveCount(1)
    await editarTexto.click()
    await textoManual.fill('Texto de teste')
    await modalTexto.getByRole('button', { name: 'Concluir' }).click()
    await expect(tags).toHaveText([...(tipo === 'ATA' ? ['1) Ana Souza; 2) João Dias'] : []), 'Ana Souza', '19:30', 'Texto de teste'])
    if (tipo === 'ATA') {
      await selecionarCampo(tags.filter({ hasText: '19:30' }))
      await page.getByRole('button', { name: 'Atribuir nota de rodapé' }).click()
      const atribuir = page.getByRole('dialog', { name: 'Atribuir nota de rodapé' })
      await atribuir.getByRole('option').click()
      await atribuir.getByRole('button', { name: 'Atribuir', exact: true }).click()
      await expect(corpo.locator('sup[data-nota]')).toHaveCount(1)
    }

    await page.getByRole('button', { name: 'Prévia', exact: true }).click()
    const previa = page.getByRole('region', { name: 'Corpo', exact: true })
    for (const texto of ['Ana Souza', '19:30', 'Texto de teste']) await expect(previa).toContainText(texto)
    if (tipo === 'ATA') {
      await expect(previa).toContainText('1) Ana Souza; 2) João Dias')
      const notas = page.getByRole('complementary', { name: 'Notas desta página' })
      await expect(notas).toContainText('Igreja de teste às 19:30')
      await expect(notas).toContainText('1. Ana Souza\n2. João Dias')
    }
    await page.getByRole('button', { name: 'Editar', exact: true }).click()
    await corpo.press('Control+End')
    await corpo.press('Backspace')
    await expect(corpo.locator('.campo-manual')).toHaveCount(tipo === 'ATA' ? 3 : 2)
    await expect(manuais.getByLabel('Campo manual antigo')).toHaveCount(0)
    await corpo.press('{')
    await corpo.press('[')
    await expect(corpo).toContainText('{[')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('button', { name: tipo === 'ATA' ? 'Salvar minuta da ata' : 'Salvar documento' }).click()
    await expect.poll(() => Object.values(minuta?.conteudo.valores ?? {}).map(campo => campo.valor)).toEqual(
      expect.arrayContaining(['Ana Souza', '19:30']),
    )
    if (tipo === 'ATA') {
      const id = campoAntesDaNota(minuta?.conteudo.composicao)
      const listaId = config!.listas_comparecentes![0].id
      expect(minuta?.conteudo.comparecimento).toMatchObject({ automatico: true, listas: { geral: ['ana'], [listaId]: ['ana', 'joao'] } })
      expect(id && config?.definicoes?.[id].nome).toBe('Horário informado')
    }
    await page.goto('/acervo/conselho/editor/documentos/minuta?versao=documento-v1')
    const ficha = page.getByRole('region', { name: 'Campos manuais preenchidos' })
    await expect(ficha).toContainText('Responsável citado: Ana Souza')
    await expect(ficha).toContainText('Horário informado: 19:30')
    await expect(ficha).not.toContainText('Campo manual antigo')
  })
}
