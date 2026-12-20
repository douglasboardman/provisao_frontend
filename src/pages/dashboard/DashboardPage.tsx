import { AvisosTransicao } from './AvisosTransicao'
import { useRecurso } from '../../lib/recursos'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { dashboardApi, modelosDashboard, type Dashboard } from '../../api/dashboard'
import { ErrorState } from '../../components/shared/ErrorState'
import { CabecalhoArea } from '../../components/shared/Workspace'
import { useNavegacao } from '../../hooks/use-navegacao'
import { ICONES } from '../../lib/icones'
import { useAuthStore } from '../../stores/auth'
import { PaineisEclesiasticos } from './PaineisEclesiasticos'
import { PaineisFinanceiros, TotaisMesCorrente } from './PaineisFinanceiros'

function Conteudo({ dados: resposta, comum }: { dados: Dashboard; comum: boolean }) {
  const governanca = useRecurso('governanca'), orgaos = useRecurso('orgaos'), secretaria = useRecurso('secretaria')
  const dados = { ...resposta, oficiais: governanca ? resposta.oficiais : null,
    documentos: secretaria ? resposta.documentos : null,
    diaconia: governanca && orgaos ? resposta.diaconia : null,
    orgaos: governanca && orgaos ? resposta.orgaos : null, reunioes: governanca && orgaos && secretaria ? resposta.reunioes : null }
  const eclesiastico = dados.modelo === 'pastoral' || dados.modelo === 'institucional' || dados.modelo === 'diaconal'
  const semPaineis = eclesiastico
    ? !dados.membresia && !dados.oficiais && !dados.orgaos && !dados.reunioes && !dados.documentos && !dados.fluxo && !dados.diaconia && !dados.evolucao_financeira
    : !dados.fluxo && !dados.recentes && !dados.evolucao_financeira
  const indicadores = [
    { nome: 'Pessoas', icone: ICONES.pessoas, cor: 'bg-purple', valor: dados.indicadores.pessoas },
    ...(dados.modelo === 'institucional' ? [
      { nome: 'Membros', icone: ICONES.rolMembros, cor: 'bg-info', valor: dados.indicadores.membros },
      { nome: 'Órgãos internos', icone: ICONES.orgaos, cor: 'bg-warning', valor: dados.orgaos ? dados.indicadores.orgaos : null },
      { nome: 'Oficiais', icone: ICONES.oficiais, cor: 'bg-purple-light', valor: dados.oficiais ? dados.indicadores.oficiais : null },
    ] : [
      { nome: 'Ações', icone: ICONES.acoes, cor: 'bg-info', valor: dados.indicadores.acoes },
      { nome: 'Contas', icone: ICONES.contas, cor: 'bg-warning', valor: dados.indicadores.contas },
      { nome: 'Lançamentos', icone: ICONES.lancamentos, cor: 'bg-purple-light', valor: dados.indicadores.lancamentos },
    ]),
  ]
  return <>
    <div className="metric-grid">
      {indicadores.map(({ nome, icone: Icon, cor, valor }) =>
        <div key={nome} className="indicador surface flex min-w-0 flex-col gap-3 sm:flex-row-reverse sm:items-center sm:justify-between">
          <span className={'grid size-11 shrink-0 place-items-center rounded-full text-white ' + cor}><Icon size={22} aria-hidden="true"/></span>
          <div className="min-w-0"><p className="text-sm text-muted-foreground">{nome}</p>
            {valor === null ? <p className="text-xs text-muted-foreground">Sem acesso</p> : <p className="font-heading text-2xl font-semibold tabular-nums">{valor}</p>}
          </div>
        </div>)}
    </div>
    {dados.mes_corrente && <TotaisMesCorrente mes={dados.mes_corrente}/>}
    {eclesiastico ? <PaineisEclesiasticos dados={dados}/> : <PaineisFinanceiros dados={dados}/>}
    {semPaineis && <div className="surface space-y-2 text-sm">
      <p>Os demais painéis deste modelo dependem das permissões de consulta da conta.</p>
      {comum && <Link className="font-medium text-purple underline" to="/minha-atuacao">Consultar minha atuação</Link>}
    </div>}
  </>
}

export function DashboardPage() {
  const user = useAuthStore(s => s.user)
  const nav = useNavegacao()
  const q = useQuery({
    queryKey: ['dashboard', user?.igreja_id, user?.sub, nav.data?.dashboard, nav.data?.permissoes],
    queryFn: dashboardApi.consultar, enabled: !!user && nav.isSuccess, gcTime: 0, refetchInterval: 30_000, retry: false,
  })
  const dados = nav.isSuccess && q.isSuccess ? q.data : undefined
  const modelo = dados?.modelo ?? nav.data?.dashboard ?? 'padrao'
  const titulo = modelo === 'diaconal' ? 'Dashboard da Diaconia'
    : modelo === 'padrao' ? 'Dashboard' : 'Dashboard ' + modelosDashboard[modelo].toLocaleLowerCase('pt-BR')
  return <div className="workspace">
    <CabecalhoArea area="dashboard" title={titulo}
      description={'Bem-vindo, ' + (user?.username ?? 'Usuário')} />
    {nav.isSuccess && <AvisosTransicao avisos={nav.data.transicoes ?? []} />}
    {nav.isError ? <ErrorState error={nav.error} onRetry={() => void nav.refetch()}/> :
      q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()}/> :
      dados ? <Conteudo dados={dados} comum={user?.perfil === 'COMUM'}/> : <p role="status">Carregando dashboard…</p>}
  </div>
}
