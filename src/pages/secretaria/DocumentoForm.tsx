import { useConfirmacao } from '../../components/shared/use-confirmacao'
import { formatarDataCivil } from '../../lib/membresia-temporal'
import { Input } from '../../components/ui/input'
import { preencherDeliberacoes } from './deliberacoes'
import { useReatribuicaoAtos } from './ReatribuirAtos'
import type { ReatribuicaoAtos } from '../../api/referencias-ata'
import { ArtefatosDocumento } from './ArtefatosDocumento'
import { ListasComparecentes } from './ListasComparecentes'
import { ContagemQuorumAta } from './ContagemQuorumAta'
import { CamposEfetivosAta } from './CamposEfetivosAta'
import { formatarValor, useFontesDocumento } from './AtualizarFontes'
import { dadosLeitura, signatariosParaLeitura } from './editor/dadosLeitura'
import { alterarResolucoesNaLateral, incluirResolucaoNoTexto, resolucoesAtivas } from './resolucoesNoTexto'
import { ConferirDataConvocada, DocumentoAnterior, temAjusteDeOrigem, valoresSemOrigem } from './DocumentoAnterior'
import { distinguirHomonimos, origensDoDocumento, origensDaVersao } from './procedenciaCampos'
import { DialogoItensCampo, permiteEditarItens, type EdicaoItensCampo } from './DialogoItensCampo'
import { PainelCamposDocumento, type CampoDoPainel } from './PainelCamposDocumento'
import { formatarItemCampo, preenchidoPeloRedator, type ValorCampo, type Valores } from '../../api/campos'
import { pessoasApi } from '../../api/pessoas'
import { ApiRequestError } from '../../api/client'
import { useImagensPagina } from './editor/useImagensPagina'
import { EditorPagina, type InsercaoResolucao } from './editor/EditorPagina'
import { DicaFerramenta } from './editor/DicaFerramenta'
import { EspacoEditor, revelarCampo, type SessaoEditor } from './editor/EspacoEditor'
import { flushSync } from 'react-dom'
import { idsDeCamposDaPagina, imagensAncoradas, novaPagina, paragrafosPagina, preencherPagina } from '../../api/pagina'
import { SeletorAta, descreverAta } from '../../components/shared/SeletorAta'
import { SeletorPessoa } from '../../components/shared/SeletorPessoa'
import { useEffect, useMemo, useRef, useState, type ComponentProps } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '../../components/ui/button'
import { assinaturasHabilitadas } from '../../api/assinaturas'
import { ICONES } from '../../lib/icones'
import { nomeModalidade, secretariaApi, numeroDocumento, finalidadeTermo, livrosHabilitados, nomeLivro, politicaLivro, type EstadoLivro, type ReuniaoSecretaria, type ContextoSecretaria, type ModeloDocumento, type ModeloVersao, type DocumentoResumo, type DocumentoDetalhe, type VersaoInput } from '../../api/secretaria'
import { AcoesDeGravacao, Area, Campo, CampoPapeis, Escolha, Check, ErroAoSalvar, Salvar, hoje, useComando } from './formulario'
import { Compositor, LeituraEstrutura, textoComCampos } from './Compositor'
import type { NovoTermo } from './LivrosContexto'
import { EditarResolucoes, prepararResolucoes } from './ResolucoesDocumento'

function ValorEmConferencia({ campo }: { campo?: ValorCampo }) {
  if (!campo || !Array.isArray(campo.valor) || !campo.valor.length) return formatarValor(campo) || 'Em branco'
  return <ol className="list-decimal space-y-1 ps-5">{campo.valor.map((item, indice) =>
    <li key={indice}>{formatarItemCampo(campo.tipo, item) || 'Em branco'}</li>)}</ol>
}

function horariosEfetivosDaReuniao(reuniao?: ReuniaoSecretaria) {
  const { inicio, fim } = reuniao?.dados ?? {}
  if (!inicio && !fim) return undefined
  return { ...(inicio && { inicio }), ...(fim && { fim }) }
}

function incluirAnexosDaEstrutura(estrutura: VersaoInput['conteudo']['estrutura'], anexos: VersaoInput['conteudo']['anexos'] = []) {
  for (const bloco of Object.values(estrutura ?? {}).flat()) {
    if (bloco.tipo === 'IMAGEM' && !anexos.some(a => a.arquivo_id === bloco.arquivo_id)) anexos.push({ arquivo_id: bloco.arquivo_id, nome: bloco.descricao || 'Imagem do modelo' })
  }
  return anexos
}

function alvoDoCampo(destino: string, origem?: string, ata?: boolean) {
  const destinos: Record<string, string> = { deliberacoes_reuniao: 'resolucoes', redator_ata: 'redator-ata',
    nome_presidente_mesa: 'mesa-PRESIDENTE', nome_secretario_mesa: 'mesa-SECRETARIO' }
  if (ata) destinos.presentes = 'comparecentes'
  const especifico = origem && destinos[origem]
  return (especifico && document.getElementById(especifico)) || document.getElementById(destino)
}

function focarDestino(alvo: HTMLElement) {
  if (alvo instanceof HTMLButtonElement && alvo.id.startsWith('valor-')) {
    alvo.focus()
    alvo.click()
    return
  }
  const seletor = alvo.id === 'teor' ? '[data-editor="corpo"] [contenteditable=true], textarea'
    : 'button, select, textarea, input:not([readonly]):not([type=hidden])'
  const controle = alvo.querySelector<HTMLElement>(seletor) ?? alvo
  controle.focus()
}

export function DocumentoForm({ contexto, documento, reuniaoInicial, modeloInicial, retificar = false, modelos, atualizarModelos, documentos, pessoas, cargos, pronto, identidade, novoTermo, conferir, aprovarAta, expedir, destino, sessao, recuperarAcesso, registroSalvo = false }: {
  registroSalvo?: boolean; recuperarAcesso?: () => void; sessao?: SessaoEditor; reuniaoInicial?: ReuniaoSecretaria; modeloInicial?: ModeloVersao;
  expedir?: (revisao: number, acao: 'expedir-convocacao' | 'aprovar') => void;
  aprovarAta?: (id: string, revisao: number) => void; conferir?: (revisao: number) => void; destino?: string; contexto: ContextoSecretaria; documento?: DocumentoDetalhe; identidade?: string; novoTermo?: NovoTermo; retificar?: boolean; modelos: ModeloDocumento[]; atualizarModelos: () => void; documentos: DocumentoResumo[]; pessoas: { id: string; nome_completo: string }[]; cargos: { id: string; nome: string }[]; pronto: (id: string) => void
}) {
  const preparando = !documento && !novoTermo && contexto.editor_pagina !== false
  const [editarPreparacao, abrirPagina] = useState(false)
  const [revisaoInicial] = useState(documento?.revisao)
  const atual = documento?.versoes.find(v => v.numero === documento.versao_atual)
  const [v, set] = useState<VersaoInput>(() => {
    if (atual) return { modelo_versao_id: atual.modelo_versao_id ?? '', livro_id: atual.livro_id, reuniao_id: atual.reuniao_id, motivador_id: atual.motivador_id, assunto: atual.assunto, data_documento: atual.data_documento.slice(0, 10), conteudo: atual.conteudo, resolucoes: prepararResolucoes(atual.resolucoes) }
    const estrutura = modeloInicial?.configuracao.estrutura_padrao
    const composicao = modeloInicial?.configuracao.composicao_padrao ?? (modeloInicial && preparando && !estrutura ? novaPagina() : undefined)
    return novoTermo?.previa?.versao ?? novoTermo?.versaoEncerramento ?? {
      modelo_versao_id: modeloInicial?.id ?? '', ...(novoTermo ? { livro_id: novoTermo.livro.id } : {}),
      reuniao_id: reuniaoInicial?.id ?? null, motivador_id: null,
      assunto: novoTermo?.finalidade === 'TERMO_ABERTURA' ? 'Abertura do livro de atas' : novoTermo ? 'Encerramento do livro de atas' : reuniaoInicial ? 'Ata de ' + nomeModalidade(contexto, reuniaoInicial.modalidade) : '',
      data_documento: reuniaoInicial?.data.slice(0, 10) ?? hoje(),
      conteudo: { teor: '', campos: {}, arrolados: [], anexos: incluirAnexosDaEstrutura(estrutura), estrutura, composicao,
        efetivos: horariosEfetivosDaReuniao(reuniaoInicial) },
    }
  })
  const [inicial] = useState(v)
  const form = useRef<HTMLFormElement>(null)
  const inserirResolucao = useRef<InsercaoResolucao>(null)
  const aposSalvar = useRef<string | null>(null)
  const [nomeMotivador, setNomeMotivador] = useState('')
  const motivador = documentos.find(d => d.versoes.some(r => r.id === v.motivador_id))
  const [restrito, setRestrito] = useState(documento?.restrito ?? novoTermo?.livro.restrito ?? reuniaoInicial?.dados.restrito ?? false)
  const [pessoa, setPessoa] = useState(''), [autoridade, setAutoridade] = useState(''), [evidencia, setEvidencia] = useState('')
  const [upload, setUpload] = useState(false), [erroUpload, setErroUpload] = useState('')
  const novoAto = !documento || retificar && ['EXPEDIDO', 'ANULADO'].includes(documento.estado)
  const todasVersoes = modelos.flatMap(m => {
    const vigente = Math.max(...m.versoes.map(r => r.numero))
    const emEdicao = m.estado === 'EM_EDICAO'
    const autorizado = !m.permissoes || m.permissoes.criar || m.permissoes.preparar
    return m.versoes.filter(r => (novoAto ? autorizado && r.numero === vigente : r.id === atual?.modelo_versao_id || autorizado && m.permissoes?.criar !== false && r.numero === vigente) && (!emEdicao || !novoAto && r.id === atual?.modelo_versao_id) &&
      (!preparando || r.numero === vigente) && (!novoAto || contexto.editor_pagina !== false || !r.configuracao.composicao_padrao))
      .map(r => ({ ...r, nome: m.nome, permissoes: m.permissoes }))
  })
    .filter(m => !reuniaoInicial || m.tipo === 'ATA')
    .filter(m => novoTermo ? m.tipo === 'OUTRO' && m.finalidade === novoTermo.finalidade
      : atual?.modelo && finalidadeTermo(atual.modelo.finalidade) ? m.finalidade === atual.modelo.finalidade
        : m.id === atual?.modelo_versao_id || !finalidadeTermo(m.finalidade))
  const [paginaLivros, setPaginaLivros] = useState(0)
  if (!novoAto && atual?.modelo && !todasVersoes.some(m => m.id === atual.modelo?.id)) {
    // A lista de modelos para novos documentos pode omitir a versão vinculada à minuta.
    todasVersoes.unshift({ ...atual.modelo, nome: atual.fonte_congelada?.titulo_modelo ?? 'Modelo vinculado', permissoes: undefined })
  }
  const modelo = todasVersoes.find(m => m.id === v.modelo_versao_id)
  const origemDoDestino = destino?.startsWith('valor-') ? modelo?.configuracao.definicoes?.[destino.slice(6)]?.origem : undefined
  useEffect(() => {
    if (!destino) return
    const alvo = alvoDoCampo(destino, origemDoDestino, modelo?.tipo === 'ATA')
    if (!alvo) return
    const painelFechado = !!alvo.closest('aside[hidden]')
    revelarCampo(alvo)
    if (painelFechado) {
      const frame = requestAnimationFrame(() => focarDestino(alvo))
      return () => cancelAnimationFrame(frame)
    }
    focarDestino(alvo)
  }, [destino, origemDoDestino, modelo?.tipo])
  const prepararAta = !documento && !novoTermo && (!!reuniaoInicial || modelo?.tipo === 'ATA')
  const ataNoEditor = prepararAta && !!modeloInicial && !!modelo
  const telaPrepararAta = !!sessao && prepararAta && !ataNoEditor
  const politicaReuniao = modelo?.tipo === 'ATA' ? 'OBRIGATORIO' : modelo?.configuracao.vinculo_reuniao ?? (modelo?.finalidade === 'CONVOCACAO' ? 'OPCIONAL' : 'NAO_PERMITE')
  const usaReuniao = !!modelo && politicaReuniao !== 'NAO_PERMITE'
  const soMinuta = modelo?.permissoes?.criar === false && modelo.permissoes.preparar
  const politicaResolucoes = modelo?.configuracao.resolucoes ?? 'NAO_PERMITE'
  const [paginaReunioes, setPaginaReunioes] = useState(0)
  const opcoesReuniao = useQuery({ queryKey: ['secretaria', identidade, contexto.id, 'reunioes', paginaReunioes],
    queryFn: () => secretariaApi.reunioes(contexto.id, paginaReunioes), enabled: usaReuniao, gcTime: 0 })
  const reunioes = opcoesReuniao.data ?? []
  const naPagina = reunioes.find(r => r.id === v.reuniao_id)
  const vinculada = useQuery({ queryKey: ['secretaria', identidade, contexto.id, 'reuniao-vinculada', v.reuniao_id],
    queryFn: () => secretariaApi.reuniao(v.reuniao_id!), enabled: !!v.reuniao_id && !naPagina && usaReuniao, gcTime: 0 })
  const reuniao = reuniaoInicial?.id === v.reuniao_id ? reuniaoInicial : naPagina ?? vinculada.data
  const localRegistrado = reuniao?.local_da_sessao?.nome || reuniao?.local_previsto?.nome || reuniao?.dados.local
  const presencasRegistradas = reuniao?.participantes?.filter(p => p.presente) ?? []
  const termo = finalidadeTermo(modelo?.finalidade) ? modelo?.finalidade : undefined
  const definirNumeracao = !!modelo && !termo && !documento?.numero
  const politica = modelo ? politicaLivro(modelo.configuracao) : 'NAO_PERMITE'
  const escolherLivro = livrosHabilitados() && !novoTermo && !termo && politica !== 'NAO_PERMITE'
  const filtroLivros = { restrito, serie: modelo?.tipo === 'ATA' ? modelo.configuracao.perfil : undefined, estado: 'ABERTO' as EstadoLivro }
  const livros = useQuery({
    queryKey: ['secretaria', identidade, 'livros-para-documento', contexto.id, paginaLivros, filtroLivros],
    queryFn: () => secretariaApi.livros(contexto.id, paginaLivros, filtroLivros),
    enabled: escolherLivro, gcTime: 0,
  })
  const [livroSelecionado, setLivroSelecionado] = useState<{ id: string; perfil: string }>()
  const livroDaPagina = v.livro_id === atual?.livro_id ? atual?.livro : v.livro_id === novoTermo?.livro.id ? novoTermo?.livro :
    livros.data?.find(l => l.id === v.livro_id) ?? (livroSelecionado?.id === v.livro_id ? livroSelecionado : undefined)
  const textos = v.conteudo.estrutura ? Object.values(v.conteudo.estrutura).flat().flatMap(b => b.tipo === 'TEXTO' ? [b.texto] : b.tipo === 'LISTA' ? b.itens : b.tipo === 'TABELA' ? b.linhas.flat() : []) : []
  const obrigatorios = new Set(modelo?.configuracao.campos_obrigatorios ?? [])
  const pagina = v.conteudo.composicao
  const resolucoes = useMemo(() => resolucoesAtivas(v.resolucoes, pagina), [v.resolucoes, pagina])
  const podeInserirResolucao = modelo?.tipo === 'ATA' && politicaResolucoes !== 'NAO_PERMITE'
  const paragrafosAtuais = pagina ? paragrafosPagina([...pagina.cabecalho, ...pagina.corpo, ...pagina.rodape]) : []
  const textosPagina = paragrafosAtuais.map(p => p.trechos.map(t => t.tipo === 'texto' ? t.texto : '').join(''))
  const referenciasPagina = idsDeCamposDaPagina(pagina)
  const definicoes = Object.entries(modelo?.configuracao.definicoes ?? {})
  const opcoesDestinatarios = useQuery({
    queryKey: ['secretaria', identidade, 'destinatarios', contexto.id, v.modelo_versao_id],
    queryFn: () => secretariaApi.opcoesDestinatarios(contexto.id, v.modelo_versao_id),
    enabled: definicoes.some(([, campo]) => campo.tipo === 'texto' && campo.origem === 'manual' && campo.multiplo && !campo.manual_do_modelo),
    gcTime: 0,
  })
  const usados = [v.conteudo.teor, ...textos, ...textosPagina].flatMap(t => [...t.matchAll(/\{\{([^{}]*)\}\}/g)].map(m => m[1]))
  const campos = [...new Set([...obrigatorios, ...Object.keys(modelo?.configuracao.tipos_campos ?? {}), ...usados.filter(k => /^[A-Z][A-Z0-9_]{0,79}$/.test(k))])]
  const usarAssunto = preparando && campos.includes('ASSUNTO') && (!modelo?.configuracao.tipos_campos?.ASSUNTO || modelo.configuracao.tipos_campos.ASSUNTO === 'TEXTO')
  const paginaAnterior = atual?.conteudo.composicao
  const entrada = useMemo(() => {
    const versao = { ...v, ...(v.resolucoes && { resolucoes }), livro_id: escolherLivro || termo || !livrosHabilitados() ? v.livro_id : null }
    if (definirNumeracao && !versao.conteudo.numeracao_minuta) {
      versao.conteudo = { ...versao.conteudo, numeracao_minuta: { modo: 'SEQUENCIAL', numero: null } }
    }
    if (paginaAnterior && pagina) {
      const imagensAntigas = imagensAncoradas(paginaAnterior)
      const blocos = [...pagina.cabecalho, ...pagina.corpo, ...pagina.rodape]
      const utilizadas = imagensAncoradas(pagina)
      for (const b of blocos) if (b.tipo === 'imagem') utilizadas.add(b.arquivo_id)
      versao.conteudo = { ...versao.conteudo, anexos: versao.conteudo.anexos.filter(a => !imagensAntigas.has(a.arquivo_id) || utilizadas.has(a.arquivo_id)) }
    }
    if (usarAssunto) versao.conteudo = { ...versao.conteudo, campos: { ...versao.conteudo.campos, ASSUNTO: v.assunto } }
    if (preparando && !versao.conteudo.composicao && !versao.conteudo.estrutura) versao.conteudo = { ...versao.conteudo, composicao: novaPagina() }
    return versao
  }, [v, definirNumeracao, resolucoes, escolherLivro, termo, paginaAnterior, pagina, usarAssunto, preparando])
  const [previaAberta, abrirPrevia] = useState(false)
  const fontes = useFontesDocumento(entrada, contexto.id, identidade, documento?.id, revisaoInicial, restrito, !!soMinuta,
    !!modelo && !retificar && (!documento || !!v.assunto.trim()) && !!v.data_documento && (!documento || documento.estado === 'EM_EDICAO') &&
    (politicaReuniao !== 'OBRIGATORIO' || !!v.reuniao_id) && (modelo.configuracao.motivador !== 'OBRIGATORIO' || !!v.motivador_id), previaAberta && !entrada.conteudo.composicao)
  const resolvida = fontes.previa
  const registroLocal = v.conteudo.comparecimento
  const comparecimento = { automatico: registroLocal?.automatico ?? resolvida?.comparecimento?.automatico ?? false,
    listas: { ...resolvida?.comparecimento?.listas, ...registroLocal?.listas },
    nomes: { ...registroLocal?.nomes, ...resolvida?.comparecimento?.nomes } }
  const descritores = resolvida?.descritores ?? (atual?.modelo_versao_id === v.modelo_versao_id && atual?.motivador_id === v.motivador_id &&
    atual?.reuniao_id === v.reuniao_id && atual?.livro_id === v.livro_id ? atual?.descritores : undefined)

  const campoAutomatico = (codigo: string) => {
    const campo = descritores?.[codigo]
    if (campo) return campo.fonte === 'codigo' && campo.procedencia === 'sistema'
    const previaTermo = novoTermo?.previa?.versao ?? novoTermo?.versaoEncerramento
    return !!previaTermo && previaTermo.conteudo.campos[codigo] !== undefined
  }
  const participantes = new Map(reuniao?.dados.participantes.map(p => [p.pessoa_id, p]))
  const nomeArrolado = (id: string) => resolvida?.arrolados?.[id]?.nome ?? pessoas.find(p => p.id === id)?.nome_completo
    ?? reuniao?.participantes.find(p => p.pessoa_id === id)?.retrato.nome
    ?? atual?.arrolados.find(p => p.pessoa_id === id)?.retrato.nome ?? 'Pessoa'
  const pessoasResolucoes = v.conteudo.arrolados.map(p => {
    const participante = participantes.get(p.pessoa_id)
    const podePropor = modelo?.tipo === 'ATA'
      ? !!v.reuniao_id && (!reuniao || !!participante?.presente && (participante.pode_propor ?? true))
      : true
    return { id: p.pessoa_id, nome: nomeArrolado(p.pessoa_id), podePropor }
  })
  const aguardaAnterior = preparando && modelo?.configuracao.motivador === 'OBRIGATORIO' && !v.motivador_id
  const codigosPendentes = [...new Set([...obrigatorios, ...usados])].filter(k => !campoAutomatico(k) && (!/^[A-Z][A-Z0-9_]{0,79}$/.test(k) || !(usarAssunto && k === 'ASSUNTO' ? v.assunto : v.conteudo.campos[k])?.trim()))
  const secretariosMesa = reuniao?.participantes.filter(p => p.presente && p.papeis.includes('SECRETARIO')) ?? []
  const eleito = contexto.tipo === 'ASSEMBLEIA_GERAL' && secretariosMesa.length === 1 ? secretariosMesa[0] : null
  const redatorDaMesa = eleito ? { pessoa_id: eleito.pessoa_id, nome: eleito.retrato.nome } : null
  const redator = reuniao?.instalacao_formal ? redatorDaMesa : v.conteudo.redator_ata
  const pessoasRedator = useQuery({ queryKey: ['secretaria', identidade, 'pessoas-opcoes'], queryFn: pessoasApi.list,
    enabled: !documento && modelo?.tipo === 'ATA' && !reuniao?.instalacao_formal, gcTime: 0 })
  const opcoesRedator = (pessoasRedator.data ?? pessoas).map(p => ({ id: p.id, nome: p.nome_completo }))
  if (redator?.nome && !opcoesRedator.some(p => p.id === redator.pessoa_id)) opcoesRedator.push({ id: redator.pessoa_id, nome: redator.nome })
  const sugeridos = atual?.reuniao_id === v.reuniao_id && atual?.modelo_versao_id === v.modelo_versao_id &&
    atual?.data_documento.slice(0,10) === v.data_documento ? documento?.sugestoes_arrolados ?? [] : []
  const faltaAssinaturaRedator = redator && !v.conteudo.arrolados.some(p => p.pessoa_id === redator.pessoa_id && p.assina && p.obrigatorio)
  function incluirSignatarios(incluirPresentes: boolean) {
    const porPessoa = new Map(v.conteudo.arrolados.map(p => [p.pessoa_id, p]))
    for (const sugestao of incluirPresentes ? sugeridos : []) {
      const atual = porPessoa.get(sugestao.pessoa_id)
      porPessoa.set(sugestao.pessoa_id, atual ? { ...atual,
        papeis: [...new Set([...atual.papeis, ...sugestao.papeis])],
        cargos_ids: [...new Set([...atual.cargos_ids ?? [], ...sugestao.cargos_ids])],
        assina: atual.assina || sugestao.assina, obrigatorio: atual.obrigatorio || sugestao.obrigatorio,
        fundamento: atual.fundamento || sugestao.fundamento } : sugestao)
    }
    if (faltaAssinaturaRedator) {
      const atual = porPessoa.get(redator.pessoa_id)
      porPessoa.set(redator.pessoa_id, {
        ...(atual ?? { pessoa_id: redator.pessoa_id, papeis: ['REDATOR'], cargo_id: null, cargos_ids: [], responsavel: false }),
        assina: true, obrigatorio: true, fundamento: atual?.fundamento || 'Redator da ata.',
      })
    }
    conteudo('arrolados', [...porPessoa.values()])
  }
  const mesmasOrigens = inicial.modelo_versao_id === v.modelo_versao_id && inicial.reuniao_id === v.reuniao_id &&
    inicial.livro_id === v.livro_id && inicial.motivador_id === v.motivador_id
  const valores: Valores = { ...resolvida?.valores }
  for (const [id, campo] of Object.entries(v.conteudo.valores ?? {})) {
    const listaDaReuniao = campo.lista && campo.origem.tipo === 'sistema' && campo.origem.campo_id === id && campo.origem.registro_id === v.reuniao_id
    const origemAtual = campo.origem.tipo === 'documento_anterior' ? campo.origem.versao_id === v.motivador_id : listaDaReuniao || mesmasOrigens
    if (modelo?.configuracao.listas_comparecentes?.some(l => l.id === id)) continue
    if (listaDaReuniao && fontes.conferida) continue
    if (campo.origem.tipo === 'manual' && campo.origem.destinatarios && fontes.conferida && valores[id]) continue
    if (campo.origem.tipo === 'manual' || (!fontes.negado && origemAtual && (campo.ajustado_manualmente || !resolvida || campo.lista && !fontes.conferida))) valores[id] = campo
  }
  preencherDeliberacoes(valores, modelo?.configuracao.definicoes, resolucoes)
  const faltasCampos = fontes.conferida ? resolvida?.pendencias?.filter(p => p.motivo === 'obrigatorio_vazio') ?? [] : []
  const haCamposPendentes = codigosPendentes.length > 0 || faltasCampos.length > 0
  const exigido = (id: string) => {
    const regra = descritores?.[id]?.exigencia
    if (regra) return regra === 'documento' || regra === 'no_texto' && referenciasPagina.has(id)
    return !!modelo?.configuracao.obrigatorios_biblioteca?.includes(id) ||
      !!modelo?.configuracao.obrigatorios_no_texto?.includes(id) && referenciasPagina.has(id)
  }
  const exigeRedator = definicoes.some(([id, campo]) => campo.origem === 'redator_ata' && exigido(id))
  const camposPrevia = { ...resolvida?.campos_texto, ...v.conteudo.campos }
  for (const [codigo, valor] of Object.entries(resolvida?.campos_texto ?? {})) {
    if (campoAutomatico(codigo)) camposPrevia[codigo] = valor
  }
  if (usarAssunto) camposPrevia.ASSUNTO = v.assunto
  const catalogoPessoas = useQuery({
    queryKey: ['secretaria', identidade, contexto.id, v.modelo_versao_id, 'pessoas-para-campos'],
    queryFn: () => secretariaApi.pessoasParaCampos(contexto.id, v.modelo_versao_id),
    enabled: modelo?.tipo === 'ATA' || definicoes.some(([, campo]) => campo.tipo === 'pessoa'),
    gcTime: 0,
  })
  const pessoasCadastradas = catalogoPessoas.data?.map(p => ({ id: p.id, nome: p.nome_completo }))
  const nomesComparecentes = new Map([...presencasRegistradas.map(p => ({ id: p.pessoa_id, nome: p.retrato.nome })), ...pessoasCadastradas ?? []].map(p => [p.id, p.nome]))
  const pessoasPresentes = [...new Set(Object.values(comparecimento.listas).flat())].map(id => ({ id, nome: nomesComparecentes.get(id) ?? comparecimento.nomes[id] ?? '' }))
  for (const l of modelo?.configuracao.listas_comparecentes ?? []) if (registroLocal?.listas[l.id] && (referenciasPagina.has(l.id) || exigido(l.id))) {
    valores[l.id] = { origem: { tipo: 'sistema', chave: 'lista_comparecentes', cadastro: 'comparecimento' }, tipo: 'texto', multiplo: true, ajustado_manualmente: false,
      valor: (comparecimento.listas[l.id] ?? []).flatMap(id => nomesComparecentes.get(id) ?? comparecimento.nomes[id] ?? []) }
  }
  const mudancas = Object.entries(resolvida?.valores ?? {}).filter(([id, campo]) => campo.origem.tipo === 'sistema' &&
    !!atual && (JSON.stringify(campo.valor) !== JSON.stringify(atual.conteudo.valores?.[id]?.valor ?? (campo.multiplo ? [] : null)) ||
      (!!atual.conteudo.valores?.[id] &&
        campo.origem.registro_id !== ('registro_id' in atual.conteudo.valores[id].origem ? atual.conteudo.valores[id].origem.registro_id : undefined))))
  const mudouPlanejamento = !!resolvida?.planejamento_origem && resolvida.planejamento_origem !== atual?.conteudo.planejamento_origem
  const revisoesListas = Object.entries(resolvida?.alteracoes_listas ?? {})
  const precisaRevisarLista = revisoesListas.some(([, m]) => m.removidos_selecionados.length > 0)
  const exigeGravacao = !!revisoesListas.length || !!(definirNumeracao && !atual?.conteudo.numeracao_minuta) || v !== inicial || mudancas.length > 0 || mudouPlanejamento
  const previstas = origensDaVersao(modelo?.usos_campos, modelos)
  const procedencias = distinguirHomonimos(descritores ? origensDoDocumento(descritores, v.conteudo.antecedente, previstas,
    modelo?.configuracao.motivador === 'OPCIONAL', v.conteudo.valores) : previstas, modelo?.configuracao.definicoes)
  const editar = <K extends keyof VersaoInput>(k: K, valor: VersaoInput[K]) => set(s => ({ ...s, [k]: valor }))
  const { confirmar, dialogo } = useConfirmacao()
  async function classificarMinuta(valor: boolean) {
    if (!valor && (v.motivador_id || reuniao?.dados.restrito && Object.values(v.conteudo.valores ?? {}).some(temAjusteDeOrigem)) && !await confirmar('Alterar o sigilo e rever os vínculos e os campos de origem?')) return
    setRestrito(valor)
    setPaginaLivros(0)
    set(s => ({ ...s, livro_id: null, ...(!valor && {
      reuniao_id: reuniao?.dados.restrito ? null : s.reuniao_id,
      motivador_id: null, confirmar_troca_origem: true, conteudo: { ...s.conteudo, ...(reuniao?.dados.restrito && { efetivos: undefined, mesa_ata: undefined, comparecimento: undefined }), antecedente: undefined, valores: valoresSemOrigem(s.conteudo.valores, !!reuniao?.dados.restrito) }
    }) }))
  }
  const conteudo = <K extends keyof VersaoInput['conteudo']>(k: K, valor: VersaoInput['conteudo'][K]) => set(s => ({ ...s, conteudo: { ...s.conteudo, [k]: valor } }))
  const reatribuicao = useReatribuicaoAtos()
  const enviar = useComando(async (dados: { versao: VersaoInput; reatribuicao_atos?: ReatribuicaoAtos }) => {
    if (retificar && documento) return secretariaApi.comando(documento.id, 'retificar', { ...dados, revisao: revisaoInicial!, autoridade, evidencia })
    const pedido = { ...dados, versao: { ...dados.versao, atualizar_fontes: await fontes.confirmarAssinatura() } }
    if (documento) return secretariaApi.editarDocumento(documento.id, { ...pedido, revisao: revisaoInicial! })
    return secretariaApi.criarDocumento({ ...pedido, ...(novoTermo?.previa && { conferencia_abertura: novoTermo.previa.conferencia }),
      ...(soMinuta && { acao: 'preparar' }), ...(preparando && { usar_modelo_vigente: true }), contexto_id: contexto.id, restrito })
  }, r => {
    const concluir = () => {
      if (aposSalvar.current === 'aprovar-ata' && aprovarAta && r.revisao) aprovarAta(r.id, r.revisao)
      else if (aposSalvar.current === 'expedir-convocacao' && expedir && r.revisao) expedir(r.revisao, 'expedir-convocacao')
      else if (aposSalvar.current === 'salvar-conferir' && conferir && r.revisao) conferir(r.revisao)
      else pronto(r.id)
    }
    if (sessao) sessao.gravou(concluir)
    else concluir()
  }, `${documento?.id}:${documento?.revisao}:${contexto.id}:${retificar}:${restrito}:${autoridade}:${evidencia}`)
  async function anexar(file: File) {
    setUpload(true); setErroUpload('')
    try { const f = await secretariaApi.upload(file); set(s => ({ ...s, conteudo: { ...s.conteudo, anexos: [...s.conteudo.anexos, { arquivo_id: f.id, nome: file.name }] } })) }
    catch (error) { setErroUpload(error instanceof Error ? error.message : 'Falha ao enviar anexo.') }
    finally { setUpload(false) }
  }
  const imagensPagina = useImagensPagina(documento && atual ? (id: string) => secretariaApi.anexoUrl(documento.id, atual.id, id) + '?visualizacao=imagem' : modelo ? (id: string) => secretariaApi.imagemModeloUrl(modelo.id, id) : undefined)
  const imagemUrl = imagensPagina.url
  const conferenciaDesabilitada = precisaRevisarLista || imagensPagina.enviando || upload || enviar.isPending || documento?.revisao !== revisaoInicial
  const rotuloConferencia = exigeGravacao ? 'Salvar e conferir tramitação' : 'Conferir tramitação'
  function conferirTramitacao() {
    if (!documento || !conferir) return
    if (!exigeGravacao) conferir(documento.revisao)
    else {
      const botao = form.current?.querySelector<HTMLButtonElement>('button[name="salvar-conferir"]')
      if (botao) form.current?.requestSubmit(botao)
    }
  }
  const menu = documento && !retificar && conferir &&
    <button type="button" disabled={conferenciaDesabilitada} onClick={conferirTramitacao}>{rotuloConferencia}</button>
  const rotuloAtalho = sessao ? 'Tramitação' : rotuloConferencia
  function abrirTramitacao() {
    const alvo = document.getElementById('conferir-minuta')
    if (alvo) { flushSync(() => revelarCampo(alvo)); alvo.focus() }
  }
  const atalhoTramitacao = menu && <DicaFerramenta rotulo={rotuloAtalho} desabilitado={!sessao && conferenciaDesabilitada}>
    <button type="button" aria-label={rotuloAtalho} disabled={!sessao && conferenciaDesabilitada} onClick={sessao ? abrirTramitacao : conferirTramitacao}>
      <ICONES.pendencias aria-hidden="true"/>
    </button>
  </DicaFerramenta>
  function abrirDestino(destino: string, origem?: string) {
    const alvo = alvoDoCampo(destino, origem, modelo?.tipo === 'ATA')
    if (!alvo) return
    if (sessao) flushSync(() => revelarCampo(alvo))
    focarDestino(alvo)
  }
  const [edicaoItens, abrirItens] = useState<EdicaoItensCampo | null>(null)
  function localizarCampo(id: string, devolverFoco: () => void) {
    const descritor = resolvida?.descritores[id]
    if (!previaAberta && descritor && permiteEditarItens(descritor)) {
      const valor = resolvida?.alteracoes_listas?.[id] ? resolvida.valores[id] : valores[id]
      abrirItens({ id, valor, descritor, devolverFoco })
      return
    }
    const origem = modelo?.configuracao.definicoes?.[id]?.origem
    const operacoes = resolvida?.descritores[id]?.operacoes_lista
    // Campos múltiplos só encaminham a um controle especializado quando ele está disponível.
    const controleProprio = operacoes?.includes('classificar_comparecentes') || operacoes?.includes('editar_deliberacoes')
    abrirDestino('valor-' + id, operacoes && !controleProprio ? undefined : origem)
  }
  function conferirCampo(id: string, botao: HTMLButtonElement) {
    localizarCampo(id, () => (botao.isConnected ? botao : document.getElementById('valor-' + id))?.focus())
  }
  const escopoPauta = retificar && mesmasOrigens ? atual?.fonte_congelada?.pauta_resolucoes : resolvida?.pauta_resolucoes
  const pautaResolucoes = retificar || fontes.conferida ? escopoPauta?.itens ?? reuniao?.itens_pauta : []
  const folha = (!preparando || editarPreparacao || ataNoEditor) && pagina && <div id="teor" tabIndex={-1}><EditorPagina enviarImagem={imagensPagina.enviar} mostrarEstadoLocal={!sessao} imagemUrl={imagemUrl} definicoes={modelo?.configuracao.definicoes} procedencias={procedencias}
    acoesDocumento={atalhoTramitacao} margensConcilio={livroDaPagina?.perfil === 'CONCILIO_IPB_2025'} valor={pagina} valores={valores} editarValor={localizarCampo} resolucoes={podeInserirResolucao ? { registros: v.resolucoes ?? [], pessoas: pessoasResolucoes, inserir: inserirResolucao, pauta: pautaResolucoes, editar: r => {
      set(s => ({ ...s, resolucoes: s.resolucoes?.map(item => item.referencia_texto_id === r.referencia_texto_id ? r : item) }))
    } } : undefined} alterar={(p, nova) => set(s => ({
      ...s, conteudo: { ...s.conteudo, composicao: p },
      ...(nova && { resolucoes: incluirResolucaoNoTexto(s.resolucoes ?? [], nova) }),
    }))} /></div>
  const cargosDaPessoa = (id:string) => {
    if (resolvida?.arrolados?.[id]) return resolvida.arrolados[id].cargos
    const p = v.conteudo.arrolados.find(a=>a.pessoa_id===id)
    const retrato = atual?.arrolados.find(a=>a.pessoa_id===id)?.retrato
    const gravados = retrato?.cargos ?? []
    const nomes = [...new Set([...(p?.cargos_ids ?? []),...(p?.cargo_id ? [p.cargo_id] : [])])].map(c=>
      cargos.find(a=>a.id===c)?.nome ?? gravados.find(a=>a.id===c)?.nome ?? '').filter(Boolean)
    return [...new Set(retrato?.titulo_institucional ? [retrato.titulo_institucional, ...nomes] : nomes)]
  }
  const signatarios = signatariosParaLeitura(v.conteudo.arrolados, resolvida?.ordem_signatarios ?? (v === inicial ? atual?.ordem_signatarios : undefined))
  const folhaPrevia = pagina ? <EditorPagina dadosLeitura={dadosLeitura(signatarios,resolucoes,nomeArrolado,cargosDaPessoa,termo,camposPrevia)} imagemUrl={imagemUrl} valor={preencherPagina(pagina, camposPrevia, modelo?.configuracao.tipos_campos)} valores={valores} margensConcilio={livroDaPagina?.perfil === 'CONCILIO_IPB_2025'}/> :
    resolvida?.html ? <iframe sandbox="" title="Prévia do documento" className="min-h-[75vh] w-full bg-white" srcDoc={resolvida.html}/> :
    <article className="doc-sheet">{!modelo ? 'Selecione um modelo para visualizar a página.' : <>{textoComCampos(v.conteudo.teor, camposPrevia, modelo.configuracao.tipos_campos)}{v.conteudo.estrutura && <LeituraEstrutura valor={v.conteudo.estrutura} campos={camposPrevia} tipos={modelo.configuracao.tipos_campos} versaoModelo={modelo.id} documentoId={documento?.id} versao={atual}/>}</>}</article>
  const previa = <>{folhaPrevia}
    {sessao && documento?.estado === 'EM_EDICAO' && atual && !retificar && (v !== inicial
      ? <p>Salve as alterações para gerar o PDF desta edição.</p>
      : fontes.conferida && resolvida && <ArtefatosDocumento contexto={contexto} identidade={identidade ?? ''}
          documento={documento} versaoId={atual.id} impressaoEsperada={resolvida.impressao.sha256}/>)}
  </>
  const editorClassico = (!preparando || ataNoEditor) && !pagina && <div className="doc-sheet space-y-4">
    {contexto.editor_pagina !== false && !pagina && !v.conteudo.estrutura && <Button type="button" variant="outline" onClick={() => set(s => ({ ...s, conteudo: { ...s.conteudo, composicao: novaPagina(s.conteudo.teor), teor: '' } }))}>Usar editor de página</Button>}
    {!pagina && <div id="teor"><Area label="Teor" value={v.conteudo.teor} onChange={s => conteudo('teor', s)} required={false} /></div>}
    {!pagina && !v.conteudo.estrutura && <Button type="button" variant="outline" onClick={() => conteudo('estrutura', { cabecalho: [], corpo: [], rodape: [] })}>Adicionar compositor estruturado</Button>}
    {v.conteudo.estrutura && <Compositor valor={v.conteudo.estrutura} alterar={estrutura => conteudo('estrutura', estrutura)} anexos={v.conteudo.anexos} />}
  </div>
  const selecionarModelo = <div className="space-y-4">
    {novoTermo && <p>{nomeLivro(novoTermo.livro)} · {novoTermo.livro.titular}</p>}
    {novoTermo && todasVersoes.length === 0 && <p role="status">Cadastre um modelo de termo para esta finalidade na aba Modelos antes de continuar.</p>}
    {!sessao && !pagina && menu}
    {novoTermo?.previa && <div className="space-y-1">
      <p>Preparado por: {novoTermo.previa.preparador?.nome ?? 'Pessoa não vinculada'}</p>
      <p>Secretário responsável: {novoTermo.previa.secretario?.nome ?? 'Pendente'}</p>
      {novoTermo.previa.presidente && <p>Presidente signatário: {novoTermo.previa.presidente.nome}</p>}
      {novoTermo.previa.pendencias.map(p => <p key={p} role="status">{p}</p>)}
    </div>}
    <Escolha disabled={!!novoTermo?.previa || !!novoTermo?.versaoEncerramento} label="Modelo e versão" value={v.modelo_versao_id} onChange={async s => {
      const escolhido = todasVersoes.find(x => x.id === s)
      const trocar = !!modelo?.configuracao.antecedentes?.length || !!escolhido?.configuracao.antecedentes?.length
      const perdeAjuste = Object.values(v.conteudo.valores ?? {}).some(temAjusteDeOrigem)
      if (perdeAjuste &&
          !await confirmar('Trocar de modelo removerá o vínculo anterior e seus valores ajustados. Confirmar?')) return
      if (!documento && !novoTermo && !reuniaoInicial && !(escolhido?.tipo === 'ATA' ? contexto.pode_classificar_ata : contexto.pode_consultar_restritos)) setRestrito(false)
      setPaginaLivros(0)
      setPaginaReunioes(0)
      set(atual => {
        const anterior = modelos.flatMap(m => m.versoes).find(x => x.id === atual.modelo_versao_id)?.configuracao
        const inicial = anterior?.estrutura_padrao
        const substituirModelo = preparando || !documento && !atual.conteudo.teor && JSON.stringify(atual.conteudo.estrutura) === JSON.stringify(inicial)
          && JSON.stringify(atual.conteudo.composicao) === JSON.stringify(anterior?.composicao_padrao)
        const composicao = substituirModelo ? escolhido?.configuracao.composicao_padrao : atual.conteudo.composicao
        const estrutura = substituirModelo ? escolhido?.configuracao.estrutura_padrao : atual.conteudo.estrutura
        const arquivosAnteriores = Object.values(inicial ?? {}).flat().filter(b => b.tipo === 'IMAGEM').map(b => b.arquivo_id)
        const anexos = atual.conteudo.anexos.filter(a => !substituirModelo || !arquivosAnteriores.includes(a.arquivo_id))
        if (substituirModelo) incluirAnexosDaEstrutura(estrutura, anexos)
        const efetivos = escolhido?.tipo !== 'ATA' ? undefined
          : modelo?.tipo === 'ATA' ? atual.conteudo.efetivos : horariosEfetivosDaReuniao(reuniao)
        return {
          ...atual, modelo_versao_id: s,
          livro_id: novoTermo || termo || escolhido?.configuracao.perfil === modelo?.configuracao.perfil ? atual.livro_id : null,
          reuniao_id: escolhido?.tipo === 'ATA' || escolhido?.finalidade === 'CONVOCACAO' || escolhido?.configuracao.vinculo_reuniao && escolhido.configuracao.vinculo_reuniao !== 'NAO_PERMITE' ? atual.reuniao_id : null,
          confirmar_troca_origem: perdeAjuste || trocar || atual.confirmar_troca_origem,
          motivador_id: trocar || escolhido?.configuracao.motivador === 'NAO_PERMITE' ? null : atual.motivador_id,
          conteudo: { ...atual.conteudo, efetivos, mesa_ata: undefined, comparecimento: undefined, redator_ata: escolhido?.tipo === 'ATA' ? atual.conteudo.redator_ata : undefined, ...(preparando && { campos: Object.fromEntries(Object.entries(atual.conteudo.campos).filter(([k]) => escolhido?.configuracao.campos_obrigatorios.includes(k) && anterior?.tipos_campos?.[k] === escolhido.configuracao.tipos_campos?.[k])) }), antecedente: undefined, estrutura, anexos, composicao, valores: Object.fromEntries(Object.entries(atual.conteudo.valores ?? {}).filter(([id, v]) => {
            const d = escolhido?.configuracao.definicoes?.[id]
            return d && d.tipo === v.tipo && d.multiplo === v.multiplo && d.origem === 'manual' && v.origem.tipo === 'manual'
          })) },
        }
      })
    }}><option value="" disabled={!!modeloInicial}>Selecione um modelo</option>{todasVersoes.map(m => <option key={m.id} value={m.id}>{m.nome} — v{m.numero}{m.permissoes && !m.permissoes.criar && m.permissoes.preparar ? ' · Preparar minuta' : ''}</option>)}</Escolha>
    {!documento && contexto.editor_pagina === false && <p>Novos documentos usam o formulário anterior neste contexto. Selecione uma versão de modelo nesse formato.</p>}
    {preparando && !todasVersoes.length && <p>Nenhum modelo disponível para criar documentos neste contexto.</p>}
  </div>
  const selecionarAnterior = (!preparando || modelo) && <>
    <div id="motivador" tabIndex={-1}>{modelo?.configuracao.antecedentes?.length ? <DocumentoAnterior key={modelo.id + String(restrito) + v.reuniao_id} v={v} modelo={modelo} contexto={contexto.id} identidade={identidade} restrito={restrito} documento={documento?.id}
      aplicar={previa => set(s => ({ ...s, confirmar_troca_origem: true, motivador_id: previa?.antecedente.versao_id ?? null,
        conteudo: { ...s.conteudo, antecedente: previa?.antecedente, valores: { ...valoresSemOrigem(s.conteudo.valores), ...previa?.valores } } }))}/>
      : modelo?.configuracao.motivador !== 'NAO_PERMITE' && <SeletorAta documento label="Documento motivador" chave={[identidade, 'motivador', documento?.id, restrito]}
      contextoInicial={contexto.id} valor={v.motivador_id ? nomeMotivador || (motivador ? numeroDocumento(motivador) + ' · ' + motivador.versoes.find(r => r.id === v.motivador_id)?.assunto : 'Referência histórica preservada') : ''}
      buscar={f => secretariaApi.selecaoMotivadores({ ...f, restrito: String(restrito), ...(documento ? { excluir: documento.id } : {}) })}
      selecionar={a => { setNomeMotivador(descreverAta(a)); editar('motivador_id', a.versao_id) }}
      limpar={() => { setNomeMotivador(''); editar('motivador_id', null) }} />}</div>
    {reuniao && v.conteudo.antecedente && <ConferirDataConvocada valores={valores} dataPrevista={reuniao.data} dataEfetiva={resolvida?.data_efetiva_reuniao}/>}
    </>
  const vinculos = <>{selecionarModelo}{selecionarAnterior}</>
  const seletorReuniao = usaReuniao && <div id="reuniao" className="space-y-2"><Escolha required={politicaReuniao === 'OBRIGATORIO'} disabled={!!reuniaoInicial || modelo?.finalidade === 'CONVOCACAO' && !!atual?.reuniao_id} label={modelo?.tipo === 'ATA' ? 'Reunião da ata' : 'Reunião vinculada'} value={v.reuniao_id ?? ''} onChange={async id => {
      const selecionada = reunioes.find(r => r.id === id)
      if (Object.values(v.conteudo.valores ?? {}).some(temAjusteDeOrigem) &&
          !await confirmar('Trocar a reunião e descartar as seleções e os ajustes vinculados à origem anterior?')) return
      set(s => ({ ...s, reuniao_id: id || null, resolucoes: s.resolucoes?.map(r => ({ ...r, item_pauta_id: null })), ...(modelo?.tipo === 'ATA' && {
        ...(prepararAta && selecionada && { data_documento: selecionada.data.slice(0,10), assunto: 'Ata de ' + nomeModalidade(contexto, selecionada.modalidade) }),
        motivador_id: null, confirmar_troca_origem: true, conteudo: { ...s.conteudo, efetivos: horariosEfetivosDaReuniao(selecionada),
          mesa_ata: undefined, comparecimento: undefined, antecedente: undefined, valores: valoresSemOrigem(s.conteudo.valores, true) }
      }) }))
    }}>
      <option value="">Selecione a reunião</option>
      {v.reuniao_id && !naPagina && <option value={v.reuniao_id}>{reuniao ? formatarDataCivil(reuniao.data) + ' · ' + (reuniao.local_previsto?.nome ?? reuniao.dados.local) : 'Reunião vinculada'}</option>}
      {reunioes.filter(r => restrito || !r.dados.restrito || r.id === v.reuniao_id).map(r => <option key={r.id} value={r.id}>{formatarDataCivil(r.data)} · {nomeModalidade(contexto, r.modalidade)} · {r.local_previsto?.nome ?? r.dados.local}</option>)}</Escolha>
      {opcoesReuniao.error && <p role="alert">{opcoesReuniao.error.message}</p>}
      {(paginaReunioes > 0 || reunioes.length === 30) && <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={!paginaReunioes} onClick={() => setPaginaReunioes(paginaReunioes-1)}>Reuniões anteriores</Button>
        <Button type="button" variant="outline" disabled={reunioes.length !== 30} onClick={() => setPaginaReunioes(paginaReunioes+1)}>Mais reuniões</Button></div>}</div>
  const seletorLivro = escolherLivro && <div id="livro" className="space-y-2">
      <Escolha label="Livro de registro" required={politica === 'OBRIGATORIO'} value={v.livro_id ?? ''} onChange={async id => {
        const transferir = !!documento?.identificacao_livro && id !== atual?.livro_id
        if (transferir && (!id || !await confirmar('Transferir a ata para este livro? Ao salvar, o número anterior será cancelado e um novo será reservado.'))) return
        setLivroSelecionado(livros.data?.find(l => l.id === id))
        set(s => ({ ...s, livro_id: id || null, confirmar_troca_livro: transferir }))
      }}>
        <option value="">{politica === 'OBRIGATORIO' ? 'Selecione um livro aberto' : 'Sem registro em livro'}</option>
        {v.livro_id && !livros.data?.some(item => item.id === v.livro_id) && <option value={v.livro_id}>Livro vinculado à versão</option>}
        {livros.data?.map(item => <option key={item.id} value={item.id}>{nomeLivro(item)} · {item.capacidade_folhas} folhas</option>)}
      </Escolha>
      {livros.isError && <p role="alert">{livros.error.message}</p>}
      {livros.data?.length === 0 && !v.livro_id && <p>Não há livro aberto compatível neste contexto.</p>}
      {(paginaLivros > 0 || livros.data?.length === 30) && <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={paginaLivros === 0} onClick={() => setPaginaLivros(paginaLivros - 1)}>Livros anteriores</Button>
        <Button type="button" variant="outline" disabled={livros.data?.length !== 30} onClick={() => setPaginaLivros(paginaLivros + 1)}>Mais livros</Button>
      </div>}
    </div>
  const seletorRedator = modelo?.tipo === 'ATA' && <div id="redator-ata" className="grid gap-1 text-sm">
      {reuniao?.instalacao_formal ? <p>{eleito ? 'Redator eleito pela assembleia · ' + eleito.retrato.nome : 'O secretário eleito será identificado como redator ao instalar a mesa.'}</p> : <>
      <label htmlFor="seletor-redator-ata">Redator da ata{exigeRedator && ' (obrigatório)'}</label>
      <SeletorPessoa id="seletor-redator-ata" value={redator?.pessoa_id ?? ''} opcoes={opcoesRedator}
        carregando={pessoasRedator.isFetching} required={false} onChange={id => conteudo('redator_ata', id ? { pessoa_id: id, nome: opcoesRedator.find(p => p.id === id)?.nome } : null)} />
      {!redator && eleito && <Button type="button" variant="outline" onClick={() => conteudo('redator_ata', { pessoa_id: eleito.pessoa_id, nome: eleito.retrato.nome })}>Confirmar {eleito.retrato.nome} como redator</Button>}
      <p className="text-muted-foreground">Para aprovar a ata, o redator deve constar como signatário obrigatório.</p>
      {faltaAssinaturaRedator && <Button type="button" variant="outline" className="h-auto justify-self-start whitespace-normal"
        onClick={() => incluirSignatarios(false)}>Incluir redator como signatário obrigatório</Button>}
      {pessoasRedator.isError && <p role="alert">Não foi possível carregar as pessoas da igreja.</p>}</>}
    </div>
  const camposDoPainel = definicoes.flatMap<CampoDoPainel>(([id, campo]) => {
    const descritor = descritores?.[id]
    const obrigatorio = exigido(id)
    if (modelo?.configuracao.listas_comparecentes?.some(lista => lista.id === id)) return []
    if ((descritor?.redacao ?? preenchidoPeloRedator(campo)) && !referenciasPagina.has(id) && !obrigatorio) return []
    const recebido = valores[id]?.origem.tipo === 'documento_anterior'
    const aguardaVinculo = procedencias[id]?.tipo === 'aguardando_origem' && modelo?.configuracao.motivador === 'OBRIGATORIO'
    const esperaPrevia = !!previstas[id] && !!v.motivador_id && !valores[id] && !resolvida
    const acao = resolvida?.descritores[id]?.acao ??
      (recebido ? (retificar ? 'ajustar' : 'consultar') : campo.origem === 'manual' && !aguardaVinculo && !esperaPrevia ? 'preencher' : 'consultar')
    return [{ id, campo, valor: valores[id], indicacao: procedencias[id], obrigatorio, acao, editaItensEmDialogo: permiteEditarItens(resolvida?.descritores[id]), operacoesLista: resolvida?.descritores[id]?.operacoes_lista,
      exigencia: descritor?.exigencia ?? (modelo?.configuracao.obrigatorios_no_texto?.includes(id) ? 'no_texto' : 'documento'),
      pendente: fontes.conferida ? faltasCampos.some(p => p.campo_id === id) : undefined }]
  })
  const codigosPainel = [...new Set([...campos, ...Object.keys(descritores ?? {}).filter(id => descritores?.[id].fonte === 'codigo')])]
    .filter(k => !(usarAssunto && k === 'ASSUNTO') && (!preparando || editarPreparacao || ataNoEditor || obrigatorios.has(k) || campoAutomatico(k)))
    .map(codigo => ({ codigo, tipo: modelo?.configuracao.tipos_campos?.[codigo], valor: camposPrevia[codigo] ?? '',
      automatico: campoAutomatico(codigo), editavel: resolvida?.descritores[codigo] ? resolvida.descritores[codigo].acao === 'preencher' : !campoAutomatico(codigo),
      obrigatorio: descritores?.[codigo]?.obrigatorio ?? (obrigatorios.has(codigo) || usados.includes(codigo)) }))
  const painelCampos: ComponentProps<typeof PainelCamposDocumento> = {
    campos: camposDoPainel,
    editarItens: previaAberta ? undefined : localizarCampo,
    codigos: codigosPainel,
    destinatarios: opcoesDestinatarios.data?.campo_id ? opcoesDestinatarios.data : undefined,
    alterarCodigo: (codigo, valor) => conteudo('campos', { ...v.conteudo.campos, [codigo]: valor }),
    pessoas: campo => campo.tipo === 'pessoa_presente' ? pessoasPresentes : pessoasCadastradas,
    carregandoPessoas: campo => campo.tipo === 'pessoa_presente' ? vinculada.isFetching : campo.tipo === 'pessoa' && catalogoPessoas.isFetching,
    alterar: (id, valor) => conteudo('valores', { ...v.conteudo.valores, [id]: valor }),
  }
  const escolhaNumero = entrada.conteudo.numeracao_minuta
  const idsAta = new Set(pessoasPresentes.map(p => p.id))
  const listaCompleta = reuniao && !reuniao.instalacao_formal &&
    idsAta.size > 0 && (comparecimento.automatico || idsAta.size === v.conteudo.efetivos?.presentes)
  const sincronizarLista = listaCompleta && (!restrito || reuniao.dados.restrito)
  const idsReuniao = new Set(presencasRegistradas.map(p => p.pessoa_id))
  const inclusoes = sincronizarLista ? pessoasPresentes.filter(p => !idsReuniao.has(p.id)) : []
  const ausencias = sincronizarLista ? presencasRegistradas.filter(p => !idsAta.has(p.pessoa_id)) : []
  const opcoesMesa = new Map(presencasRegistradas.filter(p => !listaCompleta || idsAta.has(p.pessoa_id))
    .map(p => [p.pessoa_id, p.retrato.nome]))
  for (const pessoa of pessoasPresentes) opcoesMesa.set(pessoa.id, pessoa.nome)
  const mesaEfetiva = (['PRESIDENTE', 'SECRETARIO'] as const).map(papel => {
    const registrados = presencasRegistradas.filter(p => opcoesMesa.has(p.pessoa_id) && p.papeis.includes(papel))
    const nome = papel === 'PRESIDENTE' ? 'Presidente efetivo da mesa' : 'Secretário efetivo da mesa'
    const escolhido = v.conteudo.mesa_ata?.[papel]
    const registradosIds = registrados.map(p => p.pessoa_id)
    let ids = registradosIds
    if (!reuniao?.instalacao_formal) {
      const titular = escolhido === undefined && registradosIds.length === 1 ? registradosIds[0] : escolhido
      ids = titular && opcoesMesa.has(titular) ? [titular] : []
    }
    return { papel, nome, ids }
  })
  const painelMesa = modelo?.tipo === 'ATA' && v.reuniao_id && <section id="mesa" tabIndex={-1} aria-label="Mesa da reunião" className="space-y-2">
      <h3 className="font-semibold">Mesa da reunião</h3>
      {reuniao?.instalacao_formal ? <p className="text-sm">Os titulares são definidos na instalação da sessão.{' '}
        {contexto.orgao_id && <a className="underline" target="_blank" rel="noopener noreferrer" href={'/orgaos?' + new URLSearchParams({
          orgao: contexto.orgao_id, secao: 'reunioes', reuniao: reuniao.id, painel: 'mesa',
        })}>Abrir mesa da assembleia em nova aba</a>}</p> :
        !opcoesMesa.size && <p>Inclua comparecentes para indicar quem presidiu e quem secretariou a reunião.</p>}
      {mesaEfetiva.map(({ papel, nome, ids }) => {
        if (reuniao?.instalacao_formal) return <p key={papel} id={'mesa-' + papel} tabIndex={-1} className="text-sm">
          {nome} · {ids.map(id => opcoesMesa.get(id)).join(', ') || 'A definir na instalação'}</p>
        return <div key={papel} id={'mesa-' + papel}><Escolha label={nome}
          value={ids[0] ?? ''} required={false} disabled={!reuniao}
          onChange={id => conteudo('mesa_ata', { ...v.conteudo.mesa_ata, [papel]: id || null })}>
          <option value="">Selecione entre os presentes</option>
          {Array.from(opcoesMesa, ([id, nome]) => <option key={id} value={id}>{nome}</option>)}
        </Escolha></div>
      })}
  </section>
  const comparecimentoAta = modelo?.tipo === 'ATA' && v.reuniao_id && <details className="espaco-grupo" open>
    <summary>Comparecimento e quórum</summary>
    <div className="space-y-4">
      <section aria-label="Listas de comparecentes" className="space-y-2"><h3 className="font-semibold">Listas de comparecentes</h3>
        <ListasComparecentes listas={modelo.configuracao.listas_comparecentes ?? []} valor={comparecimento}
        pessoas={pessoasCadastradas ?? []} carregando={catalogoPessoas.isFetching} alterar={valor => {
          const presentes = new Set(Object.values(valor.listas).flat())
          set(atual => {
            const mesa = atual.conteudo.mesa_ata && { ...atual.conteudo.mesa_ata }
            for (const papel of ['PRESIDENTE', 'SECRETARIO'] as const) {
              if (mesa?.[papel] && !presentes.has(mesa[papel])) mesa[papel] = null
            }
            return { ...atual, conteudo: { ...atual.conteudo, comparecimento: valor, mesa_ata: mesa } }
          })
        }}/>
      </section>
      {restrito && reuniao && !reuniao.dados.restrito && !reuniao.instalacao_formal &&
        <p className="text-sm">Para preservar o sigilo da ata, a reunião pública mantém a mesa e as presenças já registradas.</p>}
      {(inclusoes.length > 0 || ausencias.length > 0) && <div role="status" className="space-y-1 rounded-lg border border-purple/20 bg-purple/5 p-3 text-sm">
        <p className="font-medium">Ao seguir para assinaturas, a ata atualizará a presença na reunião.</p>
        <div className="max-h-32 space-y-1 overflow-auto">
          {inclusoes.length > 0 && <p><strong>Passam a presentes</strong> · {inclusoes.map(p => p.nome).join(', ')}</p>}
          {ausencias.length > 0 && <p><strong>Passam a ausentes</strong> · {ausencias.map(p => p.retrato.nome).join(', ')}</p>}
        </div>
      </div>}
      <ContagemQuorumAta automatico={comparecimento.automatico} definirAutomatico={automatico => conteudo('comparecimento', { ...comparecimento, automatico })}
        valor={v.conteudo.efetivos ?? {}} alterar={valor => conteudo('efetivos', valor)}
        apurados={fontes.conferida ? resolvida?.efetivos : undefined} quorum={fontes.conferida ? resolvida?.quorum_apurado : undefined}
        formula={reuniao?.dados.modelo_reuniao?.configuracao[reuniao.dados.convocacao === 'Segunda' ? 'segunda' : 'primeira']}
        minimoReuniao={reuniao?.dados.quorum_minimo} conselho={contexto.orgao?.tipo === 'CONSELHO'}/>
      {painelMesa}
    </div>
  </details>
  const rotuloNumero = modelo?.tipo === 'ATA' ? 'Número da ata' : 'Número do documento'
  const dados = <div className="space-y-4">
    {modelo && !termo && <fieldset id="numero-minuta" className="space-y-2">
      <label className="grid gap-1 text-sm">{rotuloNumero}
        <Input type="number" min={1} max={2147483647}
          readOnly={!!documento?.numero || escolhaNumero?.modo !== 'MANUAL'}
          value={documento?.numero ?? (escolhaNumero?.modo === 'MANUAL' ? escolhaNumero.numero : resolvida?.numero_previa) ?? ''}
          onChange={e => conteudo('numeracao_minuta', { modo: 'MANUAL', numero: e.target.value ? Number(e.target.value) : null })}/>
      </label>
      {!documento?.numero && <Check label="Assumir número sequencial" checked={escolhaNumero?.modo === 'SEQUENCIAL'}
        onChange={auto => conteudo('numeracao_minuta', { modo: auto ? 'SEQUENCIAL' : 'MANUAL', numero: auto ? null : resolvida?.numero_previa ?? null })}/>}
    </fieldset>}
    {(!preparando || modelo) && <>
    {seletorReuniao}
    {seletorRedator}
    {modelo?.tipo==='ATA' && <CamposEfetivosAta fuso={contexto.fuso_iana} localRegistrado={localRegistrado}
      valor={{ ...v.conteudo.efetivos, local: v.conteudo.local_conforme_reuniao ? localRegistrado : v.conteudo.efetivos?.local }}
      alterar={valor => set(atual => ({ ...atual, conteudo: { ...atual.conteudo, efetivos: valor,
        local_conforme_reuniao: valor.local && valor.local !== localRegistrado ? undefined : true } }))}/>}
    {!documento && !novoTermo && modelo && (modelo.tipo === 'ATA' ? contexto.pode_classificar_ata : contexto.pode_consultar_restritos) && <Check label={modelo.tipo === 'ATA' ? 'Ata restrita' : 'Documento restrito'} checked={restrito} onChange={classificarMinuta} />}
    {seletorLivro}
    {termo === 'TERMO_ENCERRAMENTO' && <p>Os totais do encerramento vêm do inventário do livro.</p>}
    {!aguardaAnterior && <>
    <div className="grid gap-4 md:grid-cols-2"><Campo label="Assunto" value={v.assunto} onChange={s => editar('assunto', s)} />{novoTermo?.previa ? <p className="text-sm">Data do termo · {formatarDataCivil(v.data_documento)}</p> : <div id="data-documento"><Campo label={modelo?.tipo === 'ATA' ? 'Data do ato' : 'Data do documento'} type="date" value={v.data_documento} onChange={s => editar('data_documento', s)} /></div>}</div>
    {documento?.criado_em && modelo?.tipo === 'ATA' && <p className="text-sm">Minuta preparada em {new Date(documento.criado_em).toLocaleDateString('pt-BR')} · {numeroDocumento(documento)}</p>}
    <PainelCamposDocumento {...painelCampos} grupo={sessao ? 'preenchimento' : undefined}/>
      {catalogoPessoas.isError && <p role="alert">Falha ao carregar as pessoas cadastradas. <button type="button" onClick={() => void catalogoPessoas.refetch()}>Tentar novamente</button></p>}

    </>}
    </>}
  </div>
  const painelResolucoes = modelo?.finalidade !== 'CONVOCACAO' && (!preparando || ataNoEditor) &&
    (politicaResolucoes !== 'NAO_PERMITE' || resolucoes.length > 0) && <div id="resolucoes" tabIndex={-1}><EditarResolucoes
      inserirNoCorpo={podeInserirResolucao && pagina && !definicoes.some(([id, campo]) => referenciasPagina.has(id) && campo.origem === 'deliberacoes_reuniao')
        ? r => inserirResolucao.current?.(r) : undefined}
      valor={resolucoes} pauta={pautaResolucoes} pessoas={pessoasResolucoes} permitido={politicaResolucoes !== 'NAO_PERMITE'}
      obrigatorio={politicaResolucoes === 'OBRIGATORIO'} alterar={r => set(s => {
        const alteradas = alterarResolucoesNaLateral(s.resolucoes ?? [], s.conteudo.composicao, r)
        return { ...s, resolucoes: alteradas.registros, conteudo: { ...s.conteudo, composicao: alteradas.pagina } }
      })}
    /></div>
  const participantesEAtos = !preparando && <div className="space-y-4">
    <fieldset id="arrolados" tabIndex={-1} className="space-y-3"><legend className="font-semibold">Arrolados, responsáveis e signatários</legend><p className="text-sm">Uma pessoa pode exercer vários papéis. Participar não implica assinar.</p>
      {sugeridos.length > 0 && <Button type="button" variant="outline" onClick={() => incluirSignatarios(true)}>Incluir presentes e signatários da reunião</Button>}
      <div className="flex items-end gap-2"><label className="min-w-0 flex-1 text-sm">Adicionar arrolado<SeletorPessoa rotulo="Adicionar arrolado" value={pessoa} onChange={setPessoa} opcoes={pessoas.filter(p => !v.conteudo.arrolados.some(r => r.pessoa_id === p.id)).map(p => ({ id: p.id, nome: p.nome_completo }))} /></label><Button type="button" variant="outline" disabled={!pessoa} onClick={() => { conteudo('arrolados', [...v.conteudo.arrolados, { pessoa_id: pessoa, papeis: ['PARTICIPANTE'], cargo_id: null, cargos_ids: [], assina: false, obrigatorio: false, responsavel: false, fundamento: '' }]); setPessoa('') }}>Arrolar pessoa</Button></div>
      {v.conteudo.arrolados.map((p, i) => {
        const atualizar = (patch: Partial<typeof p>) => conteudo('arrolados', v.conteudo.arrolados.map((x, n) => n === i ? { ...x, ...patch } : x))
        const vinculado = resolucoes.some(r => r.proponentes_pessoas_ids.includes(p.pessoa_id) || r.dissidentes_pessoas_ids.includes(p.pessoa_id))
        return <div key={p.pessoa_id} className="space-y-3 rounded border p-3"><p className="font-medium">{nomeArrolado(p.pessoa_id)}</p>
          {modelo?.tipo === 'ATA' && v.reuniao_id && mesaEfetiva.filter(m => m.ids.includes(p.pessoa_id)).map(m =>
            <p key={m.papel} className="text-sm font-medium text-primary">{m.nome}</p>)}
          <div className="grid gap-3 md:grid-cols-2"><CampoPapeis label="Papéis no documento (separados por vírgula)" value={p.papeis} onChange={s => atualizar({ papeis: s })} /><fieldset className="space-y-2"><legend>Cargos institucionais</legend>{!cargos.length && <p className="text-sm">Sem cargos configurados neste contexto.</p>}{cargos.map(c => <Check key={c.id} label={c.nome} checked={[...(p.cargo_id ? [p.cargo_id] : []), ...(p.cargos_ids ?? [])].includes(c.id)} onChange={b => atualizar({ cargo_id: null, cargos_ids: b ? [...new Set([...(p.cargo_id ? [p.cargo_id] : []), ...(p.cargos_ids ?? []), c.id])] : [...(p.cargo_id ? [p.cargo_id] : []), ...(p.cargos_ids ?? [])].filter(id => id !== c.id) })} />)}</fieldset></div><div className="flex flex-wrap gap-4"><Check label="Signatário" checked={p.assina} onChange={b => atualizar({ assina: b, obrigatorio: b && p.obrigatorio })} /><Check label="Assinatura obrigatória" checked={p.obrigatorio} onChange={b => atualizar({ obrigatorio: b, assina: b || p.assina })} /><Check label="Responsável pelo documento" checked={p.responsavel} onChange={b => atualizar({ responsavel: b })} /></div><Button type="button" variant="outline" disabled={vinculado} onClick={() => conteudo('arrolados', v.conteudo.arrolados.filter((_, n) => n !== i))}>Remover arrolado</Button>{vinculado && <p className="text-sm text-muted-foreground">Retire os vínculos com resoluções para remover este arrolado.</p>}</div>
      })}
    </fieldset>
    <fieldset className="space-y-2"><legend className="font-semibold">Anexos privados</legend><label className="grid gap-1 text-sm">Enviar anexo (até 10 MB)<input type="file" disabled={upload} onChange={e => { const f = e.target.files?.[0]; if (f) void anexar(f); e.target.value = '' }} /></label>{upload && <p role="status">Enviando anexo…</p>}{erroUpload && <p role="alert">{erroUpload}</p>}{v.conteudo.anexos.map((f, i) => <div className="flex items-center gap-3" key={f.arquivo_id}><span>{f.nome}</span><Button type="button" variant="outline" onClick={() => conteudo('anexos', v.conteudo.anexos.filter((_, n) => n !== i))}>Retirar anexo</Button></div>)}</fieldset>
  </div>
  const fundamentoRetificacao = retificar && <div className="space-y-3">
    <Campo label="Autoridade da retificação" value={autoridade} onChange={setAutoridade} />
    <Area label="Fundamento e evidência da retificação" value={evidencia} onChange={setEvidencia} />
    <p>A versão anterior permanece preservada. Documento já expedido gera um novo ato.</p>
  </div>
  const pendenciaLeitura = !retificar && resolvida?.pendencia_leitura
  const destinoPendencia = resolvida?.destino_pendencia
  const rotulosPendencia: Record<string, string> = {
    resolucoes: 'Conferir deliberações da reunião',
    mesa: 'Conferir mesa da reunião', 'mesa-PRESIDENTE': 'Conferir mesa da reunião', 'mesa-SECRETARIO': 'Conferir mesa da reunião',
    'quorum-ata': 'Conferir contagem e quórum', comparecentes: 'Conferir listas de comparecentes', efetivos: 'Conferir dados efetivos',
    'encerramento-ata': 'Conferir data e hora de encerramento',
    'data-documento': 'Conferir data do documento',
    arrolados: 'Conferir signatários',
    'redator-ata': 'Selecionar redator da ata',
  }
  const revisaoDesatualizada = documento && documento.revisao !== revisaoInicial
  const conflito = enviar.error instanceof ApiRequestError && enviar.error.statusCode === 409
  const erroGravacao = sessao ? enviar.error : null
  const avisoGravacao = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const aviso = avisoGravacao.current
    if (!erroGravacao || !aviso) return
    revelarCampo(aviso)
    const quadro = requestAnimationFrame(() => aviso.focus())
    return () => cancelAnimationFrame(quadro)
  }, [erroGravacao])
  const erroPreviaRepetido = !!erroGravacao && fontes.erro?.message === erroGravacao.message
  const temAvisos = !!(resolvida || fontes.erro || fontes.pendente || haCamposPendentes || revisaoDesatualizada || conflito || erroGravacao)
  const avisos = temAvisos && <details className="espaco-grupo" open={!!(precisaRevisarLista || haCamposPendentes || pendenciaLeitura || fontes.erro || revisaoDesatualizada || conflito || erroGravacao)}>
    <summary>Pendências</summary>
    <div className="space-y-3 text-sm">
      {erroGravacao && <div ref={avisoGravacao} tabIndex={-1}><ErroAoSalvar erro={erroGravacao}/></div>}
      {codigosPendentes.length > 0 && <p>Campos a preencher antes de encaminhar: {codigosPendentes.join(', ')}.</p>}
      {faltasCampos.map(p => <p key={p.campo_id}>{p.mensagem}</p>)}
      {!telaPrepararAta && codigosPainel.filter(c => codigosPendentes.includes(c.codigo)).map(c => <Button key={c.codigo} type="button" variant="outline"
        onClick={() => abrirDestino('campo-' + c.codigo)}>Conferir {c.codigo}</Button>)}
      {!telaPrepararAta && faltasCampos.map(p => <Button key={p.campo_id} type="button" variant="outline" onClick={e => conferirCampo(p.campo_id, e.currentTarget)}>Conferir {modelo?.configuracao.definicoes?.[p.campo_id]?.nome}</Button>)}
      {pendenciaLeitura && <p role="status">{pendenciaLeitura}</p>}
      {!telaPrepararAta && pendenciaLeitura && (comparecimentoAta || destinoPendencia === 'resolucoes') && destinoPendencia && rotulosPendencia[destinoPendencia] &&
        <Button type="button" variant="outline" onClick={() => abrirDestino(destinoPendencia)}>{rotulosPendencia[destinoPendencia]}</Button>}
      {!precisaRevisarLista && !haCamposPendentes && !pendenciaLeitura && !fontes.erro && !fontes.pendente && !revisaoDesatualizada && !conflito && !erroGravacao && !!resolvida && <p>Nenhuma pendência identificada na prévia.</p>}
      {fontes.erro && <p role={erroPreviaRepetido ? 'status' : 'alert'}>{resolvida ? 'Exibindo a última prévia conhecida.' : 'Não foi possível atualizar a prévia.'}
        {!erroPreviaRepetido && ' ' + fontes.erro.message}
        {' '}<Button type="button" variant="outline" onClick={fontes.conferir}>Consultar novamente</Button></p>}
      {fontes.pendente && <small role="status">Atualizando a prévia…</small>}
      {revisoesListas.map(([id, m]) => <div key={id} className="space-y-1">
        <strong>{modelo?.configuracao.definicoes?.[id]?.nome} · Pauta atualizada</strong>
        {!!m.incluidos.length && <p>Itens incluídos: {m.incluidos.join('; ')}.</p>}
        {!!m.alterados.length && <p>Itens alterados: {m.alterados.join('; ')}.</p>}
        {!!m.removidos_selecionados.length && <><p>Itens selecionados que saíram da pauta: {m.removidos_selecionados.join('; ')}.</p>
          {!previaAberta && <Button type="button" variant="outline" disabled={!fontes.conferida} onClick={e => conferirCampo(id, e.currentTarget)}>
            Revisar seleção de {modelo?.configuracao.definicoes?.[id]?.nome}
          </Button>}</>}
      </div>)}
      {!!mudancas.length && <details className="rounded border"><summary className="cursor-pointer p-2 font-medium">Diferenças entre a minuta e a prévia ({mudancas.length})</summary>
        <div className="space-y-3 border-t p-2"><p className="text-muted-foreground">A prévia já usa os novos valores. Salve a minuta para registrá-los.</p>
        <ul className="space-y-3">{mudancas.map(([id, campo]) => <li key={id}>
            <p className="font-medium">{modelo?.configuracao.definicoes?.[id]?.nome ?? id}</p>
            <dl className="mt-1 space-y-2">
              <div><dt className="text-xs text-muted-foreground">Minuta salva</dt><dd><ValorEmConferencia campo={atual?.conteudo.valores?.[id]}/></dd></div>
              <div><dt className="text-xs text-muted-foreground">Prévia atual</dt><dd><ValorEmConferencia campo={campo}/></dd></div>
            </dl>
          </li>)}</ul></div></details>}

      {documento && documento.revisao !== revisaoInicial && <p role="alert">Outra revisão foi salva. Copie as suas alterações antes de recarregar o documento.</p>}
      {sessao && documento && (documento.revisao !== revisaoInicial || enviar.error instanceof ApiRequestError && enviar.error.statusCode === 409) &&
        <Button type="button" variant="outline" onClick={() => window.location.reload()}>Recarregar documento</Button>}
      {preparando && enviar.error instanceof ApiRequestError && enviar.error.statusCode === 409 && <Button type="button" variant="outline" onClick={atualizarModelos}>Atualizar modelos</Button>}
    </div>
  </details>
  const preparacaoAta = telaPrepararAta ? <div className="surface mx-auto my-6 max-w-2xl space-y-4">
    {selecionarModelo}
    {modelo && <>{seletorReuniao}
      {contexto.pode_classificar_ata && !reuniaoInicial?.dados.restrito && <Check label="Ata restrita" checked={restrito} onChange={classificarMinuta}/>}
      {reuniaoInicial?.dados.restrito && !contexto.pode_classificar_ata && <p role="status">A ata desta reunião restrita deve ser preparada por quem pode classificá-la.</p>}
      {seletorLivro}{selecionarAnterior}
      {v.reuniao_id && <><details><summary>Redator da ata (opcional na preparação)</summary>{seletorRedator}</details><Campo label="Assunto" value={v.assunto} onChange={s => editar('assunto', s)}/>
        <Campo label="Data do ato" type="date" value={v.data_documento} onChange={s => editar('data_documento', s)}/>
        {v.livro_id && <p>O número da minuta será reservado ao encaminhar a ata.</p>}</>}
    </>}
    {avisos}
  </div> : undefined
  const salvarMinutaAta = prepararAta || documento?.tipo === 'ATA'
  const convocacaoConselho = modelo?.finalidade === 'CONVOCACAO' && contexto.orgao?.tipo === 'CONSELHO'
  const acaoExpedicao = convocacaoConselho ? 'expedir-convocacao' : 'aprovar'
  const temPermissaoExpedicao = convocacaoConselho ? !!documento?.tramitacao?.pode_expedir_convocacao :
    contexto.pode_aprovar && !!documento?.encaminhado_em && !!documento.numero && !v.livro_id && !exigeGravacao &&
    !documento.tramitacao?.data_futura && !documento.tramitacao?.pendencias.length
  const podeExpedir = expedir && documento?.tipo === 'OUTRO' && documento.estado === 'EM_EDICAO' && !retificar &&
    documento.tramitacao?.assinaturas && assinaturasHabilitadas() && temPermissaoExpedicao &&
    fontes.conferida && !fontes.pendente && !fontes.erro && !haCamposPendentes && !pendenciaLeitura && !erroGravacao
  const botoes = <>
    <Salvar pending={reatribuicao.carregando || reatribuicao.aberto || enviar.isPending || upload || imagensPagina.enviando} disabled={precisaRevisarLista || !!documento && documento.revisao !== revisaoInicial || !modelo || !documento && modelo?.tipo === 'ATA' && restrito && !contexto.pode_classificar_ata || prepararAta && (!v.reuniao_id || escolherLivro && politica === 'OBRIGATORIO' && !v.livro_id) || !!novoTermo && todasVersoes.length === 0 || modelo?.configuracao.motivador === 'OBRIGATORIO' && !v.motivador_id} error={sessao ? null : enviar.error} success={!sessao && enviar.isSuccess} label={retificar ? 'Criar retificação' : salvarMinutaAta ? 'Salvar minuta da ata' : !documento && soMinuta ? 'Preparar minuta' : preparando ? 'Criar documento' : 'Salvar documento'} />
    {podeExpedir && <Button type={exigeGravacao ? 'submit' : 'button'} name={acaoExpedicao} variant="outline"
      disabled={conferenciaDesabilitada} onClick={() => { if (!exigeGravacao) expedir(documento.revisao, acaoExpedicao) }}>
      Expedir documento
    </Button>}
    {salvarMinutaAta && aprovarAta && !retificar && <>
      <Button type="submit" name="aprovar-ata" variant="outline"
        disabled={conferenciaDesabilitada || !v.assunto.trim() || fontes.pendente || !fontes.conferida || !resolvida || !!resolvida.pendencia_leitura}
        onClick={e => { if (documento && !exigeGravacao) { e.preventDefault(); aprovarAta(documento.id, documento.revisao) } }}>
        Aprovar ata
      </Button>
    </>}
    {menu && <button hidden type="submit"  name="salvar-conferir" />}
  </>
  const alterado = v !== inicial || !!(retificar && (autoridade || evidencia)) || restrito !== (documento?.restrito ?? novoTermo?.livro.restrito ?? reuniaoInicial?.dados.restrito ?? false)
  const acoes = <>
    {preparando && !prepararAta && pagina && !editarPreparacao && <Button type="button" variant="outline" onClick={() => abrirPagina(true)}>Editar página antes de criar</Button>}
    {sessao
      ? <AcoesDeGravacao salvo={registroSalvo && !alterado && !enviar.isPending && !enviar.isError}>{botoes}</AcoesDeGravacao>
      : botoes}
  </>
  if (fontes.negado || recuperarAcesso) {
    const aviso = <p role="alert">A origem está indisponível para esta conta. <Button type="button" variant="outline" onClick={() => { recuperarAcesso?.(); fontes.conferir() }}>Consultar novamente</Button></p>
    return sessao ? <EspacoEditor sessao={sessao} funcao="Edição do documento" nome="Documento indisponível"
      alterado={v !== inicial || restrito !== (documento?.restrito ?? novoTermo?.livro.restrito ?? reuniaoInicial?.dados.restrito ?? false)} preparacao={aviso} previa={null} painel={null}/> : aviso
  }
  return <form ref={form} inert={enviar.isPending} aria-busy={enviar.isPending} className={sessao ? undefined : "space-y-4 rounded border p-4"} onInvalidCapture={e => {
    if (sessao && e.target instanceof HTMLElement) flushSync(() => revelarCampo(e.target as HTMLElement))
  }} onSubmit={e => { e.preventDefault(); if (!upload && !imagensPagina.enviando && modelo) {
    if (precisaRevisarLista || documento && documento.revisao !== revisaoInicial || prepararAta && !v.reuniao_id) return
    aposSalvar.current = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('name') ?? null
    const versao = entrada
    if (retificar && documento?.tipo === 'ATA') {
      void reatribuicao.confirmar(documento.id, reatribuicao_atos => enviar.mutate({ versao, reatribuicao_atos }, { onError: sessao?.falhou }))
    } else enviar.mutate({ versao }, { onError: sessao?.falhou })
  } }}>
    {dialogo}
    {sessao ? <EspacoEditor sessao={sessao} aoAlternarPrevia={aberta => { abrirPrevia(aberta); if (aberta) fontes.conferir() }} preparacao={preparacaoAta} mostrarPainelInicial={!!novoTermo?.previa} funcao={documento ? 'Editando documento' : 'Criando documento'} nome={prepararAta ? 'Preparar ata' : v.assunto || 'Novo documento'}
      alterado={alterado}
      situacao={documento ? 'Minuta salva' : 'Em preparação'} editor={folha || editorClassico} previa={previa} acoes={acoes}
      painel={<>
        {retificar && <details className="espaco-grupo" open><summary>Retificação</summary>{fundamentoRetificacao}</details>}
        <details className="espaco-grupo" open={!documento}><summary>Modelo e documento anterior</summary>{vinculos}</details>
        {(!preparando || modelo) && <details className="espaco-grupo" open><summary>Dados e campos</summary>{dados}</details>}
        {comparecimentoAta}
        {painelResolucoes && <details className="espaco-grupo"><summary>Deliberações da reunião</summary>{painelResolucoes}</details>}
        {participantesEAtos && <details className="espaco-grupo"><summary>Participantes e anexos</summary>{participantesEAtos}</details>}
        {menu && <details className="espaco-grupo"><summary>Tramitação e assinaturas</summary><div id="conferir-minuta" tabIndex={-1}>{menu}</div></details>}
        {avisos}
        {(!preparando || modelo) && !aguardaAnterior && <PainelCamposDocumento {...painelCampos} grupo="conferencia" className="pt-3"/>}
      </>}/> :
      <><h3 className="font-semibold">{retificar ? 'Retificar documento' : documento ? 'Editar documento' : 'Novo documento'}</h3>{folha || editorClassico}{vinculos}{dados}{comparecimentoAta}{avisos}{painelResolucoes}{participantesEAtos}{fundamentoRetificacao}{acoes}</>}
    {edicaoItens && !previaAberta && modelo?.configuracao.definicoes?.[edicaoItens.id] &&
      <DialogoItensCampo campo={modelo.configuracao.definicoes[edicaoItens.id]} edicao={edicaoItens} atual={resolvida?.descritores[edicaoItens.id]}
        pautaParaAssociar={modelo.tipo === 'ATA' && resolvida?.pauta_resolucoes?.campo_id === edicaoItens.id &&
          edicaoItens.valor?.origem.tipo === 'documento_anterior' && edicaoItens.valor.origem.reuniao_pauta_id === reuniao?.id ? reuniao?.itens_pauta?.flatMap(i => i.id ? [{ id: i.id, ordem: i.ordem, descricao: i.descricao }] : []) : undefined}
        vinculos={resolvida?.pauta_resolucoes?.campo_id === edicaoItens.id ? resolucoes.flatMap(r => r.item_pauta_id
          ? [{ chave: r.item_pauta_id, descricao: 'Resolução ' + r.ordem + ' · ' + r.assunto }] : []) : undefined}
        procedencia={procedencias[edicaoItens.id]?.detalhe} indisponivel={!!(fontes.erro || revisaoDesatualizada || conflito)}
        aplicar={valor => set(s => ({ ...s, conteudo: { ...s.conteudo, valores: { ...s.conteudo.valores, [edicaoItens.id]: valor } } }))}
        fechar={() => abrirItens(null)}/>}
    {reatribuicao.modal}
  </form>
}
