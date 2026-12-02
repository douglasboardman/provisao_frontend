import { ICONES } from '../../lib/icones'
import { formatarDataCivil } from '../../lib/membresia-temporal'
import { SeletorAta, descreverAta } from '../../components/shared/SeletorAta'
import { PaginacaoAta } from '../../components/shared/ReferenciaAta'
import type { BuscaAtaOpcao } from '../../api/referencias-ata'
import { Badge } from '../../components/ui/badge'
import { Abas } from '../../components/ui/abas'
import { useSearchParams } from 'react-router'
import { BookOpen, FileText, Layers, Hourglass, PenLine, ArrowLeft, ArrowRight, LockKeyhole } from 'lucide-react'
import { Metric } from '../../components/shared/Workspace'
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '../../components/ui/button'
import {
  estadosLivro, nomeLivro, secretariaApi, type AcaoLivro, type ContextoSecretaria,
  type FinalidadeTermo, type LivroDetalhe, type LivroResumo, type ModeloDocumento, type NaturezaTermoLegado,
  type PreviaAbertura, type TermoLegado, type VersaoInput,
} from '../../api/secretaria'
import { Area, Campo, Check, Escolha, Salvar, codigos, useComando } from './formulario'

export type NovoTermo = { livro: LivroResumo; finalidade: FinalidadeTermo; modelo?: string; data?: string; previa?: PreviaAbertura; versaoEncerramento?: VersaoInput }

const modalidadeLivro = { ELETRONICO: 'Eletrônico', PARA_ENCADERNACAO: 'Para encadernação', FISICO_DIGITALIZADO: 'Acervo físico digitalizado' }
const perfis = { LOCAL_V1: 'Local, versão 1', CONCILIO_IPB_2025: 'Concílios da IPB, Manual 2025', ACERVO_HISTORICO: 'Acervo histórico' }
const naturezas = { ABERTURA: 'Termo de abertura', ATA_ORIGINAL: 'Ata', EXAME: 'Registro de exame', OUTRO_AUTORIZADO: 'Outro documento', ENCERRAMENTO: 'Termo de encerramento' }
const naturezasLegadas = ['ABERTURA', 'ENCERRAMENTO'] as const
const estadoRegistro = { RESERVADO: 'Reservado para a matriz', EFETIVADO: 'Efetivado', CANCELADO: 'Reserva cancelada' }
const nomesAcoes: Record<AcaoLivro, string> = {
  suspender: 'Suspender inclusões', retomar: 'Retomar inclusões', 'preparar-encerramento': 'Preparar encerramento',
  'desistir-encerramento': 'Desistir do encerramento',
}

function SituacaoLivro({ estado, modalidade }: Pick<LivroResumo, 'estado' | 'modalidade'>) {
  const variantes = { EM_PREPARACAO:'secondary', ABERTO:'success', SUSPENSO:'warning', EM_ENCERRAMENTO:'warning', ENCERRADO:'outline' } as const
  return <Badge variant={variantes[estado]}>{modalidade === 'FISICO_DIGITALIZADO' ? 'Acervo histórico' : estadosLivro[estado]}</Badge>
}

export function LivrosContexto({ contexto, identidade, abrirDocumento, novoTermo }: {
  contexto: ContextoSecretaria; identidade: string; abrirDocumento: (id: string) => void
  novoTermo: (termo: NovoTermo) => void
}) {
  const [busca, setBusca] = useSearchParams()
  const selecionado = busca.get('livro') ?? ''
  const selecionar = (id: string, primeiro = false) => setBusca(anterior => {
    const params = new URLSearchParams(anterior)
    if (primeiro) params.delete('paginaLivro')
    params.delete('secaoLivro')
    params.delete('paginaSecaoLivro')
    if (id) params.set('livro', id)
    else params.delete('livro')
    return params
  })
  const [form, setForm] = useState<'novo' | 'importar' | null>(null)
  const numeroPagina = Number(busca.get('paginaLivro'))
  const pagina = Number.isSafeInteger(numeroPagina) && numeroPagina >= 0 && numeroPagina <= 100000 ? numeroPagina : 0
  const setPagina = (n: number) => setBusca(anterior => {
    const params = new URLSearchParams(anterior)
    params.set('paginaLivro', String(n))
    return params
  })
  const lista = useQuery({ queryKey: ['secretaria', identidade, 'livros', contexto.id, pagina], queryFn: () => secretariaApi.livros(contexto.id, pagina), gcTime: 0 })
  const livro = useQuery({ queryKey: ['secretaria', identidade, 'livro', selecionado], queryFn: () => secretariaApi.livro(selecionado), enabled: !!selecionado, gcTime: 0 })
  const pronto = (id: string) => { selecionar(id, true); setForm(null) }
  const acervo = <section className="surface space-y-5"><div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded-xl bg-purple-muted/60 text-purple"><ICONES.livros /></span><div><h3 className="text-xl font-semibold">Livros de atas</h3><p className="text-sm text-muted-foreground">{contexto.nome}</p></div></div>
    <div className="flex flex-wrap gap-2">
      {(contexto.registro_livro ?? contexto.pode_preparar) && <Button onClick={() => setForm('novo')}>Novo livro</Button>}
      {contexto.pode_aprovar && <Button variant="outline" onClick={() => setForm('importar')}>Cadastrar acervo físico</Button>}
    </div>
    {lista.isPending && <p>Carregando livros…</p>}
    {lista.isError && <p role="alert">{lista.error.message}</p>}
    {lista.data?.length === 0 && <p>Nenhum livro cadastrado nesta página.</p>}
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{lista.data?.map(item => <article key={item.id} className="flex min-w-0 flex-col gap-3 rounded-r-xl rounded-l-sm border border-l-4 border-l-purple bg-gradient-to-br from-white to-purple-muted/20 p-4"><div className="flex items-center justify-between gap-2"><ICONES.livros size={23} className="text-purple" /><SituacaoLivro estado={item.estado} modalidade={item.modalidade} /></div>
      <div className="flex-1"><h4 className="font-heading text-lg font-semibold">{nomeLivro(item)}</h4><p className="text-sm text-muted-foreground">{item.titular} · {modalidadeLivro[item.modalidade]}</p></div>
      <div className="flex flex-wrap gap-3 border-t pt-3 text-sm"><span className="flex items-center gap-1"><Layers size={15} />{item.capacidade_folhas} folhas</span>{item.restrito && <span className="flex items-center gap-1"><LockKeyhole size={15} />Restrito</span>}</div>
      <Button variant="outline" onClick={() => selecionar(item.id)}>Consultar livro<ArrowRight /></Button>
    </article>)}</div>
    <div className="flex items-center gap-2">
      <Button variant="outline" disabled={pagina === 0} onClick={() => setPagina(pagina - 1)}>Anterior</Button>
      <span>Página {pagina + 1}</span>
      <Button variant="outline" disabled={lista.data?.length !== 30} onClick={() => setPagina(pagina + 1)}>Próxima</Button>
    </div>
    </section>
  return <div className="space-y-4">{selecionado ? <Button variant="outline" onClick={() => selecionar('')}><ArrowLeft />Voltar ao acervo</Button>
    : form ? <div className="space-y-4"><Button variant="outline" onClick={() => setForm(null)}><ArrowLeft/>Voltar aos livros</Button>
      <CadastroLivro key={form} contexto={contexto} importar={form === 'importar'} pronto={pronto}/></div> : acervo}

    {selecionado && livro.isPending && <p>Carregando livro…</p>}
    {selecionado && livro.isError && <p role="alert">{livro.error.message}</p>}
    {selecionado && livro.data && livro.data.contexto_id !== contexto.id && <p role="alert">Este livro pertence a outro contexto.</p>}
    {selecionado && livro.data?.contexto_id === contexto.id && <DetalheLivro key={livro.data.id} livro={livro.data} contexto={contexto} abrirDocumento={abrirDocumento} novoTermo={novoTermo} identidade={identidade} />}
  </div>
}

function CadastroLivro({ contexto, importar, pronto }: { contexto: ContextoSecretaria; importar: boolean; pronto: (id: string) => void }) {
  const [numero, setNumero] = useState(''), [serie, setSerie] = useState(contexto.tipo === 'ASSEMBLEIA_GERAL' ? 'ATA_ASSEMBLEIA' : 'ATA_PADRAO')
  const [capacidade, setCapacidade] = useState('50'), [faces, setFaces] = useState('1'), [reserva, setReserva] = useState('1')
  const [perfil, setPerfil] = useState(contexto.orgao?.tipo === 'CONSELHO' ? 'CONCILIO_IPB_2025' : 'LOCAL_V1')
  const [modalidade, setModalidade] = useState('PARA_ENCADERNACAO'), [fonte, setFonte] = useState('')
  const [restrito, setRestrito] = useState(false)
  const [data, setData] = useState(''), [autoridade, setAutoridade] = useState(''), [evidencia, setEvidencia] = useState('')
  const [termos, definirTermos] = useState<Partial<Record<NaturezaTermoLegado, EntradaTermoLegado>>>({})
  const termosSelecionados = Object.values(termos)
  const [arquivo, setArquivo] = useState<{ id: string; nome: string } | null>(null)
  const [enviando, setEnviando] = useState(false), [erro, setErro] = useState('')
  const normativo = !importar && perfil === 'CONCILIO_IPB_2025'
  const enviar = useComando((d: object) => importar ? secretariaApi.importarLivro(d) : secretariaApi.criarLivro(d), r => pronto(r.id))
  async function upload(pdf: File) {
    setArquivo(null); setEnviando(true); setErro('')
    try { const r = await secretariaApi.upload(pdf); setArquivo({ id: r.id, nome: pdf.name }) }
    catch (erro) { setErro(erro instanceof Error ? erro.message : 'Falha no envio do arquivo.') }
    finally { setEnviando(false) }
  }
  return <form className="space-y-4 rounded border p-4" onSubmit={e => {
    e.preventDefault()
    const comum = { contexto_id: contexto.id, numero: Number(numero), capacidade_folhas: Number(capacidade), faces_por_folha: Number(faces),
      serie: codigos(serie)[0], restrito, fonte_normativa: normativo ? 'Manual Presbiteriano 2025, Regulamento para Confecção de Atas, arts. 2 a 8, 11 e 20.' : fonte }
    enviar.mutate(importar ? { ...comum, data_historica: data || undefined, autoridade, evidencia, arquivo_historico_id: arquivo?.id, termos_legados: termosSelecionados.map(dadosTermoLegado) }
      : { ...comum, modalidade: normativo ? 'PARA_ENCADERNACAO' : modalidade, perfil, reserva_exame: Number(reserva) })
  }}>
    <h3 className="font-semibold">{importar ? 'Cadastrar livro físico histórico' : 'Cadastrar livro em preparação'}</h3>
    <div className="grid gap-3 md:grid-cols-2">
      <Campo label="Número do livro" type="number" value={numero} onChange={setNumero} />
      <Campo label="Série documental das atas" value={serie} onChange={setSerie} />
      <Campo label="Capacidade declarada em folhas" type="number" value={capacidade} onChange={setCapacidade} />
      <Escolha label="Faces utilizáveis por folha" value={faces} onChange={setFaces}><option value="1">1 · frente</option><option value="2">2 · frente e verso</option></Escolha>
      {!importar && <>
        <Escolha label="Perfil normativo" value={perfil} onChange={setPerfil}>
          {contexto.orgao?.tipo === 'CONSELHO' && <option value="CONCILIO_IPB_2025">{perfis.CONCILIO_IPB_2025}</option>}
          <option value="LOCAL_V1">{perfis.LOCAL_V1}</option>
        </Escolha>
        {!normativo && <Escolha label="Modalidade" value={modalidade} onChange={setModalidade}><option value="PARA_ENCADERNACAO">Para encadernação</option><option value="ELETRONICO">Eletrônico</option></Escolha>}
        <Campo label="Faces reservadas para exames" type="number" value={reserva} onChange={setReserva} />
      </>}
      {!normativo && <Campo label={importar ? 'Origem do acervo' : 'Referência normativa local e vigência'} value={fonte} onChange={setFonte} />}
    </div>
    {normativo && <p>O perfil usa papel A4, margens de 3 cm e capacidade declarada de 50 a 100 folhas para encadernação.</p>}
    {contexto.pode_consultar_restritos && <Check label="Acervo restrito" checked={restrito} onChange={setRestrito} />}
    {importar && <>
      <Campo label="Data confirmada de encerramento físico" type="date" required={false} value={data} onChange={setData} />
      <Campo label="Autoridade da conferência" value={autoridade} onChange={setAutoridade} />
      <Area label="Evidência de origem e conferência" value={evidencia} onChange={setEvidencia} />
      <label className="grid gap-1 text-sm">PDF do livro completo (até 10 MB)
        <input type="file" accept=".pdf,application/pdf" disabled={enviando} onChange={e => { const file = e.target.files?.[0]; if (file) void upload(file); else setArquivo(null) }} />
      </label>
      {arquivo && <p role="status">{arquivo.nome} enviado.</p>}
      {erro && <p role="alert">{erro}</p>}
      <p className="text-sm">Envie o PDF do livro completo ou cadastre ao menos um dos termos legados abaixo.</p>
      {naturezasLegadas.map(natureza => {
        const termo = termos[natureza]
        return <div key={natureza} className="space-y-2">
          <Check label={naturezas[natureza] + ' legado'} checked={!!termo} onChange={incluir =>
            definirTermos(atual => {
              if (incluir) return { ...atual, [natureza]: novoTermoLegado(natureza) }
              const restantes = { ...atual }
              delete restantes[natureza]
              return restantes
            })} />
          {termo && <CamposTermoLegado termo={termo} editar={alteracao =>
            definirTermos(atual => atual[natureza] ? { ...atual, [natureza]: { ...atual[natureza], ...alteracao } } : atual)} />}
        </div>
      })}
    </>}
    <Salvar pending={enviar.isPending || enviando} disabled={importar && ((!arquivo && !termosSelecionados.length) || termosSelecionados.some(termo => !termo.arquivo))} error={enviar.error} success={enviar.isSuccess} label={importar ? 'Cadastrar acervo' : 'Cadastrar livro'} />
  </form>
}

type EntradaTermoLegado = Omit<TermoLegado, 'data_original' | 'cargo_assinante' | 'observacoes'> & {
  data_original: string; cargo_assinante: string; observacoes: string
  arquivo: { id: string; nome: string } | null
}

function novoTermoLegado(natureza: NaturezaTermoLegado): EntradaTermoLegado {
  return { natureza, data_original: '', teor: '', assinante: '', cargo_assinante: '', observacoes: '', arquivo: null }
}

function dadosTermoLegado({ arquivo, data_original, cargo_assinante, observacoes, ...termo }: EntradaTermoLegado) {
  return { ...termo, arquivo_id: arquivo?.id, data_original: data_original || undefined,
    cargo_assinante: cargo_assinante.trim() || undefined, observacoes: observacoes.trim() || undefined }
}

function CamposTermoLegado({ termo, editar }: { termo: EntradaTermoLegado; editar: (alteracao: Partial<EntradaTermoLegado>) => void }) {
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const ativo = useRef(false)
  useEffect(() => {
    ativo.current = true
    return () => { ativo.current = false }
  }, [])
  async function upload(pdf: File) {
    editar({ arquivo: null })
    setEnviando(true)
    setErro('')
    try {
      const arquivo = await secretariaApi.upload(pdf)
      if (ativo.current) editar({ arquivo: { id: arquivo.id, nome: pdf.name } })
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Falha no envio do arquivo.')
    } finally {
      setEnviando(false)
    }
  }
  return <fieldset className="space-y-3 rounded border p-3">
    <legend className="px-1 font-medium">{naturezas[termo.natureza]}</legend>
    <div className="grid gap-3 md:grid-cols-2">
      <Campo label="Assinante original" value={termo.assinante} onChange={assinante => editar({ assinante })} />
      <Campo label="Cargo ou identificação no original" required={false} value={termo.cargo_assinante} onChange={cargo_assinante => editar({ cargo_assinante })} />
      <Campo label="Data que consta no original" type="date" required={false} value={termo.data_original} onChange={data_original => editar({ data_original })} />
      <label className="grid gap-1 text-sm">PDF do termo original (até 10 MB)
        <input type="file" accept=".pdf,application/pdf" disabled={enviando} onChange={e => {
          const file = e.target.files?.[0]
          if (file) void upload(file)
          else editar({ arquivo: null })
        }} />
      </label>
    </div>
    {enviando && <p role="status">Enviando original…</p>}
    {termo.arquivo && <p role="status">{termo.arquivo.nome} enviado.</p>}
    {erro && <p role="alert">{erro}</p>}
    <Area label="Teor transcrito" value={termo.teor} onChange={teor => editar({ teor })} />
    <Area label="Observações sobre o original" required={false} value={termo.observacoes} onChange={observacoes => editar({ observacoes })} />
  </fieldset>
}

function TermosLegadosLivro({ livro, podeCadastrar }: { livro: LivroDetalhe; podeCadastrar: boolean }) {
  const [termo, setTermo] = useState<EntradaTermoLegado | null>(null)
  const termos = livro.termos_legados ?? []
  const registrar = useComando((dados: ReturnType<typeof dadosTermoLegado>) => secretariaApi.importarTermoLegado(livro.id, dados), () => setTermo(null))
  return <section className="space-y-3">
    {!termos.length && <p className="text-sm text-muted-foreground">Nenhum termo legado cadastrado.</p>}
    {!!termos.length && <div className="grid items-start gap-3 lg:grid-cols-2">{termos.map(item => <article key={item.natureza} className="min-w-0 space-y-2 rounded-xl border bg-muted/20 p-4 text-sm">
      <h4 className="font-semibold">{naturezas[item.natureza]}</h4>
      <p>Assinante original: {item.assinante}{item.cargo_assinante && ` · ${item.cargo_assinante}`}</p>
      <p className="text-muted-foreground">{item.data_original ? `Data no original: ${formatarDataCivil(item.data_original)}` : 'Data ausente no original'}</p>
      {item.observacoes && <p className="text-muted-foreground">{item.observacoes}</p>}
      <a className="inline-block font-medium text-purple underline" href={secretariaApi.arquivoTermoLegadoUrl(livro.id, item.natureza)}>Baixar PDF original</a>
      <details className="border-t pt-2"><summary className="cursor-pointer font-medium">Consultar teor transcrito</summary><p className="mt-2 whitespace-pre-wrap break-words">{item.teor}</p></details>
    </article>)}</div>}
    {podeCadastrar && termo && <form className="space-y-3" onSubmit={e => {
      e.preventDefault()
      if (termo.arquivo) registrar.mutate(dadosTermoLegado(termo))
    }}>
      <CamposTermoLegado key={termo.natureza} termo={termo} editar={alteracao => setTermo(atual => atual && { ...atual, ...alteracao })} />
      <Salvar pending={registrar.isPending} disabled={!termo.arquivo} error={registrar.error} success={false} label="Cadastrar termo legado" />
      <Button type="button" variant="outline" disabled={registrar.isPending} onClick={() => { setTermo(null); registrar.reset() }}>Cancelar</Button>
    </form>}
    {podeCadastrar && !termo && <div className="flex flex-wrap gap-2">
      {naturezasLegadas.filter(natureza => !termos.some(t => t.natureza === natureza)).map(natureza =>
        <Button key={natureza} variant="outline" onClick={() => setTermo(novoTermoLegado(natureza))}>Cadastrar {naturezas[natureza].toLowerCase()} legado</Button>)}
    </div>}
  </section>
}

export function modelosPublicadosDeTermo(modelos: ModeloDocumento[], finalidade: string, contexto: ContextoSecretaria) {
  return modelos.filter(m => {
    const v = m.versoes[0]
    return m.estado !== 'EM_EDICAO' && v?.tipo === 'OUTRO' && v.finalidade === finalidade &&
      (contexto.editor_pagina !== false || !v.configuracao.composicao_padrao)
  })
}

export function habilitadoParaTermo(m: ModeloDocumento) {
  return !m.permissoes || m.permissoes.criar || m.permissoes.preparar
}

export function finalidadeDisponivel(livro: LivroDetalhe) {
  const finalidade = livro.estado === 'EM_PREPARACAO' ? 'TERMO_ABERTURA' : livro.estado === 'EM_ENCERRAMENTO' ? 'TERMO_ENCERRAMENTO' : null
  const termoAtivo = livro.termos.some(t => t.modelo.finalidade === finalidade && !['CANCELADO', 'ANULADO'].includes(t.documento.estado))
  return termoAtivo ? null : finalidade
}

function DetalheLivro({ livro, contexto, abrirDocumento, novoTermo, identidade }: {
  livro: LivroDetalhe; contexto: ContextoSecretaria; identidade: string; abrirDocumento: (id: string) => void; novoTermo: (termo: NovoTermo) => void
}) {
  const [busca, mudarBusca] = useSearchParams()
  const paginaPedida = Number(busca.get('paginaSecaoLivro'))
  const pagina = Number.isSafeInteger(paginaPedida) && paginaPedida >= 0 ? paginaPedida : 0
  const mudarPagina = (n: number) => mudarBusca(anterior => {
    const params = new URLSearchParams(anterior)
    if (n) params.set('paginaSecaoLivro', String(n))
    else params.delete('paginaSecaoLivro')
    return params
  })
  const legado = livro.modalidade === 'FISICO_DIGITALIZADO'
  const abas = [
    { id: 'resumo', nome: 'Visão geral', icone: ICONES.livros, manter: true,
      conteudo: <ResumoLivro livro={livro} contexto={contexto} identidade={identidade} /> },
    { id: 'termos', nome: 'Termos', icone: PenLine, manter: true,
      conteudo: <TermosLivro livro={livro} contexto={contexto} identidade={identidade} abrirDocumento={abrirDocumento}
        novoTermo={novoTermo} pagina={pagina} mudarPagina={mudarPagina} /> },
    { id: 'registros', nome: legado ? 'Atas' : 'Registros', icone: ICONES.documentos,
      conteudo: <RegistrosLivro livro={livro} abrirDocumento={abrirDocumento} pagina={pagina} mudarPagina={mudarPagina} /> },
    { id: 'historico', nome: 'Histórico', icone: ICONES.historico,
      conteudo: <ListaPaginadaLivro rotulo="Histórico do livro" vazio="Nenhum evento registrado." pagina={pagina} mudar={mudarPagina}
        grupos={[{ id: 'eventos', itens: livro.eventos.map(evento => ({
          id: evento.id, conteudo: <div className="min-w-0 space-y-1 break-words">
            <p className="font-medium">{evento.motivo}</p>
            <p className="text-muted-foreground">{new Date(evento.criado_em).toLocaleString('pt-BR')} · {evento.retrato.nome}</p>
            <p>{evento.autoridade} · {evento.evidencia}</p>
            <p className="text-xs text-muted-foreground">{evento.tipo.toLowerCase().replace(/[_-]/g, ' ')}</p>
          </div>,
        })) }]} /> },
  ]
  const ativa = abas.find(aba => aba.id === busca.get('secaoLivro'))?.id ?? abas[0].id
  const selecionar = (secao: string) => {
    if (secao === ativa) return
    mudarBusca(anterior => {
      const params = new URLSearchParams(anterior)
      if (secao === 'resumo') params.delete('secaoLivro')
      else params.set('secaoLivro', secao)
      params.delete('paginaSecaoLivro')
      return params
    })
  }

  return <section className="surface space-y-4" aria-label="Detalhes do livro">
    <header className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 border-b pb-4 sm:flex sm:flex-wrap">
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-purple-muted/60 text-purple"><ICONES.livros aria-hidden="true" /></span>
      <div className="min-w-0 flex-1"><h3 className="text-xl font-semibold">{nomeLivro(livro)}</h3>
        <p className="text-sm text-muted-foreground">{livro.titular} · {modalidadeLivro[livro.modalidade]}</p></div>
      <div className="col-start-2 sm:ml-auto"><SituacaoLivro estado={livro.estado} modalidade={livro.modalidade} /></div>
    </header>
    <Abas titulo="Seções do livro" variante="dados" abas={abas} ativa={ativa} selecionar={selecionar} />
  </section>
}

function ResumoLivro({ livro, contexto, identidade }: { livro: LivroDetalhe; contexto: ContextoSecretaria; identidade: string }) {
  const totais = livro.totais
  const legado = livro.modalidade === 'FISICO_DIGITALIZADO'
  return <div className="space-y-4">
    <div className="grid gap-3 text-sm md:grid-cols-2">
      <div className="space-y-1">
        <p className="font-medium">Capacidade declarada de {livro.capacidade_folhas} folhas{!legado && ` e ${livro.capacidade_faces} faces (${livro.faces_por_folha} por folha)`}.</p>
        {legado && <p>{livro.atas_legadas?.length ?? 0} atas vinculadas.</p>}
        {livro.aberto_em && <p>Abertura efetivada em {new Date(livro.aberto_em).toLocaleString('pt-BR')}.</p>}
        {livro.encerrado_em && <p>Encerramento efetivado em {new Date(livro.encerrado_em).toLocaleString('pt-BR')}.</p>}
        {livro.data_historica && <p>Encerramento físico declarado em {formatarDataCivil(livro.data_historica)}.</p>}
      </div>
      <div className="min-w-0 space-y-1 break-words">
        {!legado && <p className="font-medium">{perfis[livro.perfil]}</p>}
        <p>{livro.fonte_normativa}</p>
        {livro.motivo_encerramento && <p>Motivo do encerramento · {livro.motivo_encerramento}</p>}
      </div>
    </div>
    {totais && <>
      <div className="metric-grid">
        <Metric icon={FileText} value={totais.total_atas} label="Atas efetivadas" />
        <Metric icon={Layers} value={totais.folhas_utilizadas} label="Folhas utilizadas" />
        <Metric icon={BookOpen} value={totais.saldo_folhas} label="Folhas disponíveis" />
        <Metric icon={Hourglass} value={totais.pendencias} label="Reservas pendentes" />
      </div>
      {livro.capacidade_folhas > 0 && <label className="block rounded-xl bg-muted/50 p-4 text-sm font-semibold">Ocupação das folhas · {Math.round(100*totais.folhas_utilizadas/livro.capacidade_folhas)}%<progress className="mt-2 block h-2 w-full accent-purple" value={totais.folhas_utilizadas} max={livro.capacidade_folhas} /></label>}
      <p className="text-sm">{totais.paginas_utilizadas} páginas utilizadas · {totais.saldo_faces} faces disponíveis · {livro.reserva_exame} faces previstas para exames · última posição ocupada ou reservada {totais.ultima_posicao || '—'}.</p>
    </>}
    {livro.arquivo_historico_id && <a className="inline-block underline" href={secretariaApi.arquivoLivroUrl(livro.id, 'historico')}>Baixar PDF do acervo digitalizado</a>}
    {livro.manifesto_sha256 && <div className="flex flex-wrap gap-3">
      <a className="underline" href={secretariaApi.arquivoLivroUrl(livro.id, 'manifesto')}>Baixar manifesto de fechamento</a>
      <a className="underline" href={secretariaApi.arquivoLivroUrl(livro.id, 'compilacao')}>Baixar compilação para leitura</a>
      <span className="break-all text-xs">SHA-256 do manifesto · {livro.manifesto_sha256}</span>
    </div>}
    {contexto.pode_aprovar && <ComandosLivro key={livro.revisao} livro={livro} identidade={identidade} />}
  </div>
}

function TermosLivro({ livro, contexto, identidade, abrirDocumento, novoTermo, pagina, mudarPagina }: {
  livro: LivroDetalhe; contexto: ContextoSecretaria; identidade: string; abrirDocumento: (id: string) => void
  novoTermo: (termo: NovoTermo) => void; pagina: number; mudarPagina: (n: number) => void
}) {
  const legado = livro.modalidade === 'FISICO_DIGITALIZADO'
  const finalidade = finalidadeDisponivel(livro)
  const modelos = useQuery({ queryKey: ['secretaria', identidade, contexto.id, 'modelos'], queryFn: () => secretariaApi.modelos(contexto.id), enabled: contexto.pode_preparar && !legado && !!finalidade })
  const publicados = finalidade ? modelosPublicadosDeTermo(modelos.data ?? [], finalidade, contexto) : []
  const opcoes = publicados.filter(habilitadoParaTermo)
  const nomeTermo = finalidade === 'TERMO_ABERTURA' ? 'abertura' : 'encerramento'
  const [escolhido, selecionar] = useState('')
  const [dataTermo, datar] = useState('')
  const modelo = opcoes.length === 1 ? opcoes[0] : opcoes.find(m => m.id === escolhido)
  return <div className="space-y-3">
    {legado && <TermosLegadosLivro livro={livro} podeCadastrar={contexto.pode_aprovar} />}
    {finalidade && <p>O termo precisa ser assinado e expedido para efetivar {finalidade === 'TERMO_ABERTURA' ? 'a abertura' : 'o encerramento'}.</p>}
    {contexto.pode_preparar && !legado && <>
      {finalidade && modelos.isError && <p role="alert">Falha ao consultar os modelos. <button onClick={() => void modelos.refetch()}>Tentar novamente</button></p>}
      {finalidade && modelos.isSuccess && !opcoes.length && <p role="status">{!publicados.length
        ? `Publique um modelo de termo de ${nomeTermo} neste contexto para criar o documento.`
        : publicados.some(m => m.permissoes?.sem_pessoa_vinculada)
          ? 'Há modelo publicado. Para verificar seu cargo, é preciso vincular sua conta ao cadastro de pessoa em Usuários.'
          : 'Há modelo publicado. A criação ou preparação do termo exige um dos cargos habilitados no modelo.'} {contexto.orgao_id && <a className="underline" href={contexto.registro_livro === false ? "/minha-atuacao" : `/orgaos?orgao=${contexto.orgao_id}`}>{contexto.registro_livro === false ? "Consultar minha atuação" : "Conferir cargos do órgão"}</a>}</p>}
      {opcoes.length > 1 && <Escolha label={'Modelo do termo de ' + nomeTermo} value={escolhido} onChange={selecionar}>
        <option value="">Selecione um modelo</option>{opcoes.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}</Escolha>}
      {!!opcoes.length && <details><summary>Data do termo</summary><Campo required={false} label="Data do termo (padrão: hoje na igreja)" type="date" value={dataTermo} onChange={datar}/></details>}
      <div className="flex flex-wrap gap-2">{(['TERMO_ABERTURA', 'TERMO_ENCERRAMENTO'] as const).map(tipo => <Button key={tipo}
        variant={tipo === finalidade ? 'default' : 'outline'} disabled={tipo !== finalidade || !modelo || modelos.isError}
        onClick={() => { if (tipo === finalidade && modelo) novoTermo({ livro, finalidade: tipo, modelo: modelo.versoes[0].id, data: dataTermo || undefined }) }}>
        {tipo === 'TERMO_ABERTURA' ? 'Criar termo de abertura' : 'Criar termo de encerramento'}</Button>)}</div>
      {['EM_PREPARACAO','ABERTO','SUSPENSO'].includes(livro.estado) && <p className="text-sm text-muted-foreground">O termo de encerramento fica disponível quando o livro entra em encerramento.</p>}
    </>}
    {!!livro.termos.length && <ListaPaginadaLivro rotulo="Termos cadastrados" vazio="Nenhum termo cadastrado." pagina={pagina} mudar={mudarPagina}
      grupos={[{ id: 'termos', itens: livro.termos.map(t => ({
        id: t.id, conteudo: <LinhaLivro titulo={t.assunto} detalhes={`v${t.numero} · ${t.documento.estado.toLowerCase().replace(/_/g, ' ')}`}>
          <Button size="sm" variant="outline" onClick={() => abrirDocumento(t.documento.id)}>Abrir termo</Button>
        </LinhaLivro>,
      })) }]} />}
    {!legado && !finalidade && !livro.termos.length && <p className="text-sm text-muted-foreground">Nenhum termo cadastrado.</p>}
  </div>
}

function LinhaLivro({ titulo, detalhes, children }: { titulo: string; detalhes: string; children?: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
    <div className="min-w-0 flex-1 basis-56 break-words">
      <p className="font-medium">{titulo}</p>
      <p className="text-muted-foreground">{detalhes}</p>
    </div>
    {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
  </div>
}

function RegistrosLivro({ livro, abrirDocumento, pagina, mudarPagina }: {
  livro: LivroDetalhe; abrirDocumento: (id: string) => void; pagina: number; mudarPagina: (n: number) => void
}) {
  const atasLegadas = livro.atas_legadas ?? []
  const grupos = [
    { id: 'legadas', titulo: `Atas legadas vinculadas (${atasLegadas.length})`, itens: atasLegadas.map(ata => ({
      id: ata.documento_id, conteudo: <LinhaLivro titulo={`${ata.numero_original ? `Ata nº ${ata.numero_original} · ` : ''}${ata.assunto}`}
        detalhes={`${formatarDataCivil(ata.data_documento)}${ata.folhas_legadas ? ` · Folhas ${ata.folhas_legadas}` : ''}`}>
        <Button size="sm" variant="outline" onClick={() => abrirDocumento(ata.documento_id)}>Abrir ata</Button>
      </LinhaLivro>,
    })) },
    { id: 'registros', titulo: 'Registros e reservas', itens: livro.registros.map(r => {
      const fim = r.posicao_inicio !== r.posicao_fim ? ` até folha ${r.fim.folha}, ${r.fim.face.toLowerCase()}` : ''
      const numeracao = r.numero_visivel_inicio == null ? 'Termo sem número de página'
        : `Numeração visível ${r.numero_visivel_inicio}${fim ? ` a ${r.numero_visivel_inicio + r.posicao_fim - r.posicao_inicio}` : ''}`
      return { id: r.id, conteudo: <LinhaLivro titulo={`${r.ordem}. ${naturezas[r.natureza]} · ${r.versao.assunto} · v${r.versao.numero}`}
        detalhes={`${estadoRegistro[r.estado]} · folha ${r.inicio.folha}, ${r.inicio.face.toLowerCase()}${fim} · ${numeracao}`}>
        {r.arquivo && <a className="underline" href={secretariaApi.arquivoRegistroUrl(livro.id, r.id)}>Baixar páginas do registro</a>}
        <Button size="sm" variant="outline" onClick={() => abrirDocumento(r.versao.documento_id)}>Abrir documento</Button>
      </LinhaLivro> }
    }) },
    { id: 'pendentes', titulo: 'Atas numeradas em aberto', itens: (livro.atas_pendentes ?? []).map(ata => ({
      id: ata.documento_id, conteudo: <LinhaLivro titulo={`Ata nº ${ata.numero} · ${ata.assunto}`}
        detalhes="Conclua, transfira ou cancele a ata antes de encerrar o livro.">
        <Button size="sm" variant="outline" onClick={() => abrirDocumento(ata.documento_id)}>Abrir ata</Button>
      </LinhaLivro>,
    })) },
    { id: 'cancelados', titulo: 'Números cancelados', itens: (livro.numeros_cancelados ?? []).map(r => ({
      id: String(r.numero), conteudo: <LinhaLivro titulo={`Ata nº ${r.numero}`}
        detalhes={`${r.motivo === 'TRANSFERENCIA' ? 'Transferida' : 'Cancelada'} em ${new Date(r.cancelada_em).toLocaleDateString('pt-BR')}`} />,
    })) },
    { id: 'complementos', titulo: 'Atos complementares', itens: livro.complementos.map(c => ({
      id: c.versao_id, conteudo: <LinhaLivro titulo={c.versao.assunto} detalhes={`v${c.versao.numero} · ${c.versao.documento.estado.toLowerCase().replace(/_/g, ' ')}`}>
        <Button size="sm" variant="outline" onClick={() => abrirDocumento(c.versao.documento_id)}>Abrir complemento</Button>
      </LinhaLivro>,
    })) },
  ]
  return <ListaPaginadaLivro rotulo="Registros do livro" vazio="Nenhum registro vinculado ao livro." grupos={grupos} pagina={pagina} mudar={mudarPagina} />
}

function ListaPaginadaLivro({ rotulo, vazio, grupos, pagina, mudar }: {
  rotulo: string; vazio: string; grupos: { id: string; titulo?: string; itens: { id: string; conteudo: ReactNode }[] }[]
  pagina: number; mudar: (n: number) => void
}) {
  const tamanho = 6
  const linhas = grupos.flatMap(grupo => grupo.itens.map(item => ({ ...item, grupo: grupo.id })))
  if (!linhas.length) return <p className="text-sm text-muted-foreground">{vazio}</p>
  const paginas = Math.ceil(linhas.length / tamanho)
  const atual = Math.min(pagina, paginas - 1)
  const inicio = atual * tamanho
  const visiveis = linhas.slice(inicio, inicio + tamanho)
  const gruposVisiveis = grupos.map(grupo => ({ ...grupo, itens: visiveis.filter(item => item.grupo === grupo.id) }))
    .filter(grupo => grupo.itens.length)
  const titulo = gruposVisiveis.length === 1 ? gruposVisiveis[0].titulo : undefined
  return <section className="space-y-3" aria-label={rotulo}>
    {(titulo || paginas > 1) && <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        {titulo && <h4 className="text-sm font-semibold">{titulo}</h4>}
        {paginas > 1 && <p className="text-sm text-muted-foreground" aria-live="polite">{inicio + 1}–{inicio + visiveis.length} de {linhas.length}</p>}
      </div>
      {paginas > 1 && <PaginacaoAta pagina={atual} mudar={mudar} proxima={atual + 1 < paginas} />}
    </div>}
    {gruposVisiveis.map(grupo => <Fragment key={grupo.id}>
      {!titulo && grupo.titulo && <h4 className="text-sm font-semibold">{grupo.titulo}</h4>}
      <ul className="divide-y rounded-xl border text-sm">{grupo.itens.map(item => <li key={item.id} className="px-3 py-2">{item.conteudo}</li>)}</ul>
    </Fragment>)}
  </section>
}

function ComandosLivro({ livro, identidade }: { livro: LivroDetalhe; identidade: string }) {
  const opcoes: (AcaoLivro | 'complementar')[] = livro.estado === 'ABERTO' ? ['suspender', 'preparar-encerramento']
    : livro.estado === 'SUSPENSO' ? ['retomar', 'preparar-encerramento']
      : livro.estado === 'EM_ENCERRAMENTO' ? ['desistir-encerramento'] : livro.estado === 'ENCERRADO' ? ['complementar'] : []
  const [acao, setAcao] = useState(''), [autoridade, setAutoridade] = useState(''), [motivo, setMotivo] = useState(''), [evidencia, setEvidencia] = useState('')
  const [versao, setVersao] = useState<BuscaAtaOpcao | null>(null)
  const enviar = useComando((d: { revisao: number; autoridade: string; motivo: string; evidencia: string; versao_id?: string }) => acao === 'complementar'
    ? secretariaApi.complementarLivro(livro.id, d) : secretariaApi.acaoLivro(livro.id, acao as AcaoLivro, d), () => setAcao(''), acao)
  if (!opcoes.length) return null
  return <form className="space-y-3 rounded border p-3" onSubmit={e => {
    e.preventDefault(); enviar.mutate({ revisao: livro.revisao, autoridade, motivo, evidencia, ...(acao === 'complementar' ? { versao_id: versao?.versao_id } : {}) })
  }}>
    <Escolha label="Ação do livro" value={acao} onChange={setAcao}><option value="">Selecione uma ação</option>{opcoes.map(opcao => <option key={opcao} value={opcao}>{opcao === 'complementar' ? 'Vincular exame ou retificação' : nomesAcoes[opcao]}</option>)}</Escolha>
    {acao && <>
      {acao === 'desistir-encerramento' && <p>O termo de encerramento pendente será cancelado e preservado no histórico.</p>}
      {acao === 'complementar' && <SeletorAta documento label="Versão do documento complementar" chave={[identidade, 'complemento', livro.id]}
        valor={versao ? descreverAta(versao) : ''} selecionar={setVersao} buscar={f => secretariaApi.selecaoComplementos(livro.id, f)} />}
      <Campo label="Autoridade da ação" value={autoridade} onChange={setAutoridade} />
      <Area label="Motivo" value={motivo} onChange={setMotivo} />
      <Area label="Evidência e referência institucional" value={evidencia} onChange={setEvidencia} />
      <Salvar pending={enviar.isPending} error={enviar.error} success={enviar.isSuccess} label="Registrar ação" disabled={acao === 'complementar' && !versao} />
    </>}
  </form>
}
