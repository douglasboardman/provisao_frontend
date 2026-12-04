import { useState } from 'react'
import { Input } from '../../components/ui/input'

export function dataHoraCivil(iso: string, fuso: string) {
  const partes = new Intl.DateTimeFormat('sv-SE', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso))
  const parte = (tipo: Intl.DateTimeFormatPartTypes) => partes.find(p => p.type === tipo)!.value
  return parte('year') + '-' + parte('month') + '-' + parte('day') + 'T' + parte('hour') + ':' + parte('minute')
}

// Examina os dois deslocamentos possíveis quando o relógio civil muda nesse dia.
export function instantesNoFuso(civil: string, fuso: string) {
  const base = Date.parse(civil + ':00Z')
  if (!Number.isFinite(base)) return []
  const deslocamentos = [-1, 0, 1].map(dia => {
    const amostra = base + dia * 86400000
    return Date.parse(dataHoraCivil(new Date(amostra).toISOString(), fuso) + ':00Z') - amostra
  })
  return [...new Set(deslocamentos)].map(d => new Date(base - d).toISOString())
    .filter(iso => dataHoraCivil(iso, fuso) === civil).sort()
}

export function DataHoraIgreja({ id, label, valor, fuso = 'UTC', required = false, alterar }: {
  id?: string; label: string; valor?: string | null; fuso?: string; required?: boolean; alterar: (iso: string | null) => void
}) {
  const [inexistente, setInexistente] = useState('')
  const exibido = inexistente || (valor ? dataHoraCivil(valor, fuso) : '')
  const opcoes = exibido ? instantesNoFuso(exibido, fuso) : []
  return <div><label className="grid gap-1 text-sm">{label} ({fuso})
    <Input id={id} required={required} type="datetime-local" value={exibido} onChange={e => {
      const civil = e.target.value
      const instantes = civil ? instantesNoFuso(civil, fuso) : []
      const invalido = !!civil && !instantes.length
      setInexistente(invalido ? civil : '')
      e.target.setCustomValidity(invalido ? 'Esse horário não existe no fuso da igreja.' : '')
      alterar(instantes[0] ?? null)
    }}/>
  </label>
    {inexistente && <p role="alert">Esse horário não existe no fuso da igreja.</p>}
    {opcoes.length > 1 && <label>Ocorrência do horário<select value={valor ? new Date(valor).toISOString() : opcoes[0]} onChange={e => alterar(e.target.value)}>
      {opcoes.map(iso => <option key={iso} value={iso}>{iso.slice(11, 16)} UTC</option>)}
    </select></label>}
  </div>
}
