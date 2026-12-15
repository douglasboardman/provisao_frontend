import { ICONES } from '../../lib/icones'
import { CabecalhoArea } from "../../components/shared/Workspace"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { PaineisFinanceiros } from "../cadastros/PaineisFinanceiros"
import { Button } from "../../components/ui/button"
import { Input } from "../../components/ui/input"
import { Label } from "../../components/ui/label"
import { ColorPicker } from "../../components/ui/color-picker"
import { Checkbox } from "../../components/ui/checkbox"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "../../components/ui/dialog"
import { DeleteDialog } from "../../components/shared/DeleteDialog"
import { useAuthStore } from "../../stores/auth"
import { usePermissions } from "../../hooks/use-permissions"
import { toast } from "../../components/ui/use-toast"
import { catReceitaApi } from "../../api/cat-receita"
import { receitasApi } from "../../api/receitas"
import { ApiRequestError } from "../../api/client"
import type { CatReceita, Receita } from "../../types/models"

const catSchema = z.object({
  nome: z.string().min(1, "Nome é obrigatório"),
  cor_hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Cor inválida").optional().or(z.literal("")),
})
type CatFormData = z.infer<typeof catSchema>

const tipoSchema = z.object({
  nome: z.string().min(1, "Nome é obrigatório"),
  requer_pessoa: z.boolean(),
  requer_acao: z.boolean(),
  requer_conta: z.boolean(),
  requer_comprovante: z.boolean(),
})
type TipoFormData = z.infer<typeof tipoSchema>
const TIPO_DEFAULTS: TipoFormData = { nome: "", requer_pessoa: false, requer_acao: false, requer_conta: false, requer_comprovante: false }
const REQUISITO_LABELS = { requer_pessoa: "Pessoa", requer_acao: "Ação", requer_conta: "Conta", requer_comprovante: "Comprovante" } as const

export function CatReceitaPage() {
  const [selectedCat, setSelectedCat] = useState<CatReceita | null>(null)
  const [catDialogOpen, setCatDialogOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<CatReceita | null>(null)
  const [deleteCatTarget, setDeleteCatTarget] = useState<CatReceita | null>(null)
  const [tipoDialogOpen, setTipoDialogOpen] = useState(false)
  const [editingTipo, setEditingTipo] = useState<Receita | null>(null)
  const [deleteTipoTarget, setDeleteTipoTarget] = useState<Receita | null>(null)

  const permCat = usePermissions("cat-receita")
  const permTipo = usePermissions("receitas")
  const identidade = useAuthStore(s => `${s.user?.igreja_id}:${s.user?.sub}`)
  const queryClient = useQueryClient()

  const { data: categorias = [], isLoading: loadingCats } = useQuery({
    queryKey: ["cat-receita", identidade],
    queryFn: catReceitaApi.list,
  })
  const { data: allTipos = [], isLoading: loadingTipos } = useQuery({
    queryKey: ["receitas", identidade],
    queryFn: receitasApi.list,
    enabled: permTipo.canView,
  })

  const tiposDaCategoria = selectedCat ? allTipos.filter((t) => t.cat_receita_id === selectedCat.id) : []

  const catForm = useForm<CatFormData>({ resolver: zodResolver(catSchema), defaultValues: { nome: "", cor_hex: "" } })
  const tipoForm = useForm<TipoFormData>({ resolver: zodResolver(tipoSchema), defaultValues: TIPO_DEFAULTS })

  const createCatMut = useMutation({
    mutationFn: (d: CatFormData) => catReceitaApi.create({ nome: d.nome, cor_hex: d.cor_hex || undefined }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["cat-receita"] }); toast({ title: "Categoria criada" }); closeCatDialog() },
    onError: (e) => toast({ title: "Erro", description: e instanceof ApiRequestError ? e.messages[0] : "Erro ao criar", variant: "destructive" }),
  })
  const updateCatMut = useMutation({
    mutationFn: ({ id, d }: { id: number; d: CatFormData }) => catReceitaApi.update(id, { nome: d.nome, cor_hex: d.cor_hex || undefined }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["cat-receita"] }); toast({ title: "Categoria atualizada" }); closeCatDialog() },
    onError: (e) => toast({ title: "Erro", description: e instanceof ApiRequestError ? e.messages[0] : "Erro ao atualizar", variant: "destructive" }),
  })
  const deleteCatMut = useMutation({
    mutationFn: (id: number) => catReceitaApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cat-receita"] })
      if (selectedCat?.id === deleteCatTarget?.id) setSelectedCat(null)
      toast({ title: "Categoria excluída" })
      setDeleteCatTarget(null)
    },
    onError: (e) => toast({ title: "Erro", description: e instanceof ApiRequestError ? e.messages[0] : "Erro ao excluir", variant: "destructive" }),
  })

  const createTipoMut = useMutation({
    mutationFn: (d: TipoFormData) => receitasApi.create({ ...d, cat_receita_id: selectedCat!.id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["receitas"] })
      queryClient.invalidateQueries({ queryKey: ["cat-receita"] })
      toast({ title: "Receita criada" })
      closeTipoDialog()
    },
    onError: (e) => toast({ title: "Erro", description: e instanceof ApiRequestError ? e.messages[0] : "Erro ao criar", variant: "destructive" }),
  })
  const updateTipoMut = useMutation({
    mutationFn: ({ id, d }: { id: number; d: TipoFormData }) => receitasApi.update(id, { ...d, cat_receita_id: selectedCat!.id }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["receitas"] }); toast({ title: "Receita atualizada" }); closeTipoDialog() },
    onError: (e) => toast({ title: "Erro", description: e instanceof ApiRequestError ? e.messages[0] : "Erro ao atualizar", variant: "destructive" }),
  })
  const deleteTipoMut = useMutation({
    mutationFn: (id: number) => receitasApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["receitas"] })
      queryClient.invalidateQueries({ queryKey: ["cat-receita"] })
      toast({ title: "Receita excluída" })
      setDeleteTipoTarget(null)
    },
    onError: (e) => toast({ title: "Erro", description: e instanceof ApiRequestError ? e.messages[0] : "Erro ao excluir", variant: "destructive" }),
  })

  function openCreateCat() { setEditingCat(null); catForm.reset({ nome: "", cor_hex: "" }); setCatDialogOpen(true) }
  function openEditCat(item: CatReceita) { setEditingCat(item); catForm.reset({ nome: item.nome, cor_hex: item.cor_hex ?? "" }); setCatDialogOpen(true) }
  function closeCatDialog() { setCatDialogOpen(false); setEditingCat(null); catForm.reset() }
  function onSubmitCat(d: CatFormData) { editingCat ? updateCatMut.mutate({ id: editingCat.id, d }) : createCatMut.mutate(d) }

  function openCreateTipo() { setEditingTipo(null); tipoForm.reset(TIPO_DEFAULTS); setTipoDialogOpen(true) }
  function openEditTipo(item: Receita) {
    setEditingTipo(item)
    tipoForm.reset({ nome: item.nome, requer_pessoa: item.requer_pessoa, requer_acao: item.requer_acao, requer_conta: item.requer_conta, requer_comprovante: item.requer_comprovante })
    setTipoDialogOpen(true)
  }
  function closeTipoDialog() { setTipoDialogOpen(false); setEditingTipo(null); tipoForm.reset(TIPO_DEFAULTS) }
  function onSubmitTipo(d: TipoFormData) { editingTipo ? updateTipoMut.mutate({ id: editingTipo.id, d }) : createTipoMut.mutate(d) }

  return (
    <div className="workspace">
      <CabecalhoArea area="receitas" description="Categorias e requisitos para os lançamentos de receita.">
        {permCat.canCreate && <Button onClick={openCreateCat}><ICONES.criar aria-hidden="true" />Nova categoria</Button>}
      </CabecalhoArea>
      <PaineisFinanceiros area="receitas" selecionada={categorias.find(c => c.id === selectedCat?.id) ?? null}
        selecionar={setSelectedCat} quantidade={cat => cat._count?.receitas ?? 0}
        categorias={{ itens: categorias, carregando: loadingCats,
          editar: permCat.canEdit ? openEditCat : undefined, excluir: permCat.canDelete ? setDeleteCatTarget : undefined }}
        tipos={permTipo.canView ? { itens: tiposDaCategoria, carregando: loadingTipos,
          editar: permTipo.canEdit ? openEditTipo : undefined, excluir: permTipo.canDelete ? setDeleteTipoTarget : undefined } : undefined}
        criarTipo={permTipo.canCreate ? openCreateTipo : undefined} />

      {/* Dialog: categoria */}
      <Dialog open={catDialogOpen && (editingCat ? permCat.canEdit : permCat.canCreate)} onOpenChange={(o) => !o && closeCatDialog()}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{editingCat ? "Editar" : "Nova"} Categoria de Receita</DialogTitle>
          </DialogHeader>
          <form onSubmit={catForm.handleSubmit(onSubmitCat)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="cat-nome">Nome *</Label>
              <Input id="cat-nome" {...catForm.register("nome")} />
              {catForm.formState.errors.nome && <p className="text-xs text-destructive">{catForm.formState.errors.nome.message}</p>}
            </div>
            <div className="space-y-2">
              <Label>Cor</Label>
              <ColorPicker value={catForm.watch("cor_hex")} onChange={(v) => catForm.setValue("cor_hex", v)} />
            </div>
            <DialogFooter className="gap-2 sm:space-x-0">
              <Button type="button" variant="outline" onClick={closeCatDialog}>Cancelar</Button>
              <Button type="submit" disabled={createCatMut.isPending || updateCatMut.isPending}>
                {createCatMut.isPending || updateCatMut.isPending ? "Salvando..." : "Salvar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog: tipo */}
      <Dialog open={tipoDialogOpen && permTipo.canView && (editingTipo ? permTipo.canEdit : permTipo.canCreate)} onOpenChange={(o) => !o && closeTipoDialog()}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{editingTipo ? "Editar" : "Nova"} Receita</DialogTitle>
          </DialogHeader>
          <form onSubmit={tipoForm.handleSubmit(onSubmitTipo)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="tipo-nome">Nome *</Label>
              <Input id="tipo-nome" {...tipoForm.register("nome")} />
              {tipoForm.formState.errors.nome && <p className="text-xs text-destructive">{tipoForm.formState.errors.nome.message}</p>}
            </div>
            <div className="space-y-3">
              <Label>Requisitos do lançamento</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(["requer_pessoa", "requer_acao", "requer_conta", "requer_comprovante"] as const).map((f) => (
                  <label key={f} className="flex items-center gap-2 text-sm cursor-pointer">
                    <Checkbox checked={tipoForm.watch(f)} onCheckedChange={(v) => tipoForm.setValue(f, !!v)} />
                    {REQUISITO_LABELS[f]}
                  </label>
                ))}
              </div>
            </div>
            <DialogFooter className="gap-2 sm:space-x-0">
              <Button type="button" variant="outline" onClick={closeTipoDialog}>Cancelar</Button>
              <Button type="submit" disabled={createTipoMut.isPending || updateTipoMut.isPending}>
                {createTipoMut.isPending || updateTipoMut.isPending ? "Salvando..." : "Salvar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <DeleteDialog
        open={!!deleteCatTarget && permCat.canDelete}
        onOpenChange={(o) => !o && setDeleteCatTarget(null)}
        onConfirm={() => deleteCatTarget && deleteCatMut.mutate(deleteCatTarget.id)}
        loading={deleteCatMut.isPending}
        title="Excluir categoria"
        description={`Tem certeza que deseja excluir "${deleteCatTarget?.nome}"? Os tipos vinculados ficarão sem categoria.`}
      />
      <DeleteDialog
        open={!!deleteTipoTarget && permTipo.canView && permTipo.canDelete}
        onOpenChange={(o) => !o && setDeleteTipoTarget(null)}
        onConfirm={() => deleteTipoTarget && deleteTipoMut.mutate(deleteTipoTarget.id)}
        loading={deleteTipoMut.isPending}
        title="Excluir receita"
        description={`Tem certeza que deseja excluir "${deleteTipoTarget?.nome}"?`}
      />
    </div>
  )
}
