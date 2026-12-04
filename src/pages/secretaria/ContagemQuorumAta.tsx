import { useState } from 'react'
import { listaGeral, type ComparecimentoAta, type EfetivosAta, type ListaComparecentes } from '../../api/secretaria'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { Check } from './formulario'

const contagens = [
  ['presentes', 'Total de presentes na ata'],
  ['membros_presentes', 'Membros da igreja presentes'],
  ['habilitados_presentes', 'Presentes habilitados para quórum'],
  ['universo', 'Universo de habilitados'],
  ['pastores_presentes', 'Pastores presentes'],
  ['regentes_presentes', 'Presbíteros regentes presentes'],
  ['regentes_exercicio', 'Presbíteros regentes em exercício'],
  ['minimo_declarado', 'Quórum mínimo declarado na ata'],
] as const

export function ComparecimentoRegistrado({ registro, efetivos, listas = [] }: {
  registro?: ComparecimentoAta; efetivos?: EfetivosAta; listas?: ListaComparecentes[]
}) {
  const preenchidas = contagens.filter(([k]) => efetivos?.[k] != null)
  if (!registro && !preenchidas.length) return null
  return <section aria-label="Comparecimento e quórum" className="space-y-2"><h4 className="font-semibold">Comparecimento e quórum</h4>
    {registro && <>
      <p>Pessoas distintas nas listas · {new Set(Object.values(registro.listas).flat()).size}</p>
      <p>Contagem {registro.automatico ? 'obtida pelas listas' : 'informada na ata'}</p>
      <dl>{[listaGeral, ...listas].map(lista => {
        const pessoas = registro.listas[lista.id] ?? []
        return <div key={lista.id}><dt className="font-medium">{lista.nome}</dt>
          <dd>{pessoas.length ? pessoas.map(id => registro.nomes?.[id] ?? 'Nome indisponível').join(', ') : 'Nenhum comparecente'}</dd></div>
      })}</dl>
    </>}
    {preenchidas.map(([k, label]) => <p key={k}>{label} · {efetivos?.[k]}</p>)}
  </section>
}

interface Props {
  automatico: boolean
  definirAutomatico: (automatico: boolean) => void
  valor: EfetivosAta
  alterar: (valor: EfetivosAta) => void
  apurados?: EfetivosAta
  quorum?: { minimo: number; atingido: boolean } | null
  formula?: string
  minimoReuniao?: number
  conselho: boolean
}

export function ContagemQuorumAta({ automatico, definirAutomatico, valor, alterar, apurados, quorum, formula, minimoReuniao, conselho }: Props) {
  const [detalhado, detalhar] = useState(false)
  const minimoDeclarado = !formula || formula === 'Pendente'
  const minimo = quorum?.minimo ?? (minimoDeclarado ? valor.minimo_declarado ?? minimoReuniao : undefined)
  const campos = contagens.filter(([k]) => {
    if (k === 'membros_presentes') return automatico
    if (k === 'minimo_declarado') return minimoDeclarado
    if (k === 'pastores_presentes' || k === 'regentes_presentes' || k === 'regentes_exercicio') return conselho
    return true
  })
  return <fieldset id="quorum-ata" tabIndex={-1} className="min-w-0 space-y-2"><legend className="font-semibold">Apuração do quórum</legend>
    <Check label="Obter pela lista de comparecentes" checked={automatico} onChange={ativo => {
      definirAutomatico(ativo)
      detalhar(false)
    }}/>
    <p className="text-sm text-muted-foreground">{automatico
      ? 'As listas determinam o total de presentes. A regra da reunião determina quem conta para o quórum.'
      : 'Informe as contagens da ata. Alterar uma lista mantém os números informados.'}</p>
    <div role="status" className="space-y-1 text-sm">
      {automatico && <p>Habilitados presentes · {apurados?.habilitados_presentes ?? 'A apurar'}</p>}
      <p>Quórum mínimo · {minimo || 'A apurar'}{quorum && (quorum.atingido ? ' · Atingido' : ' · Não atingido')}</p>
    </div>
    {automatico && <Button type="button" variant="outline" aria-controls="contagens-ata" aria-expanded={detalhado}
      onClick={() => detalhar(!detalhado)}>{detalhado ? 'Recolher presenças e quórum' : 'Detalhar presenças e quórum'}</Button>}
    <div id="contagens-ata" hidden={automatico && !detalhado}>
      {formula && <p className="mb-2 text-sm">Regra da convocação · {formula}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {campos.map(([k, label]) => {
          const calculado = automatico && k !== 'minimo_declarado'
          return <label key={k} className="min-w-0 text-sm">{label}<Input type="number" min={0} readOnly={calculado}
            value={(calculado ? apurados : valor)?.[k] ?? ''}
            onChange={e => alterar({ ...valor, [k]: e.target.value === '' ? undefined : Number(e.target.value) })}/></label>
        })}
      </div>
    </div>
  </fieldset>
}
