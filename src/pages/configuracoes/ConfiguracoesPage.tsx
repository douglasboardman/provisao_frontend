import { ICONES } from '../../lib/icones'
import { useQuery } from '@tanstack/react-query'
import { acoesApi } from '../../api/acoes'
import { contasApi } from '../../api/contas'
import { useNavegacao } from '../../hooks/use-navegacao'
import { useRecurso } from '../../lib/recursos'
import { CabecalhoArea, CabecalhoPainel } from "../../components/shared/Workspace"
import { Navigate, useSearchParams } from "react-router"
import { Abas } from "../../components/ui/abas"
import { AutorizacoesFinanceiras } from "../secretaria/AutorizacoesFinanceiras"
import { useAuthStore } from "../../stores/auth"
import { MfaPage } from "./MfaPage"
import { IgrejaPage } from "./IgrejaPage"
import { LogsPage } from "./LogsPage"
import { LiberacaoAcessos } from "./LiberacaoAcessos"
import { PrazosIgreja } from './PrazosIgreja'
import { FuncionalidadesOpcionais } from "./FuncionalidadesOpcionais"
import type { LucideIcon } from "lucide-react"
import type { Module } from "../../lib/permissions"

interface Tab {
  key: string
  label: string
  icon: LucideIcon
  module: Module
  component: React.ComponentType
}

const TABS: Tab[] = [
  { key: "igreja", label: "Igreja", icon: ICONES.igreja, module: "igreja", component: IgrejaPage },
  { key: "prazos", label: "Prazos e fuso horário", icon: ICONES.mandatos, module: "igreja", component: PrazosIgreja },
  { key: "funcionalidades-opcionais", label: "Funcionalidades opcionais", icon: ICONES.parametros, module: "igreja", component: FuncionalidadesOpcionais },
  { key: "mfa", label: "Autenticação", icon: ICONES.perfisAcesso, module: "igreja", component: AutenticacaoNasConfiguracoes },
  { key: "liberacoes", label: "Liberação de acessos", icon: ICONES.perfisAcesso, module: "igreja", component: LiberacaoAcessos },
  { key: "autorizacoes-financeiras", label: "Autorizações financeiras", icon: ICONES.balancoMensal, module: "autorizacoes-financeiras", component: AutorizacoesNasConfiguracoes },
  { key: "logs", label: "Logs", icon: ICONES.logs, module: "logs", component: LogsPage },
]

function AutenticacaoNasConfiguracoes() {
  return <section className="surface space-y-4">
    <CabecalhoPainel icone={ICONES.perfisAcesso} titulo="Autenticação em duas etapas" />
    <MfaPage />
  </section>
}

function AutorizacoesNasConfiguracoes() {
  const user = useAuthStore(s => s.user)
  const { data: navegacao } = useNavegacao()
  const podeConsultar = (modulo: 'contas' | 'acoes') => !!user
    && (navegacao?.permissoes[modulo]?.includes('view') ?? false)
  const contas = useQuery({ queryKey: ['contas', user?.igreja_id, user?.sub, 'autorizacoes'], queryFn: contasApi.list, enabled: podeConsultar('contas') })
  const projetos = useQuery({ queryKey: ['acoes', user?.igreja_id, user?.sub, 'autorizacoes'], queryFn: acoesApi.list, enabled: podeConsultar('acoes') })
  return <AutorizacoesFinanceiras contas={contas.data} projetos={projetos.data} />
}

export function ConfiguracoesPage() {
  const user = useAuthStore((s) => s.user)
  const secretaria = useRecurso('secretaria')
  const governanca = useRecurso('governanca'), orgaos = useRecurso('orgaos')
  const navegacao = useNavegacao()
  const [params, selecionar] = useSearchParams()
  if (navegacao.isPending) return <p role="status">Consultando acessos…</p>
  const visibleTabs = TABS.filter((t) => {
    if (!user) return false
    if (t.key === 'mfa') return true
    if (t.key === 'prazos') return user.perfil === 'ADMINISTRADOR' && governanca && orgaos && import.meta.env.VITE_FEATURE_ORGAOS_GESTAO === 'true'
    if (t.key === 'liberacoes') return user.perfil === 'ADMINISTRADOR'
    if (t.key === 'autorizacoes-financeiras' && !secretaria) return false
    return navegacao.data?.permissoes[t.module]?.includes('view') ?? false
  })
  const activeTab = visibleTabs.find((t) => t.key === params.get('aba')) ?? visibleTabs[0]
  if (!activeTab) return <Navigate to="/dashboard" replace />

  return (
    <div className="workspace">
      <CabecalhoArea area="configuracoes" description="Dados da igreja, preferências e segurança da conta." />

      <Abas titulo="Seções de configurações" ativa={activeTab.key} ocultarSeUnica
        abas={visibleTabs.map(({ key, label, icon, component: Component }) => ({ id: key, nome: label, icone: icon, conteudo: <Component /> }))}
        selecionar={aba => selecionar({ aba })} />
    </div>
  )
}
