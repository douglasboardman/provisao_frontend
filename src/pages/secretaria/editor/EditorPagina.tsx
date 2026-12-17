import { preencherDuasPaginas } from './demonstracaoConjunto'
import { PreviaPaginada } from './PreviaPaginada'
import type { DadosLeitura } from './dadosLeitura'
import { textosResolucoesNoCorpo } from './complementos-leitura'
import { createPortal } from 'react-dom'
import type { ImagemPaginaV2 } from '../../../api/pagina-v2'
import { medirImagens, pxPorCm, vistaImagem } from './disposicaoImagem'
import { PropriedadesImagem, redimensionar } from './PropriedadesImagem'
import { PainelImagem } from './painelImagem'
import { useContext, useImperativeHandle, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ImagemPagina, type EnviarImagem, type SelecaoImagem } from './ImagemPagina'
import { paginarNotas, estiloParteNota, estiloNotaOrdenada, linhaNotas, type FolhaNotas, type NotasPaginacao } from './paginar-notas'
import { fimDaReferenciaNota, notasParaPrevia, ordemNotas, referenciasNoCorpo } from './notas'
import { AtribuirNota, EditorNota, OrdenarNotas } from './NotasDialogos'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../../components/ui/dropdown-menu'
import { TooltipProvider } from '../../../components/ui/tooltip'
import { DicaFerramenta } from './DicaFerramenta'
import { DialogoCampoPagina, type CamposDoModelo, type FiltroCampo } from './DialogoCampoPagina'
import { InserirResolucao, type ItemPautaResolucao, type PessoaResolucao } from './InserirResolucao'
import type { ResolucaoInput } from '../../../api/secretaria'
import type { DefinicaoCampo, ReferenciaCampo, Valores } from '../../../api/campos'
import type { Procedencias } from '../procedenciaCampos'
import { DOMSerializer, DOMParser as ParserPM } from 'prosemirror-model'
import { EditorState, NodeSelection, Plugin, TextSelection } from 'prosemirror-state'
import { Decoration, DecorationSet, EditorView } from 'prosemirror-view'
import { keymap } from 'prosemirror-keymap'
import { baseKeymap, toggleMark } from 'prosemirror-commands'
import { closeHistory, history, undo, redo } from 'prosemirror-history'
import { AlignLeft, AlignCenter, AlignRight, AlignJustify, Bold, Check, Italic, Underline, Settings2, ImagePlus, ListOrdered, Minus, ListFilter } from 'lucide-react'
import { ICONES } from '../../../lib/icones'
import { fontes, margemMinimaParaNumerarLinhas, paragrafosPagina, preencherPagina, referenciasNotasPagina, type NotaPagina, type PaginaTexto, type Regiao, type Alinhamento, type BlocoPagina, type NumeracaoLinhas } from '../../../api/pagina'
import { carregar, referenciaDoCampo, schemaTexto, serializar } from './texto'
import { sincronizarRegiao } from './sincronizarRegiao'
import { Margens, rotulos } from './Margens'
import 'prosemirror-view/style/prosemirror.css'
import './editor.css'

export type InsercaoResolucao = (r: ResolucaoInput) => void

interface Props { referenciaInicial?: string; aoSalvar?: () => void; revisaoRegioes?: number; corpoDemonstrativo?: boolean; dadosLeitura?: DadosLeitura; enviarImagem?: EnviarImagem; procedencias?: Procedencias; mostrarEstadoLocal?: boolean; imagemUrl?: (id: string) => string | undefined; acoesDocumento?: React.ReactNode; margensConcilio?: boolean; modelo?: boolean; definicoes?: Record<string, DefinicaoCampo>; valores?: Valores; editarValor?: (id: string, devolverFoco: () => void) => void; valor: PaginaTexto; alterar?: (p: PaginaTexto, novaResolucao?: ResolucaoInput) => void
  camposModelo?: CamposDoModelo
  resolucoes?: { registros: ResolucaoInput[]; pauta?: ItemPautaResolucao[]; pessoas: PessoaResolucao[]; inserir?: React.Ref<InsercaoResolucao>; editar: (r: ResolucaoInput) => void }
}
const regioes: Regiao[] = ['cabecalho', 'corpo', 'rodape']
const opcoesNumeracao = [
  { rotulo: 'Sem numeração', modo: undefined },
  { rotulo: 'Sequência contínua', modo: 'continua' },
  { rotulo: 'Reiniciar a cada página', modo: 'por_pagina' },
] as const
type Vistas = Partial<Record<Regiao, EditorView>>
export function EditorPagina(props: Props) {
  if (!props.corpoDemonstrativo && !props.alterar && props.valor.versao_formato === 2) return <PreviaPaginada {...props}/>
  return <PaginaInterativa {...props}/>
}
function PaginaInterativa({ aoSalvar, revisaoRegioes = 0, corpoDemonstrativo = false, enviarImagem, procedencias, mostrarEstadoLocal = true, imagemUrl, valor, alterar, modelo, definicoes, valores, editarValor, margensConcilio, acoesDocumento, camposModelo, resolucoes, dadosLeitura }: Props) {
  const raiz = useRef<HTMLDivElement>(null)
  const palco = useRef<HTMLDivElement>(null)
  const folha = useRef<HTMLDivElement>(null)
  const visor = useRef<HTMLDivElement>(null)
  const vistas = useRef<Vistas>({})
  const ativa = useRef<Regiao>(corpoDemonstrativo ? 'cabecalho' : 'corpo')
  const [corpoSelecionado, selecionarCorpo] = useState(false)
  const registros = resolucoes?.registros
  const impresso = dadosLeitura?.resolucoes
  const rotulosResolucoes = useMemo(() => !alterar ? textosResolucoesNoCorpo(impresso)
    : new Map(registros?.flatMap(r => r.referencia_texto_id ? [[r.referencia_texto_id, r.texto_deliberado || r.texto_proposta || ''] as const] : [])),
  [alterar, registros, impresso])
  const ultimo = useRef({ valor, alterar, modelo, definicoes, valores, editarValor, imagemUrl, procedencias, enviarImagem, camposModelo, resolucoes, rotulosResolucoes })
  useLayoutEffect(() => { ultimo.current = { valor, alterar, modelo, definicoes, valores, editarValor, imagemUrl, procedencias, enviarImagem, camposModelo, resolucoes, rotulosResolucoes } })
  const [resolucao, abrirResolucao] = useState<{ view: EditorView; atual?: ResolucaoInput } | null>(null)
  function editarResolucao(view: EditorView, pos: number, id: string) {
    const atual = ultimo.current.resolucoes?.registros.find(r => r.referencia_texto_id === id)
    if (!atual) return false
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)))
    abrirResolucao({ view, atual })
    return true
  }
  function aplicarResolucao(r: ResolucaoInput) {
    if (!resolucao || resolucao.view.isDestroyed) return
    const { view, atual } = resolucao
    abrirResolucao(null)
    if (atual) {
      resolucoes?.editar(r)
      return
    }
    inserirResolucao(view, r)
  }
  function inserirResolucao(view: EditorView, r: ResolucaoInput) {
    const id = crypto.randomUUID()
    const node = schemaTexto.nodes.referenciaResolucao.create({ id, rotulo: r.texto_deliberado })
    view.dispatch(closeHistory(view.state.tr).replaceSelectionWith(node)
      .setMeta('novaResolucao', { ...r, referencia_texto_id: id }).scrollIntoView())
  }
  useImperativeHandle(resolucoes?.inserir, () => r => {
    const view = vistas.current.corpo
    if (view) inserirResolucao(view, r)
  }, [])
  const [insercao, reservar] = useState<{ view: EditorView; from: number; to: number; atual?: ReferenciaCampo; filtro: FiltroCampo } | null>(null)
  function abrirCampo(view: EditorView, from: number, to: number, atual?: ReferenciaCampo, filtro: FiltroCampo = 'todos') {
    if (corpoDemonstrativo && view === vistas.current.corpo || !ultimo.current.modelo || !ultimo.current.alterar) return false
    if (filtro === 'manuais' && !ultimo.current.camposModelo) return false
    if (!atual) {
      const par = Decoration.widget(from, () => {
        const span = document.createElement('span')
        span.className = filtro === 'manuais' ? 'campo-manual' : 'campo-modelo'
        span.textContent = filtro === 'manuais' ? '[│]' : '{│}'
        return span
      })
      view.setProps({ decorations: state => DecorationSet.create(state.doc, [par]) })
    }
    reservar({ view, from, to, atual, filtro })
    return true
  }
  function atalhoCampo(view: EditorView, from: number, to: number, tecla: string) {
    return (tecla === '{' || tecla === '[') && abrirCampo(view, from, to, undefined, tecla === '[' ? 'manuais' : ultimo.current.camposModelo ? 'dinamicos' : 'todos')
  }
  function fecharCampo() {
    if (insercao && !insercao.view.isDestroyed) {
      const { view, from, to } = insercao
      view.setProps({ decorations: () => null })
      view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, from, to)))
    }
    reservar(null)
  }
  function inserirCampo(campo: ReferenciaCampo, nome: string, manual = false) {
    if (!insercao || insercao.view.isDestroyed) return
    const { view, from, to, atual } = insercao
    const marks = atual ? view.state.doc.nodeAt(from)?.marks : view.state.storedMarks ?? view.state.doc.resolve(from).marks()
    const node = schemaTexto.nodes.campo.create({ ...campo, rotulo: manual ? `[${nome}]` : nome, manual }, null, marks)
    fecharCampo()
    const tr = closeHistory(view.state.tr).replaceWith(from, to, node)
    view.dispatch(tr.setSelection(TextSelection.create(tr.doc, from + node.nodeSize)))
  }
  const [imagem, editarImagem] = useState<(SelecaoImagem & { view: EditorView; from: number; to: number }) | null>(null)
  const lateralImagens = useContext(PainelImagem)
  const [selecionada, selecionar] = useState('')
  const ocorrencias = regioes.flatMap(regiao => paragrafosPagina(valor[regiao]).flatMap(p => p.trechos.flatMap(t =>
    t.tipo === 'imagem' ? [{ regiao, imagem: t }] : [])))
  function localizar(id: string) {
    for (const r of regioes) {
      const view = vistas.current[r]
      if (!view) continue
      let pos = -1
      view.state.doc.descendants((no, n) => {
        if (no.type === schemaTexto.nodes.imagemAncorada && no.attrs.imagem.ocorrencia_id === id) pos = n
      })
      if (pos >= 0) return { view, pos, regiao: r }
    }
  }
  function mudarImagem(i: ImagemPaginaV2) {
    const alvo = localizar(i.ocorrencia_id)
    if (!alvo) return
    const { view, pos } = alvo
    const no = view.state.doc.nodeAt(pos)!
    view.dispatch(closeHistory(view.state.tr).setNodeMarkup(pos, undefined, { ...no.attrs, imagem: i }))
  }
  function abrirPropriedades(id: string) {
    selecionar(id)
    const grupo = (raiz.current?.closest('.espaco-editor') ?? raiz.current)?.querySelector<HTMLDetailsElement>('.propriedades-imagem')
    if (grupo) { grupo.open = true; grupo.closest('aside')?.dispatchEvent(new Event('abrir-painel')) }
  }
  function caixaSelecionada() {
    return folha.current?.querySelector<HTMLElement>('[data-imagem-id="' + CSS.escape(selecionada) + '"]')
  }
  const arraste = useRef<{ id: number; caixa: HTMLElement; inicial: ImagemPaginaV2; tamanho: boolean; zoom: number; x: number; y: number } | null>(null)
  function iniciarArraste(e: React.PointerEvent<HTMLDivElement>) {
    if (!enviarImagem || !editavel || e.button !== 0 || !(e.target instanceof Element)) return
    const alvo = e.target.closest<HTMLElement>('[data-imagem-id],[data-manipular-id]')
    const id = alvo?.dataset.imagemId ?? alvo?.dataset.manipularId
    const ocorrencia = ocorrencias.find(o => o.imagem.ocorrencia_id === id)
    const inicial = ocorrencia?.imagem
    const caixa = id && folha.current?.querySelector<HTMLElement>('[data-imagem-id="' + CSS.escape(id) + '"]')
    if (!ocorrencia || !inicial || !caixa) return
    ativa.current = ocorrencia.regiao
    selecionarCorpo(false)
    const tamanho = !!e.target.closest('.imagem-alca')
    e.preventDefault()
    abrirPropriedades(inicial.ocorrencia_id)
    if (!tamanho && inicial.relacao === 'em_linha') return
    const zoom = folha.current!.getBoundingClientRect().width / (21 * pxPorCm)
    arraste.current = { id: e.pointerId, caixa, inicial, tamanho, zoom, x:e.clientX, y:e.clientY }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function moverArraste(e: React.PointerEvent<HTMLDivElement>, fim = false) {
    const a = arraste.current
    if (!a || a.id !== e.pointerId) return
    const dx = (e.clientX - a.x) / a.zoom / pxPorCm, dy = (e.clientY - a.y) / a.zoom / pxPorCm
    const i = a.inicial
    let atual: ImagemPaginaV2
    if (a.tamanho) {
      const eixo = Math.abs(dx / i.largura_cm) >= Math.abs(dy / i.altura_cm) ? 'largura_cm' : 'altura_cm'
      atual = i.manter_proporcao ? redimensionar(i, eixo, i[eixo] + (eixo === 'largura_cm' ? dx : dy)) :
        redimensionar(redimensionar(i, 'largura_cm', i.largura_cm + dx), 'altura_cm', i.altura_cm + dy)
      a.caixa.style.transform = 'scale(' + atual.largura_cm / i.largura_cm + ',' + atual.altura_cm / i.altura_cm + ')'
    } else {
      atual = { ...i, x_cm: Math.max(-21, Math.min(21, i.x_cm + dx)), y_cm: Math.max(-29.7, Math.min(29.7, i.y_cm + dy)) }
      a.caixa.style.transform = 'translate(' + (atual.x_cm - i.x_cm) + 'cm,' + (atual.y_cm - i.y_cm) + 'cm)'
    }
    if (fim) {
      arraste.current = null
      a.caixa.style.transform = ''
      if (dx || dy) mudarImagem(atual)
    }
  }
  function escolherImagem(view: EditorView, colada?: File) {
    const { from, to } = view.state.selection
    const selecionada = view.state.selection instanceof NodeSelection && view.state.selection.node
    const atual = selecionada && selecionada.type === schemaTexto.nodes.imagemAncorada ? selecionada.attrs.imagem : undefined
    editarImagem({ view, from, to, atual, colada })
  }
  const temNotas = corpoDemonstrativo || Object.keys(valor.notas).length > 0
  const numeracaoLinhas = corpoDemonstrativo ? undefined : valor.pagina.numeracao_linhas
  const paginacaoVertical = temNotas || !!numeracaoLinhas
  const medidor = useRef<HTMLParagraphElement>(null)
  const seguirCursor = useRef(false)
  const [folhasNotas, setFolhasNotas] = useState<FolhaNotas[]>([])
  const [erroNotas, setErroNotas] = useState('')
  const [avisoNota, avisar] = useState('')
  const [nota, abrirNota] = useState<{ id?: string } | null>(null)
  const [atribuicao, abrirAtribuicao] = useState<{ pos: number } | null>(null)
  const [ordenando, abrirOrdem] = useState(false)
  const ofereceNotas = !corpoDemonstrativo
  const previaNotas = useMemo<{ notas: NotasPaginacao; erro: string }>(() => {
    try { return { notas: notasParaPrevia(valor, definicoes, modelo ? undefined : valores), erro: '' } }
    catch (e) { return { notas: {}, erro: e instanceof Error ? e.message : 'Confira os campos das notas.' } }
  }, [valor, definicoes, valores, modelo])
  const impressas = previaNotas.notas
  const idsAtribuidos = new Set(referenciasNotasPagina(valor))
  const linhasNotas = ordemNotas(valor).map((id, i) => ({
    id, numero: i + 1, texto: impressas[id]?.texto ?? valor.notas[id].texto, atribuida: idsAtribuidos.has(id),
  }))
  const pendentes = linhasNotas.filter(n => !n.atribuida)
  const estiloNota = valor.ordem_notas ? estiloNotaOrdenada : estiloParteNota

  function editarEntrada(view: EditorView, pos: number, id: string) {
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)))
    abrirNota({ id })
    return true
  }
  function salvarEntrada(entrada: NotaPagina) {
    const id = nota?.id ?? crypto.randomUUID()
    const ordem = ordemNotas(valor)
    setSujo(true)
    alterar?.({ ...valor, ordem_notas: nota?.id ? ordem : [...ordem, id], notas: { ...valor.notas, [id]: entrada } })
    abrirNota(null)
  }
  function posicaoDaNota(view: EditorView, id: string) {
    let posicao: number | undefined
    view.state.doc.descendants((n, pos) => {
      if (n.type === schemaTexto.nodes.nota && n.attrs.id === id) posicao = pos
    })
    return posicao
  }
  function excluirEntrada(id: string) {
    const view = vistas.current.corpo!
    const pos = posicaoDaNota(view, id)
    const notas = { ...valor.notas }
    delete notas[id]
    setSujo(true)
    alterar?.({ ...valor, notas, ordem_notas: ordemNotas(valor).filter(n => n !== id),
      corpo: pos === undefined ? valor.corpo : serializar(view.state.tr.delete(pos, pos + 1).doc) })
    abrirNota(null)
  }
  function solicitarAtribuicao() {
    const view = vistas.current.corpo!
    const pos = ativa.current === 'corpo' ? fimDaReferenciaNota(view.state.selection) : null
    if (pos === null) { avisar('Selecione uma palavra ou um campo do corpo para atribuir a nota.'); return }
    avisar('')
    abrirAtribuicao({ pos })
  }
  function atribuirNota(id: string) {
    if (!atribuicao || !valor.notas[id]) return
    const view = vistas.current.corpo!
    const anterior = posicaoDaNota(view, id)
    const tr = closeHistory(view.state.tr)
    if (anterior !== undefined) tr.delete(anterior, anterior + 1)
    const pos = tr.mapping.map(atribuicao.pos)
    const ancora = tr.doc.resolve(pos).nodeBefore
    const node = schemaTexto.nodes.nota.create({ id, campo_ancora_id: ancora?.type === schemaTexto.nodes.campo ? ancora.attrs.campo_id : null })
    tr.insert(pos, node)
    view.dispatch(tr.setSelection(TextSelection.create(tr.doc, pos + node.nodeSize)).scrollIntoView())
    abrirAtribuicao(null)
  }
  const [margens, setMargens] = useState(false)
  const [pag, setPag] = useState(1), [total, setTotal] = useState(1)
  const [ajustar, setAjustar] = useState(true)
  const [escala, setEscala] = useState(1), [excesso, setExcesso] = useState(false)
  const [marcas, setMarcas] = useState<Record<string,string | boolean>>({})
  const [sujo, setSujo] = useState(false)
  const editavel = !!alterar
  const paginacaoDemonstrativa = corpoDemonstrativo && !editavel ? `Pág. ${pag} de ${total}` : null
  const config = valor.pagina, m = margensConcilio ? { superior: 3, direita: 3, inferior: 3, esquerda: 3 } : config.margens_cm
  function atualizar(r: Regiao, blocos: BlocoPagina[], novaResolucao?: ResolucaoInput) {
    if (corpoDemonstrativo && r === 'corpo') return
    setSujo(true)
    const props = ultimo.current
    const temImagem = props.valor.versao_formato === 1 && paragrafosPagina(blocos).some(p => p.trechos.some(t => t.tipo === 'imagem'))
    const pagina = temImagem ? { ...props.valor, versao_formato: 2 as const,
      pagina: { ...props.valor.pagina, altura_minima_cm: { cabecalho: 0, rodape: 0 } } } : props.valor
    props.alterar?.({ ...pagina, [r]: blocos, ...(r === 'corpo' && Object.keys(pagina.notas).length > 0 && { ordem_notas: ordemNotas(pagina) }) }, novaResolucao)
  }

  const comandos = useRef({ abrirCampo, atalhoCampo, atualizar })
  useLayoutEffect(() => { comandos.current = { abrirCampo, atalhoCampo, atualizar } })
  useLayoutEffect(() => {
    const views: Vistas = {}
    function indicar(view: EditorView) {
      const { selection, storedMarks } = view.state
      const atuais = storedMarks ?? selection.$from.marks()
      setMarcas({ ...Object.fromEntries(atuais.map(m => [m.type.name, m.attrs.valor ?? true])), alinhamento: selection.$from.parent.attrs.alinhamento })
    }
    for (const r of regioes) {
      const protegido = corpoDemonstrativo && r === 'corpo'
      const podeEditar = editavel && !protegido
      const host = folha.current!.querySelector<HTMLElement>('[data-editor="' + r + '"]')!
      const origemClipboard = crypto.randomUUID()
      const serializador = DOMSerializer.fromSchema(schemaTexto)
      const idsColados = new Set<string>()
      function acionarCampo(v: EditorView, el: HTMLElement) {
        const id = el.dataset.campo
        if (!podeEditar || !id || !ultimo.current.editarValor) return false
        const pos = v.posAtDOM(el, 0)
        ultimo.current.editarValor(id, () => {
          if (v.isDestroyed) return
          const tag = el.isConnected ? el : v.nodeDOM(pos)
          if (tag instanceof HTMLElement && tag.dataset.campo === id) tag.focus()
          else v.focus()
        })
        return true
      }
      const view: EditorView = new EditorView(host, {
        clipboardSerializer: new DOMSerializer({ ...serializador.nodes, referenciaResolucao: n =>
          ['span', { 'data-resolucao': n.attrs.id, 'data-editor-origem': origemClipboard }, n.attrs.rotulo] }, serializador.marks),
        transformPastedHTML(html) { idsColados.clear(); return html },
        clipboardParser: new ParserPM(schemaTexto, [{
          tag: 'span[data-resolucao]', node: 'referenciaResolucao',
          getAttrs(el) {
            const id = el.dataset.resolucao
            if (!id || r !== 'corpo' || el.dataset.editorOrigem !== origemClipboard || idsColados.has(id) ||
                !ultimo.current.resolucoes?.registros.some(item => item.referencia_texto_id === id)) return false
            let existe = false
            view.state.doc.descendants(n => { if (n.type === schemaTexto.nodes.referenciaResolucao && n.attrs.id === id) existe = true })
            if (existe) return false
            idsColados.add(id)
            return { id, rotulo: el.textContent ?? '' }
          },
        }, ...ParserPM.fromSchema(schemaTexto).rules]),
        nodeViews: { imagemAncorada: n => vistaImagem(n.attrs.imagem, n.attrs.src, host, editavel) },
        state: EditorState.create({ doc: carregar(ultimo.current.valor[r], ultimo.current.definicoes, ultimo.current.valores, !editavel, { imagemUrl: ultimo.current.imagemUrl, resolucoes: ultimo.current.rotulosResolucoes, procedencias: ultimo.current.procedencias }), plugins: [
          new Plugin({ props: { decorations(state) {
            if (!podeEditar) return null
            const decoracoes: Decoration[] = []
            state.doc.descendants((node, pos) => {
              if (node.type !== schemaTexto.nodes.campo) return
              if (ultimo.current.editarValor) decoracoes.push(Decoration.node(pos, pos + node.nodeSize, {
                role: 'button', tabindex: '0', 'aria-label': ultimo.current.definicoes?.[node.attrs.campo_id]?.nome ?? node.attrs.rotulo,
              }))
              if (node.attrs.manual) return
              const origem = ultimo.current.procedencias?.[node.attrs.campo_id]
              if (origem) decoracoes.push(Decoration.node(pos, pos + node.nodeSize, {
                class: 'campo-com-origem', 'data-procedencia': origem.selo, title: origem.detalhe,
                'aria-label': [ultimo.current.definicoes?.[node.attrs.campo_id]?.nome ?? node.attrs.rotulo, origem.detalhe].join(' · '),
              }))
            })
            return DecorationSet.create(state.doc, decoracoes)
          } } }),
          referenciasNoCorpo(r === 'corpo', editavel, () => ordemNotas(ultimo.current.valor)),
          history(), keymap({ 'Mod-z': undo, 'Mod-Shift-z': redo, 'Mod-y': redo,
            'Mod-Home': (state, dispatch) => {
              dispatch?.(state.tr.setSelection(TextSelection.atStart(state.doc)).scrollIntoView())
              return true
            },
            'Mod-End': (state, dispatch) => {
              dispatch?.(state.tr.setSelection(TextSelection.atEnd(state.doc)).scrollIntoView())
              return true
            },
            'Mod-b': toggleMark(schemaTexto.marks.negrito), 'Mod-i': toggleMark(schemaTexto.marks.italico),
            'Mod-u': toggleMark(schemaTexto.marks.sublinhado),
          }), keymap(baseKeymap),
        ] }),
        editable: () => podeEditar,
        attributes: { role: podeEditar ? 'textbox' : 'region', 'aria-label': protegido ? 'Texto demonstrativo — não editável' : rotulos[r], 'aria-multiline': 'true', ...(protegido ? { tabindex: '0' } : {}) },
        handlePaste(v, evento) {
          if (protegido) return true
          if (!editavel || !ultimo.current.enviarImagem) return false
          const arquivo = Array.from(evento.clipboardData?.files ?? []).find(f => f.type.startsWith('image/'))
          if (!arquivo) return false
          escolherImagem(v, arquivo)
          return true
        },
        handleDrop: () => protegido,
        handleTextInput: (v, from, to, texto) => !protegido && comandos.current.atalhoCampo(v, from, to, texto),
        handleKeyDown: (v, e) => {
          if (protegido) {
            const copiarOuSelecionar = (e.ctrlKey || e.metaKey) && ['c', 'a'].includes(e.key.toLowerCase())
            return !copiarOuSelecionar && (e.key.length === 1 || ['Backspace', 'Delete', 'Enter'].includes(e.key))
          }
          if (e.key === 'Enter' && editavel && ultimo.current.enviarImagem && v.state.selection instanceof NodeSelection &&
              v.state.selection.node.type === schemaTexto.nodes.imagemAncorada) {
            escolherImagem(v)
            return true
          }
          const alvo = e.target instanceof HTMLElement ? e.target : undefined
          if (!e.isComposing && (e.key === 'Enter' || e.key === ' ') && alvo?.dataset.campo && acionarCampo(v, alvo)) return true
          if (editavel && ofereceNotas && (e.key === 'Backspace' || e.key === 'Delete')) {
            const sel = v.state.selection
            const antes = e.key === 'Backspace'
            const vizinho = antes ? sel.$from.nodeBefore : sel.$from.nodeAfter
            const pos = alvo?.dataset.nota ? posicaoDaNota(v, alvo.dataset.nota)
              : sel instanceof NodeSelection && sel.node.type === schemaTexto.nodes.nota ? sel.from
              : sel.empty && vizinho?.type === schemaTexto.nodes.nota ? sel.from - (antes ? vizinho.nodeSize : 0) : undefined
            if (pos !== undefined) {
              const tr = closeHistory(v.state.tr).delete(pos, pos + 1)
              v.dispatch(tr.setSelection(TextSelection.create(tr.doc, pos)))
              return true
            }
          }
          if (editavel && (e.key === 'Enter' || e.key === ' ' && alvo?.dataset.resolucao)) {
            const sel = v.state.selection
            const pos = alvo?.dataset.resolucao ? v.posAtDOM(alvo, 0) : sel.from
            const node = v.state.doc.nodeAt(pos)
            if ((alvo?.dataset.resolucao || sel instanceof NodeSelection) && node?.type === schemaTexto.nodes.referenciaResolucao)
              return editarResolucao(v, pos, node.attrs.id)
          }
          if (editavel && ofereceNotas && alvo?.dataset.nota && (e.key === 'Enter' || e.key === ' ')) {
            const pos = v.posAtDOM(alvo, 0)
            const n = v.state.doc.nodeAt(pos)
            if (n?.type === schemaTexto.nodes.nota) return editarEntrada(v, pos, n.attrs.id)
          }
          return !e.isComposing && !e.metaKey && (!e.ctrlKey || e.getModifierState('AltGraph')) &&
            comandos.current.atalhoCampo(v, v.state.selection.from, v.state.selection.to, e.key)
        },
        handleClickOn: (v, _pos, n, pos) => {
          if (editavel && n.type === schemaTexto.nodes.referenciaResolucao) return editarResolucao(v, pos, n.attrs.id)
          if (editavel && ofereceNotas && n.type === schemaTexto.nodes.nota) return editarEntrada(v, pos, n.attrs.id)
          if (n.type !== schemaTexto.nodes.campo) return false
          if (ultimo.current.editarValor) return false
          return comandos.current.abrirCampo(v, pos, pos + n.nodeSize, referenciaDoCampo(n))
        },
        handleDOMEvents: {
          focus: v => { ativa.current = r; selecionarCorpo(protegido); indicar(v); return false },
          mousedown: () => { ativa.current = r; selecionarCorpo(protegido); return false },
          beforeinput: (_v, e) => { if (protegido) { e.preventDefault(); return true }; return false },
          cut: (_v, e) => { if (protegido) { e.preventDefault(); return true }; return false },
          drop: (_v, e) => { if (protegido) { e.preventDefault(); return true }; return false },
          click: (v, e) => {
            const campo = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-campo]') : null
            if (campo && acionarCampo(v, campo)) { e.preventDefault(); return true }
            const el = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-ocorrencia]') : null
            if (!el || !editavel || !ultimo.current.enviarImagem) return false
            const pos = v.posAtDOM(el.parentNode!, Array.prototype.indexOf.call(el.parentNode!.childNodes, el))
            if (v.state.doc.nodeAt(pos)?.type !== schemaTexto.nodes.imagemAncorada) return false
            ativa.current = r
            v.dispatch(v.state.tr.setSelection(NodeSelection.create(v.state.doc, pos)))
            abrirPropriedades(el.dataset.ocorrencia!)
            e.preventDefault()
            return true
          },
        },
        dispatchTransaction(tr) {
          if (protegido && tr.docChanged) return
          view.updateState(view.state.apply(tr))
          if (tr.docChanged) comandos.current.atualizar(r, serializar(view.state.doc), tr.getMeta('novaResolucao'))
          if (editavel) indicar(view)
          if (r === 'corpo' && (tr.selectionSet || tr.docChanged)) {
            seguirCursor.current = true
            requestAnimationFrame(() => {
              const el = visor.current
              if (!el || view.isDestroyed || !view.hasFocus() || !el.clientWidth) return
              if (Object.keys(ultimo.current.valor.notas).length) {
                el.dispatchEvent(new Event('cursor-nota'))
                return
              }
              const area = el.getBoundingClientRect()
              const cursor = view.coordsAtPos(view.state.selection.head).left
              const x = el.scrollLeft + (cursor - area.left) * el.clientWidth / area.width
              el.scrollLeft = Math.max(0, Math.floor(x / el.clientWidth)) * el.clientWidth
            })
          }
        },
      })
      views[r] = view
    }
    vistas.current = views
    if (corpoDemonstrativo && editavel) views.cabecalho?.focus()
    return () => { Object.values(views).forEach(v => v.destroy()); vistas.current = {} }
  }, [editavel, corpoDemonstrativo, ofereceNotas])

  useLayoutEffect(() => {
    if (editavel) Object.values(vistas.current).forEach(view => view.setProps({}))
  }, [editavel, procedencias, valor.ordem_notas])

  const ultimaRevisaoRegioes = useRef(revisaoRegioes)
  // Mudança externa de modelo ou versão. Uma transação local conserva seleção e histórico.
  useLayoutEffect(() => {
    const reiniciar = ultimaRevisaoRegioes.current !== revisaoRegioes
    ultimaRevisaoRegioes.current = revisaoRegioes
    for (const r of regioes) {
      const view = vistas.current[r]
      if (!view || corpoDemonstrativo && r === 'corpo') continue
      const blocos = r === 'rodape' && paginacaoDemonstrativa
        ? preencherPagina({ ...valor, cabecalho: [], corpo: [] }, { PAGINACAO: paginacaoDemonstrativa }).rodape
        : valor[r]
      const doc = carregar(blocos, definicoes, valores, !editavel, { imagemUrl, resolucoes: rotulosResolucoes, procedencias })
      const proximo = reiniciar && r !== 'corpo' ? EditorState.create({ doc, plugins: view.state.plugins }) : sincronizarRegiao(view.state, doc)
      if (proximo !== view.state) view.updateState(proximo)
    }
  }, [valor, definicoes, valores, editavel, imagemUrl, corpoDemonstrativo, revisaoRegioes, paginacaoDemonstrativa, rotulosResolucoes, procedencias])

  useEffect(() => {
    const root = raiz.current!, corpo = visor.current!, pagina = folha.current!
    const pm = vistas.current.corpo!.dom
    if (paginacaoVertical) corpo.scrollLeft = 0
    let frame = 0, vivo = true, medicaoDemo = ''
    function medir() {
      if (!vivo) return
      const w = corpo.clientWidth
      if (!w) return
      medirImagens(pagina)
      const escalaPagina = pagina.getBoundingClientRect().width / parseFloat(getComputedStyle(pagina).width)
      setEscala(Math.min(1, palco.current!.clientWidth / parseFloat(getComputedStyle(pagina).width)))
      setExcesso(corpo.clientHeight < valor.pagina.tamanho_pt * 96/72 * 1.45 - 1)
      if (!paginacaoVertical) {
        // O Firefox pode incluir na largura medida a sobra de espaços no fim das linhas.
        const paginas = Math.max(1, Math.round(pm.scrollWidth / w))
        setTotal(paginas)
        setPag(Math.min(paginas, Math.round(corpo.scrollLeft / w) + 1))
        setErroNotas('')
        return
      }
      try {
        const altura = corpo.getBoundingClientRect().height / escalaPagina
        if (corpoDemonstrativo) {
          const chave = [w, altura, getComputedStyle(pm).font, document.fonts?.status].join(':')
          if (chave !== medicaoDemo && document.fonts?.status !== 'loading') {
            const view = vistas.current.corpo!
            preencherDuasPaginas(blocos => {
              view.updateState(EditorState.create({ doc: carregar(blocos) }))
              return paginarNotas({ corpo: pm, medidor: medidor.current!, altura, notas: {} }).length
            })
            medicaoDemo = chave
          }
        }
        const paginas = paginarNotas({ corpo: pm, medidor: medidor.current!, altura, notas: impressas,
          numeracaoLinhas, fluxoImagens: !!numeracaoLinhas })
        setFolhasNotas(paginas)
        setTotal(paginas.length)
        const view = vistas.current.corpo!
        let destino = -1
        if (seguirCursor.current && (view.hasFocus() || !editavel)) {
          const cursor = view.coordsAtPos(view.state.selection.head)
          const y = ((cursor.top + cursor.bottom) / 2 - pm.getBoundingClientRect().top) / escalaPagina
          destino = paginas.findIndex(p => y >= p.inicio && y < p.fim)
        }
        seguirCursor.current = false
        setPag(n => destino >= 0 ? destino + 1 : Math.min(n, paginas.length))
        setErroNotas('')
      } catch (erro) {
        setErroNotas(erro instanceof Error ? erro.message : 'Não foi possível paginar as notas.')
        setFolhasNotas([])
      }
    }
    const agendar = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(medir) }
    const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(agendar) : null
    for (const el of [root, corpo, pagina]) resize?.observe(el)
    const observer = new MutationObserver(agendar)
    for (const view of Object.values(vistas.current)) observer.observe(view.dom, { subtree: true, childList: true, characterData: true, attributes: true })
    corpo.addEventListener('cursor-nota', agendar)
    root.addEventListener('load', agendar, true)
    corpo.addEventListener('scroll', agendar)
    void document.fonts?.ready.then(agendar)
    agendar()
    return () => { vivo = false; root.removeEventListener('load', agendar, true); cancelAnimationFrame(frame); resize?.disconnect(); observer.disconnect(); corpo.removeEventListener('scroll', agendar); corpo.removeEventListener('cursor-nota', agendar) }
  }, [valor.pagina, paginacaoVertical, numeracaoLinhas, editavel, margensConcilio, corpoDemonstrativo, impressas])

  useLayoutEffect(() => { if (folha.current) medirImagens(folha.current) }, [valor, pag, escala, ajustar, folhasNotas])
  useLayoutEffect(() => {
    folha.current?.querySelectorAll<HTMLElement>('.imagem-caixa,.imagem-manipulador').forEach(el => {
      el.classList.toggle('imagem-selecionada', (el.dataset.imagemId ?? el.dataset.manipularId) === selecionada)
    })
  }, [valor, selecionada, imagemUrl])
  function comando(fn: (v: EditorView) => void) {
    if (corpoDemonstrativo && ativa.current === 'corpo') return
    const v = vistas.current[ativa.current]
    if (v) { fn(v); v.focus() }
  }
  function marca(nome: string, valor?: string | number) {
    comando(v => {
      const tipo = schemaTexto.marks[nome]
      if (valor === undefined) { toggleMark(tipo)(v.state, v.dispatch); return }
      const { from, to, empty } = v.state.selection
      const tr = v.state.tr
      const mark = tipo.create({ valor })
      v.dispatch(empty ? tr.addStoredMark(mark) : tr.addMark(from, to, mark))
    })
  }
  function alinharPara(alinhamento: Alinhamento) {
    comando(v => {
      const { from, to } = v.state.selection
      const tr = v.state.tr
      v.state.doc.nodesBetween(from, to, (node, pos) => {
        if (node.type === schemaTexto.nodes.paragraph) tr.setNodeMarkup(pos, undefined, { ...node.attrs, alinhamento })
      })
      v.dispatch(tr)
    })
  }
  function mudarPagina(n: number) {
    const el = visor.current!
    if (!paginacaoVertical) el.scrollLeft = (n - 1) * el.clientWidth
    setPag(n)
  }
  function salvar() {
    if (aoSalvar) return aoSalvar()
    const form = raiz.current?.closest('form')
    const submit = form?.querySelector<HTMLButtonElement>('button[type=submit]')
    if (form && submit && !submit.disabled) form.requestSubmit(submit)
  }
  function mudarNumeracao(modo?: NumeracaoLinhas) {
    if (modo === numeracaoLinhas) return
    if (modo && m.esquerda < margemMinimaParaNumerarLinhas) {
      avisar('Ajuste a margem esquerda para pelo menos 1,5 cm para numerar as linhas.')
      return
    }
    avisar('')
    setSujo(true)
    alterar?.({ ...valor, versao_formato: 2, pagina: {
      ...config,
      altura_minima_cm: config.altura_minima_cm ?? { cabecalho: 0, rodape: 0 },
      margens_cm: modo && margensConcilio && config.margens_cm.esquerda < margemMinimaParaNumerarLinhas
        ? { ...config.margens_cm, esquerda: margemMinimaParaNumerarLinhas } : config.margens_cm,
      numeracao_linhas: modo,
    } })
  }
  function botao(nome: string, icone: React.ReactNode, acao: () => void, ativo?: boolean, indisponivel = false) {
    const desabilitado = indisponivel || corpoSelecionado && !['Salvar', 'Configuração da página'].includes(nome)
    return <DicaFerramenta rotulo={nome} desabilitado={desabilitado}>
      <button type="button" aria-label={nome} aria-pressed={ativo} disabled={desabilitado}
        onMouseDown={e => e.preventDefault()} onClick={acao}>{icone}</button>
    </DicaFerramenta>
  }
  const espaco = (r: Regiao) => ({ paddingBlock: config.espacamento_cm[r].superior+'cm '+config.espacamento_cm[r].inferior+'cm' })
  const exibida = paginacaoVertical && !erroNotas ? folhasNotas[pag - 1] : undefined
  const fator = ajustar ? escala : 1
  return <div className="editor-pagina"  ref={raiz} onKeyDown={e => {
    if (editavel && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault()
      if (!nota && !atribuicao && !ordenando && !imagem && !resolucao) salvar()
    }
  }}>
    {editavel && <TooltipProvider delayDuration={300} disableHoverableContent><div role="toolbar" aria-label="Edição da página" className="pagina-tools pagina-tools-edicao">
      {botao('Salvar', <ICONES.salvar/>, salvar)}
      {botao('Desfazer', <ICONES.desfazer/>, () => comando(v => undo(v.state,v.dispatch)))}
      {botao('Refazer', <ICONES.refazer/>, () => comando(v => redo(v.state,v.dispatch)))}
      <DicaFerramenta rotulo="Fonte" desabilitado={corpoSelecionado}>
        <select disabled={corpoSelecionado} aria-label="Fonte" value={String(marcas.fonte || config.fonte)} onChange={e => marca('fonte',e.target.value)}>{fontes.map(f => <option key={f}>{f}</option>)}</select>
      </DicaFerramenta>
      <DicaFerramenta rotulo="Tamanho da fonte" desabilitado={corpoSelecionado}>
        <select disabled={corpoSelecionado} aria-label="Tamanho da fonte" value={Number(marcas.tamanho_pt || config.tamanho_pt)} onChange={e => marca('tamanho_pt',Number(e.target.value))}>{[8,9,10,11,12,14,16,18,20,24,28,32,36,48,72].map(n => <option key={n} value={n}>{n} pt</option>)}</select>
      </DicaFerramenta>
      {botao('Negrito', <Bold/>, () => marca('negrito'), !!marcas.negrito)}
      {botao('Itálico', <Italic/>, () => marca('italico'), !!marcas.italico)}
      {botao('Sublinhado', <Underline/>, () => marca('sublinhado'), !!marcas.sublinhado)}
      {botao('Alinhar à esquerda', <AlignLeft/>, () => alinharPara('esquerda'), marcas.alinhamento === 'esquerda')}
      {botao('Centralizar', <AlignCenter/>, () => alinharPara('centro'), marcas.alinhamento === 'centro')}
      {botao('Alinhar à direita', <AlignRight/>, () => alinharPara('direita'), marcas.alinhamento === 'direita')}
      {botao('Justificar', <AlignJustify/>, () => alinharPara('justificado'), marcas.alinhamento === 'justificado')}
      <div className="pagina-tools-extras" role="group" aria-label="Outras ferramentas">
        <span className="pagina-tools-divisor" role="separator" aria-orientation="vertical"/>
        {modelo && botao('Inserir campo', <ICONES.campos/>, () => comando(v => { abrirCampo(v, v.state.selection.from, v.state.selection.to) }))}
        {resolucoes && !corpoDemonstrativo && botao('Inserir resolução', <ICONES.pendencias/>, () => {
          const view = vistas.current.corpo
          if (view) abrirResolucao({ view })
        }, undefined, resolucoes.registros.length >= 100)}
        {enviarImagem && botao('Inserir imagem', <ImagePlus/>, () => comando(v => escolherImagem(v)))}
        {botao('Inserir linha separadora', <Minus/>, () => comando(v => v.dispatch(v.state.tr.replaceSelectionWith(schemaTexto.nodes.separador.create(), false).scrollIntoView())))}
        {ofereceNotas && <>
          {botao('Criar entrada de nota de rodapé', '¹N', () => { avisar(''); abrirNota({}) })}
          {botao('Atribuir nota de rodapé', 'N¹', solicitarAtribuicao, undefined, !linhasNotas.length)}
          {botao('Ordenar notas de rodapé', <ListFilter/>, () => { avisar(''); abrirOrdem(true) }, undefined, linhasNotas.length < 2)}
        </>}
        {!corpoDemonstrativo && <DropdownMenu>
          <DicaFerramenta rotulo="Numeração de linhas">
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label="Numeração de linhas" data-numeracao-ativa={!!numeracaoLinhas}><ListOrdered aria-hidden="true"/></button>
            </DropdownMenuTrigger>
          </DicaFerramenta>
          <DropdownMenuContent align="start">
            {opcoesNumeracao.map(({ rotulo, modo }) => <DropdownMenuItem key={rotulo} role="menuitemradio" aria-checked={modo === numeracaoLinhas} onSelect={() => mudarNumeracao(modo)}>
              <Check aria-hidden="true" className={'mr-2 size-4 ' + (modo === numeracaoLinhas ? '' : 'invisible')}/>{rotulo}
            </DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>}
        {botao('Configuração da página', <Settings2/>, () => setMargens(true))}
        {acoesDocumento}
      </div>
    </div></TooltipProvider>}
    {!editavel && acoesDocumento && <div className="pagina-tools" role="toolbar" aria-label="Ações da versão">{acoesDocumento}</div>}
    {corpoDemonstrativo && <p className="demonstracao-aviso">Texto demonstrativo para conferir o cabeçalho e o rodapé.</p>}
    {avisoNota && <p role="status">{avisoNota}</p>}
    <div ref={palco} className={'pagina-palco ' + (editavel ? 'em-edicao' : '')}>
      <div className="pagina-enquadramento" style={{ width: (21 * fator)+'cm', height: (29.7 * fator)+'cm' }}>
      <div className="pagina-folha" ref={folha} data-pagina={pag} onPointerDownCapture={iniciarArraste}
        onPointerMove={e => moverArraste(e)} onPointerUp={e => moverArraste(e, true)} onLostPointerCapture={() => {
          if (arraste.current) { arraste.current.caixa.style.transform = ''; arraste.current = null }
        }} style={{ transform: 'scale('+fator+')', fontFamily: config.fonte, fontSize: config.tamanho_pt+'pt',
        padding: [m.superior,m.direita,m.inferior,m.esquerda].map(n => n+'cm').join(' ') }}>
        {regioes.map(r => <div key={r} className={'pagina-regiao '+r + (paginacaoVertical && r === 'corpo' ? (erroNotas ? ' com-notas sem-espaco' : ' com-notas') : '')} style={{ ...espaco(r),
          ...(exibida && r === 'corpo' && { '--inicio-folha': -exibida.inicio+'px', '--altura-folha': (exibida.fim-exibida.inicio)+'px' }) } as React.CSSProperties}>
          {r === 'rodape' && editavel && ofereceNotas && pendentes.length > 0 && <aside className="notas-sem-atribuicao" aria-label="Notas sem atribuição">
            {pendentes.map(n => <p key={n.id}><button type="button" onClick={() => abrirNota({ id: n.id })}>
              <sup>{n.numero}</sup> {n.texto}
            </button></p>)}
          </aside>}
          <div className="imagem-area">
            <div className="imagens-fundo"/>
            <div ref={r === 'corpo' ? visor : undefined} className="pagina-visor" data-editor={r}
              style={r !== 'corpo' && config.altura_minima_cm ? { minHeight: config.altura_minima_cm[r]+'cm' } : undefined}/>
            <div className="imagens-frente"/>
          </div>
          {r === 'corpo' && numeracaoLinhas && !!exibida?.numeros?.length && <div className="numeros-da-folha" aria-hidden="true" style={{ top: config.espacamento_cm.corpo.superior+'cm' }}>
            {exibida.numeros.map(n => <span key={n.numero} style={{ top: n.centro }}>{n.numero}</span>)}
          </div>}
          {r === 'corpo' && paginacaoVertical && <>
            <p ref={el => { medidor.current = el; if (el) el.style.cssText = estiloNota }} className="medidor-notas" aria-hidden="true"/>
            {ofereceNotas && !!exibida?.notas.length && <aside className="notas-da-folha" aria-label="Notas desta página">{exibida.notas.map((n, i) =>
              <p key={n.id} ref={el => {
                if (el) { el.style.cssText = estiloNota; if (valor.ordem_notas && !i) el.style.borderImage = linhaNotas }
              }}>{editavel ? <button type="button" className="nota-texto" onClick={() => abrirNota({ id: n.id })}>{n.legenda}{n.texto}</button>
                : <>{n.legenda}{n.texto}</>}</p>)}</aside>}
          </>}
          {editavel && <span className="pagina-aba" aria-hidden="true">{corpoDemonstrativo && r === 'corpo' ? 'Texto demonstrativo — não editável' : rotulos[r]}</span>}
        </div>)}
      </div>
      </div>
    </div>
    <div className="pagina-navegacao"><button type="button" disabled={pag <= 1} onClick={() => mudarPagina(pag-1)}>Anterior</button>
      <span>Página {pag} de {total}</span><button type="button" disabled={pag >= total} onClick={() => mudarPagina(pag+1)}>Próxima</button>
      {escala < 0.98 && <button type="button" onClick={() => setAjustar(!ajustar)}>{ajustar ? 'Tamanho real' : 'Ajustar à tela'}</button>}
      {mostrarEstadoLocal && sujo && <span>Alterações por salvar</span>}</div>
    {(previaNotas.erro || erroNotas) && <p role="alert">{previaNotas.erro || erroNotas}</p>}
    {editavel && enviarImagem && ocorrencias.length > 0 && (() => {
      const painel = <PropriedadesImagem lista={ocorrencias} id={selecionada} selecionar={selecionar} mudar={mudarImagem}
        original={() => {
          const img = caixaSelecionada()?.querySelector('img')
          if (img?.naturalWidth) return { largura_cm: img.naturalWidth / pxPorCm, altura_cm: img.naturalHeight / pxPorCm }
        }} editar={() => {
          const alvo = localizar(selecionada)
          if (!alvo) return
          const { view, pos, regiao } = alvo
          ativa.current = regiao
          selecionarCorpo(corpoDemonstrativo && regiao === 'corpo')
          view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)))
          escolherImagem(view)
        }}/>
      return lateralImagens ? createPortal(painel, lateralImagens) : painel
    })()}
    {imagem && enviarImagem && <ImagemPagina selecao={imagem} enviar={enviarImagem} resolver={imagemUrl} fechar={() => editarImagem(null)}
      restaurar={() => { if (!imagem.view.isDestroyed) imagem.view.focus() }} concluir={dados => {
        const { view, from, to } = imagem
        if (!view.isDestroyed) {
          const tr = closeHistory(view.state.tr)
          if (dados) {
            const node = schemaTexto.nodes.imagemAncorada.create({ imagem: dados, src: imagemUrl?.(dados.arquivo_id) })
            tr.replaceRangeWith(from, to, node)
          } else tr.delete(from, to)
          view.dispatch(tr)
          if (dados) { selecionar(dados.ocorrencia_id); requestAnimationFrame(() => abrirPropriedades(dados.ocorrencia_id)) }
        }
        editarImagem(null)
      }}/>}
    {ofereceNotas && nota && <EditorNota atual={nota.id ? valor.notas[nota.id] : undefined} modelo={modelo} definicoes={definicoes}
      procedencias={procedencias} camposModelo={camposModelo} fechar={() => abrirNota(null)} restaurar={() => vistas.current.corpo?.focus()}
      gravar={salvarEntrada} excluir={nota.id ? () => excluirEntrada(nota.id!) : undefined}/>}
    {ofereceNotas && atribuicao && <AtribuirNota notas={linhasNotas} fechar={() => abrirAtribuicao(null)} restaurar={() => vistas.current.corpo?.focus()} atribuir={atribuirNota}/>}
    {ofereceNotas && ordenando && <OrdenarNotas notas={linhasNotas} fechar={() => abrirOrdem(false)} restaurar={() => vistas.current.corpo?.focus()}
      gravar={ordem_notas => {
        setSujo(true)
        alterar?.({ ...valor, ordem_notas })
        abrirOrdem(false)
      }}/>}
    {excesso && <p role="alert">Reduza as margens ou as regiões fixas para que o corpo caiba na página.</p>}
    {insercao && <DialogoCampoPagina atual={insercao.atual} filtroInicial={insercao.filtro} camposModelo={camposModelo}
      definicoes={definicoes} procedencias={procedencias} inserir={inserirCampo} fechar={fecharCampo}
      restaurar={() => { if (!insercao.view.isDestroyed) insercao.view.focus() }}/>}
    {resolucao && <InserirResolucao atual={resolucao.atual} pauta={resolucoes?.pauta} pessoas={resolucoes?.pessoas}
      fechar={() => abrirResolucao(null)} restaurar={() => { if (!resolucao.view.isDestroyed) resolucao.view.focus() }}
      aplicar={aplicarResolucao}/>}
    {margens && <Margens somenteRegioes={corpoDemonstrativo} concilio={margensConcilio} atual={{ ...config, margens_cm: m }} fechar={() => setMargens(false)} aplicar={pagina => { setSujo(true); alterar?.({ ...valor, versao_formato: pagina.altura_minima_cm ? 2 : valor.versao_formato, pagina: margensConcilio ? { ...pagina, margens_cm: config.margens_cm } : pagina }) }}/>}
  </div>
}
