import { AREAS_INTERFACE, type AreaInterface } from '../../lib/icones'
import { cadastrosVisiveis } from '../../lib/cadastros'
import { useNavegacao } from '../../hooks/use-navegacao'
import { type Module } from "../../lib/permissions"
import type { LucideIcon } from "lucide-react"
import { useRecurso } from "../../lib/recursos"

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

export function useMenu() {
  const governanca = useRecurso('governanca')
  const orgaos = useRecurso('orgaos')
  const secretaria = useRecurso('secretaria')
  const navegacao = useNavegacao()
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
  return filterNav(navEntries.filter(entry => entry.kind === 'group' || liberados[entry.path] !== false), podeVer)

}
