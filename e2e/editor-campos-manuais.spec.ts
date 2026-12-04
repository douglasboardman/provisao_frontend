import { idsDeCamposDaPagina } from '../src/api/pagina'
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
    let consulta = false
    let emEdicao = false
    let minuta: VersaoInput | undefined
    const headers = { 'Access-Control-Allow-Origin': 'http://127.0.0.1:4179', 'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'content-type,x-provisao-request', 'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS' }
    await page.route('http://localhost:3000/**', route => {
      const req = route.request()
      const { pathname } = new URL(req.url())
      if (req.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
      const responder = (json: unknown) => route.fulfill({ headers, json })
      if (pathname === '/auth/profile') return responder({ sub: 'admin', igreja_id: 'igreja', perfil: consulta ? 'COMUM' : 'ADMINISTRADOR' })
      if (pathname === '/autorizacao/navegacao') return responder({ permissoes: { secretaria: ['view'] } })
      if (pathname === '/secretaria/contextos') return responder([{ ...contexto, pode_preparar: !consulta, somente_consulta_documental: consulta }])
      if (pathname.endsWith('/papeis-modelo')) return responder([{ id: 'secretario', codigo: 'SECRETARIO', nome: 'Secretário' }])
      if (pathname.endsWith('/campos')) return responder([
        { id: 'igreja', nome: 'Nome da igreja', ativo: true, origem: 'igreja', tipo: 'texto', multiplo: false },
        { id: 'hora-biblioteca', codigo: 'HORA_REUNIAO', nome: 'Horário informado', ativo: true, origem: 'horario_inicio_reuniao', tipo: 'texto', multiplo: false },
        { id: 'manual-antigo', nome: 'Campo manual antigo', ativo: true, origem: 'manual', tipo: 'texto', multiplo: false },
      ])
      if (pathname.endsWith('/pessoas-para-campos')) return responder([{ id: 'ana', nome_completo: 'Ana Souza' }, { id: 'joao', nome_completo: 'João Dias' }])
      if (pathname.endsWith('/reunioes') && tipo === 'ATA') return responder([reuniao])
      if (pathname.endsWith('/reunioes/reuniao')) return responder(reuniao)
      if (pathname === '/secretaria/modelos' && req.method() === 'POST') {
        config = req.postDataJSON().configuracao
        return responder({ id: 'modelo', revisao: 1, estado: 'PUBLICADO' })
      }
      function descritores(entrada?: VersaoInput) {
        const usados = entrada?.conteudo.composicao ? idsDeCamposDaPagina(entrada.conteudo.composicao) : new Set()
        return Object.fromEntries(Object.entries(config?.definicoes ?? {}).map(([id, campo]) => {
          const lista = config?.listas_comparecentes?.some(l => l.id === id)
          const fonte = lista ? 'comparecimento' : campo.origem === 'manual' ? 'manual' : 'sistema'
          const valor = entrada?.conteudo.valores?.[id]
          const exigencia = config?.obrigatorios_biblioteca?.includes(id) ? 'documento' : config?.obrigatorios_no_texto?.includes(id) ? 'no_texto' : 'opcional'
          return [id, { escopo: campo.manual_do_modelo ? 'modelo' : 'biblioteca', fonte, redacao: !lista && !!(campo.manual_do_modelo || campo.preenchimento_manual), procedencia: fonte,
            origem: valor?.origem ?? null, preenchido: valor?.valor != null, no_texto: usados.has(id), obrigatorio: exigencia === 'documento' || exigencia === 'no_texto' && usados.has(id), exigencia,
            acao: lista ? 'classificar' : fonte === 'manual' && (usados.has(id) || config?.obrigatorios_biblioteca?.includes(id)) ? 'preencher' : 'consultar' }]
        }))
      }
      const versao = { id: 'modelo-v1', numero: 1, tipo, finalidade: tipo === 'ATA' ? 'ATA_REUNIAO' : 'OUTRO', configuracao: config }
      if (pathname.endsWith('/modelos/modelo/editar')) { emEdicao = true; return responder({ id: 'modelo', revisao: 2, estado: 'EM_EDICAO' }) }
      if (pathname === '/secretaria/modelos') return responder(config ? [{ id: 'modelo', nome: 'Modelo manual', revisao: emEdicao ? 2 : 1, estado: emEdicao ? 'EM_EDICAO' : 'PUBLICADO', rascunho: emEdicao ? { ...versao, nome: 'Modelo manual' } : null, versoes: [versao] }] : [])
      if (pathname.endsWith('/documentos/minuta') && req.method() === 'PATCH') {
        minuta = req.postDataJSON().versao
        return responder({ id: 'minuta', revisao: 2 })
      }
      if (pathname.endsWith('/documentos/minuta')) return responder({
        id: 'minuta', contexto_id: 'conselho', estado: consulta ? 'EXPEDIDO' : 'EM_EDICAO', tipo, revisao: minuta ? 2 : 1, versao_atual: 1,
        versoes: [{ descritores: descritores(minuta), id: 'documento-v1', numero: 1, congelado_em: consulta ? '2026-12-04T12:00:00Z' : null, modelo_versao_id: versao.id, modelo: versao, assunto: 'Minuta manual',
          data_documento: '2026-12-03', reuniao_id: tipo === 'ATA' ? reuniao.id : null, deliberacoes: [], resolucoes: [], arrolados: [], anexos: [],
          conteudo: minuta?.conteudo ?? { campos: {}, teor: '', arrolados: [], anexos: [], composicao: config?.composicao_padrao } }],
      })
      if (pathname.endsWith('/previa-fontes')) {
        const { versao } = req.postDataJSON() as { versao: VersaoInput }
        const automatico = versao.conteudo.comparecimento?.automatico
        const campos = descritores(versao)
        return responder({ descritores: campos, comparecimento: versao.conteudo.comparecimento ?? { automatico: false, listas: { geral: ['ana'] }, nomes: { ana: 'Ana Souza' } }, ...(automatico && { efetivos: { presentes: 2, habilitados_presentes: 2, universo: 3 }, quorum_apurado: { minimo: 2, atingido: true } }), assinatura: 'a'.repeat(64), impressao: { regra: 1, sha256: 'a'.repeat(64) },
          valores: { ...versao.conteudo.valores, ...(config?.definicoes?.igreja && {
            igreja: { tipo: 'texto', multiplo: false, valor: 'Igreja de teste', origem: { tipo: 'sistema', chave: 'igreja', cadastro: 'igreja' } },
          }) }, campos_texto: {}, apresentacoes: [], pendencias: Object.keys(campos).filter(id => campos[id].obrigatorio && !campos[id].preenchido).map(id => ({
            campo_id: id, motivo: 'obrigatorio_vazio', destino: 'valor-' + id, mensagem: 'Campo obrigatório.'
          })) })
      }
      return responder([])
    })

    await page.goto('/acervo/conselho/editor/modelos/novo')
    await page.getByLabel('Nome do modelo').fill('Modelo manual')
    if (tipo === 'OUTRO') await page.getByLabel('Tipo documental').selectOption('OUTRO')
    const corpo = page.getByRole('textbox', { name: 'Corpo', exact: true })
    await corpo.press('{')
    const dinamicos = page.getByRole('dialog', { name: 'Inserir campo', exact: true })
    await expect(dinamicos.getByRole('option', { name: 'Nome da igreja' })).toBeVisible()
    await expect(dinamicos.getByRole('option', { name: 'Campo manual antigo' })).toHaveCount(0)
    await dinamicos.getByRole('combobox', { name: 'Pesquisar campo' }).press('Escape')
    await expect(corpo).toBeFocused()
    await expect(corpo.locator('[data-campo]')).toHaveCount(0)
    if (tipo === 'OUTRO') {
      const tamanho = page.viewportSize()!
      await page.setViewportSize({ width: 390, height: 844 })
      await corpo.fill('AB')
      await corpo.press('End')
      await corpo.press('ArrowLeft')
      await page.getByRole('toolbar', { name: 'Edição da página' }).getByRole('button', { name: 'Inserir campo', exact: true }).click()
      const busca = dinamicos.getByRole('combobox', { name: 'Pesquisar campo' })
      await expect(busca).toBeFocused()
      const caixa = (await dinamicos.boundingBox())!
      expect(caixa.x).toBeGreaterThanOrEqual(0)
      expect(caixa.x + caixa.width).toBeLessThanOrEqual(390)
      await busca.fill('inexistente')
      await expect(dinamicos.getByText('Nenhum campo encontrado.')).toBeVisible()
      await busca.press('Escape')
      await expect(corpo).toBeFocused()
      await page.keyboard.type('x')
      await expect(corpo).toHaveText('AxB')
      await corpo.fill('')
      await page.setViewportSize(tamanho)
    }
    const tipoPessoa = tipo === 'ATA' ? 'pessoa_presente' : 'pessoa'
    for (const [nome, campo] of [['Responsável citado', tipoPessoa], ['Horário informado', 'horario'], ['Campo manual antigo', 'texto']]) {
      await corpo.press('End')
      await corpo.press('[')
      const manual = page.getByRole('dialog', { name: 'Inserir campo', exact: true })
      await expect(manual.getByLabel('Filtrar campos')).toHaveValue('manuais')
      if (nome === 'Campo manual antigo') {
        await manual.getByRole('combobox', { name: 'Pesquisar campo' }).fill(nome)
        await manual.getByRole('combobox', { name: 'Pesquisar campo' }).press('Enter')
      } else {
        await manual.getByRole('button', { name: 'Criar campo exclusivo' }).click()
        const novo = page.getByRole('dialog', { name: 'Criar campo exclusivo' })
        const seletor = novo.getByLabel('Tipo do campo manual')
        await expect(seletor.locator('option')).toHaveCount(3)
        await expect(seletor.locator(`option[value="${tipo === 'ATA' ? 'pessoa' : 'pessoa_presente'}"]`)).toHaveCount(0)
        await novo.getByLabel('Nome do campo').fill(nome)
        await seletor.selectOption(campo)
        await novo.getByRole('button', { name: 'Criar e inserir' }).click()
      }
      await expect(corpo.locator('.campo-manual').getByText(`[${nome}]`)).toBeVisible()
    }
    const reutilizado = corpo.locator('[data-campo="manual-antigo"]')
    await reutilizado.click()
    const reedicao = page.getByRole('dialog', { name: 'Editar ocorrência' })
    await expect(reedicao.getByRole('option', { name: /Campo manual antigo.*Biblioteca da igreja/, selected: true })).toBeVisible()
    await reedicao.getByRole('button', { name: 'Aplicar' }).click()
    await expect(reutilizado).toHaveClass(/campo-manual/)
    await page.getByText('Regras', { exact: true }).click()
    await page.getByRole('group', { name: 'Quem pode criar este documento?' }).getByRole('checkbox', { name: 'Secretário' }).check()
    await page.getByText('Exigência dos campos usados no texto').click()
    await page.getByRole('combobox', { name: 'Campo manual antigo', exact: true }).selectOption('no_texto')
    const preenchimento = page.locator('details').filter({ has: page.locator('summary').filter({ hasText: /^Preenchimento dos campos da biblioteca$/ }) }).last()
    await preenchimento.locator('summary').click()
    const fonte = preenchimento.getByRole('combobox', { name: 'Campo manual antigo', exact: true })
    await fonte.selectOption('metadados')
    await expect(reutilizado).not.toHaveClass(/campo-manual/)
    await corpo.press('End')
    await corpo.press('[')
    await dinamicos.getByLabel('Pesquisar campo').fill('Campo manual antigo')
    await expect(dinamicos.getByRole('listbox').getByRole('option', { selected: true })).toContainText('Preenchido nos metadados')
    await dinamicos.getByLabel('Pesquisar campo').press('Enter')
    await expect(reutilizado).toHaveCount(2)
    await fonte.selectOption('redacao')
    await expect(corpo.locator('.campo-manual[data-campo="manual-antigo"]')).toHaveCount(2)
    await selecionarCampo(reutilizado.last())
    await page.keyboard.press('Backspace')
    await expect(reutilizado).toHaveCount(1)
    await preenchimento.locator('summary').click()
    if (tipo === 'ATA') {
      await page.getByLabel('Nome da lista', { exact: true }).fill('Presbíteros presentes')
      await page.getByRole('button', { name: 'Adicionar lista' }).click()
      await page.getByLabel('Regra de assinatura da ata').selectOption('PRESENTES')
      await corpo.press('Control+Home')
      await corpo.press('[')
      const inserirLista = page.getByRole('dialog', { name: 'Inserir campo', exact: true })
      await inserirLista.getByLabel('Pesquisar campo').fill('presbiteros')
      await expect(inserirLista.getByRole('listbox').getByRole('option', { selected: true })).toContainText('Lista de comparecentes')
      await expect(inserirLista.getByRole('radio', { name: 'Em linha', exact: true })).toBeChecked()
      await inserirLista.getByRole('radio', { name: 'Lista com marcadores' }).check()
      await expect(inserirLista.getByTestId('amostra-campo')).toHaveText('• Ana\n• Bruno\n• Carla')
      await inserirLista.getByRole('button', { name: 'Inserir', exact: true }).click()
      await corpo.getByText('[Presbíteros presentes]', { exact: true }).click()
      const editarLista = page.getByRole('dialog', { name: 'Editar ocorrência' })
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
      const manual = page.getByRole('dialog', { name: 'Inserir campo', exact: true })
      await manual.getByRole('option', { name: /Horário informado.*Exclusivo do modelo/ }).click()
      await manual.getByRole('button', { name: 'Inserir', exact: true }).press('Enter')
      await texto.press('End')
      await texto.press('[')
      await manual.getByRole('option', { name: /Presbíteros presentes.*Lista de comparecentes/ }).click()
      await manual.getByRole('button', { name: 'Inserir', exact: true }).press('Enter')
      await texto.getByText('[Horário informado]', { exact: true }).click()
      await page.getByRole('dialog', { name: 'Editar ocorrência' }).getByRole('button', { name: 'Aplicar' }).click()
      await texto.getByText('[Presbíteros presentes]', { exact: true }).click()
      await editarLista.getByRole('radio', { name: 'Lista numerada' }).check()
      await editarLista.getByRole('button', { name: 'Aplicar' }).click()
      await texto.press('End')
      await nota.getByRole('button', { name: 'Inserir campo', exact: true }).click()
      const pesquisa = manual.getByRole('combobox', { name: 'Pesquisar campo' })
      await pesquisa.fill('horario informado')
      const opcoes = manual.getByRole('listbox').getByRole('option')
      await expect(opcoes).toHaveCount(2)
      await expect(opcoes.first()).toContainText('Exclusivo do modelo')
      await pesquisa.press('ArrowDown')
      await expect(manual.getByRole('listbox').getByRole('option', { selected: true })).toContainText('Biblioteca da igreja')
      await pesquisa.press('Enter')
      await expect(texto).toBeFocused()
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
      ...(tipo === 'ATA' ? ['texto', 'texto', 'texto'] : []), tipoPessoa, 'horario', 'texto',
    ].sort())
    expect(config!.obrigatorios_no_texto).toContain('manual-antigo')
    expect(config!.definicoes!['manual-antigo']).toMatchObject({ preenchimento_manual: true })
    const ocorrencia = paragrafosPagina(config!.composicao_padrao!.corpo).flatMap(p => p.trechos)
      .find(t => t.tipo === 'campo' && t.campo_id === 'manual-antigo')
    expect(ocorrencia).toMatchObject({ tipo: 'campo', apresentacao: 'individual' })
    expect(ocorrencia).not.toHaveProperty('preenchimento_manual')
    if (tipo === 'ATA') {
      const pagina = config!.composicao_padrao!
      expect(campoAntesDaNota(pagina)).toBe('igreja')
      const listaId = config!.listas_comparecentes![0].id
      const exclusivoId = Object.keys(config!.definicoes!).find(id => config!.definicoes![id].tipo === 'horario')!
      expect(config!.definicoes![exclusivoId]).toMatchObject({ nome: 'Horário informado', manual_do_modelo: true })
      expect(config!.definicoes!['hora-biblioteca']).toMatchObject({ nome: 'Horário informado', origem: 'horario_inicio_reuniao' })
      expect(paragrafosPagina(pagina.corpo).flatMap(p => p.trechos)).toEqual(expect.arrayContaining([
        expect.objectContaining({ campo_id: listaId, apresentacao: 'em_linha_numerada' }),
        expect.objectContaining({ campo_id: exclusivoId }),
      ]))
      expect(Object.values(pagina.notas)[0].trechos).toEqual(expect.arrayContaining([
        expect.objectContaining({ campo_id: listaId, apresentacao: 'lista_numerada' }),
        expect.objectContaining({ campo_id: exclusivoId }), expect.objectContaining({ campo_id: 'hora-biblioteca' }),
      ]))
      await page.goto('/acervo/conselho/editor/modelos/modelo')
      await page.getByRole('button', { name: 'Iniciar edição' }).click()
      await corpo.locator('[data-campo="' + listaId + '"]').click()
      const edicao = page.getByRole('dialog', { name: 'Editar ocorrência' })
      await expect(edicao.getByRole('listbox').getByRole('option', { selected: true })).toContainText('Presbíteros presentes')
      await expect(edicao.getByRole('radio', { name: 'Em linha com numeração' })).toBeChecked()
      await edicao.getByRole('button', { name: 'Cancelar' }).click()
    }

    if (tipo === 'ATA') {
      config!.definicoes!.conferencia = { nome: 'Responsável pela conferência', origem: 'manual', tipo: 'texto', multiplo: false }
      config!.listas_comparecentes!.push({ id: 'comissao', nome: 'Comissão de leitura' })
      config!.obrigatorios_biblioteca = ['conferencia']
      const horario = Object.entries(config!.definicoes!).find(([, campo]) => campo.nome === 'Horário informado' && campo.tipo === 'horario')![0]
      config!.obrigatorios_no_texto = [horario]
      config!.definicoes!.observacao = { nome: 'Observação da nota', origem: 'manual', tipo: 'texto', multiplo: false, manual_do_modelo: true }
      Object.values(config!.composicao_padrao!.notas)[0].trechos!.push({ tipo: 'campo', campo_id: 'observacao', apresentacao: 'em_linha' })
    }
    await page.goto('/acervo/conselho/editor/documentos/minuta')
    const manuais = page.getByRole('region', { name: 'A preencher' })
    if (tipo === 'ATA') {
      await manuais.getByRole('button', { name: 'Editar Observação da nota' }).click()
      const dialogo = page.getByRole('dialog', { name: 'Editar Observação da nota' })
      await dialogo.getByRole('textbox').fill('Conferido em sessão')
      await dialogo.getByRole('button', { name: 'Concluir' }).click()
    }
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
      await tagLista.click()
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
      await expect(page.getByRole('region', { name: 'Listas de comparecentes' }).getByRole('button', { name: /Lista geral de comparecentes/ })).toContainText('1')
      const comparecimento = page.locator('details').filter({ has: page.locator('summary', { hasText: /^Comparecimento e quórum$/ }) })
      const abrirComissao = comparecimento.getByRole('button', { name: /Comissão de leitura/ })
      await abrirComissao.press('Enter')
      const comissao = page.getByRole('dialog', { name: 'Comissão de leitura' })
      await comissao.getByRole('combobox').fill('Ana')
      await comissao.getByRole('combobox').press('Enter')
      await expect(comissao.getByRole('cell', { name: 'Ana Souza', exact: true })).toBeVisible()
      await comissao.getByRole('button', { name: 'Concluir' }).press('Enter')
      await expect(abrirComissao).toBeFocused()
      await expect(comparecimento.getByText('Pessoas distintas nas listas · 2')).toBeVisible()
      await comparecimento.getByRole('button', { name: /Comissão de leitura/ }).click()
      await comissao.getByRole('button', { name: 'Remover Ana Souza' }).click()
      await comissao.getByRole('button', { name: 'Concluir' }).click()
      await expect(comparecimento.getByText('Pessoas distintas nas listas · 2')).toBeVisible()
      await expect(tagLista).toHaveText('1) Ana Souza; 2) João Dias')
      const total = comparecimento.getByLabel('Total de presentes na ata')
      await total.fill('4')
      await comparecimento.getByLabel('Obter pela lista de comparecentes').check()
      const detalhar = page.getByRole('button', { name: 'Detalhar presenças e quórum' })
      await expect(total).toBeHidden()
      await expect(detalhar).toHaveAttribute('aria-expanded', 'false')
      await expect(page.getByText('Quórum mínimo · 2 · Atingido')).toBeVisible()
      await detalhar.click()
      await expect(total).toBeVisible()
      await expect(total).toHaveAttribute('readonly', '')
      await expect(total).toHaveValue('2')
      await expect(comparecimento.getByText('Habilitados presentes · 2')).toBeVisible()
      await page.getByLabel('Obter pela lista de comparecentes').uncheck()
      await expect(total).toBeEditable()
      await expect(total).toHaveValue('4')
      await page.getByLabel('Obter pela lista de comparecentes').check()
      await expect(total).toBeHidden()
      const conferencia = page.getByRole('region', { name: 'Dados para conferência' })
      await expect(conferencia).toContainText('Igreja de teste')
      await expect(conferencia.getByRole('textbox')).toHaveCount(0)
      const lateral = page.getByRole('complementary', { name: 'Dados do editor' })
      await expect(lateral.locator(':scope > :last-child')).toHaveAccessibleName('Dados para conferência')
    }
    const horario = manuais.getByLabel('Horário informado', { exact: true })
    if (tipo === 'ATA') {
      await page.getByRole('button', { name: 'Conferir Horário informado' }).click()
      await expect(horario).toBeFocused()
      await corpo.getByText('[Horário informado]', { exact: true }).click()
      await expect(horario).toBeFocused()
    }
    await horario.fill('19:30')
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
    const naPagina = paragrafosPagina(config!.composicao_padrao!.corpo).flatMap(p => p.trechos)
      .filter(t => t.tipo === 'campo' && config!.definicoes?.[t.campo_id]?.origem === 'manual')
    const textos: Record<string, string> = { 'Responsável citado': 'Ana Souza', 'Horário informado': '19:30',
      'Campo manual antigo': 'Texto de teste', 'Presbíteros presentes': '1) Ana Souza; 2) João Dias' }
    await expect(tags).toHaveText(naPagina.flatMap(t => t.tipo === 'campo' ? [textos[config!.definicoes![t.campo_id].nome]] : []))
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
      await expect(notas).toContainText('Conferido em sessão')
      await expect(notas).toContainText('Igreja de teste às 19:30')
      await expect(notas).toContainText('1. Ana Souza\n2. João Dias')
    }
    await page.getByRole('button', { name: 'Editar', exact: true }).click()
    await selecionarCampo(reutilizado)
    await page.keyboard.press('Backspace')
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
    if (tipo === 'ATA') {
      await page.goto('/acervo/conselho/editor/documentos/minuta')
      await page.getByRole('button', { name: 'Conferir Responsável pela conferência' }).press('Enter')
      const preencher = manuais.getByRole('button', { name: 'Editar Responsável pela conferência' })
      await expect(preencher).toBeFocused()
      await expect(manuais.getByRole('group', { name: 'Responsável pela conferência (obrigatório no documento)' })).toContainText('Pendente')
      await preencher.click()
      const dialogo = page.getByRole('dialog', { name: 'Editar Responsável pela conferência' })
      await dialogo.getByRole('textbox').fill('Ana')
      await dialogo.getByRole('button', { name: 'Concluir' }).click()
      await expect(page.getByRole('button', { name: 'Conferir Responsável pela conferência' })).toHaveCount(0)
      await page.getByRole('button', { name: 'Salvar minuta da ata' }).click()
      await expect.poll(() => minuta?.conteudo.valores?.conferencia?.valor).toBe('Ana')
      consulta = true
      await page.setViewportSize({ width: 390, height: 844 })
    }
    await page.goto('/acervo/conselho/editor/documentos/minuta?versao=documento-v1')
    if (consulta) await page.getByRole('button', { name: 'Dados', exact: true }).click()
    const ficha = page.getByRole('region', { name: 'Dados para conferência' })
    await expect(ficha).toContainText('Responsável citado')
    await expect(ficha.getByText('Ana Souza', { exact: true })).toBeVisible()
    await expect(ficha.getByText('19:30', { exact: true })).toBeVisible()
    await expect(ficha.getByRole('textbox')).toHaveCount(0)
    if (consulta) {
      await expect(ficha).toContainText('Conferido em sessão')
      const limites = await ficha.boundingBox()
      expect(limites!.x).toBeGreaterThanOrEqual(0)
      expect(limites!.x + limites!.width).toBeLessThanOrEqual(390)
      await expect(ficha.getByRole('button')).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Salvar minuta da ata' })).toHaveCount(0)
    }
    await expect(ficha).not.toContainText('Campo manual antigo')
  })
}

test('a mesa edita uma lista pelas presenças e a consulta na ata sem enviar texto manual', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const { novaPagina } = await import('../src/api/pagina')
  const pagina = novaPagina()
  pagina.corpo = [{ tipo: 'paragrafo', alinhamento: 'esquerda', trechos: [{ tipo: 'campo', campo_id: 'mesa', apresentacao: 'em_linha' }] }]
  let selecao = ['ana']
  let revisao = 1
  let encerrada = false
  const descritorLista = () => ({ mesa: { escopo: 'modelo', fonte: 'comparecimento', procedencia: 'comparecimento', origem: valor().origem, preenchido: !!selecao.length,
    obrigatorio: true, exigencia: 'no_texto', redacao: false, no_texto: true, acao: encerrada ? 'consultar' : 'classificar' } })
  const manuais: unknown[] = []
  const pessoas = ['ana', 'beto'].map(id => ({ id, nome: id === 'ana' ? 'Ana' : 'Beto', direito_voto: id === 'ana', presente: true, arrolado: true, pode_propor: false }))
  const valor = () => ({ tipo: 'texto', multiplo: true, origem: { tipo: 'sistema', cadastro: 'comparecimento', chave: 'lista_comparecentes' },
    ajustado_manualmente: false, valor: pessoas.filter(p => selecao.includes(p.id)).map(p => p.nome) })
  await page.route('http://localhost:3000/**', route => {
    const req = route.request()
    const headers = { 'Access-Control-Allow-Origin': 'http://127.0.0.1:4179', 'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'content-type,x-provisao-request', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS' }
    const responder = (json: unknown) => route.fulfill({ headers, json })
    if (req.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    switch (new URL(req.url()).pathname) {
      case '/minha-assembleia': return responder({ acesso: 'teste', revisao, revisao_reuniao: revisao, versao: 'ata',
        descritores: descritorLista(), titulo: 'Sessão', data: '2026-12-04', titulares: [], pessoas, pauta: [], resolucoes: [], anexos: [],
        presidente: 'Ana', secretario: 'Beto', votacao: { base: 'VOTANTES_CONFIRMADOS' }, universo: 2, minimo: 1, competencia: 'Mesa', fundamento: 'Sessão', encerrada, encaminhada: false,
        composicao: pagina, campos: {}, signatarios: [], politica: 'OPCIONAL', listas_comparecentes: [{ id: 'mesa', nome: 'Convidados' }],
        classificacao_presentes: { mesa: selecao }, definicoes: { mesa: { nome: 'Convidados', origem: 'manual', tipo: 'texto', multiplo: true, manual_do_modelo: true } },
        valores: { mesa: valor() } })
      case '/minha-assembleia/previa':
        manuais.push(req.postDataJSON().manuais)
        return responder({ valores: { mesa: valor() }, arrolados: {}, pendencias: [], descritores: descritorLista() })
      case '/minha-assembleia/presencas':
        selecao = req.postDataJSON().listas.mesa
        revisao++
        return responder({})
      default: return responder({})
    }
  })
  await page.goto('/minha-assembleia?acesso=teste')
  const apuracao = page.getByRole('region', { name: 'Comparecimento e quórum' })
  await expect(apuracao).toContainText('Presentes na sessão · 2')
  await expect(apuracao).toContainText('Presentes com voto confirmado · 1')
  await expect(apuracao).toContainText('Presidência: Ana · Secretaria: Beto')
  await page.getByText('Editar ata', { exact: true }).click()
  await expect(page.getByRole('region', { name: 'Dados para conferência' })).toContainText('Convidados')
  await expect(page.getByRole('button', { name: 'Adicionar item' })).toHaveCount(0)
  const campo = page.locator('[data-editor="corpo"] [data-campo="mesa"]')
  await expect(campo).toHaveText('Ana')
  await campo.click()
  const lista = page.getByRole('dialog', { name: 'Convidados' })
  await lista.getByRole('combobox').fill('Beto')
  await lista.getByRole('combobox').press('Enter')
  await expect(lista.getByRole('cell', { name: 'Beto', exact: true })).toBeVisible()
  await lista.getByRole('button', { name: 'Concluir' }).press('Enter')
  await expect(page.getByRole('button', { name: /Convidados/ })).toBeFocused()
  await page.getByRole('button', { name: 'Salvar presenças e arrolados' }).click()
  await expect.poll(() => selecao).toEqual(['ana', 'beto'])
  await page.getByText('Editar ata', { exact: true }).click()
  await expect(campo).toHaveText('Ana e Beto')
  expect(manuais.length).toBeGreaterThan(0)
  expect(manuais.every(m => JSON.stringify(m) === '{}')).toBe(true)
  encerrada = true
  await page.reload()
  await expect(page.getByRole('button', { name: /Convidados/ })).toBeDisabled()
})
