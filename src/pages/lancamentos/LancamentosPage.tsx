import { ICONES } from '../../lib/icones'
import { SeletorPessoa } from '../../components/shared/SeletorPessoa'
import { CabecalhoArea } from "../../components/shared/Workspace"
import { useState, useEffect } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Plus } from "lucide-react"
import { Button } from "../../components/ui/button"
import { Input } from "../../components/ui/input"
import { Label } from "../../components/ui/label"
import { Textarea } from "../../components/ui/textarea"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "../../components/ui/dialog"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "../../components/ui/select"
import { DataTable, type Column } from "../../components/shared/DataTable"
import { DeleteDialog } from "../../components/shared/DeleteDialog"
import { EmptyState } from "../../components/shared/EmptyState"
import { Badge } from "../../components/ui/badge"
import { usePermissions } from "../../hooks/use-permissions"
import { toast } from "../../components/ui/use-toast"
import { lancamentosApi, type LancamentosFilters } from "../../api/lancamentos"
import { contasApi } from "../../api/contas"
import { acoesApi } from "../../api/acoes"
import { pessoasApi } from "../../api/pessoas"
import { despesasApi } from "../../api/despesas"
import { receitasApi } from "../../api/receitas"
import { ApiRequestError } from "../../api/client"
import { TipoTransacao } from "../../types/enums"
import type { ComprovanteLancamento, Lancamento } from "../../types/models"
import { formatarDataCivil } from "../../lib/membresia-temporal"
import { CampoComprovante, ComprovanteVinculado } from "./CampoComprovante"
import { DetalhesLancamento, TIPO_LABELS } from "./DetalhesLancamento"
import { FiltrosLancamentos } from "./FiltrosLancamentos"

const APARENCIA = {
  RECEITA: { badge: "success", cor: "text-receita" },
  DESPESA: { badge: "destructive", cor: "text-despesa" },
  TRANSFERENCIA: { badge: "secondary", cor: "text-foreground" },
} as const

const schema = z.object({
  data_transacao: z.iso.date("Data inválida"),
  valor: z.coerce.number<number>().positive("Valor deve ser positivo"),
  tipo_transacao: z.nativeEnum(TipoTransacao),
  conta_id: z.string().uuid("Conta é obrigatória"),
  conta_destino_id: z.string(),
  acao_id: z.string().optional().or(z.literal("")),
  receita_id: z.coerce.number<number>().optional().or(z.literal(0)),
  despesa_id: z.coerce.number<number>().optional().or(z.literal(0)),
  pessoa_id: z.string().optional().or(z.literal("")),
  observacao: z.string().max(1000).optional().or(z.literal("")),
}).refine(d => d.tipo_transacao !== TipoTransacao.TRANSFERENCIA || (d.conta_destino_id && d.conta_destino_id !== d.conta_id), {
  path: ["conta_destino_id"], message: "Selecione uma conta de destino diferente da origem.",
})

type FormData = z.infer<typeof schema>
const FORMULARIO_VAZIO: FormData = {
  data_transacao: "", valor: 0, tipo_transacao: TipoTransacao.RECEITA, conta_id: "", conta_destino_id: "",
  acao_id: "", receita_id: 0, despesa_id: 0, pessoa_id: "", observacao: "",
}

export function LancamentosPage({ somenteTransferencias = false }: { somenteTransferencias?: boolean }) {
  const area = somenteTransferencias ? "transferencias" : "lancamentos"
  const tipoInicial = somenteTransferencias ? TipoTransacao.TRANSFERENCIA : TipoTransacao.RECEITA
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Lancamento | null>(null)
  const [visualizando, setVisualizando] = useState<Lancamento | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Lancamento | null>(null)
  const [comprovante, setComprovante] = useState<ComprovanteLancamento | null>(null)
  const [urlAnterior, setUrlAnterior] = useState<string | null>(null)
  const [filters, setFilters] = useState<LancamentosFilters>({ tipo: somenteTransferencias ? tipoInicial : undefined })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const { canCreate, canEdit, canDelete } = usePermissions("lancamentos")
  const queryClient = useQueryClient()

  const periodoInvalido = !!filters.de && !!filters.ate && filters.de > filters.ate
  const { data: response, isLoading, isError, isPlaceholderData } = useQuery({
    queryKey: ["lancamentos", filters, page, pageSize],
    queryFn: () => lancamentosApi.list({ ...filters, page, per_page: pageSize }),
    placeholderData: (anterior, consulta) =>
      consulta?.queryKey[1] === filters && anterior?.data.length ? anterior : undefined,
    enabled: !periodoInvalido,
  })

  const opcoes = useQuery({ queryKey: ["lancamentos", "opcoes-de-filtro"], queryFn: lancamentosApi.opcoesDeFiltro })
  const { data: contas } = useQuery({ queryKey: ["contas"], queryFn: contasApi.list, enabled: dialogOpen })
  const { data: acoes } = useQuery({ queryKey: ["acoes"], queryFn: acoesApi.list, enabled: dialogOpen && !somenteTransferencias })
  const { data: pessoas } = useQuery({ queryKey: ["pessoas"], queryFn: pessoasApi.list, enabled: dialogOpen && !somenteTransferencias })
  const { data: despesas } = useQuery({ queryKey: ["despesas"], queryFn: despesasApi.list, enabled: dialogOpen && !somenteTransferencias })
  const { data: receitas } = useQuery({ queryKey: ["receitas"], queryFn: receitasApi.list, enabled: dialogOpen && !somenteTransferencias })

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { ...FORMULARIO_VAZIO, tipo_transacao: tipoInicial },
  })

  const tipoWatch = form.watch("tipo_transacao")
  const transferencia = tipoWatch === TipoTransacao.TRANSFERENCIA
  const origem = form.watch("conta_id")

  useEffect(() => {
    if (tipoWatch === "RECEITA") form.setValue("despesa_id", 0)
    else form.setValue("receita_id", 0)
  }, [tipoWatch, form])

  const salvar = useMutation({
    mutationFn: ({ id, dados }: { id?: string; dados: Partial<Lancamento> }) =>
      id ? lancamentosApi.update(id, dados) : lancamentosApi.create(dados),
    onSuccess: (_, { id }) => {
      void queryClient.invalidateQueries({ queryKey: ["lancamentos"] })
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] })
      toast({ title: id ? "Lançamento atualizado" : "Lançamento criado com sucesso" })
      closeDialog()
    },
    onError: (e) => toast({ title: "Erro", description: e instanceof ApiRequestError ? e.messages[0] : "Erro ao salvar", variant: "destructive" }),
  })
  const upload = useMutation({
    mutationFn: (arquivo: File) => lancamentosApi.enviarComprovante(arquivo, editing?.id),
    onSuccess: (item) => {
      setComprovante(item)
      setUrlAnterior(null)
      void queryClient.invalidateQueries({ queryKey: ["lancamentos", "comprovantes"] })
    },
    onError: (e) => toast({
      title: "Erro ao enviar comprovante",
      description: e instanceof ApiRequestError ? e.messages[0] : "Tente novamente.",
      variant: "destructive",
    }),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => lancamentosApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["lancamentos"] })
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] })
      toast({ title: "Lançamento excluído" })
      setDeleteTarget(null)
    },
    onError: (e) => toast({ title: "Erro", description: e instanceof ApiRequestError ? e.messages[0] : "Erro ao excluir", variant: "destructive" }),
  })

  function openCreate() {
    setEditing(null)
    setComprovante(null)
    setUrlAnterior(null)
    form.reset({ ...FORMULARIO_VAZIO, tipo_transacao: tipoInicial, data_transacao: new Date().toISOString().split("T")[0] })
    setDialogOpen(true)
  }

  function openEdit(item: Lancamento) {
    setEditing(item)
    setComprovante(item.comprovante ?? null)
    setUrlAnterior(item.comprovante_url)
    form.reset({
      data_transacao: item.data_transacao.split("T")[0],
      valor: Number(item.valor),
      tipo_transacao: item.tipo_transacao,
      conta_id: item.conta_id,
      conta_destino_id: item.conta_destino_id ?? "",
      acao_id: item.acao_id ?? "",
      receita_id: item.receita_id ?? 0,
      despesa_id: item.despesa_id ?? 0,
      pessoa_id: item.pessoa_id ?? "",
      observacao: item.observacao ?? "",
    })
    setDialogOpen(true)
  }

  function closeDialog() { setDialogOpen(false); setEditing(null); form.reset() }

  function onSubmit(d: FormData) {
    if (upload.isPending) return
    const transferir = d.tipo_transacao === TipoTransacao.TRANSFERENCIA
    salvar.mutate({ id: editing?.id, dados: {
      data_transacao: d.data_transacao, valor: d.valor, tipo_transacao: d.tipo_transacao,
      conta_id: d.conta_id, conta_destino_id: transferir ? d.conta_destino_id : null,
      acao_id: transferir ? null : d.acao_id || null, pessoa_id: transferir ? null : d.pessoa_id || null,
      receita_id: d.tipo_transacao === TipoTransacao.RECEITA ? d.receita_id || null : null,
      despesa_id: d.tipo_transacao === TipoTransacao.DESPESA ? d.despesa_id || null : null,
      observacao: d.observacao || null,
      comprovante_id: comprovante?.id ?? null, comprovante_url: comprovante ? null : urlAnterior,
    } })
  }

  const lancamentos = response?.data ?? []
  const meta = response?.meta
  if (meta && !isPlaceholderData && page > Math.max(1, meta.total_pages)) {
    setPage(Math.max(1, meta.total_pages))
  }

  function nomeCategoria(item: Lancamento) {
    if (item.tipo_transacao === TipoTransacao.RECEITA)
      return opcoes.data?.categorias_receita.find(c => c.id === item.receitas?.cat_receita_id)?.nome
    if (item.tipo_transacao === TipoTransacao.DESPESA)
      return opcoes.data?.categorias_despesa.find(c => c.id === item.despesas?.cat_despesa_id)?.nome
  }

  const columns: Column<Lancamento>[] = [
    {
      key: "data_transacao",
      header: "Data",
      sortable: true,
      className: "whitespace-nowrap",
      render: (item) => <span className="text-sm">{formatarDataCivil(item.data_transacao)}</span>,
    },
    {
      key: "tipo_transacao",
      header: "Tipo",
      render: (item) => (
        <Badge variant={APARENCIA[item.tipo_transacao].badge}>
          {TIPO_LABELS[item.tipo_transacao]}
        </Badge>
      ),
    },
    {
      key: "valor",
      header: "Valor",
      sortable: true,
      className: "sm:whitespace-nowrap",
      render: (item) => (
        <span className={`font-mono font-medium ${APARENCIA[item.tipo_transacao].cor}`}>
          {Number(item.valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
        </span>
      ),
    },
    {
      key: "conta",
      header: somenteTransferencias ? "Origem → destino" : "Conta",
      className: "sm:min-w-40",
      render: (item) => <span>{item.contas?.descricao ?? "—"}{item.conta_destino ? ` → ${item.conta_destino.descricao}` : ""}</span>,
    },
    {
      key: "pessoa",
      header: "Pessoa",
      render: (item) => <span className="text-sm">{item.pessoas?.nome_completo ?? "—"}</span>,
    },
    somenteTransferencias ? {
      key: "observacao",
      header: "Obs.",
      render: (item) => <span className="text-xs text-muted-foreground truncate max-w-[150px] block">{item.observacao ?? "—"}</span>,
    } : {
      key: "subcategoria",
      header: "Subcategoria",
      render: (item) => item.receitas?.nome ?? item.despesas?.nome ?? "—",
    },
  ]

  const actions = (item: Lancamento) => (
    <>
      <Button variant="ghost" size="icon" aria-label="Visualizar lançamento" title="Visualizar lançamento" onClick={() => setVisualizando(item)}>
        <ICONES.visualizar size={16} aria-hidden="true" />
      </Button>
      <ComprovanteVinculado comprovante={item.comprovante} url={item.comprovante_url} somenteIcone />
      {canEdit && (
        <Button variant="ghost" size="icon" aria-label="Editar lançamento" title="Editar lançamento" onClick={() => openEdit(item)}>
          <ICONES.editar size={16} aria-hidden="true" />
        </Button>
      )}
      {canDelete && (
        <Button variant="ghost" size="icon" aria-label="Excluir lançamento" title="Excluir lançamento" onClick={() => setDeleteTarget(item)}>
          <ICONES.excluir size={16} className="text-destructive" aria-hidden="true" />
        </Button>
      )}
    </>
  )

  return (
    <div className="workspace">
      <CabecalhoArea area={area} description={somenteTransferencias ? "Movimentações entre contas" : "Gerencie os lançamentos financeiros"}>
        {canCreate && (
          <Button onClick={openCreate}><Plus size={18} className="mr-2" />{somenteTransferencias ? "Nova transferência" : "Novo Lançamento"}</Button>
        )}
      </CabecalhoArea>

      <FiltrosLancamentos filtros={filters} opcoes={opcoes.data} erroOpcoes={opcoes.isError} periodoInvalido={periodoInvalido}
        somenteTransferencias={somenteTransferencias} alterar={(novosFiltros) => {
          setFilters(novosFiltros)
          setPage(1)
        }} />

      {periodoInvalido ? null : isLoading ? (
        <div className="py-16 text-center text-muted-foreground">Carregando...</div>
      ) : isError ? (
        <p role="alert" className="py-8 text-center text-destructive">Não foi possível consultar os lançamentos.</p>
      ) : !meta || !lancamentos.length ? (
        <EmptyState icon={ICONES[area]} title={somenteTransferencias ? "Nenhuma transferência" : "Nenhum lançamento"}
          description={somenteTransferencias ? "Movimentações entre as contas selecionadas aparecem aqui." : "Nenhum lançamento encontrado"} />
      ) : (
        <DataTable data={lancamentos} registrosNoCelular
          columns={somenteTransferencias ? columns.filter(({ key }) => key !== "tipo_transacao" && key !== "pessoa") : columns}
          keyExtractor={(item) => item.id} actions={actions}
          serverPagination={{
            meta,
            pending: isPlaceholderData,
            onChange: (novaPagina, novoTamanho) => {
              setPage(novaPagina)
              setPageSize(novoTamanho)
            },
          }} />
      )}

      <DetalhesLancamento item={visualizando} categoria={visualizando ? nomeCategoria(visualizando) : undefined} fechar={() => setVisualizando(null)} />

      <Dialog open={dialogOpen} onOpenChange={(o) => !o && !upload.isPending && !salvar.isPending && closeDialog()}>
        <DialogContent aria-describedby={undefined} className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{somenteTransferencias ? (editing ? "Editar transferência" : "Nova transferência") : (editing ? "Editar Lançamento" : "Novo Lançamento")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className={somenteTransferencias ? "grid grid-cols-1 gap-4 sm:grid-cols-2" : "grid grid-cols-1 gap-4 sm:grid-cols-3"}>
              <div className="space-y-2">
                <Label htmlFor="data_transacao">Data *</Label>
                <Input id="data_transacao" type="date" {...form.register("data_transacao")} />
                {form.formState.errors.data_transacao && <p className="text-xs text-destructive">{form.formState.errors.data_transacao.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="valor">Valor (R$) *</Label>
                <Input id="valor" type="number" step="0.01" {...form.register("valor", { valueAsNumber: true })} />
                {form.formState.errors.valor && <p className="text-xs text-destructive">{form.formState.errors.valor.message}</p>}
              </div>
              {!somenteTransferencias && <div className="space-y-2">
                <Label>Tipo *</Label>
                <Select value={tipoWatch} onValueChange={(v) => form.setValue("tipo_transacao", v as TipoTransacao)}>
                  <SelectTrigger aria-label="Tipo"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(TIPO_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{transferencia ? "Conta de origem *" : "Conta *"}</Label>
                <Select value={origem} onValueChange={(v) => {
                  form.setValue("conta_id", v)
                  if (v === form.getValues("conta_destino_id")) form.setValue("conta_destino_id", "")
                }}>
                  <SelectTrigger aria-label={transferencia ? "Conta de origem" : "Conta"}><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {contas?.map((c) => <SelectItem key={c.id} value={c.id}>{c.descricao}</SelectItem>)}
                  </SelectContent>
                </Select>
                {form.formState.errors.conta_id && <p className="text-xs text-destructive">{form.formState.errors.conta_id.message}</p>}
              </div>
              {transferencia ? <div className="space-y-2">
                <Label>Conta de destino *</Label>
                <Select value={form.watch("conta_destino_id")} onValueChange={(v) => form.setValue("conta_destino_id", v, { shouldValidate: true })}>
                  <SelectTrigger aria-label="Conta de destino"><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {contas?.filter(c => c.id !== origem).map(c => <SelectItem key={c.id} value={c.id}>{c.descricao}</SelectItem>)}
                  </SelectContent>
                </Select>
                {form.formState.errors.conta_destino_id && <p className="text-xs text-destructive">{form.formState.errors.conta_destino_id.message}</p>}
              </div> : <div className="space-y-2">
                <Label>Ação</Label>
                <Select value={form.watch("acao_id") ?? ""} onValueChange={(v) => form.setValue("acao_id", v === "__none__" ? "" : v)}>
                  <SelectTrigger><SelectValue placeholder="Nenhuma" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Nenhuma</SelectItem>
                    {acoes?.map((a) => <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>}
            </div>
            {!transferencia && <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{tipoWatch === TipoTransacao.RECEITA ? "Tipo de Receita" : "Tipo de Despesa"}</Label>
                {tipoWatch === TipoTransacao.RECEITA ? (
                  <Select value={String(form.watch("receita_id") || "")} onValueChange={(v) => form.setValue("receita_id", Number(v))}>
                    <SelectTrigger><SelectValue placeholder="Nenhum" /></SelectTrigger>
                    <SelectContent>
                      {receitas?.map((r) => <SelectItem key={r.id} value={String(r.id)}>{r.nome}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <Select value={String(form.watch("despesa_id") || "")} onValueChange={(v) => form.setValue("despesa_id", Number(v))}>
                    <SelectTrigger><SelectValue placeholder="Nenhum" /></SelectTrigger>
                    <SelectContent>
                      {despesas?.map((d) => <SelectItem key={d.id} value={String(d.id)}>{d.nome}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="space-y-2">
                <Label>Pessoa</Label>
                <SeletorPessoa value={form.watch("pessoa_id") ?? ""} onChange={(v) => form.setValue("pessoa_id", v)} rotulo="Pessoa" opcoes={pessoas?.map(p => ({ id: p.id, nome: p.nome_completo }))} />
              </div>
            </div>}
            <div className="space-y-2">
              <Label htmlFor="observacao">Observação</Label>
              <Textarea id="observacao" {...form.register("observacao")} rows={2} />
            </div>
            <CampoComprovante comprovante={comprovante} url={urlAnterior} enviando={upload.isPending}
              selecionar={item => { setComprovante(item); setUrlAnterior(null) }}
              remover={() => { setComprovante(null); setUrlAnterior(null) }}
              enviar={arquivo => upload.mutate(arquivo)} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeDialog} disabled={upload.isPending || salvar.isPending}>Cancelar</Button>
              <Button type="submit" disabled={upload.isPending || salvar.isPending}>
                {salvar.isPending ? "Salvando..." : "Salvar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <DeleteDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
        loading={deleteMut.isPending}
        title="Excluir lançamento"
        description="Tem certeza que deseja excluir este lançamento? Esta ação não pode ser desfeita."
      />
    </div>
  )
}
