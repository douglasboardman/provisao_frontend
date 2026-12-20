import { useEffect } from 'react'
import { TriangleAlert } from 'lucide-react'
import type { TransicaoMandato } from '../../api/autorizacao'
import { Button } from '../../components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../components/ui/dialog'
import { ICONES } from '../../lib/icones'
import { useAuthStore } from '../../stores/auth'

const data = (dia: string) => dia.split('-').reverse().join('/')
const chave = (aviso: TransicaoMandato) => [aviso.cargo, aviso.contexto, aviso.encerramento].join('|')

function cargoNoOrgao(aviso: TransicaoMandato) {
  const artigo = aviso.tipo_orgao === 'CONSELHO' || /^ministério\b/i.test(aviso.contexto) ? 'do' : 'da'
  return `${aviso.cargo} ${artigo} ${aviso.contexto}`
}

function prazo(aviso: TransicaoMandato) {
  return aviso.dias_restantes === 1 ? `hoje (${data(aviso.ultimo_dia)})`
    : `em ${aviso.dias_restantes} dias (${data(aviso.ultimo_dia)})`
}

export function AvisosTransicao({ avisos }: { avisos: TransicaoMandato[] }) {
  const verificar = useAuthStore(s => s.verificarTransicao)
  const concluir = useAuthStore(s => s.concluirAviso)
  const urgentes = avisos.filter(a => a.alertar_login)
  useEffect(() => {
    if (verificar && !urgentes.length) concluir()
  }, [verificar, urgentes.length, concluir])

  if (!avisos.length) return null
  return <>
    <section aria-labelledby="titulo-transicao" className="min-w-0 space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950 sm:p-5">
      <h2 id="titulo-transicao" className="flex items-center gap-2 text-lg font-semibold">
        <ICONES.avisos aria-hidden className="size-5 shrink-0 text-amber-700" />Período de Transição
      </h2>
      <ul className="divide-y divide-amber-200">
        {avisos.map(aviso => <li key={chave(aviso)} className="wrap-anywhere py-2 first:pt-0 last:pb-0">
          Seu mandato como <strong>{cargoNoOrgao(aviso)}</strong> encerrou em <strong>{data(aviso.encerramento)}</strong>{aviso.ata && <> (cf. {aviso.ata})</>}.{' '}
          O período de regularização e transição se encerra <strong>{prazo(aviso)}</strong>.
        </li>)}
      </ul>
      <p>Formalize a designação do novo titular ou a recondução do atual o quanto antes. Ao fim do prazo, as permissões vinculadas ao mandato serão suspensas.</p>
    </section>
    <Dialog open={verificar && urgentes.length > 0} onOpenChange={aberto => { if (!aberto) concluir() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3 pr-6">
            <TriangleAlert aria-hidden className="size-6 shrink-0 text-amber-700" />Fim do período de transição
          </DialogTitle>
          <DialogDescription>Formalize a designação do novo titular ou a recondução do atual antes do fim do prazo para evitar a suspensão das permissões.</DialogDescription>
        </DialogHeader>
        <ul className="min-w-0 divide-y divide-amber-200 rounded-lg border border-amber-200 bg-amber-50 px-4 text-sm text-amber-950">
          {urgentes.map(aviso => <li key={chave(aviso)} className="wrap-anywhere py-3">
            <strong>{cargoNoOrgao(aviso)}</strong>
            <p>O prazo termina {prazo(aviso)}.</p>
          </li>)}
        </ul>
        <DialogFooter><DialogClose asChild><Button>Entendi</Button></DialogClose></DialogFooter>
      </DialogContent>
    </Dialog>
  </>
}
