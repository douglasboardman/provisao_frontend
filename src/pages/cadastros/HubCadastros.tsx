import { ArrowRight } from 'lucide-react'
import { Link, Navigate } from 'react-router'
import { CabecalhoArea } from '../../components/shared/Workspace'
import { useNavegacao } from '../../hooks/use-navegacao'
import { CADASTROS, HUBS, cadastrosVisiveis, type Hub } from '../../lib/cadastros'
import { AREAS_INTERFACE } from '../../lib/icones'
import { useRecurso } from '../../lib/recursos'

export function HubCadastros({ hub }: { hub: Hub }) {
  const navegacao = useNavegacao()
  const secretaria = useRecurso('secretaria')
  const areas = cadastrosVisiveis(hub, navegacao.data?.permissoes, secretaria)
  if (navegacao.isPending) return <p role="status">Consultando acessos…</p>
  if (!areas.length) return <Navigate to="/dashboard" replace />

  const { titulo, descricao } = HUBS[hub]
  return <div className="workspace">
    <CabecalhoArea area={hub} title={titulo} description={descricao} />
    <nav aria-label={titulo} className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-4">
      {areas.map(area => {
        const { caminho, titulo, icone: Icone } = AREAS_INTERFACE[area]
        return <Link key={area} to={caminho} aria-labelledby={'titulo-' + area} aria-describedby={'descricao-' + area}
          className="surface group flex flex-col gap-4 transition-colors hover:border-purple-light focus-visible:border-purple">
          <div className="flex items-center justify-between">
            <span className="rounded-xl bg-purple-muted/55 p-3 text-purple">
              <Icone aria-hidden="true" className="size-6" />
            </span>
            <ArrowRight aria-hidden="true" className="size-5 text-purple motion-safe:transition-transform motion-safe:group-hover:translate-x-1" />
          </div>
          <div>
            <h2 id={'titulo-' + area} className="text-xl font-semibold group-hover:text-purple">{titulo}</h2>
            <p id={'descricao-' + area} className="mt-1 text-sm leading-relaxed text-muted-foreground">{CADASTROS[area].descricao}</p>
          </div>
        </Link>
      })}
    </nav>
  </div>
}
