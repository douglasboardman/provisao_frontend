import { ChevronRight } from 'lucide-react'
import { EmptyState } from '../../components/shared/EmptyState'
import { CabecalhoPainel } from '../../components/shared/Workspace'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { ICONES } from '../../lib/icones'
import type { CatDespesa, CatReceita, Despesa, Receita } from '../../types/models'

type Lista<T> = {
  itens: T[]
  carregando: boolean
  editar?: (item: T) => void
  excluir?: (item: T) => void
}

function Acoes<T extends { nome: string }>({ lista, item }: { lista: Lista<T>; item: T }) {
  if (!lista.editar && !lista.excluir) return null
  return <div className="flex shrink-0">
    {lista.editar && <Button variant="ghost" size="icon" aria-label={'Editar ' + item.nome} onClick={() => lista.editar?.(item)}>
      <ICONES.editar aria-hidden="true" />
    </Button>}
    {lista.excluir && <Button variant="ghost" size="icon" aria-label={'Excluir ' + item.nome} onClick={() => lista.excluir?.(item)}>
      <ICONES.excluir aria-hidden="true" className="text-destructive" />
    </Button>}
  </div>
}

export function PaineisFinanceiros<C extends CatReceita | CatDespesa, T extends Receita | Despesa>({
  area, categorias, selecionada, selecionar, quantidade, tipos, criarTipo,
}: {
  area: 'receitas' | 'despesas'
  categorias: Lista<C>
  selecionada: C | null
  selecionar: (categoria: C) => void
  quantidade: (categoria: C) => number
  tipos?: Lista<T>
  criarTipo?: () => void
}) {
  const nome = area === 'receitas' ? 'receita' : 'despesa'
  return <div className={tipos ? 'grid items-start gap-4 lg:grid-cols-[minmax(18rem,1fr)_2fr]' : ''}>
    <section className="surface overflow-hidden p-0 sm:p-0">
      <div className="border-b bg-muted/40 px-4 py-3 [&>div]:min-h-9">
        <CabecalhoPainel icone={ICONES.categorias} titulo="Categorias" />
      </div>
      {categorias.carregando ? <p role="status">Carregando categorias…</p> : !categorias.itens.length ? (
        <EmptyState icon={ICONES.categorias} title="Nenhuma categoria" description={`Nenhuma categoria de ${nome} cadastrada.`} />
      ) : <ul className="divide-y">
        {categorias.itens.map(cat => {
          const ativa = selecionada?.id === cat.id
          const rotulo = <>
            <span className="size-3 shrink-0 rounded-full border" style={{ backgroundColor: cat.cor_hex ?? '#EAE8EF' }} />
            <span className="flex-1 text-sm font-medium wrap-anywhere">{cat.nome}</span>
          </>
          return <li key={cat.id} className={`flex items-center gap-1 border-l-[3px] pr-2 ${ativa ? 'border-l-purple bg-purple-muted/35' : 'border-l-transparent'}`}>
            {tipos ? <button className="flex min-w-0 flex-1 items-center gap-2 py-4 pl-3 text-left hover:bg-muted/40 focus-visible:-outline-offset-2"
              aria-pressed={ativa} onClick={() => selecionar(cat)}>
              {rotulo}
              <span className="pill tabular-nums">{quantidade(cat)}</span>
              <ChevronRight aria-hidden="true" className="hidden size-4 shrink-0 text-purple sm:block" />
            </button> : <div className="flex min-w-0 flex-1 items-center gap-3 py-4 pl-3">{rotulo}</div>}
            <Acoes lista={categorias} item={cat} />
          </li>
        })}
      </ul>}
    </section>
    {tipos && <section className="surface overflow-hidden p-0 sm:p-0">
      <div className="border-b bg-muted/40 px-4 py-3 wrap-anywhere [&>div]:min-h-9">
        <CabecalhoPainel icone={ICONES.tiposFinanceiros} titulo={selecionada?.nome ?? `Tipos de ${nome}`}>
          {selecionada && criarTipo && <Button size="sm" onClick={criarTipo}>
            <ICONES.criar aria-hidden="true" />{area === 'receitas' ? 'Nova receita' : 'Nova despesa'}
          </Button>}
        </CabecalhoPainel>
      </div>
      {!selecionada ? <p className="px-4 py-12 text-center text-sm text-muted-foreground">Selecione uma categoria para ver as {area}.</p>
        : tipos.carregando ? <p role="status">Carregando {area}…</p>
        : !tipos.itens.length ? <EmptyState icon={ICONES[area]} title={`Nenhuma ${nome}`} description={`Nenhuma ${nome} nesta categoria.`} />
        : <ul className="divide-y">
          {tipos.itens.map(tipo => <li key={tipo.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="flex-1 basis-36 text-sm font-medium wrap-anywhere">{tipo.nome}</span>
            <div className="flex flex-wrap gap-1 empty:hidden">
              {tipo.requer_pessoa && <Badge variant="secondary">Pessoa</Badge>}
              {tipo.requer_acao && <Badge variant="secondary">Ação</Badge>}
              {tipo.requer_conta && <Badge variant="secondary">Conta</Badge>}
              {tipo.requer_comprovante && <Badge variant="secondary">Comprovante</Badge>}
            </div>
            <Acoes lista={tipos} item={tipo} />
          </li>)}
        </ul>}
    </section>}
  </div>
}
