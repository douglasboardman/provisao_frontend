import { useRef, useState } from 'react'
import type { ComparecimentoAta, ListaComparecentes } from '../../api/secretaria'
import { SeletorPessoa } from '../../components/shared/SeletorPessoa'
import { Button } from '../../components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogTitle } from '../../components/ui/dialog'
import { Input } from '../../components/ui/input'

import { listaGeral } from '../../api/secretaria'

export function ConfigurarListas({ listas, alterar, emUso }: { emUso: string[]; listas: ListaComparecentes[]; alterar: (listas: ListaComparecentes[]) => void }) {
  const [nome, nomear] = useState('')
  const repetido = [listaGeral, ...listas].some(l => l.nome.toLocaleLowerCase('pt-BR') === nome.trim().toLocaleLowerCase('pt-BR'))
  function adicionar() {
    if (!nome.trim() || repetido || listas.length >= 30) return
    alterar([...listas, { id: crypto.randomUUID(), nome: nome.trim() }])
    nomear('')
  }
  return <fieldset className="space-y-2"><legend className="font-semibold">Listas de comparecentes</legend>
    <label className="grid gap-1 text-sm">Nome da lista<Input value={nome} maxLength={120} onChange={e => nomear(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); adicionar() } }}/></label>
    <Button type="button" variant="outline" disabled={!nome.trim() || repetido || listas.length >= 30} onClick={adicionar}>Adicionar lista</Button>
    <p className="text-sm">A lista geral é independente das listas nomeadas. Cada pessoa conta uma vez no total das listas.</p>
    <ul><li>{listaGeral.nome}</li>{listas.map(l => <li className="flex items-center justify-between" key={l.id}>{l.nome}
      <Button type="button" variant="ghost" disabled={emUso.includes(l.id)} title={emUso.includes(l.id) ? 'Remova primeiro as referências no texto e nas regras de exigência.' : undefined} aria-label={'Remover lista ' + l.nome} onClick={() => alterar(listas.filter(i => i.id !== l.id))}>Remover</Button></li>)}</ul>
  </fieldset>
}

export function ListasComparecentes({ listas, valor, pessoas, carregando, alterar, listaInicial, somenteNomeadas }: {
  listaInicial?: string; somenteNomeadas?: boolean
  listas: ListaComparecentes[]; valor: ComparecimentoAta; pessoas: { id: string; nome: string }[]; carregando: boolean
  alterar: (valor: ComparecimentoAta) => void
}) {
  const [aberta, abrir] = useState<string | undefined>(listaInicial)
  const secao = useRef<HTMLDivElement>(null)
  const opcoes = somenteNomeadas ? listas : [listaGeral, ...listas]
  const lista = opcoes.find(l => l.id === aberta)
  const ids = lista ? valor.listas[lista.id] ?? [] : []
  const nomes = new Map(pessoas.map(p => [p.id, p.nome]))
  function preencher(selecao: string[]) {
    if (lista) alterar({ ...valor, listas: { ...valor.listas, [lista.id]: selecao } })
  }
  return <div ref={secao} id="comparecentes" className="grid gap-2">{!somenteNomeadas && <p className="text-sm">Pessoas distintas nas listas · {new Set(Object.values(valor.listas).flat()).size}</p>}{opcoes.map(l => <Button type="button" variant="outline" id={'valor-'+l.id} key={l.id}
    className="justify-between" onClick={() => abrir(l.id)}>{l.nome}<span>{valor.listas[l.id]?.length ?? 0}</span></Button>)}
    {lista && <Dialog open onOpenChange={v => { if (!v) abrir(undefined) }}><DialogContent aria-describedby={undefined}
      onCloseAutoFocus={evento => {
        const botao = secao.current?.querySelector<HTMLButtonElement>('#' + CSS.escape('valor-' + lista.id))
        if (botao) {
          evento.preventDefault()
          botao.focus()
        }
      }}>
      <DialogTitle>{lista.nome}</DialogTitle>
      <label className="grid gap-1">Pesquisar pessoa<SeletorPessoa rotulo="Pesquisar pessoa" value="" carregando={carregando}
        opcoes={pessoas.filter(p => !ids.includes(p.id))} onChange={id => { if (id && !ids.includes(id)) preencher([...ids, id]) }}/></label>
      <div className="max-h-[44vh] overflow-auto"><table className="w-full text-left text-sm"><thead><tr><th>Comparecente</th><th>Ação</th></tr></thead>
        <tbody>{ids.map(id => <tr key={id}><td>{nomes.get(id) ?? valor.nomes?.[id] ?? 'Carregando nome…'}</td><td>
          <Button type="button" variant="ghost" aria-label={'Remover ' + (nomes.get(id) ?? 'comparecente')} onClick={() => preencher(ids.filter(p => p !== id))}>Remover</Button>
        </td></tr>)}{!ids.length && <tr><td colSpan={2}>Nenhum comparecente incluído.</td></tr>}</tbody></table></div>
      <DialogFooter><Button type="button" onClick={() => abrir(undefined)}>Concluir</Button></DialogFooter>
    </DialogContent></Dialog>}
  </div>
}
