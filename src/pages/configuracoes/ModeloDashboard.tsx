import { useId } from 'react'
import { modelosDashboard, type ModeloDashboard } from '../../api/dashboard'

export function SeletorDashboard({ valor, selecionar }: { valor: ModeloDashboard; selecionar: (modelo: ModeloDashboard) => void }) {
  const id = useId()
  return <div className="grid w-full max-w-sm gap-1 text-sm font-medium">
    <label htmlFor={id}>Modelo de dashboard</label>
    <select id={id} className="h-10 w-full rounded-md border border-input bg-card px-3" value={valor}
      onChange={e => selecionar(e.target.value as ModeloDashboard)}>
      {Object.entries(modelosDashboard).map(([id, nome]) => <option value={id} key={id}>{nome}</option>)}
    </select>
  </div>
}
