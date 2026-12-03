import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { PreviaDecisao } from '../../api/secretaria'
import { ApiRequestError } from '../../api/client'
import { Button } from '../../components/ui/button'

export function useConferenciaDecisao(chave: readonly unknown[], habilitada: boolean, consultar: () => Promise<PreviaDecisao>) {
  const [aceite, definirAceite] = useState('')
  const consulta = useQuery({ queryKey: chave, queryFn: consultar, enabled: habilitada, gcTime: 0,
    retry: false, refetchOnMount: 'always', refetchOnWindowFocus: true })
  const previa = habilitada && consulta.isSuccess && !consulta.isFetching ? consulta.data : undefined
  const revisao = previa && JSON.stringify([...chave, previa.conferencia.sha256])
  const aceitar = (marcado: boolean) => definirAceite(marcado && revisao ? revisao : '')
  function atualizar() {
    definirAceite('')
    void consulta.refetch()
  }
  function conferirErro(erro: unknown) {
    if (erro instanceof ApiRequestError && [401, 403, 404, 409].includes(erro.statusCode)) atualizar()
  }
  return { previa, erro: consulta.error, aceitar, aceita: previa && revisao === aceite ? previa.conferencia : undefined,
    consultar: atualizar, conferirErro }
}

export function ConferirDecisao({ dados }: { dados: ReturnType<typeof useConferenciaDecisao> }) {
  const { previa } = dados
  const [arquivoPdf, definirArquivo] = useState<{ previa: PreviaDecisao; url: string }>()
  const url = arquivoPdf?.previa === previa ? arquivoPdf?.url : undefined
  useEffect(() => {
    if (!previa) return
    const bytes = Uint8Array.from(atob(previa.pdf), c => c.charCodeAt(0))
    const arquivo = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
    definirArquivo({ previa, url: arquivo })
    return () => URL.revokeObjectURL(arquivo)
  }, [previa])
  return <section className="space-y-2" aria-label="Conferência do documento">
    {dados.erro ? <p role="alert">{dados.erro.message}</p> : !previa && <p role="status">Preparando o PDF para conferência…</p>}
    {previa && url && <>
      <p>{previa.numero}</p>
      <object className="h-96 w-full" aria-label="Documento para conferência" data={url} type="application/pdf"/>
      <a className="underline" href={url} target="_blank" rel="noreferrer">Abrir PDF para conferência</a>
      {!!previa.anexos.length && <details><summary>Anexos da revisão ({previa.anexos.length})</summary>
        <ul>{previa.anexos.map(a => <li key={a.nome + a.sha256} className="break-all">{a.nome} · SHA-256 {a.sha256}</li>)}</ul></details>}
      <label className="flex items-center gap-2"><input type="checkbox" checked={!!dados.aceita}
        onChange={e => dados.aceitar(e.target.checked)}/>Conferi esta revisão do documento</label>
    </>}
    {(previa || dados.erro) && <Button type="button" variant="outline" onClick={dados.consultar}>Atualizar conferência</Button>}
  </section>
}
