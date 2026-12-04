import { DataHoraIgreja } from './DataHoraIgreja'
import type { EfetivosAta } from '../../api/secretaria'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { ICONES } from '../../lib/icones'
import { useRef, useState } from 'react'
import { Check } from './formulario'

export function CamposEfetivosAta({
  valor,
  alterar,
  conselho,
  minimoDeclarado, fuso,
  localRegistrado, automatico, definirAutomatico, contagem, quorum,
}: {
  valor: EfetivosAta
  alterar: (v: EfetivosAta) => void
  conselho: boolean
  fuso?: string
  minimoDeclarado: boolean
  localRegistrado?: string
  automatico: boolean
  definirAutomatico: (automatico: boolean) => void
  contagem?: EfetivosAta
  quorum?: { minimo: number; atingido: boolean } | null
}) {
  const [editarLocal, editar] = useState(false)
  const [detalhado, detalhar] = useState(false)
  const local = useRef<HTMLInputElement>(null)
  const contagens: Partial<Record<keyof EfetivosAta, string>> = {
    presentes: 'Total de presentes na lista de presença',
    ...(automatico && { membros_presentes: 'Membros da igreja presentes' }),
    habilitados_presentes: 'Presentes habilitados para quórum',
    universo: 'Total de membros habilitados',
    ...(minimoDeclarado && { minimo_declarado: 'Quórum mínimo declarado na ata' }),
    ...(conselho && {
      pastores_presentes: 'Pastores presentes',
      regentes_presentes: 'Presbíteros regentes presentes',
      regentes_exercicio: 'Presbíteros regentes em exercício',
    }),
  }
  return (
    <fieldset id="efetivos" className="space-y-3">
      <legend className="font-semibold">Dados efetivos da ata</legend>
      <div className="grid gap-3 md:grid-cols-2">
        {(['inicio', 'fim'] as const).map((k) => (
          <DataHoraIgreja key={k} label={k === 'inicio' ? 'Data e hora de início' : 'Data e hora de encerramento'}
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
        <div className="space-y-2 md:col-span-full">
          {automatico && <>
            <Button type="button" variant="outline" aria-expanded={detalhado} aria-controls="contagens-ata"
              onClick={() => detalhar(!detalhado)}>{detalhado ? 'Recolher presenças e quórum' : 'Detalhar presenças e quórum'}</Button>
            <p role="status">Quórum mínimo: {quorum ? `${quorum.minimo} · ${quorum.atingido ? 'Atingido' : 'Não atingido'}` : 'A apurar'}</p>
          </>}
          <div id="contagens-ata" hidden={automatico && !detalhado}><div className="grid gap-3 md:grid-cols-2">
            <div className="col-span-full"><Check label="Obter pela lista de comparecentes" checked={automatico} onChange={ativo => {
              detalhar(false)
              definirAutomatico(ativo)
            }}/></div>
            {Object.entries(contagens).map(([k, label]) => {
              const calculado = automatico && k !== 'minimo_declarado'
              const chave = k as keyof EfetivosAta
              return <label key={k} className="grid gap-1 text-sm">{label}<Input type="number" min={0} readOnly={calculado}
                value={(calculado ? contagem : valor)?.[chave] ?? ''} onChange={e => alterar({ ...valor, [k]: e.target.value === '' ? undefined : Number(e.target.value) })}/></label>
            })}
          </div></div>
        </div>
      </div>
    </fieldset>
  )
}
