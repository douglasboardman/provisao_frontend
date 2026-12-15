import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Button } from "../../components/ui/button"
import { Input } from "../../components/ui/input"
import { Label } from "../../components/ui/label"
import { MaskedInput } from "../../components/ui/masked-input"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "../../components/ui/select"
import { usePermissions } from "../../hooks/use-permissions"
import { toast } from "../../components/ui/use-toast"
import { igrejaApi } from "../../api/igreja"
import { ApiRequestError } from "../../api/client"
import { EstadoBrasil } from "../../types/enums"
import { useEffect, useRef, useState } from "react"
import { Image as ImageIcon, ImageOff, MapPin, Upload } from "lucide-react"
import { CabecalhoPainel } from "../../components/shared/Workspace"
import { ICONES } from "../../lib/icones"
import { useAuthStore } from "../../stores/auth"

const schema = z.object({
  nome: z.string().min(1, "Nome é obrigatório"),
  cnpj: z.string().optional().or(z.literal("")),
  logradouro: z.string().optional().or(z.literal("")),
  numero: z.string().optional().or(z.literal("")),
  complemento: z.string().optional().or(z.literal("")),
  bairro: z.string().optional().or(z.literal("")),
  cidade: z.string().optional().or(z.literal("")),
  estado: z.nativeEnum(EstadoBrasil).optional().or(z.literal("" as EstadoBrasil)),
})

type FormData = z.infer<typeof schema>

export function IgrejaPage() {
  const { canEdit } = usePermissions("igreja")
  const queryClient = useQueryClient()
  const igrejaId = useAuthStore(s => s.user?.igreja_id)
  const queryKey = ["igreja-me", igrejaId]

  const { data: igreja, isLoading } = useQuery({
    queryKey,
    queryFn: igrejaApi.getMe,
  })

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    values: {
      nome: igreja?.nome ?? "", cnpj: igreja?.cnpj ?? "", logradouro: igreja?.logradouro ?? "",
      numero: igreja?.numero ?? "", complemento: igreja?.complemento ?? "", bairro: igreja?.bairro ?? "",
      cidade: igreja?.cidade ?? "", estado: igreja?.estado ?? ("" as EstadoBrasil),
    },
  })

  const updateMut = useMutation({
    mutationFn: (d: FormData) => igrejaApi.updateMe({
      nome: d.nome,
      cnpj: d.cnpj || undefined,
      logradouro: d.logradouro || undefined,
      numero: d.numero || undefined,
      complemento: d.complemento || undefined,
      bairro: d.bairro || undefined,
      cidade: d.cidade || undefined,
      estado: d.estado || undefined,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["igreja-me"] })
      toast({ title: "Dados da igreja atualizados" })
    },
    onError: (e) => toast({ title: "Erro", description: e instanceof ApiRequestError ? e.messages[0] : "Erro ao atualizar", variant: "destructive" }),
  })

  if (isLoading) return <p role="status">Carregando dados da igreja…</p>
  if (!igreja) return <p role="alert">Não foi possível carregar o cadastro da igreja.</p>

  return (
    <div className="@container">
      <div className="grid gap-4 @min-[56rem]:grid-cols-[minmax(0,2fr)_minmax(21rem,1fr)]">
        <form onSubmit={form.handleSubmit((d) => updateMut.mutate(d))} className="surface flex flex-col gap-5">
          <CabecalhoPainel icone={ICONES.igreja} titulo="Dados da igreja" />
          <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(13rem,1fr)]">
            <div className="grid gap-2">
              <Label htmlFor="nome">Nome *</Label>
              <Input id="nome" {...form.register("nome")} disabled={!canEdit} aria-required="true" />
              {form.formState.errors.nome && <p role="alert">{form.formState.errors.nome.message}</p>}
            </div>
            <div className="grid content-start gap-2">
              <Label htmlFor="cnpj">CNPJ</Label>
              <MaskedInput id="cnpj" mask="cnpj" value={form.watch("cnpj") ?? ""} onValueChange={(raw) => form.setValue("cnpj", raw)} disabled={!canEdit} />
            </div>
          </div>

          <section className="space-y-4 border-t pt-5">
            <CabecalhoPainel icone={MapPin} titulo="Endereço" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div className="grid gap-2 sm:col-span-3">
                <Label htmlFor="logradouro">Logradouro</Label>
                <Input id="logradouro" {...form.register("logradouro")} disabled={!canEdit} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="numero">Número</Label>
                <Input id="numero" {...form.register("numero")} disabled={!canEdit} />
              </div>
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="complemento">Complemento</Label>
                <Input id="complemento" {...form.register("complemento")} disabled={!canEdit} />
              </div>
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="bairro">Bairro</Label>
                <Input id="bairro" {...form.register("bairro")} disabled={!canEdit} />
              </div>
              <div className="grid gap-2 sm:col-span-3">
                <Label htmlFor="cidade">Cidade</Label>
                <Input id="cidade" {...form.register("cidade")} disabled={!canEdit} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="estado">Estado</Label>
                <Select value={form.watch("estado") ?? ""} onValueChange={v => {
                  // O select nativo do Radix pode emitir um valor vazio ao carregar o cadastro.
                  if (v) form.setValue("estado", v as EstadoBrasil)
                }} disabled={!canEdit}>
                  <SelectTrigger id="estado"><SelectValue placeholder="UF" /></SelectTrigger>
                  <SelectContent>
                    {Object.values(EstadoBrasil).map((uf) => <SelectItem key={uf} value={uf}>{uf}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </section>

          {canEdit && <div className="mt-auto flex justify-end border-t pt-4">
            <Button type="submit" className="w-full sm:w-auto" disabled={updateMut.isPending}>
              <ICONES.salvar aria-hidden="true" />
              {updateMut.isPending ? "Salvando…" : "Salvar alterações"}
            </Button>
          </div>}
        </form>

        <CampoLogo key={igreja.id} nome={igreja.nome} url={igreja.url_logo} podeEditar={canEdit}
          aoSalvar={url_logo => queryClient.setQueryData<typeof igreja>(queryKey, anterior => anterior && { ...anterior, url_logo })} />
      </div>
    </div>
  )
}

const limiteLogo = 2 * 1024 * 1024

function CampoLogo({ nome, url, podeEditar, aoSalvar }: {
  nome: string
  url: string | null
  podeEditar: boolean
  aoSalvar: (url: string | null) => void
}) {
  const [selecao, selecionar] = useState<{ arquivo: File; previa?: string } | null>(null)
  const arquivo = selecao?.arquivo
  const previa = selecao?.previa
  const excedeLimite = !!arquivo && arquivo.size > limiteLogo
  const [falha, setFalha] = useState<string>()
  const entrada = useRef<HTMLInputElement>(null)
  const envio = useMutation({
    mutationFn: igrejaApi.uploadLogo,
    onSuccess: igreja => {
      aoSalvar(igreja.url_logo)
      setFalha(undefined)
      selecionar(null)
      if (entrada.current) entrada.current.value = ""
      toast({ title: "Logo da igreja atualizado" })
    },
  })
  useEffect(() => () => {
    if (previa) URL.revokeObjectURL(previa)
  }, [previa])

  const cadastrado = url?.startsWith('/uploads/') ? (import.meta.env.VITE_API_URL || 'http://localhost:3000') + url : url
  const src = previa ?? cadastrado
  const indisponivel = !!src && falha === src
  const Icone = indisponivel ? ImageOff : ImageIcon
  return <section className="surface flex flex-col gap-5" aria-label="Logo da igreja">
    <CabecalhoPainel icone={ImageIcon} titulo="Logo da igreja" />
    <div className="relative flex min-h-48 flex-1 items-center justify-center rounded-xl border border-dashed border-purple-muted bg-background p-4">
      {src && !indisponivel
        ? <img key={src} src={src} alt={previa ? "Prévia do novo logo" : `Logo da ${nome}`}
            onError={() => setFalha(src)} className="absolute inset-0 size-full object-contain p-4" />
        : <div className="flex flex-col items-center gap-3 text-center text-sm text-muted-foreground">
            <span className="rounded-xl bg-purple-muted/55 p-3 text-purple"><Icone aria-hidden="true" className="size-6" /></span>
            <p>{indisponivel ? "Não foi possível carregar a imagem." : "Nenhum logo cadastrado."}</p>
          </div>}
    </div>
    {podeEditar && <form className="space-y-4" onSubmit={e => {
      e.preventDefault()
      if (arquivo && !excedeLimite && !envio.isPending) envio.mutate(arquivo)
    }}>
      <div className="space-y-2">
        <input ref={entrada} type="file" className="hidden" aria-label="Selecionar imagem" accept="image/png,image/jpeg,image/webp"
          disabled={envio.isPending} onChange={e => {
            const arquivo = e.currentTarget.files?.[0]
            selecionar(arquivo ? {
              arquivo,
              previa: arquivo.size <= limiteLogo ? URL.createObjectURL?.(arquivo) : undefined,
            } : null)
            if (envio.isError) envio.reset()
          }} />
        <Button type="button" variant="outline" className="w-full" disabled={envio.isPending}
          aria-describedby="formatos-logo" onClick={() => entrada.current?.click()}>
          <Upload aria-hidden="true" />Selecionar imagem
        </Button>
        {arquivo && <div className="flex items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-1 text-sm">
          <span className="min-w-0 wrap-anywhere">{arquivo.name}</span>
          <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0" aria-label="Cancelar seleção"
            disabled={envio.isPending} onClick={() => {
              selecionar(null)
              if (entrada.current) entrada.current.value = ""
              envio.reset()
            }}>
            <ICONES.fechar aria-hidden="true" />
          </Button>
        </div>}
        <p id="formatos-logo" className="text-xs leading-relaxed text-muted-foreground">PNG, JPEG ou WebP de até 2 MB e 16 megapixels.</p>
        {excedeLimite && <p role="alert">Selecione uma imagem de até 2 MB.</p>}
        {envio.isError && <p role="alert">{envio.error instanceof ApiRequestError
          ? envio.error.messages[0] : "Não foi possível salvar o logo. Tente novamente."}</p>}
      </div>
      <div className="flex justify-end border-t pt-4">
        <Button type="submit" className="w-full sm:w-auto" disabled={!arquivo || excedeLimite || envio.isPending}>
          <ICONES.salvar aria-hidden="true" />{envio.isPending ? "Enviando…" : "Salvar logo"}
        </Button>
      </div>
    </form>}
  </section>
}
