import { useConfirmacao } from '../../components/shared/use-confirmacao'
import { ListasComparecentes } from './ListasComparecentes'
import { DataHoraIgreja } from './DataHoraIgreja'
import { ConferirDecisao, useConferenciaDecisao } from './ConferenciaDecisao'
import { distinguirHomonimos, origensDoDocumento } from './procedenciaCampos'
import { usePreviaDinamica } from './AtualizarFontes'
import { AlternarConteudo } from '../../components/shared/Workspace'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { ApiRequestError } from '../../api/client'
import { minhaAssembleia, type Presente, type SessaoAssembleia } from '../../api/minha-assembleia'
import { Button } from '../../components/ui/button'
import { Campo, Area, Check, Escolha } from './formulario'
import { PresencaNoEditor } from './editor/PresencaNoEditor'
import { EditorPagina, type InsercaoResolucao } from './editor/EditorPagina'
import { AssinaturasClassicas, Compositor, LeituraEstrutura, textoComCampos } from './Compositor'
import { DialogoItensCampo, permiteEditarItens, type EdicaoItensCampo } from './DialogoItensCampo'
import { PainelCamposDocumento } from './PainelCamposDocumento'
import { EditarResolucoes } from './ResolucoesDocumento'
import { dadosLeitura } from './editor/dadosLeitura'
import { alterarResolucoesNaLateral, incluirResolucaoNoTexto, resolucoesAtivas } from './resolucoesNoTexto'
import { preencherPagina } from '../../api/pagina'
import { deliberacoesNaPagina, preencherDeliberacoes, textosDeliberacoes } from './deliberacoes'

export default function MinhaAssembleia() {
  const [params, setParams] = useSearchParams()
  const id = params.get('acesso') ?? ''
  const [token, guardar] = useState(() => window.location.hash.slice(1))
  useEffect(() => {
    if (window.location.hash)
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
  }, [])
  const ativar = useMutation({
    mutationFn: () => minhaAssembleia.ativar(token),
    onSuccess: (r) => {
      guardar('')
      setParams({ acesso: r.id }, { replace: true })
    },
  })
  const ficha = useQuery({
    queryKey: ['minha-assembleia', id],
    queryFn: () => minhaAssembleia.ficha(id),
    enabled: !!id && !token,
    retry: false,
    gcTime: 0,
    refetchInterval: 30000,
  })
  const negacao = ficha.error instanceof ApiRequestError && [401, 403, 404].includes(ficha.error.statusCode)
  const [acessoNegado, negarAcesso] = useState('')
  useEffect(() => {
    if (negacao) negarAcesso(id)
    else if (ficha.isSuccess) negarAcesso('')
  }, [id, negacao, ficha.isSuccess])
  const acessoPerdido = negacao || (!!id && acessoNegado === id && !ficha.isSuccess)
  return (
    <main className="min-h-screen bg-background">
      <header className="bg-primary px-5 py-4 text-primary-foreground">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <span className="font-semibold">ProVisão · Secretaria</span>
          {id && ficha.data && !ficha.isError && (
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                await minhaAssembleia.gravar(id, 'sair', {})
                setParams({}, { replace: true })
              }}
            >
              Sair da assembleia
            </Button>
          )}
        </div>
      </header>
      <section className="mx-auto max-w-7xl space-y-5 p-4 md:p-6">
        <h1 className="text-2xl font-semibold">Minha assembleia</h1>
        {token ? (
          <div className="surface max-w-xl space-y-3">
            <p>Aceite o convite para atuar como secretário desta sessão.</p>
            <Button disabled={ativar.isPending} onClick={() => ativar.mutate()}>
              Aceitar convite
            </Button>
            {ativar.isError && <p role="alert">{ativar.error.message}</p>}
            {ativar.error instanceof ApiRequestError && ativar.error.statusCode === 401 && (
              <a className="block underline" href="/login" target="_blank" rel="noopener noreferrer">
                Entrar na conta vinculada em outra aba
              </a>
            )}
          </div>
        ) : !id ? (
          <p>Abra o link do convite individual enviado ao seu e-mail.</p>
        ) : ficha.isError && !ficha.data ? (
          <div role="alert">
            <p>{ficha.error.message}</p>
            <Button variant="outline" onClick={() => void ficha.refetch()}>
              Consultar novamente
            </Button>
          </div>
        ) : !ficha.data ? (
          <p role="status">Abrindo a ata da assembleia…</p>
        ) : (
          <>{ficha.isError && !acessoPerdido && <p role="alert">Falha ao atualizar a sessão. A última prévia e as alterações em edição estão disponíveis.</p>}<Trabalho
            key={id}
            inicial={ficha.data}
            acessoPerdido={acessoPerdido}
            consultar={async () => {
              const r = await ficha.refetch()
              if (!r.data || r.isError) throw r.error
              return r.data
            }}
          /></>
        )}
      </section>
    </main>
  )
}

function Trabalho({
  inicial,
  acessoPerdido,
  consultar,
}: {
  inicial: SessaoAssembleia
  acessoPerdido: boolean
  consultar: () => Promise<SessaoAssembleia>
}) {
  const [previaNegada, negarPrevia] = useState(false)
  const bloqueado = acessoPerdido || previaNegada
  const [salva, atualizar] = useState(inicial)
  const s = inicial.revisao === salva.revisao && inicial.revisao_reuniao === salva.revisao_reuniao ? inicial : salva
  const [aba, ir] = useState<'presencas' | 'ata' | 'decisao'>(inicial.encaminhada ? 'decisao' : 'presencas')
  const [pendente, marcar] = useState(false)
  const [mensagem, avisar] = useState('')
  const [salvando, ocupado] = useState(false)
  const [geracao, renovar] = useState(0)
  const [listaInicial, abrirLista] = useState<string>()
  const { confirmar, dialogo } = useConfirmacao()
  const navegar = async (destino: typeof aba, lista?: string) => {
    if (destino === aba) return
    if (!pendente || await confirmar('Descartar as alterações que ainda não foram salvas?')) {
      abrirLista(lista)
      ir(destino)
      marcar(false)
      avisar('')
    }
  }
  useEffect(() => {
    if (!pendente) return
    const proteger = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', proteger)
    return () => window.removeEventListener('beforeunload', proteger)
  }, [pendente])
  const salvar = async (acao: string, dados: object, aoFalhar?: (erro: unknown) => void) => {
    if (salvando) return
    ocupado(true)
    avisar('')
    try {
      await minhaAssembleia.gravar(s.acesso, acao, {
        ...dados,
        revisao: s.revisao,
        revisao_reuniao: s.revisao_reuniao,
      })
      atualizar(await consultar())
      renovar((n) => n + 1)
      marcar(false)
      abrirLista(undefined)
      avisar('Registro salvo.')
      if (acao === 'leitura') ir('ata')
    } catch (e) {
      aoFalhar?.(e)
      avisar(e instanceof Error ? e.message : 'Falha ao registrar.')
      await consultar().catch(() => undefined)
    } finally {
      ocupado(false)
    }
  }
  const redator = <Redator abrirPresencas={id => navegar('presencas', id)} acessoPerdido={acessoPerdido} negarPrevia={negarPrevia} s={s} salvar={salvar} mudou={() => marcar(true)} />
  return (
    <>
      {dialogo}
      {!bloqueado && <>
        <div>
          <h2 className="text-xl font-medium">{s.titulo}</h2>
          <p className="text-sm text-muted-foreground">
            {s.data.split('-').reverse().join('/')} · {s.local || (s.local_previsto ? 'Local previsto: ' + s.local_previsto : 'Local a confirmar')} · Presidência de {s.presidente}
          </p>
        </div>
        <AlternarConteudo titulo="Atividades da assembleia" variante="contexto" ativa={aba} selecionar={navegar}
          opcoes={[
            { id: 'presencas', nome: 'Presenças e arrolados', disabled: salvando },
            { id: 'ata', nome: s.encaminhada ? 'Ler ata' : 'Editar ata', disabled: salvando },
            { id: 'decisao', nome: 'Aprovação e assinaturas', disabled: salvando },
          ] as const} />
        {mensagem && <p role="status">{mensagem}</p>}
        {inicial.revisao !== s.revisao || inicial.revisao_reuniao !== s.revisao_reuniao ? (
          <p role="alert">
            Há uma revisão mais recente.{' '}
            <Button
              variant="outline"
              onClick={async () => {
                if (!pendente || await confirmar('Descartar as alterações locais para consultar a revisão mais recente?')) {
                  atualizar(inicial)
                  renovar((n) => n + 1)
                  marcar(false)
                }
              }}
            >
              Carregar revisão
            </Button>
          </p>
        ) : null}
      </>}
      {acessoPerdido && <p role="alert">Acesso à sessão indisponível. <Button onClick={() => void consultar().catch(() => undefined)}>Consultar novamente</Button></p>}
      <fieldset key={geracao} disabled={salvando} className="min-w-0">
        {aba === 'presencas' ? (
          !bloqueado && <Presencas listaInicial={listaInicial} s={s} salvar={salvar} mudou={() => marcar(true)} />
        ) : aba === 'ata' ? (
          !s.encaminhada && !acessoPerdido
            ? <PresencaNoEditor id={s.acesso} assembleia>{redator}</PresencaNoEditor>
            : redator
        ) : (
          !bloqueado && <Decisao s={s} salvar={salvar} ler={() => navegar('ata')} />
        )}
      </fieldset>
    </>
  )
}

type Props = { s: SessaoAssembleia; salvar: (acao: string, dados: object, aoFalhar?: (erro: unknown) => void) => Promise<void>; mudou: () => void }
function Presencas({ s, salvar, mudou, listaInicial }: Props & { listaInicial?: string }) {
  const [pessoas, definir] = useState(s.pessoas)
  const [classificacao, classificar] = useState(s.classificacao_presentes ?? {})
  const presentes = pessoas.filter(p => p.presente)
  const idsPresentes = new Set(presentes.map(p => p.id))
  const listas = Object.fromEntries(Object.entries(classificacao).map(([id, ids]) => [id, ids.filter(p => idsPresentes.has(p))]))
  const [busca, buscar] = useState('')
  const [q, quorum] = useState({
    universo: s.universo,
    minimo: s.minimo,
    competencia: s.competencia,
    fundamento: s.fundamento,
  })
  const term = busca.trim()
  const opcoes = useQuery({
    queryKey: ['rol-da-sessao', s.acesso, term],
    queryFn: () => minhaAssembleia.pessoas(s.acesso, term),
    enabled: term.length >= 2,
    gcTime: 0,
    retry: false,
  })
  const alterar = (p: Presente, patch: Partial<Presente>) => {
    mudou()
    definir((t) => t.map((x) => (x.id === p.id ? { ...p, ...patch } : x)))
  }
  return (
    <form
      className="surface space-y-4"
      onChange={mudou}
      onSubmit={(e) => {
        e.preventDefault()
        const alteradas = Object.fromEntries(Object.entries(listas).filter(([id, ids]) => JSON.stringify(ids) !== JSON.stringify(s.classificacao_presentes?.[id] ?? [])))
        void salvar('presencas', {
          ...q, ...(Object.keys(alteradas).length > 0 && { listas: alteradas }),
          pessoas: pessoas.map((p) => ({
            id: p.id,
            presente: p.presente,
            arrolado: p.arrolado,
            pode_propor: p.pode_propor,
          })),
        })
      }}
    >
      <fieldset disabled={s.encerrada || s.encaminhada} className="space-y-4">
        <legend className="font-semibold">Participantes da sessão</legend>
        <Campo label="Buscar participante desta sessão" value={busca} onChange={buscar} required={false} />
        {opcoes.isError && <p role="alert">{opcoes.error.message}</p>}
        {term.length >= 2 && opcoes.data && (
          <ul>
            {opcoes.data
              .filter((p) => !pessoas.some((x) => x.id === p.id))
              .map((p) => (
                <li key={p.id}>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      mudou()
                      definir((t) => [...t, { ...p, presente: true, arrolado: true, pode_propor: false }])
                      buscar('')
                    }}
                  >
                    Adicionar {p.nome}
                  </Button>
                </li>
              ))}
          </ul>
        )}
        <ul className="divide-y">
          {pessoas.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-4 py-2">
              <span className="min-w-48 flex-1">{p.nome}
                {s.votacao?.base === 'VOTANTES_CONFIRMADOS' && <small className="block text-muted-foreground">{p.direito_voto ? 'Voto confirmado' : 'Sem voto confirmado'}</small>}</span>
              <Check
                label="Presente"
                checked={p.presente}
                disabled={s.titulares.includes(p.id)}
                onChange={(v) => alterar(p, { presente: v, ...(!v && { pode_propor: false }) })}
              />
              <Check
                label="Arrolado na ata"
                checked={p.arrolado}
                disabled={s.titulares.includes(p.id)}
                onChange={(v) => alterar(p, { arrolado: v })}
              />
              <Check
                label="Pode propor"
                checked={p.pode_propor}
                disabled={!p.presente}
                onChange={(v) => alterar(p, { pode_propor: v })}
              />
            </li>
          ))}
        </ul>
        <section aria-label="Comparecimento e quórum" className="space-y-3">
          <h3 className="font-semibold">Comparecimento e quórum</h3>
          <div aria-live="polite" className="text-sm">
            <p>Presentes na sessão · {presentes.length}</p>
            {s.votacao?.base === 'VOTANTES_CONFIRMADOS' && <p>Presentes com voto confirmado · {presentes.filter(p => p.direito_voto).length}</p>}
          </div>
          {!!s.listas_comparecentes?.length && <ListasComparecentes somenteNomeadas listaInicial={s.encerrada || s.encaminhada ? undefined : listaInicial}
            listas={s.listas_comparecentes} valor={{ automatico: false, listas }} pessoas={presentes} carregando={false}
            alterar={registro => { mudou(); classificar(registro.listas) }}/>}
          <div className="grid gap-3 md:grid-cols-2">
            <Campo label="Universo para quórum" type="number" value={q.universo}
              onChange={v => quorum({ ...q, universo: Number(v) })}/>
            {s.regra_quorum ? <p>Quórum mínimo registrado · {s.minimo || 'A apurar'}<small className="block">
              Regra da convocação · {s.regra_quorum}</small></p> :
              <Campo label="Quórum mínimo" type="number" value={q.minimo} onChange={v => quorum({ ...q, minimo: Number(v) })}/>}
            {s.regra_quorum ? <>
              <p>Competência da assembleia · {s.competencia}</p>
              <p>Fundamento do quórum · {s.fundamento}</p>
            </> : <>
              <Campo label="Competência da assembleia" required={false} value={q.competencia}
                onChange={competencia => quorum({ ...q, competencia })}/>
              <Campo label="Fundamento do quórum" required={false} value={q.fundamento}
                onChange={fundamento => quorum({ ...q, fundamento })}/>
            </>}
          </div>
          <p className="text-sm">Mesa da sessão · Presidência: {s.presidente} · Secretaria: {s.secretario}</p>
        </section>

        {!s.encerrada && !s.encaminhada && <Button>Salvar presenças e arrolados</Button>}
      </fieldset>
    </form>
  )
}

function Redator({ s, salvar, mudou, acessoPerdido, negarPrevia, abrirPresencas }: Props & { abrirPresencas: (lista?: string) => void; acessoPerdido: boolean; negarPrevia: (valor: boolean) => void }) {
  const inserirResolucao = useRef<InsercaoResolucao>(null)
  const pessoasResolucoes = s.pessoas.filter(p => p.arrolado).map(p => ({ ...p, podePropor: p.presente && p.pode_propor }))
  const [{ pagina, registros }, atualizarDocumento] = useState({ pagina: s.composicao, registros: s.resolucoes })
  const [estrutura, estruturar] = useState(s.estrutura), [teor, redigir] = useState(s.teor)
  const rs = useMemo(() => resolucoesAtivas(registros, pagina), [registros, pagina])
  const semReferencia = rs.filter(r => !r.referencia_texto_id)
  const [valores, preencher] = useState(s.valores ?? {}),
    [campos, definirCampos] = useState(s.campos)
  const [edicaoItens, abrirItens] = useState<EdicaoItensCampo | null>(null)
  const [previa, visualizar] = useState(s.encaminhada)
  const leitura = s.encaminhada || previa
  const imagemUrl = (id: string) => minhaAssembleia.arquivo(s.acesso, id) + '&visualizacao=imagem'
  const nomes = new Map(s.pessoas.map((p) => [p.id, p.nome]))
  const idsListas = useMemo(() => new Set(s.listas_comparecentes?.map(l => l.id)), [s.listas_comparecentes])
  const codigosEditaveis = useMemo(() => Object.keys(s.descritores).filter(id =>
    s.descritores[id].fonte === 'codigo' && s.descritores[id].acao === 'preencher'), [s.descritores])
  const edicao = useMemo(() => ({
    revisao: s.revisao, revisao_reuniao: s.revisao_reuniao, composicao: pagina, estrutura, teor, resolucoes: rs,
    campos: Object.fromEntries(codigosEditaveis.filter(k => campos[k] !== undefined).map(k => [k, campos[k]])),
    manuais: Object.fromEntries(Object.entries(valores).filter(([id, v]) => !idsListas.has(id) && v.origem.tipo === 'manual')),
  }), [s.revisao, s.revisao_reuniao, codigosEditaveis, pagina, estrutura, teor, rs, campos, valores, idsListas])
  const fontes = usePreviaDinamica('minha-assembleia', JSON.stringify([s.acesso, s.versao, s.revisao, s.revisao_reuniao]),
    edicao, !s.encaminhada, entrada => minhaAssembleia.previa(s.acesso, entrada))
  const arrolados = fontes.previa?.arrolados ?? s.arrolados_documentais
  useLayoutEffect(() => {
    negarPrevia(fontes.negado)
    return () => negarPrevia(false)
  }, [fontes.negado, negarPrevia])
  if (acessoPerdido) return null
  if (fontes.negado) return <p role="alert">Acesso à prévia indisponível. <Button onClick={fontes.conferir}>Consultar novamente</Button></p>
  const descritores = fontes.previa?.descritores ?? s.descritores
  const procedencias = distinguirHomonimos(origensDoDocumento(descritores), s.definicoes)
  const dinamicos = { ...s.valores, ...fontes.previa?.valores, ...edicao.manuais }
  if (!s.encaminhada) preencherDeliberacoes(dinamicos, s.definicoes, rs)
  const nomeDocumental = (id: string) => arrolados?.[id]?.nome ?? nomes.get(id) ?? ''
  const leituraDocumental = leitura ? dadosLeitura(s.signatarios, rs, nomeDocumental,
    id => arrolados?.[id]?.cargos ?? s.signatarios.find(p => p.pessoa_id === id)?.cargos ?? [], undefined, campos) : undefined
  function localizarCampo(id: string, devolverFoco: () => void) {
    if (!leitura && permiteEditarItens(descritores[id])) {
      abrirItens({ id, valor: dinamicos[id], descritor: descritores[id], devolverFoco })
      return
    }
    if (idsListas.has(id) || s.definicoes?.[id]?.origem === 'presentes') {
      abrirPresencas(idsListas.has(id) ? id : undefined)
      return
    }
    const campo = document.getElementById('valor-' + id)
    const grupo = campo?.closest('details')
    if (grupo) grupo.open = true
    ;(campo?.querySelector<HTMLElement>('button, select, input:not([readonly])') ?? campo)?.focus()
  }
  const faltasCampos = !leitura && fontes.conferida ? fontes.previa?.pendencias?.filter(p => p.motivo === 'obrigatorio_vazio') ?? [] : []
  return (
    <div className="space-y-4">
      {fontes.erro && <p role="alert">Falha ao atualizar a prévia. A edição foi preservada.</p>}
      <div className="flex flex-wrap gap-2">
        {!s.encaminhada && (
          <>
            <Button variant="outline" onClick={() => {
              if (!previa) fontes.conferir()
              visualizar(!previa)
            }}>
              {previa ? 'Voltar à edição' : 'Prévia da ata'}
            </Button>
            <Button
              onClick={() =>
                void salvar('salvar', edicao)
              }
            >
              Salvar ata
            </Button>
          </>
        )}
      </div>
      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 overflow-auto">
          {pagina ? (
            <EditorPagina aoSalvar={() => { if (!s.encaminhada) void salvar('salvar', edicao) }}
              dadosLeitura={leituraDocumental}
              margensConcilio={s.margens_concilio}
              valor={leitura ? preencherPagina(pagina, campos, s.tipos_campos) : pagina}
              alterar={
                leitura
                  ? undefined
                  : (v, nova) => {
                      mudou()
                      atualizarDocumento(a => ({ pagina: v, registros: nova ? incluirResolucaoNoTexto(a.registros, nova) : a.registros }))
                    }
              }
              resolucoes={!leitura && s.politica !== 'NAO_PERMITE' ? { registros, pauta: s.pauta, pessoas: pessoasResolucoes, inserir: inserirResolucao, editar: r => {
                mudou()
                atualizarDocumento(a => ({ ...a, registros: a.registros.map(item => item.referencia_texto_id === r.referencia_texto_id ? r : item) }))
              } } : undefined}
              editarValor={leitura ? undefined : localizarCampo}
              valores={dinamicos}
              procedencias={procedencias}
              definicoes={s.definicoes}
              mostrarEstadoLocal={false}
              imagemUrl={imagemUrl}
            />
          ) : (
            <div className="surface space-y-3">
              {leitura ? (
                <p className="whitespace-pre-wrap">{textoComCampos(teor, campos, s.tipos_campos)}</p>
              ) : (
                <Area
                  label="Texto da ata"
                  value={teor}
                  onChange={(v) => {
                    mudou()
                    redigir(v)
                  }}
                />
              )}
              {estrutura &&
                (leitura ? (
                  <LeituraEstrutura
                    tipos={s.tipos_campos}
                    imagemUrl={imagemUrl}
                    valor={estrutura}
                    signatarios={leituraDocumental?.signatarios}
                    campos={campos}
                  />
                ) : (
                  <Compositor
                    valor={estrutura}
                    alterar={(v) => {
                      mudou()
                      estruturar(v)
                    }}
                    anexos={s.anexos}
                  />
                ))}
              {leitura && !!leituraDocumental?.signatarios.length && !Object.values(estrutura ?? {}).flat().some(b => b.tipo === 'ASSINATURAS') &&
                <AssinaturasClassicas signatarios={leituraDocumental.signatarios}/>}
            </div>
          )}
        </div>
        <aside className="surface space-y-3">
          {leitura &&
            pagina?.versao_formato !== 2 &&
            !deliberacoesNaPagina(pagina, dinamicos) &&
            semReferencia.length > 0 && (
              <section>
                <h3 className="font-semibold">Deliberações</h3>
                <ol className="list-decimal pl-5">
                  {textosDeliberacoes(semReferencia).map((texto, i) => (
                    <li key={i}>{texto}</li>
                  ))}
                </ol>
              </section>
            )}
          {!leitura && (
            <>
              <details open>
                <summary>Deliberações da reunião</summary>
                <EditarResolucoes
                  valor={rs}
                  pauta={s.pauta}
                  pessoas={pessoasResolucoes}
                  inserirNoCorpo={pagina && !deliberacoesNaPagina(pagina, dinamicos) ? r => inserirResolucao.current?.(r) : undefined}
                  permitido={s.politica !== 'NAO_PERMITE'}
                  obrigatorio={s.politica === 'OBRIGATORIO'}
                  alterar={(v) => {
                    mudou()
                    atualizarDocumento(a => alterarResolucoesNaLateral(a.registros, a.pagina, v))
                  }}
                />
              </details>
              {faltasCampos.map(p => <p key={p.campo_id} role="status">{p.mensagem}{' '}
                {s.definicoes?.[p.campo_id] &&
                  <button className="underline" type="button" onClick={e => { const botao = e.currentTarget; localizarCampo(p.campo_id, () => (botao.isConnected ? botao : document.getElementById('valor-' + p.campo_id))?.focus()) }}>Conferir</button>}
              </p>)}
            </>
          )}
          <PainelCamposDocumento editarItens={leitura ? undefined : localizarCampo} campos={Object.entries(s.definicoes ?? {}).flatMap(([id, campo]) => {
            const d = descritores[id]
            if (!d || d.redacao && !d.no_texto && !d.obrigatorio) return []
            return [{ id, campo, valor: dinamicos[id], indicacao: procedencias[id], acao: d.acao, editaItensEmDialogo: permiteEditarItens(d), operacoesLista: d.operacoes_lista, obrigatorio: d.obrigatorio, exigencia: d.exigencia,
              pendente: fontes.conferida && !leitura ? faltasCampos.some(p => p.campo_id === id) : undefined }]
          })} codigos={Object.entries(descritores).filter(([, d]) => d.fonte === 'codigo').map(([codigo, d]) => ({
            codigo, tipo: s.tipos_campos?.[codigo], valor: campos[codigo] ?? '', automatico: d.procedencia === 'sistema',
            editavel: d.acao === 'preencher', obrigatorio: d.obrigatorio,
          }))} pessoas={() => s.pessoas.filter(p => p.presente)}
            alterar={leitura ? undefined : (id, valor) => { mudou(); preencher(atual => ({ ...atual, [id]: valor })) }}
            alterarCodigo={leitura ? undefined : (id, valor) => { mudou(); definirCampos(atual => ({ ...atual, [id]: valor })) }}/>
          {edicaoItens && !leitura && s.definicoes?.[edicaoItens.id] &&
            <DialogoItensCampo campo={s.definicoes[edicaoItens.id]} edicao={edicaoItens} atual={descritores[edicaoItens.id]}
              procedencia={procedencias[edicaoItens.id]?.detalhe} indisponivel={!!fontes.erro}
              aplicar={valor => { mudou(); preencher(valores => ({ ...valores, [edicaoItens.id]: valor })) }}
              fechar={() => abrirItens(null)}/>}
          <p>Redação · {s.secretario}</p>
          {s.anexos.map((a) => (
            <a
              key={a.arquivo_id}
              className="block underline"
              href={minhaAssembleia.arquivo(s.acesso, a.arquivo_id)}
              download
            >
              {a.nome}
            </a>
          ))}
        </aside>
      </div>
    </div>
  )
}

function Decisao({ s, salvar, ler }: Omit<Props, 'mudou'> & { ler: () => void }) {
  const [local, definirLocal] = useState(s.local)
  const [presentes, definirPresentes] = useState('')
  const [agora, usarAgora] = useState(true)
  const [fim, definir] = useState(''),
    [resultado, escolher] = useState('APROVADA'),
    [evidencia, registrar] = useState('')
  const conferencia = useConferenciaDecisao(['minha-assembleia', s.acesso, 'conferencia', s.revisao, s.revisao_reuniao],
    s.encaminhada && !s.decisao, () => minhaAssembleia.conferencia(s.acesso, s.revisao, s.revisao_reuniao))
  return (
    <section className="surface max-w-2xl space-y-4">
      <h2 className="font-semibold">Leitura e decisão coletiva</h2>
      {!s.encaminhada ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            void salvar('leitura', { local,presentes:Number(presentes),fim: s.fim ?? (agora ? new Date().toISOString() : fim) })
          }}
        >
          <p>
            Ao preparar a leitura, o sistema registra o encerramento e fixa o texto que a assembleia vai deliberar.
          </p>
          <Campo label="Local efetivo da assembleia" value={local} onChange={definirLocal}/>
          <Campo label="Total de presentes na lista de presença" type="number" value={presentes} onChange={definirPresentes}/>
          {!s.fim && (
            <>
              <Check label="Usar o horário atual como encerramento" checked={agora} onChange={usarAgora} />
              {!agora && (
                <DataHoraIgreja label="Encerramento da reunião" required
                  valor={fim} fuso={s.fuso_iana} alterar={iso => definir(iso ?? '')}/>
              )}
            </>
          )}
          <Button>Preparar ata para leitura</Button>
        </form>
      ) : s.decisao ? (
        <>
          <p>Decisão registrada · {s.decisao}</p>
          <p>
            {s.decisao === 'APROVADA'
              ? 'A autoridade competente faz a aprovação técnica. Em seguida, cada signatário recebe o convite para assinar a matriz aprovada.'
              : 'A presidência pode autorizar nova revisão da redação.'}
          </p>
        </>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (conferencia.aceita) void salvar('decidir', { resultado, evidencia, conferencia: conferencia.aceita }, conferencia.conferirErro)
          }}
        >
          <Button type="button" variant="outline" onClick={ler}>
            Ler versão encaminhada
          </Button>
          <Escolha label="Decisão da assembleia" value={resultado} onChange={escolher}>
            <option value="APROVADA">Aprovada</option>
            <option value="REJEITADA">Rejeitada</option>
            <option value="ADIADA">Adiada</option>
          </Escolha>
          <Area label="Registro da leitura e da decisão" value={evidencia} onChange={registrar} />
          <ConferirDecisao dados={conferencia}/>
          <Button disabled={!conferencia.aceita}>Registrar decisão coletiva</Button>
        </form>
      )}
    </section>
  )
}
