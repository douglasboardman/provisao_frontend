import { PreparacaoAssembleia } from './PreparacaoAssembleia'
import { ConvocacaoEmCurso, ConvocacaoForm, modelosConvocatorios } from './ConvocacaoForm'
import { useSearchParams } from 'react-router'
import { useAbrirEditor } from './editor/navegacao'
import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { pessoasApi } from '../../api/pessoas'
import { nomeModalidade, secretariaApi, situacoesReuniao, type ContextoSecretaria, type ReuniaoSecretaria, type ModeloDocumento } from '../../api/secretaria'
import { colunaDetalhe, TabelaSecretaria } from './TabelaSecretaria'
import { dataCivil } from '../../components/shared/Workspace'
import { Eye, Pencil } from 'lucide-react'
import { Button } from '../../components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from '../../components/ui/dialog'
import type { AbaSecretaria } from './PaineisSecretaria'
import { PautaReuniao } from './PautaReuniao'
import { nomePapelReuniao } from './ParticipantesReuniao'
import { ReuniaoForm } from './ReuniaoForm'
import { ICONES } from '../../lib/icones'
import { DocumentosReuniao } from './DocumentosReuniao'
import { Escolha } from './formulario'
import { modelosDeAtaParaReuniao } from './modelos-ata'

export function ReunioesContexto({ contexto, identidade, modelos = [], acoes }: { contexto: ContextoSecretaria; identidade: string; modelos?: ModeloDocumento[]; acoes?: ReactNode }) {
  const abrirEditor = useAbrirEditor(contexto.id)
  const [busca, setBusca] = useSearchParams()
  const reuniaoInicial = busca.get('reuniao') ?? undefined
  const abrirMesa = contexto.tipo === 'ASSEMBLEIA_GERAL' && busca.get('painel') === 'mesa'
  const [aba, selecionar] = useState(reuniaoInicial ? (abrirMesa ? 'assembleia' : 'consulta') : 'lista')
  const [pagina, paginar] = useState(0)
  const [consulta, consultar] = useState<string | undefined>(reuniaoInicial)
  const [edicao, editar] = useState<{ reuniao?: ReuniaoSecretaria }>()
  const podeCriar = contexto.pode_preparar && contexto.pode_agendar === true
  const lista = useQuery({ queryKey: ['secretaria', identidade, contexto.id, 'reunioes', pagina], queryFn: () => secretariaApi.reunioes(contexto.id, pagina), gcTime: 0 })
  const pessoas = useQuery({ queryKey: ['secretaria', identidade, 'pessoas-opcoes'], queryFn: pessoasApi.list, enabled: !!edicao && contexto.pode_preparar, gcTime: 0 })
  const ficha = useQuery({ queryKey: ['secretaria', identidade, contexto.id, 'reuniao', consulta], queryFn: () => secretariaApi.reuniao(consulta!), enabled: ['consulta','assembleia'].includes(aba) && !!consulta, gcTime: 0 })
  const detalhe = ficha.data?.contexto_id === contexto.id ? ficha.data : lista.data?.find(r => r.id === consulta)
  const redacaoComMesa = contexto.registro_livro === false && !!detalhe?.mesa_atual_id
  const podeCriarAta = contexto.pode_preparar && !redacaoComMesa
  const podeEditarReuniao = contexto.pode_preparar && contexto.registro_livro !== false
  const podeConvocar = !!ficha.data && !detalhe?.convocacao_em_curso && modelosConvocatorios(modelos).length > 0 &&
    (!detalhe?.dados.situacao || detalhe.dados.situacao === 'AGENDADA')
  function abrirPresenca() {
    if (!consulta) return
    setBusca(anterior => {
      const params = new URLSearchParams(anterior)
      params.set('reuniao', consulta)
      return params
    }, { replace: true })
    selecionar('assembleia')
  }
  const titulo = (r: ReuniaoSecretaria) => dataCivil(r.data) + ' · ' + nomeModalidade(contexto, r.modalidade) + ' · ' + (r.local_da_sessao?.nome ?? r.local_previsto?.nome ?? r.dados.local)
  function abrir(reuniao?: ReuniaoSecretaria) { editar({ reuniao }); selecionar('cadastro') }
  function fechar() {
    editar(undefined); consultar(undefined); selecionar('lista')
    setBusca(anterior => { const parametros = new URLSearchParams(anterior); parametros.delete('reuniao'); parametros.delete('painel'); return parametros }, { replace: true })
  }
  function consultarReuniao(id: string) {
    consultar(id); selecionar('consulta')
    setBusca(anterior => { const parametros = new URLSearchParams(anterior); parametros.set('reuniao', id); parametros.delete('painel'); return parametros }, { replace: true })
  }
  const abas: AbaSecretaria[] = [{ id: 'lista', nome: 'Reuniões cadastradas', conteudo: <div className="space-y-3">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h3 className="text-lg font-semibold">Reuniões</h3><p className="text-sm text-muted-foreground">Agendamento e acompanhamento das reuniões de {contexto.nome}.</p></div>
      <div className="flex flex-wrap gap-2">{acoes}{podeCriar && <Button onClick={() => abrir()}><ICONES.criar aria-hidden="true"/>Nova reunião</Button>}</div>
    </header>
    {lista.isPending && <p role="status">Carregando reuniões…</p>}
    {lista.isError && <p role="alert">Falha ao consultar reuniões. <button onClick={() => void lista.refetch()}>Tentar novamente</button></p>}
    {lista.data?.length === 0 && <p>Nenhuma reunião nesta página.</p>}
    {!!lista.data?.length && <TabelaSecretaria nome="Reuniões cadastradas" principais={['Data', 'Modalidade', 'Ações']} colunas={['Data', 'Modalidade', 'Situação', 'Local', 'Previsto', 'Abertura', 'Encerramento', 'Presentes', 'Ações']}>
      {lista.data.map(r => <tr key={r.id}>
        <td className="whitespace-nowrap font-medium">{dataCivil(r.data)}</td>
        <td>{nomeModalidade(contexto, r.modalidade)}</td>
        <td className={colunaDetalhe}>{r.dados.situacao ? situacoesReuniao[r.dados.situacao] : 'Sem registro'}</td>
        <td className={colunaDetalhe}>{r.local_da_sessao?.nome ?? r.local_previsto?.nome ?? r.dados.local}</td><td className={colunaDetalhe}>{r.dados.horario_previsto ?? '—'}</td>
        <td className={colunaDetalhe}>{r.horario_inicio_reuniao ?? '—'}</td>
        <td className={colunaDetalhe}>{r.horario_encerramento_reuniao ?? '—'}</td>
        <td className={colunaDetalhe}>{r.dados.total_presentes ?? '—'}</td>
        <td><div className="flex items-center gap-1.5">
          <Button size="sm" variant="outline" title="Consultar" onClick={() => consultarReuniao(r.id)}><Eye aria-hidden="true"/><span className="sr-only md:not-sr-only">Consultar</span></Button>
          {contexto.pode_preparar && contexto.registro_livro !== false && <Button size="sm" variant="outline" title="Editar" onClick={() => abrir(r)}><Pencil aria-hidden="true"/><span className="sr-only md:not-sr-only">Editar</span></Button>}
        </div></td>
      </tr>)}
    </TabelaSecretaria>}
    <div className="flex items-center gap-2"><Button variant="outline" disabled={!pagina} onClick={() => paginar(pagina - 1)}>Anterior</Button>
      <span>Página {pagina + 1}</span><Button variant="outline" disabled={lista.data?.length !== 30} onClick={() => paginar(pagina + 1)}>Próxima</Button></div>
  </div> }]
  if (detalhe) abas.push({ id: 'consulta', nome: 'Detalhes da reunião', conteudo: <div className="min-w-0 space-y-4"><section className="surface space-y-3">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <h3 className="min-w-0 flex-1 break-words font-semibold">{titulo(detalhe)}</h3>
      <Button type="button" variant="outline" className="ml-auto shrink-0" onClick={fechar}><ICONES.voltar aria-hidden="true"/>Voltar</Button>
    </header>
    {contexto.tipo === 'ASSEMBLEIA_GERAL' && <Button variant="outline" onClick={abrirPresenca}>Presença e mesa da assembleia</Button>}
    <h4>Agendamento</h4>
    {detalhe.dados.modelo_reuniao && <p>{detalhe.dados.modelo_reuniao.finalidade} · {detalhe.dados.formato} · {detalhe.dados.carater} · {detalhe.dados.convocacao} convocação</p>}
    <p>Local previsto: {detalhe.local_previsto?.nome ?? detalhe.dados.local}</p>
    <p>Horário previsto: {detalhe.dados.horario_previsto ?? 'Não informado'}</p>
    {redacaoComMesa && <p>A redação está com a mesa. Consulte a presença e a mesa desta sessão.</p>}
    {ficha.data?.convocacoes?.length === 0 && <p>Nenhuma convocação expedida vinculada.</p>}
    {ficha.isError && <p role="alert">Falha ao consultar a ficha. <button onClick={() => void ficha.refetch()}>Tentar novamente</button></p>}
    {detalhe.convocacoes?.[0]?.agendamento_alterado && <p role="status">O planejamento atual difere do edital expedido.</p>}
    <h4>Pauta</h4><PautaReuniao itens={detalhe.itens_pauta} texto={detalhe.dados.pauta}/>
    <h4>Realização</h4>
    <p>{detalhe.dados.situacao ? situacoesReuniao[detalhe.dados.situacao] : 'Situação não registrada'} · Abertura: {detalhe.horario_inicio_reuniao ?? '—'} · Encerramento: {detalhe.horario_encerramento_reuniao ?? '—'}</p>
    <p>Local efetivo: {detalhe.local_da_sessao?.nome ?? detalhe.dados.local_efetivo ?? detalhe.local_efetivo_retrato?.descritivo ?? 'Não informado'}</p>
    <p>Competência: {detalhe.dados.competencia}</p><p>Quórum: {detalhe.dados.quorum_minimo || 'Não informado'}</p><p>Total de presentes: {detalhe.dados.total_presentes ?? 'Não informado'}</p>
    <p>Resultado: {detalhe.dados.resultado || 'Não informado'}</p>{detalhe.participantes.map(p => <p key={p.pessoa_id}>{p.retrato.nome} · {p.presente ? 'Presente' : 'Ausente'} · {p.papeis.map(nomePapelReuniao).join(', ')}</p>)}
    {!!detalhe.dados_das_atas?.length && <section className="space-y-2 border-t pt-3" aria-label="Dados registrados nas atas">
      <h4 className="font-medium">Dados registrados nas atas</h4>
      {detalhe.dados_das_atas.map(ata => <div key={ata.documento_id} className="space-y-1">
        <p className="text-sm text-muted-foreground">{ata.assunto} · Versão {ata.versao}</p>
        <dl>{ata.campos.map(campo => <div key={campo.id} className="break-words">
          <dt className="inline font-medium">{campo.nome}:</dt>{' '}<dd className="inline whitespace-pre-line">{campo.valor}</dd>
        </div>)}</dl>
      </div>)}
    </section>}
    {(podeEditarReuniao || podeCriarAta || podeConvocar || detalhe.convocacao_em_curso) && <section className="space-y-2 border-t pt-3" aria-label="Ações">
      <h4 className="font-medium">Ações</h4>
      <div className="flex flex-wrap items-center gap-2">
        {podeEditarReuniao && <Button variant="outline" onClick={() => abrir(detalhe)}>Editar reunião</Button>}
        {detalhe.convocacao_em_curso && <ConvocacaoEmCurso contexto={contexto.id} edital={detalhe.convocacao_em_curso}/>}
        {podeConvocar && <Button onClick={() => selecionar('convocar')}>{detalhe.convocacoes?.length ? 'Gerar reconvocação' : 'Gerar convocação'}</Button>}
        {podeCriarAta && <EscolherModeloAta key={detalhe.id} opcoes={modelosDeAtaParaReuniao(modelos, contexto)}
          aoConfirmar={modelo => abrirEditor('documentos', 'novo', { reuniao: detalhe.id, modelo })}/>}
      </div>
    </section>}
  </section><DocumentosReuniao key={detalhe.id} reuniao={detalhe.id} contexto={contexto} identidade={identidade}/></div> })
  if (detalhe && contexto.tipo === 'ASSEMBLEIA_GERAL' && aba === 'assembleia') abas.push({ id: 'assembleia', nome: 'Presença e mesa',
    conteudo: <PreparacaoAssembleia abrirMesa={abrirMesa} key={detalhe.id} reuniao={detalhe} identidade={identidade}/> })
  if (aba === 'convocar' && detalhe && !detalhe.convocacao_em_curso && modelosConvocatorios(modelos).length > 0 && (!detalhe.dados.situacao || detalhe.dados.situacao === 'AGENDADA')) {
    abas.push({ id: 'convocar', nome: 'Convocação', conteudo: <ConvocacaoForm contexto={contexto} identidade={identidade} modelos={modelos} reuniao={detalhe}/> })
  }
  if (edicao && (edicao.reuniao ? contexto.pode_preparar && contexto.registro_livro !== false : podeCriar)) abas.push({ id: 'cadastro', nome: edicao.reuniao ? 'Editar reunião' : 'Nova reunião', manter: true, conteudo:
    <div className="space-y-3">{pessoas.data ? <ReuniaoForm key={edicao.reuniao?.id ?? 'nova'} contexto={contexto} reuniao={edicao.reuniao} pessoas={pessoas.data} pronto={fechar} fechar={fechar}
        papeisModelo={modelosDeAtaParaReuniao(modelos, contexto).flatMap(m => m.configuracao.papeis_obrigatorios ?? [])}/>
      : pessoas.isError ? <p role="alert">Falha ao carregar as pessoas. <button onClick={() => void pessoas.refetch()}>Tentar novamente</button></p> : <p role="status">Carregando pessoas…</p>}
    </div> })
  if (consulta && ['assembleia','consulta'].includes(aba) && !detalhe) {
    return <section className="surface space-y-3"><Button type="button" variant="outline" onClick={fechar}><ICONES.voltar aria-hidden="true"/>Voltar</Button>
      {ficha.isPending ? <p role="status">Carregando reunião…</p> : <p role="alert">Reunião indisponível neste contexto.</p>}</section>
  }
  const tela = abas.find(a => a.id === aba) ?? abas[0]
  return <>{!['lista', 'consulta'].includes(tela.id) && <header className="flex flex-wrap items-center justify-between gap-3">
    <h3 className="font-semibold">{tela.nome}</h3><Button type="button" variant="outline" onClick={() => detalhe ? consultarReuniao(detalhe.id) : fechar()}><ICONES.voltar aria-hidden="true"/>Voltar</Button>
  </header>}{tela.conteudo}</>
}

function EscolherModeloAta({ opcoes, aoConfirmar }: { opcoes: ReturnType<typeof modelosDeAtaParaReuniao>; aoConfirmar: (modelo: string) => void }) {
  const [modelo, escolher] = useState('')
  return <Dialog onOpenChange={aberto => { if (aberto) escolher(opcoes.length === 1 ? opcoes[0].id : '') }}>
    <DialogTrigger asChild><Button type="button" variant="outline">Criar ata da reunião</Button></DialogTrigger>
    <DialogContent>
      <DialogTitle>Criar ata da reunião</DialogTitle>
      <DialogDescription>{opcoes.length ? 'Escolha o modelo para abrir o editor com os dados da reunião.' : 'Nenhum modelo de ata publicado está disponível para sua conta neste contexto.'}</DialogDescription>
      {opcoes.length > 0 && <form className="space-y-4" onSubmit={e => {
        e.preventDefault()
        if (opcoes.some(opcao => opcao.id === modelo)) aoConfirmar(modelo)
      }}>
        <Escolha label="Modelo de ata" value={modelo} onChange={escolher}>
          <option value="">Selecione um modelo</option>
          {opcoes.map(opcao => <option key={opcao.id} value={opcao.id}>{opcao.nome} — v{opcao.numero}</option>)}
        </Escolha>
        <DialogFooter>
          <DialogClose asChild><Button type="button" variant="outline">Cancelar</Button></DialogClose>
          <Button type="submit" disabled={!modelo}>Abrir editor</Button>
        </DialogFooter>
      </form>}
    </DialogContent>
  </Dialog>
}
