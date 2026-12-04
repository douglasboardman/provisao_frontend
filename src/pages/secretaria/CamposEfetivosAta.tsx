import { DataHoraIgreja } from './DataHoraIgreja'
import type { EfetivosAta } from '../../api/secretaria'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { ICONES } from '../../lib/icones'
import { useRef, useState } from 'react'

export function CamposEfetivosAta({
  valor,
  alterar,
  localRegistrado, fuso,
}: {
  valor: EfetivosAta
  alterar: (v: EfetivosAta) => void
  fuso?: string
  localRegistrado?: string
}) {
  const [editarLocal, editar] = useState(false)
  const local = useRef<HTMLInputElement>(null)
  return (
    <fieldset id="efetivos" className="space-y-3">
      <legend className="font-semibold">Dados efetivos da ata</legend>
      <div className="grid gap-3 md:grid-cols-2">
        {(['inicio', 'fim'] as const).map((k) => (
          <DataHoraIgreja key={k} id={k === 'fim' ? 'encerramento-ata' : undefined}
            label={k === 'inicio' ? 'Data e hora de início' : 'Data e hora de encerramento'}
            valor={valor[k]} fuso={fuso} alterar={iso => alterar({ ...valor, [k]: iso ?? undefined })}/>
        ))}
        <div className="grid gap-1 text-sm">
          <label htmlFor="local-efetivo-ata">Local efetivo</label>
          <div className="flex"><Input id="local-efetivo-ata" ref={local} className="rounded-r-none" value={valor.local ?? localRegistrado ?? ''}
            readOnly={!editarLocal} maxLength={255} onChange={e => alterar({ ...valor, local: e.target.value })}
            onBlur={() => { editar(false); if (!valor.local?.trim()) alterar({ ...valor, local: undefined }) }}/>
            <Button type="button" variant="outline" className="rounded-l-none border-l-0" aria-label="Editar local efetivo"
              onClick={() => { editar(true); local.current?.focus() }}><ICONES.editar aria-hidden="true"/></Button></div>
        </div>
      </div>
    </fieldset>
  )
}
