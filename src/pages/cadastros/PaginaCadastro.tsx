import { lazy } from 'react'
import { Link, Navigate } from 'react-router'
import { useNavegacao } from '../../hooks/use-navegacao'
import { CADASTROS, HUBS, cadastrosVisiveis, type Cadastro } from '../../lib/cadastros'
import { AREAS_INTERFACE, ICONES } from '../../lib/icones'
import { useRecurso } from '../../lib/recursos'
import { CatReceitaPage } from '../cat-receita/CatReceitaPage'
import { CatDespesaPage } from '../cat-despesa/CatDespesaPage'
import { TipoReceitaPage } from '../tipo-receita/TipoReceitaPage'
import { TipoDespesaPage } from '../tipo-despesa/TipoDespesaPage'

const paginas = {
  receitas: CatReceitaPage,
  despesas: CatDespesaPage,
  parametrosMembresia: lazy(() => import('./ParametrosRolMembrosPage').then(m => ({ default: m.ParametrosRolMembrosPage }))),
  profissoes: lazy(() => import('./ProfissoesPage').then(m => ({ default: m.ProfissoesPage }))),
  campos: lazy(() => import('./CamposPage').then(m => ({ default: m.CamposPage }))),
}

export function PaginaCadastro({ area }: { area: Cadastro }) {
  const navegacao = useNavegacao()
  const secretaria = useRecurso('secretaria')
  const { hub } = CADASTROS[area]
  const permissoes = navegacao.data?.permissoes
  if (navegacao.isPending) return <p role="status">Consultando acessos…</p>
  if (!cadastrosVisiveis(hub, permissoes, secretaria).includes(area)) return <Navigate to="/dashboard" replace />

  // A consulta de tipos financeiros pode ser concedida sem acesso às categorias.
  let Pagina = paginas[area]
  if (area === 'receitas' && !permissoes?.['cat-receita']?.includes('view')) Pagina = TipoReceitaPage
  if (area === 'despesas' && !permissoes?.['cat-despesa']?.includes('view')) Pagina = TipoDespesaPage

  return <div className="workspace">
    <Link to={AREAS_INTERFACE[hub].caminho} className="inline-flex items-center gap-2 text-sm font-medium text-purple hover:underline">
      <ICONES.voltar aria-hidden="true" size={16} />{HUBS[hub].titulo}
    </Link>
    <Pagina />
  </div>
}
