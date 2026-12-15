import { useNavegacao } from '../../hooks/use-navegacao'
import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuthStore } from '../../stores/auth'
import { CADASTROS, areasCadastro, abasAnteriores } from '../../lib/cadastros'
import { AREAS_INTERFACE } from '../../lib/icones'

const rotas: Record<string, string[]> = {
  '/orgaos': ['orgaos'], '/oficiais': ['oficiais'], '/acervo': ['secretaria'],
  '/pessoas': ['pessoas', 'grupos-familiares'], '/grupos-familiares': ['grupos-familiares'],
  '/rol-membros': ['eventos-membresia'], '/gestao-membresia': ['eventos-membresia'],
  '/contas': ['contas'], '/lancamentos': ['lancamentos'], '/transferencias': ['lancamentos'],
  '/receitas': ['receitas'], '/despesas': ['despesas'],
  '/tipo-receita': ['receitas'], '/tipo-despesa': ['despesas'],
  '/cat-receita': ['cat-receita'], '/cat-despesa': ['cat-despesa'], '/balanco-mensal': ['balanco-mensal'],
  '/relatorios-financeiros': ['balanco-mensal'],
  '/acoes': ['acoes'],
  '/cadastros': areasCadastro.flatMap(area => CADASTROS[area].modulos),
  '/usuarios': ['usuarios', 'solicitacoes-acesso'], '/solicitacoes-acesso': ['solicitacoes-acesso'],
  '/autorizacoes-financeiras': ['autorizacoes-financeiras'],
  '/perfis-atuacao': ['perfis-atuacao'],
  '/configuracoes': ['igreja', 'logs', 'autorizacoes-financeiras'],
}

function RotaDaContaComum({ pathname }: { pathname: string }) {
  const navegacao = useNavegacao()
  const caminho = '/' + (pathname.split('/').filter(Boolean)[0] ?? '')
  if (navegacao.isPending) return <p>Consultando acessos…</p>
  if (!rotas[caminho]?.some(modulo => navegacao.data?.permissoes[modulo]?.includes('view') ||
    modulo === 'pessoas' && navegacao.data?.permissoes.pessoas?.includes('create')))
    return <Navigate to="/dashboard" replace />
  return <Outlet />
}

export function ProtectedRoute() {
  const location = useLocation()
  const status = useAuthStore(s => s.status)
  const user = useAuthStore(s => s.user)
  const restore = useAuthStore(s => s.restore)
  useEffect(() => { void restore() }, [restore])
  if (status !== 'ready') return <p>Verificando sessão...</p>
  if (!user) return <Navigate to="/login" replace />
  if (user.mfa_enrollment_required && location.pathname !== '/mfa-obrigatorio') return <Navigate to="/mfa-obrigatorio" replace />
  if (location.pathname.replace(/\/$/, '') === AREAS_INTERFACE.configuracoes.caminho) {
    const cadastro = abasAnteriores.get(new URLSearchParams(location.search).get('aba') ?? '')
    if (cadastro) return <Navigate to={AREAS_INTERFACE[cadastro].caminho} replace />
  }
  if (user.perfil === 'COMUM' && !['/', '/dashboard', '/minha-atuacao', '/perfil', '/mfa-obrigatorio'].includes(location.pathname))
    return <RotaDaContaComum pathname={location.pathname} />
  return <Outlet />
}
