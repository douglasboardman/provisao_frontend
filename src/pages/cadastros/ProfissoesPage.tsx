import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ICONES } from "../../lib/icones"
import { CabecalhoArea } from "../../components/shared/Workspace"
import { usePermissions } from "../../hooks/use-permissions"
import { ApiRequestError } from "../../api/client"
import { profissoesApi } from "../../api/profissoes"
import { DataTable, type Column } from "../../components/shared/DataTable"
import { DeleteDialog } from "../../components/shared/DeleteDialog"
import { ErrorState } from "../../components/shared/ErrorState"
import { Button } from "../../components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../../components/ui/dialog"
import { Input } from "../../components/ui/input"
import { Label } from "../../components/ui/label"
import { toast } from "../../components/ui/use-toast"
import { useAuthStore } from "../../stores/auth"
import type { Profissao } from "../../types/models"

const colunas: Column<Profissao>[] = [{ key: "nome", header: "Profissão", sortable: true }]

export function ProfissoesPage() {
  const igrejaId = useAuthStore(s => s.user?.igreja_id)
  const { canCreate, canEdit, canDelete } = usePermissions("profissoes")
  const client = useQueryClient()
  const chave = ["profissoes", igrejaId]
  const lista = useQuery({ queryKey: chave, queryFn: profissoesApi.list })
  const [editando, setEditando] = useState<Profissao | null | undefined>(undefined)
  const [nome, setNome] = useState("")
  const [excluindo, setExcluindo] = useState<Profissao | null>(null)

  const salvar = useMutation({
    mutationFn: ({ id, nome }: { id?: string; nome: string }) =>
      id ? profissoesApi.update(id, nome) : profissoesApi.create(nome),
    onSuccess: async () => {
      setEditando(undefined)
      await client.invalidateQueries({ queryKey: chave })
    },
  })
  const excluir = useMutation({
    mutationFn: profissoesApi.remove,
    onSuccess: async () => {
      setExcluindo(null)
      await client.invalidateQueries({ queryKey: chave })
    },
    onError: erro => {
      setExcluindo(null)
      toast({ title: "Erro ao excluir", description: erro instanceof ApiRequestError ? erro.messages[0] : "Não foi possível excluir a profissão.", variant: "destructive" })
    },
  })

  function abrir(profissao: Profissao | null) {
    salvar.reset()
    setNome(profissao?.nome ?? "")
    setEditando(profissao)
  }

  const podeSalvar = editando ? canEdit : canCreate

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (podeSalvar && nome.trim()) salvar.mutate({ id: editando?.id, nome: nome.trim() })
  }

  return <div className="workspace">
    <CabecalhoArea area="profissoes" description="Profissões disponíveis nas fichas de pessoas.">
      {canCreate && <Button onClick={() => abrir(null)}><ICONES.criar aria-hidden="true" />Nova profissão</Button>}
    </CabecalhoArea>
    {lista.isPending ? <p role="status">Carregando profissões...</p> : lista.isError ? (
      <ErrorState error={lista.error} onRetry={() => void lista.refetch()} />
    ) : lista.data.length === 0 ? (
      <p className="surface text-sm text-muted-foreground">Nenhuma profissão cadastrada.</p>
    ) : (
      <DataTable data={lista.data} columns={colunas} keyExtractor={p => p.id} registrosNoCelular actions={canEdit || canDelete ? p => <>
        {canEdit && <Button variant="ghost" size="icon" aria-label={`Editar ${p.nome}`} onClick={() => abrir(p)}><ICONES.editar aria-hidden="true" /></Button>}
        {canDelete && <Button variant="ghost" size="icon" aria-label={`Excluir ${p.nome}`} onClick={() => setExcluindo(p)}><ICONES.excluir aria-hidden="true" className="text-destructive" /></Button>}
      </> : undefined} />
    )}
    <Dialog open={editando !== undefined && podeSalvar} onOpenChange={aberto => { if (!aberto && !salvar.isPending) setEditando(undefined) }}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{editando ? "Editar profissão" : "Nova profissão"}</DialogTitle></DialogHeader>
        <form className="space-y-4" onSubmit={enviar}>
          <div className="space-y-2">
            <Label htmlFor="nome-profissao">Nome da profissão</Label>
            <Input id="nome-profissao" value={nome} onChange={e => setNome(e.target.value)} disabled={salvar.isPending} required maxLength={120} />
          </div>
          {salvar.isError && <p role="alert" className="text-sm text-destructive">{salvar.error instanceof ApiRequestError ? salvar.error.messages[0] : "Não foi possível salvar a profissão."}</p>}
          <DialogFooter className="gap-2 sm:space-x-0">
            <Button type="button" variant="outline" onClick={() => setEditando(undefined)} disabled={salvar.isPending}>Cancelar</Button>
            <Button type="submit" disabled={!nome.trim() || salvar.isPending}>Salvar profissão</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    <DeleteDialog
      open={!!excluindo && canDelete} onOpenChange={aberto => { if (!aberto && !excluir.isPending) setExcluindo(null) }}
      title="Excluir profissão" description={`Excluir "${excluindo?.nome}" da lista de profissões?`}
      loading={excluir.isPending} onConfirm={() => excluindo && excluir.mutate(excluindo.id)}
    />
  </div>
}
