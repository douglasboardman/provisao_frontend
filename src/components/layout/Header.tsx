import { toast } from '../ui/use-toast'
import { ICONES } from '../../lib/icones'
import * as Drawer from "@radix-ui/react-dialog"
import { useNavigate } from "react-router"
import { ChevronDown, Menu, LogOut } from "lucide-react"
import { useAuthStore } from "../../stores/auth"
import { BuscaMenu } from "./BuscaMenu"
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
} from "../ui/dropdown-menu"

export function Header({ recolhido, alternar }: { recolhido: boolean; alternar: () => void }) {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)

  async function handleLogout() {
    try { await logout() } catch {
      toast({ title: 'Não foi possível encerrar a sessão', description: 'Tente novamente.', variant: 'destructive' })
      return
    }
    navigate("/login", { replace: true })
  }

  return (
    <header className="barra-superior">
      <div className="limite-conteudo flex h-full items-center gap-2">
        <Drawer.Trigger asChild>
          <button aria-label="Abrir menu" className="atalho min-[992px]:hidden"><Menu size={18} /></button>
        </Drawer.Trigger>
        <button aria-label={recolhido ? 'Exibir menu' : 'Recolher menu'} aria-expanded={!recolhido}
          aria-controls="menu-fixo" onClick={alternar} className="atalho max-[992px]:hidden"><Menu size={18} /></button>
        <BuscaMenu />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button aria-label="Menu da conta" className="atalho ml-auto">
              <ICONES.perfil className="size-4 sm:hidden" />
              <span className="hidden max-w-44 truncate sm:inline">{user?.username}</span>
              <ChevronDown className="hidden size-4 opacity-60 sm:block" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64 max-w-[90vw] wrap-anywhere">
            <DropdownMenuLabel>
              <p className="text-sm font-medium">{user?.username}</p>
              <p className="text-xs text-muted-foreground">{user?.login}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate("/perfil")}>
              <ICONES.perfil className="h-4 w-4" />
              Meu perfil
            </DropdownMenuItem>
            {user?.perfil === 'COMUM' && <DropdownMenuItem onSelect={() => navigate("/minha-atuacao")}>
              <ICONES.atuacao className="h-4 w-4"/>Minha atuação
            </DropdownMenuItem>}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
              <LogOut className="h-4 w-4" />
              Sair
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
