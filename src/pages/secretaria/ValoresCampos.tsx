import { useState } from 'react'
import type { IndicacaoCampo } from './procedenciaCampos'
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogTitle, DialogTrigger } from '../../components/ui/dialog'
import { Input } from '../../components/ui/input'
import { Textarea } from '../../components/ui/textarea'
import { ICONES } from '../../lib/icones'
import { Button } from '../../components/ui/button'
import { SeletorPessoa } from '../../components/shared/SeletorPessoa'
import type { DefinicaoCampo, ItemCampo, ValorCampo } from '../../api/campos'

export function EntradaCampo({ id, campo, valor, indicacao, exigencia, pendente, ajustarTexto, alterar, pessoas = [], carregandoPessoas }: {
  id: string; campo: DefinicaoCampo; indicacao?: IndicacaoCampo; valor?: ValorCampo; exigencia: string; pendente: boolean; ajustarTexto?: boolean; alterar: (v: ValorCampo) => void
  pessoas?: { id: string; nome: string }[]; carregandoPessoas?: boolean
}) {
  const [proximo, preparar] = useState<ItemCampo | null>(null)
  const atual = valor?.valor ?? null
  const itens = Array.isArray(atual) ? atual : atual === null ? [] : [atual]
  const salvar = (v: ValorCampo['valor']) => alterar({ tipo: campo.tipo, multiplo: campo.multiplo, origem: valor?.origem.tipo === 'documento_anterior' ? valor.origem : { tipo: 'manual' }, ajustado_manualmente: true, valor: v })
  const input = (v: ItemCampo | null, definir: (v: ItemCampo | null) => void, idx: number) => {
    const label = campo.nome + (campo.multiplo ? ' · item ' + (idx+1) : '')
    if (campo.tipo === 'texto' && ajustarTexto) return <Textarea aria-label={label} aria-describedby={'origem-'+id}
      rows={4} maxLength={20000} value={String(v ?? '')} onChange={e => definir(e.target.value || null)}/>
    if (campo.tipo === 'texto') return <Dialog>
      <div className="flex min-w-0 flex-1">
        <Input readOnly aria-label={label} aria-describedby={indicacao ? 'origem-'+id : undefined}
          className="min-w-0 rounded-r-none" value={String(v ?? '').replace(/[\r\n]+/g, ' ')}/>
        <DialogTrigger asChild><Button type="button" variant="outline" className="rounded-l-none border-l-0" aria-label={'Editar ' + label}
          aria-describedby={indicacao ? 'origem-'+id : undefined}>
          <ICONES.editar aria-hidden="true"/>
        </Button></DialogTrigger>
      </div>
      <DialogContent className="max-w-2xl" aria-describedby={undefined}>
        <DialogTitle>Editar {label}</DialogTitle>
        <Textarea aria-label={label} rows={10} maxLength={20000} className="min-h-40 resize-y"
          value={String(v ?? '')} onChange={e => definir(e.target.value || null)}/>
        <DialogFooter><DialogClose asChild><Button type="button">Concluir</Button></DialogClose></DialogFooter>
      </DialogContent>
    </Dialog>
    if (campo.tipo === 'sim_nao') return <select className="rounded border p-2" aria-label={label} aria-describedby={indicacao ? 'origem-'+id : undefined} value={v === null ? '' : String(v)} onChange={e => definir(e.target.value === '' ? null : e.target.value === 'true')}><option value="">A preencher</option><option value="true">Sim</option><option value="false">Não</option></select>
    return <input className="rounded border p-2" aria-label={label} aria-describedby={indicacao ? 'origem-'+id : undefined}
      type={campo.tipo === 'numero' ? 'number' : campo.tipo === 'data' ? 'date' : campo.tipo === 'horario' ? 'time' : 'text'}
      step={campo.tipo === 'numero' ? 'any' : undefined} value={v === null ? '' : String(v)}
      onChange={e => definir(e.target.value === '' ? null : campo.tipo === 'numero' ? e.target.valueAsNumber : e.target.value)}/>
  }
  const campoPessoa = campo.tipo === 'pessoa_presente' || campo.tipo === 'pessoa'
  const pessoaId = valor?.origem.tipo === 'manual' ? valor.origem.pessoa_id : undefined
  function selecionarPessoa(id: string) {
    const pessoa = pessoas.find(p => p.id === id)
    if (id && !pessoa) return
    alterar({ tipo: campo.tipo, multiplo: false, origem: { tipo: 'manual', ...(pessoa && { pessoa_id: pessoa.id }) },
      ajustado_manualmente: true, valor: pessoa?.nome ?? null })
  }
  return <fieldset id={'valor-'+id} tabIndex={-1} className="min-w-0 space-y-1"><legend>{campo.nome} ({exigencia})</legend>
    {pendente && <strong className="block text-sm">Pendente</strong>}
    {indicacao && <small id={'origem-'+id} className="block text-muted-foreground">{indicacao.detalhe}</small>}
    {campoPessoa ? <>
      <SeletorPessoa rotulo={campo.nome} opcoes={pessoas} value={pessoaId ?? ''} onChange={selecionarPessoa} carregando={carregandoPessoas}/>
      {pessoaId && !carregandoPessoas && !pessoas.some(p => p.id === pessoaId) && <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm">Seleção indisponível{atual ? ` · ${atual}` : ''}.</p>
        <Button type="button" variant="outline" size="sm" onClick={() => selecionarPessoa('')}>Limpar seleção</Button>
      </div>}
    </> : campo.multiplo ? <>
      {itens.map((x,i) => <div key={i} className="flex flex-wrap gap-1">{input(x, item => salvar(itens.flatMap((a,j) => i !== j ? [a] : item === null ? (campo.tipo === 'texto' ? [''] : []) : [item])),i)}
        <Button type="button" variant="outline" disabled={!i} aria-label={'Subir item '+(i+1)} onClick={() => { const copia = itens.slice(); copia.splice(i-1,0,...copia.splice(i,1)); salvar(copia) }}>↑</Button>
        <Button type="button" variant="outline" onClick={() => salvar(itens.filter((_,j) => j !== i))}>Remover</Button></div>)}
      {campo.tipo === 'texto' ? <Button type="button" variant="outline" onClick={() => salvar([...itens,''])}>Adicionar item</Button> : <div className="flex gap-1">
        {input(proximo,preparar,itens.length)}
        <Button type="button" variant="outline" disabled={proximo === null} onClick={() => { if (proximo !== null) { salvar([...itens,proximo]); preparar(null) } }}>Adicionar item</Button>
      </div>}
    </> : input(itens[0] ?? null,salvar,0)}
  </fieldset>
}
