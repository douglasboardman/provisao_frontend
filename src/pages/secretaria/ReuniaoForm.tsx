import { ICONES } from '../../lib/icones'
import { ParticipantesReuniao } from './ParticipantesReuniao'
import { QuorumReuniao, useQuorumReuniao } from './QuorumReuniao'
import { DataHoraIgreja } from './DataHoraIgreja'
import { PaineisSecretaria } from './PaineisSecretaria'
import { LocalDaReuniao } from './LocalDaReuniao'
import { SeletorPessoa } from '../../components/shared/SeletorPessoa'
import { useAuthStore } from '../../stores/auth'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '../../components/ui/button'
import { modalidadesParaContexto, nomeModalidade, secretariaApi, situacoesReuniao, type ContextoSecretaria, type ReuniaoSecretaria, type DadosReuniao, type ResultadoSecretaria } from '../../api/secretaria'
import { Area, Campo, Escolha, Check, Salvar, hoje, useComando } from './formulario'
type LinhaPauta = { id?: string; chave: string; descricao: string; proponente_id: string | null }
const linhaPauta = (descricao = '', proponente_id: string | null = null, id?: string): LinhaPauta => ({ id, chave: id ?? crypto.randomUUID(), descricao, proponente_id })


type EntradaReuniao = { local_efetivo_id?: string | null; local_id?: string; dados: Omit<DadosReuniao, 'pauta' | 'local' | 'quorum_conferido'> & { local?: string; itens_pauta: { descricao: string; proponente_id: string | null }[] } }

export function ReuniaoForm({ contexto, reuniao, pessoas, pronto, gerarEdital, papeisModelo = [], fechar }: { papeisModelo?: string[]; fechar?: () => void; contexto: ContextoSecretaria; reuniao?: ReuniaoSecretaria; pessoas: { id: string; nome_completo: string }[]; pronto: (id: string) => void; gerarEdital?: (v: EntradaReuniao & { idempotencia: string }) => Promise<ResultadoSecretaria> }) {
  const [v, set] = useState<Omit<DadosReuniao, 'pauta'>>(() => {
    if (reuniao) {
      const campos: Omit<DadosReuniao, 'pauta'> & { pauta?: string } = { ...reuniao.dados }
      delete campos.pauta
      return campos
    }
    return { formato:'Presencial', carater:'Regular', convocacao:'Primeira', situacao: 'AGENDADA', restrito: false, modalidade: modalidadesParaContexto(contexto).includes('REGULAR') ? 'REGULAR' : modalidadesParaContexto(contexto)[0], data: hoje(), local: '', inicio: null, fim: null, competencia: '', universo_informado: 0, quorum_minimo: 0, quorum_conferido: false, fundamento_quorum: '', resultado: '', participantes: [] }
  })
  const identidade = useAuthStore(s=>s.user?.sub)
  const modelos = useQuery({queryKey:['secretaria',identidade,contexto.id,'modelos-reuniao'],queryFn:()=>secretariaApi.modelosReuniao(contexto.id)})
  const chamadas = useQuery({queryKey:['secretaria',identidade,contexto.id,'primeiras',v.modelo_reuniao_id],queryFn:()=>secretariaApi.primeirasConvocacoes(contexto.id,v.modelo_reuniao_id!),enabled:!!v.modelo_reuniao_id && v.convocacao==='Segunda',gcTime:0})
  const [aba, selecionarAba] = useState(reuniao && contexto.pode_agendar === false ? 'realizacao' : 'agendamento')
  const [localEfetivo, selecionarEfetivo] = useState(reuniao?.local_da_sessao?.origem === 'texto_efetivo'
    ? 'livre' : reuniao?.local_efetivo_id ?? (reuniao?.dados.local_efetivo ? 'livre' : ''))
  const [localId, selecionarLocal] = useState(reuniao?.local_id ?? (reuniao ? 'historico' : ''))
  const [itens, setItens] = useState(() => reuniao?.itens_pauta?.length
    ? reuniao.itens_pauta.map(i => linhaPauta(i.descricao, i.proponente_id, i.id))
    : [linhaPauta(reuniao?.dados.pauta)])
  const opcoes = pessoas.map(p => ({ id: p.id, nome: p.nome_completo }))
  function alterarItem(chave: string, patch: Partial<Pick<LinhaPauta, 'descricao' | 'proponente_id'>>) {
    setItens(atuais => atuais.map(i => i.chave === chave ? { ...i, ...patch } : i))
  }
  const [automatico, definirAutomatico] = useState(() => v.quorum_automatico ??
    (!v.universo_informado && !v.quorum_minimo &&
      (!v.total_presentes || v.total_presentes === v.participantes.filter(p => p.presente).length) &&
      (!reuniao?.instalacao_formal || !!reuniao.mesa_atual_id)))
  const apuracao = useQuorumReuniao(reuniao, v, automatico)
  const editar = <K extends keyof DadosReuniao>(k: K, valor: DadosReuniao[K]) => set(s => ({ ...s, [k]: valor }))
  function alterarParticipantes(participantes: DadosReuniao['participantes']) {
    set(atual => {
      const anterior = atual.participantes.filter(p => p.presente).length
      const acompanhar = atual.total_presentes == null || atual.total_presentes === anterior
      return { ...atual, participantes, total_presentes: acompanhar ? participantes.filter(p => p.presente).length : atual.total_presentes }
    })
  }
  const enviar = useComando<EntradaReuniao>(dados => gerarEdital ? gerarEdital(dados) : reuniao
    ? secretariaApi.editarReuniao(reuniao.id, { ...dados, revisao: reuniao.revisao })
    : secretariaApi.criarReuniao({ ...dados, contexto_id: contexto.id }), r => pronto(r.id))
  const modeloAtual = (v.modelo_reuniao_id === reuniao?.dados.modelo_reuniao_id ? reuniao?.dados.modelo_reuniao : undefined)
    ?? modelos.data?.find(m => m.id === v.modelo_reuniao_id)
  const config = modeloAtual?.configuracao
  function selecionarModelo(id:string) {
    const modelo=modelos.data?.find(m=>m.id===id)
    const tipo = modelo?.configuracao.tipo
    let modalidade = reuniao?.modalidade ?? v.modalidade
    if (modelo && id !== reuniao?.dados.modelo_reuniao_id) {
      if (contexto.orgao?.tipo === 'CONSELHO') modalidade = tipo === 'Excepcional' ? 'EXCEPCIONAL' : 'REGULAR'
      else if (contexto.tipo === 'ASSEMBLEIA_GERAL') modalidade = tipo === 'Ordinária' ? 'AGO' : 'AGE'
      else modalidade = tipo === 'Ordinária' ? 'ORDINARIA' : 'EXTRAORDINARIA'
    }
    set(s=>({...s,modelo_reuniao_id:id || undefined,convocacao:'Primeira',primeira_reuniao_id:null,
      modalidade,
      formato:s.formato??'Presencial',carater:s.carater??'Regular'}))
  }
  const agendamento = <div className="space-y-4">
    <div className="grid items-start gap-4 md:grid-cols-2">{modelos.isError && <p role="alert">Falha ao carregar os modelos. <button type="button" onClick={()=>void modelos.refetch()}>Tentar novamente</button></p>}
      <Escolha label="Modelo de reunião" value={v.modelo_reuniao_id ?? ''} required={!reuniao || !!reuniao.dados.modelo_reuniao_id} onChange={selecionarModelo}>
        <option value="">{reuniao && !reuniao.dados.modelo_reuniao_id ? nomeModalidade(contexto,reuniao.modalidade)+' (registro anterior)' : 'Selecione o modelo'}</option>
        {reuniao?.dados.modelo_reuniao_id && !modelos.data?.some(m => m.id === reuniao.dados.modelo_reuniao_id) &&
          <option value={reuniao.dados.modelo_reuniao_id}>{reuniao.dados.modelo_reuniao?.finalidade ?? nomeModalidade(contexto, reuniao.modalidade)} (registro anterior)</option>}
        {modelos.data?.map(m=><option key={m.id} value={m.id}>{m.finalidade} · {m.configuracao.tipo}</option>)}
      </Escolha>
      <Escolha label="Modalidade" value={v.formato??''} required={!!v.modelo_reuniao_id} onChange={s=>editar('formato',s as DadosReuniao['formato'])}><option value="">Selecione</option>{['Presencial','Virtual','Híbrida'].map(s=><option key={s}>{s}</option>)}</Escolha>
      <Escolha label="Caráter" value={v.carater??''} required={!!v.modelo_reuniao_id} onChange={s=>editar('carater',s as DadosReuniao['carater'])}><option value="">Selecione</option>{['Regular','Urgente'].map(s=><option key={s}>{s}</option>)}</Escolha>
      <Escolha label="Convocação" value={v.convocacao??''} required={!!v.modelo_reuniao_id} onChange={s=>set(atual=>({...atual,convocacao:s as DadosReuniao['convocacao'],primeira_reuniao_id:null}))}><option value="">Selecione</option><option>Primeira</option><option disabled={config && ['Não prevista','Pendente'].includes(config.segunda)}>Segunda</option></Escolha>
      {v.convocacao==='Segunda' && <Escolha label="Reunião da primeira convocação" value={v.primeira_reuniao_id??''} onChange={id=>editar('primeira_reuniao_id',id)}><option value="">Selecione a primeira convocação</option>{chamadas.data?.filter(r=>r.id!==reuniao?.id).map(r=><option key={r.id} value={r.id}>{r.data.split('-').reverse().join('/')} {r.horario} · {r.pauta}</option>)}</Escolha>}
      {chamadas.isError && v.convocacao==='Segunda' && <p role="alert">Falha ao consultar as primeiras convocações.</p>}<Campo label="Data da reunião" type="date" value={v.data} onChange={s => editar('data', s)} />
      <LocalDaReuniao reuniao={reuniao} valor={localId} alterar={selecionarLocal} />
      <Campo label="Horário previsto" type="time" required={v.situacao === 'AGENDADA'} value={v.horario_previsto ?? ''} onChange={s => editar('horario_previsto', s || undefined)} />
    </div>
    {config && <div className="text-sm space-y-1"><p>Quórum da {v.convocacao?.toLowerCase()} convocação · {v.convocacao==='Segunda'?config.segunda:config.primeira} · {config.referencia}</p>
      {config.antecedencia_dias!=null && <p>Antecedência da primeira convocação · {config.antecedencia_dias} dias</p>}
      {v.convocacao==='Segunda' && config.intervalo_minutos!=null && <p>Intervalo mínimo entre convocações · {config.intervalo_minutos%1440===0 ? (config.intervalo_minutos/1440)+' dias' : config.intervalo_minutos+' minutos'}</p>}
      {config.observacao && <p>{config.observacao}</p>}</div>}
    <fieldset className="space-y-3"><legend className="font-semibold">Itens de pauta</legend>
      <ol className="space-y-3">{itens.map((item, i) => <li key={item.chave} className="rounded border p-3">
        <div className="grid gap-3 md:grid-cols-2">
          <label className="grid gap-1 text-sm">Descrição do item {i + 1}
            <textarea className="rounded border bg-background p-2" rows={2} required maxLength={20000} value={item.descricao} onChange={e => alterarItem(item.chave, { descricao: e.target.value })} />
          </label>
          <div className="space-y-1 text-sm"><label htmlFor={'proponente-' + item.chave}>Proponente do item {i + 1} (opcional)</label>
            <SeletorPessoa id={'proponente-' + item.chave} opcoes={opcoes} value={item.proponente_id ?? ''} onChange={id => alterarItem(item.chave, { proponente_id: id || null })}/>
          </div>
        </div>
        <div className="mt-2 flex gap-2">{[-1, 1].map(delta => <Button type="button" key={delta} variant="outline"
          aria-label={(delta < 0 ? 'Subir item ' : 'Descer item ') + (i + 1)} disabled={!itens[i + delta]} onClick={() => {
            const nova = [...itens]
            nova[i] = itens[i + delta]
            nova[i + delta] = item
            setItens(nova)
          }}>{delta < 0 ? 'Subir' : 'Descer'}</Button>)}
        {itens.length > 1 && <Button type="button" variant="outline" className="mt-2" onClick={() => setItens(atuais => atuais.filter(p => p.chave !== item.chave))}>Remover item {i + 1}</Button>}</div>
      </li>)}</ol>
      <Button type="button" variant="outline" disabled={itens.length >= 200} onClick={() => setItens(atuais => [...atuais, linhaPauta()])}>Adicionar item de pauta</Button>
    </fieldset>
    {contexto.pode_consultar_restritos && <Check label="Reunião restrita" checked={v.restrito} onChange={s => editar('restrito', s)} />}
  </div>
  const realizacao = reuniao && <div className="@container min-w-0 space-y-5">
    <aside className="flex items-start gap-3 rounded-xl border border-purple/15 bg-purple/5 p-4 text-sm" aria-label="Dados da ata">
      <ICONES.documento aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-purple"/>
      <div className="space-y-1">
        <h4 className="font-semibold">A ata aprovada prevalece</h4>
        {reuniao.instalacao_formal
          ? <p>Ao preparar a leitura da ata, a mesa encerra a reunião e atualiza horários, local, contagens e quórum. A assembleia mantém a mesa e as presenças da sessão instalada.</p>
          : <>
            <p>Ao seguir para assinaturas, a ata encerra a reunião e atualiza horários, local efetivo, mesa, total de presentes, universo e quórum.</p>
            <p>A lista completa também atualiza as presenças individuais, respeitando o sigilo da ata. Salvar a minuta mantém estes dados como estão.</p>
          </>}
      </div>
    </aside>
    <section aria-label="Dados da sessão" className="min-w-0 space-y-3">
      <h4 className="font-semibold">Dados da sessão</h4>
      <div className="grid items-start gap-4 @3xl:grid-cols-3">
        <Escolha label="Situação da reunião" value={v.situacao ?? ''} required={false} onChange={s => editar('situacao', s as DadosReuniao['situacao'])}>
          {!v.situacao && <option value="">Situação não registrada</option>}
          {Object.entries(situacoesReuniao).map(([id, nome]) => <option key={id} value={id} disabled={contexto.pode_agendar === false && id !== reuniao.dados.situacao && ['CANCELADA','ADIADA','AGENDADA'].includes(id)}>{nome}</option>)}
        </Escolha>
        {(['inicio', 'fim'] as const).map(k => <DataHoraIgreja key={k} label={k === 'inicio' ? 'Abertura efetiva' : 'Encerramento efetivo'} fuso={contexto.fuso_iana} valor={v[k]} alterar={iso => editar(k, iso)} />)}
      </div>
      <div className="grid items-start gap-4 @2xl:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <LocalDaReuniao efetivo reuniao={reuniao} valor={localEfetivo} alterar={selecionarEfetivo} />
          {localEfetivo === 'livre' && <Campo label="Onde a reunião ocorreu" value={v.local_efetivo ?? ''} onChange={s => editar('local_efetivo', s)} />}
        </div>
        {modeloAtual ? <div><dl className="space-y-3 text-sm">
          <div><dt className="font-medium">Competência para os assuntos da pauta</dt><dd className="mt-1 break-words">{modeloAtual.finalidade}</dd></div>
          <div><dt className="font-medium">Fundamento do quórum</dt><dd className="mt-1 break-words">{modeloAtual.configuracao.fundamentacao}</dd></div>
        </dl><p className="mt-2 text-xs text-muted-foreground">Dados definidos pelo modelo de reunião.</p></div> : <Area label="Competência para os assuntos da pauta" required={false} value={v.competencia} onChange={s => editar('competencia', s)} />}
      </div>
    </section>
    <div className="border-t pt-5">
      <ParticipantesReuniao reuniao={reuniao} data={v.data} pessoas={pessoas} participantes={v.participantes}
        alterar={alterarParticipantes} papeisModelo={papeisModelo} agendada={v.situacao === 'AGENDADA'}/>
    </div>
    {apuracao.realizada && <div className="space-y-3 border-t pt-5">
      <QuorumReuniao apuracao={apuracao} dados={v} config={config} editar={editar} definirAutomatico={ativo => {
        if (!ativo && apuracao.previa) set(atual => ({ ...atual, universo_informado: apuracao.previa!.universo,
          quorum_minimo: apuracao.minimo, total_presentes: apuracao.total }))
        definirAutomatico(ativo)
      }}/>
      {!modeloAtual && <Area required={false} label="Fundamento e conferência do quórum" value={v.fundamento_quorum} onChange={s => editar('fundamento_quorum', s)} />}
    </div>}
    <Area label="Resultado da reunião" required={false} value={v.resultado} onChange={s => editar('resultado', s)} />
  </div>
  return <form className="space-y-4 rounded border p-4" inert={enviar.isPending} onSubmit={e => {
    e.preventDefault()
    if (!localId || apuracao.bloqueado) return
    const dados = { ...v, ...apuracao.valores, quorum_conferido:undefined, local_efetivo: localEfetivo === 'livre' ? v.local_efetivo?.trim() : undefined, local: localId === 'historico' ? v.local : undefined, itens_pauta: itens.map(({ id, descricao, proponente_id }) => ({ id, descricao, proponente_id })) }
    const localAgendado = localId === 'historico' ? undefined : localId
    enviar.mutate({ dados, local_id: localAgendado, local_efetivo_id: localEfetivo === 'livre' ? null : localEfetivo || null })
  }}>
    {!fechar && <h3 className="font-semibold">{reuniao ? 'Editar reunião' : 'Agendar reunião'} · {contexto.nome}</h3>}
    {reuniao ? <PaineisSecretaria titulo="Etapas da reunião" ativa={aba} selecionar={selecionarAba} abas={[
      { id: 'agendamento', nome: 'Agendamento', conteudo: <fieldset disabled={contexto.pode_agendar === false}>{agendamento}</fieldset> },
      { id: 'realizacao', nome: 'Realização', conteudo: realizacao },
    ]}/> : agendamento}
    {apuracao.bloqueado && aba !== 'realizacao' && <button type="button" className="text-sm underline" onClick={() => selecionarAba('realizacao')}>Confira a apuração do quórum em Realização</button>}
    <div className="flex flex-wrap items-end gap-2 border-t pt-4">
      <Salvar disabled={apuracao.bloqueado} pending={enviar.isPending} error={enviar.error} success={enviar.isSuccess} label={gerarEdital ? "Agendar e abrir edital" : "Salvar reunião"} />
      {fechar && <Button variant="outline" type="button" onClick={fechar}>Fechar formulário</Button>}
    </div>
  </form>
}
