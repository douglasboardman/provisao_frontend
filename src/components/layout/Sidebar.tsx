import { toast } from '../ui/use-toast'
import { useNavegacao } from '../../hooks/use-navegacao'
import { LogOut } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { oficiaisApi } from "../../api/oficiais"
import { NavLink, useLocation, useNavigate } from "react-router"
import assinatura from "../../assets/provisao-nome-invertido.svg"
import { useMenu } from './use-menu'
import { useAuthStore } from "../../stores/auth"
import { Perfil, PERFIL_LABELS } from "../../types/enums"
import { useRecurso } from "../../lib/recursos"
import { RolagemComIndicadores } from '../ui/rolagem-com-indicadores'

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const user = useAuthStore((s) => s.user)
  const governanca = useRecurso('governanca')
  const visibleEntries = useMenu()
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
  const initials = user?.username
    ? user.username.slice(0, 2).toUpperCase()
    : "?"

  async function handleLogout() {
    try { await logout() } catch {
      toast({ title: 'Não foi possível encerrar a sessão', description: 'Tente novamente.', variant: 'destructive' })
      return
    }
    navigate("/login")
  }

  return (
    <aside className="menu-principal bg-sidebar flex-shrink-0 flex flex-col h-full text-white/90 overflow-hidden">
      <div className="flex h-[68px] shrink-0 items-center bg-primary px-7">
        {/* Renderiza o SVG em 2× para suavizar as curvas em telas de baixa densidade. */}
        <img src={assinatura} alt="ProVisão" width={236} height={44}
          className="max-w-none shrink-0 origin-left scale-50 will-change-transform" />
      </div>

      <RolagemComIndicadores eixo="vertical" rotulo="menu principal" className="sidebar-rolagem flex-1 min-h-0">
      <nav className="p-[18px]">
        {visibleEntries.map((entry, i) => {
          if (entry.kind === "group") {
            return (
              <div key={i} className="pt-6 pb-1 px-2.5 text-xs tracking-wider font-semibold uppercase text-[#94a2bd]">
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
              className="menu-link"
            >
              <Icon size={18} strokeWidth={2} />
              {entry.label}
              {entry.path === "/oficiais" && pendentes > 0 && <span className="ml-auto rounded-full bg-lime px-2 text-xs font-semibold text-sidebar" aria-label={`${pendentes} ${pendentes === 1 ? 'aviso não lido' : 'avisos não lidos'}`}>{pendentes}</span>}
            </NavLink>
          )
        })}
      </nav>
      </RolagemComIndicadores>

      <div className="shrink-0 px-[18px] py-3 border-t border-white/10">
        <div className="flex items-center gap-3">
          <NavLink to="/perfil" onClick={onNavigate} className="flex flex-1 min-w-0 items-center gap-3 rounded-md hover:bg-white/10" aria-label="Abrir meu perfil"><div className="w-9 h-9 shrink-0 rounded-full bg-purple-light flex items-center justify-center text-sm font-bold shadow-sm">
            {initials}
          </div>
          <div className="flex flex-col flex-1 min-w-0">
            <span className="text-sm font-semibold truncate font-sans">{user?.username ?? "Usuário"}</span>
            <span className="line-clamp-2 break-words font-sans text-xs text-[#b4bccb]" title={rotuloPerfil}>{rotuloPerfil}</span>
          </div></NavLink>
          <button onClick={handleLogout} className="p-1.5 rounded-md hover:bg-white/10 transition-colors" title="Sair">
            <LogOut size={16} className="text-purple-muted" />
          </button>
        </div>
      </div>
    </aside>
  )
}
