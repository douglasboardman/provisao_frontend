import { AREAS_INTERFACE, type AreaInterface } from '../../lib/icones'
import { cadastrosVisiveis } from '../../lib/cadastros'
import { useNavegacao } from '../../hooks/use-navegacao'
import { LogOut } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { oficiaisApi } from "../../api/oficiais"
import { NavLink, useLocation, useNavigate } from "react-router"
import logo from "../../assets/logo-assinatura-horizontal.png"
import { cn } from "@/lib/utils"
import { useAuthStore } from "../../stores/auth"
import { type Module } from "../../lib/permissions"
import type { LucideIcon } from "lucide-react"
import { Perfil, PERFIL_LABELS } from "../../types/enums"
import { useRecurso } from "../../lib/recursos"
import { RolagemComIndicadores } from '../ui/rolagem-com-indicadores'

type NavGroup = { kind: "group"; label: string }
type NavItem = { kind: "item"; path: string; icon: LucideIcon; label: string; modules?: Module[] }
type NavEntry = NavGroup | NavItem

function areaNav(area: AreaInterface, modules?: Module[]): NavItem {
  const { caminho: path, titulo: label, icone: icon } = AREAS_INTERFACE[area]
  return { kind: 'item', path, label, icon, modules }
}

const navEntries: NavEntry[] = [
  areaNav('dashboard'),

  { kind: "group", label: "Estrutura da igreja" },
  areaNav('oficiais'),
  areaNav('orgaos'),

  { kind: "group", label: "Secretaria" },
  areaNav('acervo', ["secretaria"]),
  { ...areaNav('deliberacoes', ['consulta-deliberacoes']), label: 'Consultar no acervo' },
  areaNav('pessoas', ["pessoas", "grupos-familiares"]),
  areaNav('rolMembros', ["eventos-membresia"]),

  { kind: "group", label: "Financeiro" },
  areaNav('contas', ["contas"]),
  areaNav('lancamentos', ["lancamentos"]),
  areaNav('transferencias', ["lancamentos"]),
  areaNav('balancoMensal', ["balanco-mensal"]),
  areaNav('relatoriosFinanceiros', ['balanco-mensal']),

  { kind: "group", label: "Cadastros" },
  areaNav('cadastrosFinanceiro'),
  areaNav('cadastrosSecretaria'),
  areaNav('acoes', ["acoes"]),

  { kind: "group", label: "Administração" },
  areaNav('usuarios', ["usuarios", "solicitacoes-acesso"]),
  areaNav('perfisAcesso', ["perfis-atuacao"]),
  areaNav('configuracoes', ["igreja", "logs", "autorizacoes-financeiras"]),
]

function filterNav(entries: NavEntry[], podeVer: (modulo: Module) => boolean): NavEntry[] {
  const filtered: NavEntry[] = []

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i]
    if (entry.kind === "group") {
      const nextItems: NavItem[] = []
      for (let j = i + 1; j < entries.length && entries[j].kind === "item"; j++) {
        nextItems.push(entries[j] as NavItem)
      }
      const hasVisible = nextItems.some(
        (item) => !item.modules || item.modules.some((m) => podeVer(m)),
      )
      if (hasVisible) filtered.push(entry)
    } else {
      if (!entry.modules || entry.modules.some((m) => podeVer(m))) {
        filtered.push(entry)
      }
    }
  }

  return filtered
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const user = useAuthStore((s) => s.user)
  const governanca = useRecurso('governanca')
  const orgaos = useRecurso('orgaos')
  const secretaria = useRecurso('secretaria')
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const location = useLocation()
  const perfil = user?.perfil ?? Perfil.COMUM
  const identidade = `${user?.igreja_id ?? ''}:${user?.sub ?? ''}`
  const navegacao = useNavegacao()
  const notificacoes = useQuery({ queryKey: ['oficiais', identidade, 'notificacoes'], queryFn: oficiaisApi.notificacoes,
    enabled: governanca && !!user && !user.mfa_enrollment_required && navegacao.data?.permissoes['notificacoes-oficiais']?.includes('view') === true, refetchInterval: 60_000 })
  const pendentes = notificacoes.data?.filter(item => !item.lido_em).length ?? 0
  const rotuloPerfil = navegacao.data?.perfis_atuacao?.join(' · ') || PERFIL_LABELS[perfil]
  const podeVer = (modulo: Module) => {
    const acoes = navegacao.data?.permissoes[modulo]
    return acoes ? acoes.includes('view') || modulo === 'pessoas' && acoes.includes('create') : false
  }
  const liberados: Record<string, boolean> = {
    '/oficiais': governanca && podeVer('oficiais'),
    '/orgaos': governanca && orgaos && podeVer('orgaos'),
    '/acervo/deliberacoes': secretaria && podeVer('consulta-deliberacoes'),
    '/acervo': secretaria && podeVer('secretaria'),
    [AREAS_INTERFACE.cadastrosFinanceiro.caminho]: cadastrosVisiveis('cadastrosFinanceiro', navegacao.data?.permissoes, secretaria).length > 0,
    [AREAS_INTERFACE.cadastrosSecretaria.caminho]: cadastrosVisiveis('cadastrosSecretaria', navegacao.data?.permissoes, secretaria).length > 0,
  }
  const visibleEntries = filterNav(navEntries.filter(entry => entry.kind === 'group' || liberados[entry.path] !== false), podeVer)

  const initials = user?.username
    ? user.username.slice(0, 2).toUpperCase()
    : "?"

  async function handleLogout() {
    try { await logout() } catch { window.alert("Não foi possível encerrar a sessão. Tente novamente."); return }
    navigate("/login")
  }

  return (
    <aside className="w-64 max-w-[90vw] bg-sidebar flex-shrink-0 flex flex-col h-full text-white/90 overflow-hidden">
      <div className="h-20 shrink-0 px-4 flex items-center">
        <img src={logo} alt="ProVisão" className="h-14 w-auto" />
      </div>

      <RolagemComIndicadores eixo="vertical" rotulo="menu principal" className="sidebar-rolagem flex-1 min-h-0">
      <nav className="px-4 py-4 space-y-1">
        {visibleEntries.map((entry, i) => {
          if (entry.kind === "group") {
            return (
              <div key={i} className="pt-4 pb-1.5 px-3 text-[10px] tracking-widest font-semibold uppercase tracking-wider text-white/65 font-sans">
                {entry.label}
              </div>
            )
          }

          const Icon = entry.icon
          return (
            <NavLink
              key={entry.path}
              to={entry.path}
              end={entry.path === '/acervo' && location.pathname === '/acervo/deliberacoes'}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors font-sans",
                  isActive
                    ? "bg-white/15 text-white font-semibold shadow-[inset_3px_0_0_#c5d44e]"
                    : "text-white/80 hover:bg-white/10 hover:text-white",
                )
              }
            >
              <Icon size={18} strokeWidth={2} />
              {entry.label}
              {entry.path === "/oficiais" && pendentes > 0 && <span className="ml-auto rounded-full bg-white px-2 text-xs font-semibold text-purple-900" aria-label={`${pendentes} ${pendentes === 1 ? 'aviso não lido' : 'avisos não lidos'}`}>{pendentes}</span>}
            </NavLink>
          )
        })}
      </nav>
      </RolagemComIndicadores>

      <div className="shrink-0 p-4 border-t border-purple-light/20">
        <div className="flex items-center gap-3 p-2 rounded-lg bg-white/5 border border-white/10">
          <NavLink to="/perfil" onClick={onNavigate} className="flex flex-1 min-w-0 items-center gap-3 rounded-md hover:bg-white/10" aria-label="Abrir meu perfil"><div className="w-9 h-9 shrink-0 rounded-full bg-purple-light flex items-center justify-center text-sm font-bold shadow-sm">
            {initials}
          </div>
          <div className="flex flex-col flex-1 min-w-0">
            <span className="text-sm font-semibold truncate font-sans">{user?.username ?? "Usuário"}</span>
            <span className="line-clamp-2 break-words font-sans text-xs text-purple-muted" title={rotuloPerfil}>{rotuloPerfil}</span>
          </div></NavLink>
          <button onClick={handleLogout} className="p-1.5 rounded-md hover:bg-white/10 transition-colors" title="Sair">
            <LogOut size={16} className="text-purple-muted" />
          </button>
        </div>
      </div>
    </aside>
  )
}
