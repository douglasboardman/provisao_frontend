import { useId } from "react"
import type { LancamentosFilters, OpcoesFiltrosLancamentos } from "../../api/lancamentos"
import { SeletorPessoa } from "../../components/shared/SeletorPessoa"
import { Button } from "../../components/ui/button"
import { Input } from "../../components/ui/input"
import { Label } from "../../components/ui/label"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "../../components/ui/select"
import { TipoTransacao } from "../../types/enums"

interface Props {
  filtros: LancamentosFilters
  opcoes?: OpcoesFiltrosLancamentos
  erroOpcoes: boolean
  periodoInvalido: boolean
  somenteTransferencias: boolean
  alterar: (filtros: LancamentosFilters) => void
}

export function FiltrosLancamentos({ filtros, opcoes, erroOpcoes, periodoInvalido, somenteTransferencias, alterar }: Props) {
  const id = useId()
  const { tipo, conta_id, pessoa_id, cat_receita_id, cat_despesa_id, de, ate } = filtros
  const temFiltro = (!somenteTransferencias && tipo) || conta_id || pessoa_id || cat_receita_id || cat_despesa_id || de || ate
  const podeCategorizar = tipo !== TipoTransacao.TRANSFERENCIA
  const grupos = [
    { tipo: TipoTransacao.RECEITA, nome: "Receitas", opcoes: opcoes?.categorias_receita },
    { tipo: TipoTransacao.DESPESA, nome: "Despesas", opcoes: opcoes?.categorias_despesa },
  ].filter(g => (!tipo || tipo === g.tipo) && g.opcoes?.length)
  const categoria = cat_receita_id ? `RECEITA:${cat_receita_id}` : cat_despesa_id ? `DESPESA:${cat_despesa_id}` : "todas"
  const atualizar = (mudancas: Partial<LancamentosFilters>) => alterar({ ...filtros, ...mudancas })

  function alterarTipo(valor: string) {
    const novoTipo = valor === "todos" ? undefined : valor as TipoTransacao
    atualizar({
      tipo: novoTipo,
      pessoa_id: novoTipo === TipoTransacao.TRANSFERENCIA ? undefined : pessoa_id,
      cat_receita_id: !novoTipo || novoTipo === TipoTransacao.RECEITA ? cat_receita_id : undefined,
      cat_despesa_id: !novoTipo || novoTipo === TipoTransacao.DESPESA ? cat_despesa_id : undefined,
    })
  }

  function alterarCategoria(valor: string) {
    const [grupo, chave] = valor.split(":")
    atualizar({
      cat_receita_id: grupo === TipoTransacao.RECEITA ? Number(chave) : undefined,
      cat_despesa_id: grupo === TipoTransacao.DESPESA ? Number(chave) : undefined,
    })
  }

  return (
    <section aria-label={somenteTransferencias ? "Filtros de transferências" : "Filtros de lançamentos"} className="surface space-y-3">
      <div className={`grid grid-cols-1 items-start gap-3 sm:grid-cols-2 lg:grid-cols-3 ${somenteTransferencias ? "" : "2xl:grid-cols-6"}`}>
        {!somenteTransferencias && (
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor={`${id}-tipo`}>Tipo</Label>
            <Select value={tipo ?? "todos"} onValueChange={alterarTipo}>
              <SelectTrigger id={`${id}-tipo`}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os tipos</SelectItem>
                <SelectItem value={TipoTransacao.RECEITA}>Receitas</SelectItem>
                <SelectItem value={TipoTransacao.DESPESA}>Despesas</SelectItem>
                <SelectItem value={TipoTransacao.TRANSFERENCIA}>Transferências</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor={`${id}-conta`}>Conta</Label>
          <Select value={conta_id ?? "todas"} onValueChange={v => atualizar({ conta_id: v === "todas" ? undefined : v })} disabled={!opcoes}>
            <SelectTrigger id={`${id}-conta`}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas as contas</SelectItem>
              {opcoes?.contas.map(c => <SelectItem key={c.id} value={c.id}>{c.descricao}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor={`${id}-de`}>Data inicial</Label>
          <Input id={`${id}-de`} type="date" value={de ?? ""} onChange={e => atualizar({ de: e.target.value || undefined })}
            aria-invalid={periodoInvalido} aria-describedby={periodoInvalido ? `${id}-periodo-erro` : undefined} />
        </div>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor={`${id}-ate`}>Data final</Label>
          <Input id={`${id}-ate`} type="date" value={ate ?? ""} onChange={e => atualizar({ ate: e.target.value || undefined })}
            aria-invalid={periodoInvalido} aria-describedby={periodoInvalido ? `${id}-periodo-erro` : undefined} />
        </div>
        {podeCategorizar && (
          <>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor={`${id}-pessoa`}>Pessoa</Label>
              <SeletorPessoa id={`${id}-pessoa`} value={pessoa_id ?? ""} disabled={!opcoes}
                opcoes={opcoes?.pessoas.map(p => ({ id: p.id, nome: p.nome_completo }))}
                onChange={v => atualizar({ pessoa_id: v || undefined })} />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor={`${id}-categoria`}>Categoria</Label>
              <Select value={categoria} onValueChange={alterarCategoria} disabled={!opcoes}>
                <SelectTrigger id={`${id}-categoria`}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas as categorias</SelectItem>
                  {grupos.map(g => (
                    <SelectGroup key={g.tipo}>
                      <SelectLabel>{g.nome}</SelectLabel>
                      {g.opcoes?.map(c => <SelectItem key={c.id} value={`${g.tipo}:${c.id}`}>{c.nome}</SelectItem>)}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </>
        )}
      </div>
      {periodoInvalido && <p id={`${id}-periodo-erro`} role="alert" className="text-sm text-destructive">A data final deve ser igual ou posterior à inicial.</p>}
      {erroOpcoes && <p role="alert" className="text-sm text-destructive">Não foi possível carregar as opções de filtro.</p>}
      {temFiltro && (
        <Button variant="outline" size="sm" onClick={() => alterar({ tipo: somenteTransferencias ? TipoTransacao.TRANSFERENCIA : undefined })}>
          Limpar filtros
        </Button>
      )}
    </section>
  )
}
