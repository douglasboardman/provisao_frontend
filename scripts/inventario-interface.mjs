// Execute na raiz do frontend. A saída é determinística para facilitar a revisão no Git.
import { readdirSync, readFileSync } from 'node:fs'
import { stdout } from 'node:process'
import ts from 'typescript'

function fonte(arquivo) {
  return ts.createSourceFile(arquivo, readFileSync(arquivo, 'utf8'), ts.ScriptTarget.Latest, true)
}

function objeto(arquivo, nome) {
  const modulo = fonte(arquivo)
  for (const item of modulo.statements) {
    if (!ts.isVariableStatement(item)) continue
    for (const d of item.declarationList.declarations) {
      if (d.name.getText() !== nome) continue
      let obj = d.initializer
      while (ts.isAsExpression(obj) || ts.isSatisfiesExpression(obj)) obj = obj.expression
      return Object.fromEntries(obj.properties.map(prop => [prop.name.getText(), prop.initializer]))
    }
  }
  throw new Error('Declaração não encontrada em ' + arquivo + ' — ' + nome)
}

const arquivoIcones = 'src/lib/icones.ts'
const icones = Object.fromEntries(Object.entries(objeto(arquivoIcones, 'ICONES')).map(([k, v]) => [k, v.getText()]))
const areas = Object.fromEntries(Object.entries(objeto(arquivoIcones, 'AREAS_INTERFACE')).map(([k, v]) => [
  k, Object.fromEntries(v.properties.map(p => [p.name.getText(), p.initializer.text ?? p.initializer.getText()])),
]))
const cadastros = Object.keys(objeto('src/lib/cadastros.ts', 'CADASTROS'))
const rotas = []
const arquivos = {}
const contagem = new Map()
const simbolos = new Set(['Icon', 'Icone', 'IconeArea'])
function atributo(no, chave) {
  const valor = no.attributes.properties.find(a => a.name?.getText() === chave)?.initializer
  return valor?.text ?? valor?.expression?.getText()
}
function lerRota(no) {
  const path = atributo(no, 'path')
  if (!path) return
  const area = path.match(/^AREAS_INTERFACE\.(\w+)\.caminho$/)?.[1]
  const caminhos = path === 'AREAS_INTERFACE[area].caminho' ? cadastros.map(a => areas[a].caminho)
    : [area ? areas[area].caminho : path.replace(/^(?!\/|\*)/, '/')]
  const destino = atributo(no, 'element')?.match(/<([\w.]+)/g)?.map(e => e.slice(1))
  for (const caminho of caminhos) rotas.push({ caminho, destino })
}
function contar(registro, nome) {
  registro[nome] = (registro[nome] ?? 0) + 1
}
for (const arquivo of readdirSync('src', { recursive: true })
  .filter(a => a.endsWith('.tsx') && !/^(test\/|design\.tsx$)|\.(spec|test)\.tsx$/.test(a)).sort()) {
  const raiz = fonte('src/' + arquivo)
  const elementos = {}, roles = {}, tipos = {}
  function visitar(no) {
    if (ts.isImportDeclaration(no) && no.moduleSpecifier.text === 'lucide-react') {
      for (const s of no.importClause?.namedBindings?.elements ?? []) simbolos.add(s.name.text)
    }
    if (ts.isJsxOpeningElement(no) || ts.isJsxSelfClosingElement(no)) {
      const nome = no.tagName.getText()
      contar(elementos, nome)
      contagem.set(nome, (contagem.get(nome) ?? 0) + 1)
      if (nome === 'Route') lerRota(no)
      const role = atributo(no, 'role')
      if (role) contar(roles, /^\w+$/.test(role) ? role : 'dinâmico')
      if (nome === 'input' || nome === 'Input') {
        const tipo = atributo(no, 'type')
        contar(tipos, !tipo ? 'padrão' : /^[a-z-]+$/.test(tipo) ? tipo : 'dinâmico')
      }
    }
    ts.forEachChild(no, visitar)
  }
  visitar(raiz)
  if (Object.keys(elementos).length) arquivos[arquivo] = { elementos, roles, tipos }
}

// Correspondência visual pelo papel do componente. Contêineres compostos herdam
// os padrões de cada filho, indexados separadamente em arquivos.
const grupos = {
  estrutura: /^(App|AcessoModulo|Comp|Component|Fragment|Navigate|Outlet|Portal|ProtectedRoute|QueryClientProvider|React.StrictMode|RedirecionarAcervo|RotaDaContaComum|Route|RouterProvider|Routes|Suspense|style|.*Route|.*\.Provider)$/,
  acesso: /^(Auth|Login|ForgotPassword|RegisterPage|SetPassword|MfaPage|ConfirmAccess|SobrePage|VerificacaoAssinatura|ConviteAssinatura|DetalhesAutenticacao)/,
  menu: /^(AppLayout|Header|Sidebar|BuscaMenu|NavLink|nav|main|footer|header)$/,
  navegacao: /^(Abas|AlternarConteudo|RolagemComIndicadores|Paginacao|Link|a$)/,
  confirmacao: /^(DeleteDialog|ConfirmarAcao)/,
  modal: /^(Dialog|ConteudoDialogo)|Dialog$/,
  menuSuspenso: /^DropdownMenu/,
  dica: /^(Tooltip|DicaFerramenta)/,
  apoio: /^(PopoverPrimitive|ColorPicker)/,
  progresso: /^progress$/,
  notificacoes: /^Toaster$/,
  carga: /^Carregando$/,
  retorno: /^(Erro|Aviso|EmptyState|AlertasOperacionais|MensagemErro|SituacaoLivro|ContagemQuorum|QuorumReuniao)/,
  etiquetas: /^(Badge|Tag|ItemIndicator)$/,
  secao: /^(summary|details)$/,
  botoes: /^(Button|button|Salvar|Acoes$|AcaoDocumento|AcoesDeGravacao|AcoesAprovacaoAta|ComandosLivro)/,
  graficos: /^(Evolucao|Grafico|LinhaFluxo|circle$|line$|polyline$|svg$|g$|rect$|figure$|title$)/,
  indicadores: /^(DashboardPage|Indicadores|Metric|MosaicoDashboard|PainelDashboard|Paineis|PainelFluxoMensal|TotaisMesCorrente|ValorFinanceiro|Medida|ResumoLivro|Contribuicoes|DadosFinanceiros)/,
  tabelas: /^(DataTable|Tabela|Lista|Linha|Registros|DestinatariosDocumento|DocumentosReuniao|ParticipantesReuniao|MandatosOrgao|Presencas|PapeisParticipante|Reunioes|caption$|table$|tbody$|td$|th$|thead$|tr$)/,
  selecao: /^(Select|IgrejaSelect|Escolha|Seletor|Checkbox|option$|optgroup$|select$)/,
  campos: /^(Campo|Area$|Input|MaskedInput|Label|Textarea|Controller|PasswordInput|Entrada|DataReferencia|DataHora|Filtro|Pesquisa|ApresentacaoCampo|AmostraCampo|ModificadorContexto|fieldset$|form$|input$|label$|legend$|textarea$)/,
  editor: /^(ConjuntoEditor|EspacoEditor|Editor|Redator|Composi|Trabalho|Inserir|Editar(Resolucoes|Tabela|Texto)|AtribuirNota|OrdenarNotas|PropriedadesImagem|ImagemPagina|Margens|PresencaNoEditor|CabecalhosRodapes|PainelCamposDocumento|OrdenacoesMandatos|EncadeamentoModelo|FontesDeCamposModelo|PaginaInterativa|Configur[ae]rListas)/,
  documento: /^(Documento|Artefatos|Assinaturas|AtaLegadaLeitura|CabecalhoAta|Expedicao|FichaDocumento|Leitura|LerResolucoes|PreviaPaginada|Folha|Relatorios|TeorDocumento|Termos|ComprovanteVinculado|DetalheLivro|ReferenciaAta|iframe$|object$)/,
  perfil: /^(Avatar|PerfilPage|PaginaInicialPerfil|MinhaContaComum|DetalhePerfil|FichaPessoa|Familia$|img$)/,
  historico: /^(Historico|TramitacaoDocumento|EventosSensiveis|ArquivosHistoricos|ItemRevisao|DetalheAto|time$)/,
  formulario: /Form$|^(Formul|Cadastro|Criar|Editar|Adicionar|Aplicar|Atribuir|Conceder|Concessao|CompetenciaUnidades|Configuracao(?!es)|Correcao|Decisao|Definir|Designacao|Eleicao|Encerrar|Excluir|IdentidadePastoral|Insercao|Instituir|Manutencao|Ordenacao|Participacao|Politica|Provimento|Registra|RegistroMandato|Revogar|Vinculo|Conferir)/,
  tipografia: /^(code|dd|dl|dt|em|h[1-6]|hr|i|li|ol|p|small|span|strong|sup|ul)$/,
  pagina: /Page$|^(CabecalhoArea|WorkspaceHeader|PaginaCadastro|HubCadastros|AreaMembresia|AreaPessoas|ConsultaDeliberacoes|MinhaAssembleia|PresidenciaAssembleia|OrgaosConteudo|OficiaisConteudo|SecretariaConteudo)$/,
}
const referencias = {
  estrutura: null, acesso: 'op_auth_signin', menu: 'be_ui_navigation', navegacao: 'be_ui_tabs',
  confirmacao: 'be_comp_dialogs', modal: 'be_ui_modals', apoio: 'be_ui_popovers',
  menuSuspenso: 'be_ui_dropdowns', dica: 'be_ui_tooltips', carga: 'be_comp_loaders',
  progresso: 'be_ui_progress', notificacoes: 'be_comp_notifications',
  retorno: 'be_ui_alerts', etiquetas: 'be_ui_typography', secao: 'be_ui_accordion',
  botoes: 'be_ui_buttons', graficos: 'be_comp_charts', indicadores: 'be_widgets_stats',
  tabelas: 'be_tables_responsive', selecao: 'be_forms_plugins', campos: 'be_forms_elements',
  editor: 'be_pages_generic_inbox', documento: 'be_pages_generic_invoice', perfil: 'be_pages_generic_profile',
  historico: 'be_ui_timeline', formulario: 'be_blocks_forms', tipografia: 'be_ui_typography',
  pagina: 'be_ui_grid', bloco: 'be_blocks_styles', icone: 'be_ui_icons',
}
function padrao(nome) {
  if (simbolos.has(nome) || /^(ICONES\.|Icone)/.test(nome)) return 'icone'
  if (nome.startsWith('Drawer.')) return 'menu'
  return Object.entries(grupos).find(([, expressao]) => expressao.test(nome))?.[0] ?? 'bloco'
}
const correspondencias = Object.entries(referencias).map(([grupo, pagina]) => {
  const itens = [...contagem].filter(([nome]) => padrao(nome) === grupo).sort()
  const referencia = pagina && 'https://demo.pixelcave.com/dashmix/' + pagina + '.html'
  return [grupo, { referencia, elementos: Object.fromEntries(itens) }]
})
const resumo = {
  arquivos: Object.keys(arquivos).length, nomes: contagem.size,
  ocorrencias: [...contagem.values()].reduce((soma, n) => soma + n, 0),
  rotas: rotas.length, areas: Object.keys(areas).length, icones: Object.keys(icones).length,
}
stdout.write(JSON.stringify({ resumo, rotas, areas, icones, padroes: Object.fromEntries(correspondencias), arquivos }, null, 2) + "\n")
