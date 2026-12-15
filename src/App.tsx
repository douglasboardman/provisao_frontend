import { MinhaContaComum } from './pages/configuracoes/AtuacaoConta'
import { lazy, Suspense } from 'react'
import { useNavegacao } from './hooks/use-navegacao'
import { useRecurso } from './lib/recursos'
import { ConviteAssinaturaPage, VerificacaoAssinaturaPage } from './pages/assinaturas/PortalAssinaturas'
import { Routes, Route, Navigate, useLocation } from "react-router"
import { AppLayout } from "./components/layout/AppLayout"
import { AuthLayout } from "./components/layout/AuthLayout"
import { ProtectedRoute } from "./components/shared/ProtectedRoute"
import { LoginPage } from "./pages/login/LoginPage"
import { ForgotPasswordPage } from "./pages/forgot-password/ForgotPasswordPage"
import { SetPasswordPage } from "./pages/set-password/SetPasswordPage"
import { ConfirmAccessPage } from "./pages/confirm-access/ConfirmAccessPage"
import { RegisterPage } from "./pages/register/RegisterPage"
import { SobrePage } from "./pages/sobre/SobrePage"
import { DashboardPage } from "./pages/dashboard/DashboardPage"
import { useAuthStore } from "./stores/auth"
import { Perfil } from "./types/enums"
import { ContasPage } from "./pages/contas/ContasPage"
import { FichaPessoaPage } from "./pages/pessoas/FichaPessoaPage"
import { LancamentosPage } from "./pages/lancamentos/LancamentosPage"
import { TipoReceitaPage } from "./pages/tipo-receita/TipoReceitaPage"
import { TipoDespesaPage } from "./pages/tipo-despesa/TipoDespesaPage"
import { AREAS_INTERFACE } from './lib/icones'
import { areasCadastro } from './lib/cadastros'
import { HubCadastros } from './pages/cadastros/HubCadastros'
import { PaginaCadastro } from './pages/cadastros/PaginaCadastro'
import { BalancoMensalPage } from "./pages/balanco-mensal/BalancoMensalPage"
import { AcoesPage } from "./pages/acoes/AcoesPage"
import { UsuariosPage } from "./pages/configuracoes/UsuariosPage"
import { MfaPage } from "./pages/configuracoes/MfaPage"

const RelatoriosFinanceiros = lazy(() => import('./pages/relatorios-financeiros/RelatoriosFinanceiros'))
const MinhaAssembleia = lazy(() => import('./pages/secretaria/MinhaAssembleia'))
const PresidenciaAssembleia = lazy(() => import('./pages/secretaria/PresidenciaAssembleia'))
const EditorSecretariaPage = lazy(() => import('./pages/secretaria/editor/EditorSecretariaPage'))
const ConsultaDeliberacoes = lazy(() => import('./pages/secretaria/ConsultaDeliberacoes'))
const SecretariaPage = lazy(() => import('./pages/secretaria/SecretariaPage').then(m => ({ default: m.SecretariaPage })))
const PerfilPage = lazy(() => import('./pages/perfil/PerfilPage').then(m => ({ default: m.PerfilPage })))
const OficiaisPage = lazy(() => import('./pages/oficiais/OficiaisPage').then(m => ({ default: m.OficiaisPage })))
const OrgaosPage = lazy(() => import('./pages/orgaos/OrgaosPage').then(m => ({ default: m.OrgaosPage })))
const ConfiguracoesPage = lazy(() => import('./pages/configuracoes/ConfiguracoesPage').then(m => ({ default: m.ConfiguracoesPage })))
const PerfisAtuacaoPage = lazy(() => import('./pages/configuracoes/PerfisAtuacaoPage').then(m => ({ default: m.PerfisAtuacaoPage })))
const AreaMembresia = lazy(() => import('./pages/membresia/AreaMembresia').then(m => ({ default: m.AreaMembresia })))
const AreaPessoas = lazy(() => import('./pages/pessoas/AreaPessoas').then(m => ({ default: m.AreaPessoas })))

function AcessoModulo({ modulo, habilitado, children }: { modulo: string; habilitado: boolean; children: React.ReactNode }) {
  const navegacao = useNavegacao()
  if (navegacao.isPending) return <p role="status">Consultando acesso…</p>
  if (!habilitado || !navegacao.data?.permissoes[modulo]?.includes('view')) return <Navigate to="/dashboard" replace />
  return children
}
function OficiaisRoute() {
  const habilitado = useRecurso('governanca')
  return <AcessoModulo modulo="oficiais" habilitado={habilitado}><OficiaisPage /></AcessoModulo>
}
function OrgaosRoute() {
  const orgaos = useRecurso('orgaos'), governanca = useRecurso('governanca')
  return <AcessoModulo modulo="orgaos" habilitado={orgaos && governanca}><OrgaosPage /></AcessoModulo>
}
function SecretariaRoute({ editor = false }: { editor?: boolean }) {
  const habilitado = useRecurso('secretaria')
  return <AcessoModulo modulo="secretaria" habilitado={habilitado}>{editor
    ? <Suspense fallback={<p role="status">Carregando editor…</p>}><EditorSecretariaPage /></Suspense> : <SecretariaPage />}</AcessoModulo>
}

function ConsultaDeliberacoesRoute() {
  const habilitado = useRecurso('secretaria')
  return <AcessoModulo modulo="consulta-deliberacoes" habilitado={habilitado}><ConsultaDeliberacoes /></AcessoModulo>
}

function RedirecionarAcervo() {
  const local = useLocation()
  return <Navigate to={{ pathname: local.pathname.replace(/^\/secretaria(?=\/|$)/, '/acervo'), search: local.search, hash: local.hash }}
    state={local.state} replace />
}

function App() {
  const comum = useAuthStore(s => s.user?.perfil === Perfil.COMUM)
  return (
    <Routes>
      <Route path="/secretaria/*" element={<RedirecionarAcervo />} />
      <Route path="/minha-assembleia" element={<Suspense fallback={<p>Carregando assembleia…</p>}><MinhaAssembleia/></Suspense>}/>
      <Route path="/assinaturas/convite" element={<ConviteAssinaturaPage />} />
      <Route path="/assinaturas/verificar" element={<VerificacaoAssinaturaPage />} />
      <Route path="/login" element={<AuthLayout />}>
        <Route index element={<LoginPage />} />
      </Route>
      <Route path="/forgot-password" element={<AuthLayout />}>
        <Route index element={<ForgotPasswordPage />} />
      </Route>
      <Route path="/register" element={<AuthLayout />}>
        <Route index element={<RegisterPage />} />
      </Route>
      <Route path="/auth/confirm-access" element={<AuthLayout />}>
        <Route index element={<ConfirmAccessPage />} />
      </Route>
      <Route path="/auth/set-password" element={<AuthLayout />}>
        <Route index element={<SetPasswordPage />} />
      </Route>
      <Route path="/sobre" element={<AuthLayout />}>
        <Route index element={<SobrePage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/assembleia/:reuniao/presidencia" element={<Suspense fallback={<p>Carregando presidência…</p>}><PresidenciaAssembleia/></Suspense>}/>
        <Route path="/acervo/:contextoId/editor/:entidade/:id" element={<SecretariaRoute editor />} />
        <Route path="/" element={<AppLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="mfa-obrigatorio" element={<MfaPage />} />
          <Route path="perfil" element={<PerfilPage />} />
          <Route path="minha-atuacao" element={comum ? <MinhaContaComum /> : <Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />

          {/* Membresia */}
          <Route path="oficiais" element={<OficiaisRoute />} />
          <Route path="orgaos" element={<OrgaosRoute />} />
          <Route path="acervo/deliberacoes" element={<ConsultaDeliberacoesRoute />} />
          <Route path="acervo" element={<SecretariaRoute />} />
          <Route path="acervo/:contextoId/documentos/:documentoId" element={<SecretariaRoute />} />
          <Route path="pessoas/:pessoaId" element={<AcessoModulo modulo="pessoas" habilitado><FichaPessoaPage /></AcessoModulo>} />
          <Route path="pessoas" element={<AreaPessoas />} />
          <Route path="grupos-familiares" element={<Navigate to="/pessoas?aba=grupos-familiares" replace />} />
          <Route path="rol-membros/:rol?" element={<AreaMembresia />} />
          <Route path="gestao-membresia" element={<Navigate to="/rol-membros?aba=gestao" replace />} />

          {/* Financeiro */}
          <Route path="contas" element={<ContasPage />} />
          <Route path="lancamentos" element={<LancamentosPage key="lancamentos" />} />
          <Route path="transferencias" element={<LancamentosPage key="transferencias" somenteTransferencias />} />
          <Route path="receitas" element={<TipoReceitaPage />} />
          <Route path="despesas" element={<TipoDespesaPage />} />
          <Route path="relatorios-financeiros" element={<AcessoModulo modulo="balanco-mensal" habilitado><RelatoriosFinanceiros /></AcessoModulo>} />
          <Route path="balanco-mensal" element={<BalancoMensalPage />} />

          {/* Cadastros */}
          <Route path={AREAS_INTERFACE.cadastrosFinanceiro.caminho} element={<HubCadastros hub="cadastrosFinanceiro" />} />
          <Route path={AREAS_INTERFACE.cadastrosSecretaria.caminho} element={<HubCadastros hub="cadastrosSecretaria" />} />
          {areasCadastro.map(area => <Route key={area} path={AREAS_INTERFACE[area].caminho} element={<PaginaCadastro area={area} />} />)}
          <Route path="cat-receita" element={<Navigate to={AREAS_INTERFACE.receitas.caminho} replace />} />
          <Route path="cat-despesa" element={<Navigate to={AREAS_INTERFACE.despesas.caminho} replace />} />
          <Route path="tipo-receita" element={<TipoReceitaPage />} />
          <Route path="tipo-despesa" element={<TipoDespesaPage />} />

          {/* Administração */}
          <Route path="acoes" element={<AcoesPage />} />
          <Route path="solicitacoes-acesso" element={<Navigate to="/usuarios?aba=solicitacoes" replace />} />
          <Route path="autorizacoes-financeiras" element={<Navigate to="/configuracoes?aba=autorizacoes-financeiras" replace />} />
          <Route path="usuarios" element={<UsuariosPage />} />
          <Route path="perfis-atuacao" element={<PerfisAtuacaoPage />} />
          <Route path="configuracoes" element={<ConfiguracoesPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

export default App
