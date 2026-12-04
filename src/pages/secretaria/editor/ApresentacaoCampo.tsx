import { useId, useState } from 'react'
import { amostra, apresentar, type DefinicaoCampo, type ReferenciaCampo } from '../../../api/campos'

const modos = {
  em_linha: 'Em linha',
  em_linha_numerada: 'Em linha com numeração',
  lista_marcadores: 'Lista com marcadores',
  lista_numerada: 'Lista numerada',
} as const

export type FormatoCampo = Pick<ReferenciaCampo, 'apresentacao' | 'indice'>

export function ApresentacaoCampo({ formato, alterar, multiplo, grupoObrigatorio = false }: {
  formato: FormatoCampo
  alterar: (formato: FormatoCampo) => void
  multiplo: boolean
  grupoObrigatorio?: boolean
}) {
  const grupo = multiplo && formato.apresentacao !== 'individual'
  const nome = useId()
  return <>
    <label><input role="switch" type="checkbox" disabled={!multiplo || grupoObrigatorio} checked={grupo}
      onChange={e => alterar({ apresentacao: e.target.checked ? 'em_linha' : 'individual' })}/> Exibir em grupo</label>
    {multiplo && (grupo ? <fieldset><legend>Apresentação do grupo</legend>
      {(Object.keys(modos) as (keyof typeof modos)[]).map(modo => <label key={modo} className="block">
        <input type="radio" name={nome} checked={formato.apresentacao === modo} onChange={() => alterar({ apresentacao: modo })}/> {modos[modo]}
      </label>)}
    </fieldset> : <label>Posição do item <input type="number" min={1} max={1000} value={(formato.indice ?? 0) + 1}
      onChange={e => alterar({ apresentacao: 'individual', indice: Math.max(0, Math.min(999, Number(e.target.value) - 1)) })}/></label>)}
  </>
}

export function AmostraCampo({ campo, uso }: { campo: DefinicaoCampo; uso: ReferenciaCampo }) {
  const [quantidade, contar] = useState(3)
  return <div className="rounded bg-muted p-3"><label>Amostra {campo.multiplo && <select aria-label="Quantidade na amostra"
    value={quantidade} onChange={e => contar(Number(e.target.value))}>{[0,1,2,3].map(n => <option key={n} value={n}>{n} {n === 1 ? 'item' : 'itens'}</option>)}</select>}</label>
    <div className="whitespace-pre-line" data-testid="amostra-campo">{apresentar(uso, amostra(campo, quantidade))}</div></div>
}
