import { useState } from 'react'
import { secretariaApi, type DocumentoDetalhe } from '../../api/secretaria'
import { Button } from '../../components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '../../components/ui/dialog'
import { ConferirDecisao, useConferenciaDecisao } from './ConferenciaDecisao'
import { useComando } from './formulario'
import { ApiRequestError } from '../../api/client'

export function aprovadaPelosPresentes(d: DocumentoDetalhe) {
  const versao = d.versoes.find(v => v.numero === d.versao_atual)
  const decisao = versao?.deliberacoes?.[versao.deliberacoes.length - 1]
  return d.tipo === 'ATA' && !!d.encaminhado_em && decisao?.resultado === 'APROVADA'
    && !!decisao.impressao_conferida && decisao.revisao_conteudo === versao?.revisao_conteudo
}

type Acao = 'leitura' | 'ELETRONICA' | 'FISICA'
const rotulos = { leitura: 'Aprovar ata', ELETRONICA: 'Encaminhar para assinaturas eletrônicas', FISICA: 'Encaminhar para assinatura física' }

export function AcoesAprovacaoAta({ documento: d, identidade, abrirLeitura, assinaturas, editar, atualizado }: {
  documento: DocumentoDetalhe; identidade: string; abrirLeitura: boolean; assinaturas: boolean; editar: () => void; atualizado: () => void
}) {
  const aprovada = aprovadaPelosPresentes(d)
  const [acao, escolher] = useState<Acao | null>(abrirLeitura && !aprovada ? 'leitura' : null)
  const [confirmou, confirmar] = useState(false)
  const comando = acao === 'leitura' ? 'aprovar-leitura' : 'coletar-ata'
  const conferencia = useConferenciaDecisao(['secretaria', identidade, d.id, d.revisao, comando], !!acao,
    () => secretariaApi.conferencia(d.id, d.revisao, comando))
  const enviar = useComando(async (dados: { acao: string; revisao: number; conferencia?: typeof conferencia.aceita; modalidade?: string; autoridade?: string; evidencia?: string }) => {
    const { acao, ...corpo } = dados
    return secretariaApi.comando(d.id, acao, corpo)
  }, () => { escolher(null); atualizado() }, d.id)
  const pendencias = d.tramitacao?.pendencias ?? []
  const impedimento = pendencias[0]?.mensagem || (d.tramitacao?.data_futura ? 'A data da ata ainda é futura.' : '')
  function abrir(a: Acao) { confirmar(false); enviar.reset(); escolher(a) }
  const retomada = useComando((dados: { revisao: number }) => secretariaApi.comando(d.id, 'retomar-ata', dados), editar, d.id)
  const ocupado = enviar.isPending || retomada.isPending
  const retomar = () => retomada.mutate({ revisao: d.revisao })
  return <>
    <Button type="button" variant="outline" disabled={ocupado} onClick={aprovada ? retomar : editar}>Retomar edição</Button>
    {aprovada ? assinaturas && (['ELETRONICA','FISICA'] as const).map(a =>
      <Button key={a} type="button" disabled={!!impedimento || ocupado} onClick={() => abrir(a)}>{rotulos[a]}</Button>) :
      <Button type="button" disabled={!!impedimento} onClick={() => abrir('leitura')}>Aprovar ata</Button>}
    {retomada.error && <p role="alert">{retomada.error.message}</p>}
    {enviar.error && !acao && <p role="alert">{enviar.error.message}</p>}
    {acao && <Dialog open onOpenChange={aberto => { if (!aberto && !enviar.isPending) escolher(null) }}>
      <DialogContent className="max-h-[90dvh] max-w-3xl overflow-y-auto" aria-describedby={undefined}>
        <DialogTitle>{rotulos[acao]}</DialogTitle>
        <ConferirDecisao dados={conferencia}/>
        {acao === 'leitura' && <label className="flex items-center gap-2"><input type="checkbox" checked={confirmou}
          onChange={e => confirmar(e.target.checked)}/>A ata foi lida e aprovada pelos presentes na reunião.</label>}
        {acao === 'FISICA' && <p>Após a coleta, anexe a via assinada e registre a conferência para expedir a ata.</p>}
        {enviar.error instanceof ApiRequestError && enviar.error.messages.length > 1
          ? <ul role="alert" className="list-disc space-y-1 pl-5 text-destructive">
            {enviar.error.messages.map(mensagem => <li key={mensagem}>{mensagem}</li>)}
          </ul>
          : enviar.error && <p role="alert" className="text-destructive">{enviar.error.message}</p>}
        <Button type="button" disabled={enviar.isPending || !conferencia.aceita || acao === 'leitura' && !confirmou || !!impedimento}
          onClick={() => enviar.mutate({ acao: comando, revisao: d.revisao, conferencia: conferencia.aceita,
            autoridade: 'Presentes na reunião', evidencia: acao === 'leitura' ? 'O redator confirmou a leitura e a aprovação pelos presentes.' : rotulos[acao],
            ...(acao !== 'leitura' && { modalidade: acao }) }, { onError: conferencia.conferirErro })}>
          {acao === 'leitura' ? 'Registrar aprovação dos presentes' : rotulos[acao]}
        </Button>
      </DialogContent>
    </Dialog>}
  </>
}
