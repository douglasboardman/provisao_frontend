import { useDeferredValue, useEffect, useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Upload } from "lucide-react"
import { lancamentosApi } from "../../api/lancamentos"
import { Button } from "../../components/ui/button"
import { Input } from "../../components/ui/input"
import { ICONES } from "../../lib/icones"
import type { ComprovanteLancamento } from "../../types/models"

export function ComprovanteVinculado({ comprovante, url, somenteIcone = false }: {
  comprovante?: ComprovanteLancamento | null
  url?: string | null
  somenteIcone?: boolean
}) {
  const href = comprovante ? lancamentosApi.urlComprovante(comprovante.id) : url && /^https?:\/\//i.test(url) ? url : null
  if (!href) return null
  const destino = comprovante ? {} : { target: "_blank", rel: "noopener noreferrer" }
  if (somenteIcone) return (
    <Button asChild variant="ghost" size="icon">
      <a href={href} {...destino} aria-label="Abrir comprovante" title="Abrir comprovante">
        <ICONES.comprovante size={16} aria-hidden="true" />
      </a>
    </Button>
  )
  return (
    <a href={href} {...destino} className="inline-flex min-w-0 items-center gap-2 underline underline-offset-4">
      <ICONES.comprovante size={15} className="shrink-0" aria-hidden="true" />
      <span className="break-all">{comprovante?.nome ?? "Comprovante anterior"}</span>
    </a>
  )
}

interface CampoProps {
  comprovante: ComprovanteLancamento | null
  url: string | null
  enviando: boolean
  selecionar: (item: ComprovanteLancamento) => void
  remover: () => void
  enviar: (arquivo: File) => void
}

export function CampoComprovante({ comprovante, url, enviando, selecionar, remover, enviar }: CampoProps) {
  const input = useRef<HTMLInputElement>(null)
  const lista = useRef<HTMLElement>(null)
  const [opcoes, setOpcoes] = useState(false)
  const [acervo, setAcervo] = useState(false)
  const [busca, setBusca] = useState("")
  const [pagina, setPagina] = useState(1)
  const termo = useDeferredValue(busca)
  const consulta = useQuery({
    queryKey: ["lancamentos", "comprovantes", termo, pagina],
    queryFn: () => lancamentosApi.listarComprovantes(termo, pagina),
    enabled: acervo,
  })

  useEffect(() => {
    if (acervo) lista.current?.scrollIntoView({ block: "nearest" })
  }, [acervo, consulta.isSuccess])

  return (
    <div className="space-y-2">
      {comprovante || url ? (
        <div className="flex items-center justify-between gap-2 rounded-md border p-2 text-sm">
          <ComprovanteVinculado comprovante={comprovante} url={url} />
          <Button type="button" variant="ghost" size="icon" aria-label="Remover vínculo do comprovante" onClick={remover} disabled={enviando}>
            <ICONES.fechar size={16} aria-hidden="true" />
          </Button>
        </div>
      ) : null}
      <Button type="button" variant="outline" aria-expanded={opcoes} disabled={enviando} onClick={() => {
        setOpcoes(!opcoes)
        if (opcoes) setAcervo(false)
      }}>
        <ICONES.comprovante size={16} aria-hidden="true" />
        {enviando ? "Enviando PDF…" : comprovante || url ? "Trocar comprovante" : "Adicionar comprovante"}
      </Button>
      <input ref={input} type="file" accept="application/pdf,.pdf" aria-label="Selecionar PDF do computador" className="hidden" onChange={(e) => {
        const arquivo = e.currentTarget.files?.[0]
        e.currentTarget.value = ""
        if (arquivo) {
          setAcervo(false)
          setOpcoes(false)
          enviar(arquivo)
        }
      }} />
      {opcoes && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => input.current?.click()}>
            <Upload size={16} aria-hidden="true" /> Deste Computador
          </Button>
          <Button type="button" variant="outline" aria-expanded={acervo} onClick={() => setAcervo(!acervo)}>
            <ICONES.acervo size={16} aria-hidden="true" /> Do Acervo
          </Button>
        </div>
      )}
      {acervo && (
        <section ref={lista} aria-label="Acervo de comprovantes" className="space-y-2 rounded-md border p-3">
          <Input aria-label="Buscar comprovante pelo nome" placeholder="Buscar pelo nome" value={busca} maxLength={120}
            onChange={e => { setBusca(e.target.value); setPagina(1) }} />
          {consulta.isLoading && <p role="status" className="text-sm text-muted-foreground">Carregando comprovantes…</p>}
          {consulta.isError && <p role="alert" className="text-sm text-destructive">Não foi possível consultar o acervo.</p>}
          {consulta.data?.data.length === 0 && <p className="text-sm text-muted-foreground">Nenhum comprovante encontrado.</p>}
          {consulta.data && consulta.data.data.length > 0 && (
            <ul className="max-h-48 divide-y overflow-y-auto">
              {consulta.data.data.map(item => (
                <li key={item.id}>
                  <button type="button" className="flex w-full flex-col gap-1 rounded px-2 py-2 text-left text-sm hover:bg-muted focus-visible:outline focus-visible:outline-2"
                    onClick={() => { selecionar(item); setOpcoes(false); setAcervo(false) }}>
                    <span className="break-all font-medium">{item.nome}</span>
                    <span className="text-xs text-muted-foreground">
                      Incluído em {new Date(item.created_at).toLocaleDateString("pt-BR")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {consulta.data && consulta.data.meta.total_pages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button type="button" size="sm" variant="outline" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>Anterior</Button>
              <span className="text-xs text-muted-foreground">Página {pagina} de {consulta.data.meta.total_pages}</span>
              <Button type="button" size="sm" variant="outline" disabled={pagina >= consulta.data.meta.total_pages} onClick={() => setPagina(pagina + 1)}>Próxima</Button>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
