import { Button } from "../../components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../../components/ui/dialog"
import { formatarDataCivil } from "../../lib/membresia-temporal"
import { TipoTransacao } from "../../types/enums"
import type { Lancamento } from "../../types/models"
import { ComprovanteVinculado } from "./CampoComprovante"

export const TIPO_LABELS: Record<TipoTransacao, string> = {
  RECEITA: "Receita", DESPESA: "Despesa", TRANSFERENCIA: "Transferência",
}

export function DetalhesLancamento({ item, categoria, fechar }: {
  item: Lancamento | null
  categoria?: string
  fechar: () => void
}) {
  const transferencia = item?.tipo_transacao === TipoTransacao.TRANSFERENCIA
  const campos = item ? [
    ["Data", formatarDataCivil(item.data_transacao)],
    ["Tipo", TIPO_LABELS[item.tipo_transacao]],
    ["Valor", Number(item.valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })],
    [transferencia ? "Conta de origem" : "Conta", item.contas?.descricao ?? "—"],
    ["Conta de destino", item.conta_destino?.descricao],
    ["Pessoa", item.pessoas?.nome_completo],
    ["Categoria", categoria],
    ["Subcategoria", item.receitas?.nome ?? item.despesas?.nome],
    ["Ação", item.acoes?.nome],
  ] : []

  return (
    <Dialog open={!!item} onOpenChange={aberto => !aberto && fechar()}>
      {item && (
        <DialogContent aria-describedby={undefined} className="max-h-[85vh] max-w-xl overflow-y-auto">
          <DialogHeader><DialogTitle>Detalhes do lançamento</DialogTitle></DialogHeader>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            {campos.filter(([, valor]) => !!valor).map(([rotulo, valor]) => (
              <div key={rotulo}>
                <dt className="font-medium text-muted-foreground">{rotulo}</dt>
                <dd className="break-words">{valor}</dd>
              </div>
            ))}
            {item.observacao && (
              <div className="sm:col-span-2">
                <dt className="font-medium text-muted-foreground">Observação</dt>
                <dd className="whitespace-pre-wrap break-words">{item.observacao}</dd>
              </div>
            )}
            {(item.comprovante || item.comprovante_url) && (
              <div className="sm:col-span-2">
                <dt className="font-medium text-muted-foreground">Comprovante</dt>
                <dd><ComprovanteVinculado comprovante={item.comprovante} url={item.comprovante_url} /></dd>
              </div>
            )}
          </dl>
          <DialogFooter><Button variant="outline" onClick={fechar}>Fechar detalhes</Button></DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  )
}
