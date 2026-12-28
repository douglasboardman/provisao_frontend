import { useState, type ReactNode } from 'react'
import type { IndicacaoCampo } from './procedenciaCampos'
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogTitle, DialogTrigger } from '../../components/ui/dialog'
import { Input } from '../../components/ui/input'
import { Textarea } from '../../components/ui/textarea'
import { ICONES } from '../../lib/icones'
import { Button } from '../../components/ui/button'
import { SeletorPessoa } from '../../components/shared/SeletorPessoa'
import type { DefinicaoCampo, ItemCampo, ValorCampo } from '../../api/campos'

export function ConteudoDialogoValor({ titulo, children, rodape, devolverFoco }: {
  titulo: string; children: ReactNode; rodape: ReactNode; devolverFoco?: () => void
}) {
  return <DialogContent className="max-w-2xl" aria-describedby={undefined}
    onCloseAutoFocus={devolverFoco ? e => { e.preventDefault(); devolverFoco() } : undefined}>
    <DialogTitle className="min-w-0 break-words pr-6">{titulo}</DialogTitle>
    {children}
    <DialogFooter>{rodape}</DialogFooter>
  </DialogContent>
}

export function EntradaItem({ tipo, label, valor, alterar, descricao, autoFocus }: {
  tipo: DefinicaoCampo['tipo']; label: string; valor: ItemCampo | null; alterar: (valor: ItemCampo | null) => void; descricao?: string; autoFocus?: boolean
}) {
  if (tipo === 'texto') return <Textarea autoFocus={autoFocus} aria-label={label} aria-describedby={descricao}
    rows={3} maxLength={20000} value={String(valor ?? '')} onChange={e => alterar(e.target.value || null)}/>
  if (tipo === 'sim_nao') return <select autoFocus={autoFocus} className="rounded border p-2" aria-label={label} aria-describedby={descricao}
    value={valor === null ? '' : String(valor)} onChange={e => alterar(e.target.value === '' ? null : e.target.value === 'true')}>
    <option value="">A preencher</option><option value="true">Sim</option><option value="false">Não</option></select>
  return <input autoFocus={autoFocus} className="min-w-0 rounded border p-2" aria-label={label} aria-describedby={descricao}
    type={tipo === 'numero' ? 'number' : tipo === 'data' ? 'date' : tipo === 'horario' ? 'time' : 'text'}
    step={tipo === 'numero' ? 'any' : undefined} value={valor === null ? '' : String(valor)}
    onChange={e => alterar(e.target.value === '' ? null : tipo === 'numero' ? e.target.valueAsNumber : e.target.value)}/>
}

export function EntradaCampo({ id, campo, valor, indicacao, exigencia, pendente, ajustarTexto, alterar, pessoas = [], carregandoPessoas }: {
  id: string; campo: DefinicaoCampo; indicacao?: IndicacaoCampo; valor?: ValorCampo; exigencia: string; pendente: boolean; ajustarTexto?: boolean; alterar: (v: ValorCampo) => void
  pessoas?: { id: string; nome: string }[]; carregandoPessoas?: boolean
}) {
  const [proximo, preparar] = useState<ItemCampo | null>(null)
  const atual = valor?.valor ?? null
  const itens = Array.isArray(atual) ? atual : atual === null ? [] : [atual]
  const salvar = (v: ValorCampo['valor']) => alterar({ tipo: campo.tipo, multiplo: campo.multiplo, origem: valor?.origem.tipo === 'documento_anterior' ? valor.origem : { tipo: 'manual' }, ajustado_manualmente: true, valor: v })
  // As posições referem-se às linhas antes da operação. Textos iguais continuam independentes.
  const indices = itens.map((_, i) => i)
  function salvarItens(ordem: number[], edicao?: { indice: number; valor: ItemCampo }) {
    const novos = ordem.map(idx => idx === edicao?.indice ? edicao.valor : itens[idx])
    if (valor?.origem.tipo !== 'documento_anterior' || !valor.lista) return salvar(novos)
    const { lista } = valor
    const anteriores = lista.selecao ?? lista.chaves
    const selecao = ordem.map(idx => idx === itens.length ? 'local:' + crypto.randomUUID() : anteriores[idx])
    const alterados = new Set(lista.editados)
    if (edicao && edicao.indice < itens.length) alterados.add(anteriores[edicao.indice])
    const editados = selecao.filter(chave => lista.chaves.includes(chave) && alterados.has(chave))
    alterar({ ...valor, valor: novos, ajustado_manualmente: !!editados.length || selecao.some(chave => String(chave).startsWith('local:')),
      lista: { chaves: lista.chaves, selecao, ...(editados.length && { editados }) } })
  }
  const input = (v: ItemCampo | null, definir: (v: ItemCampo | null) => void, idx: number) => {
    const label = campo.nome + (campo.multiplo ? ' · item ' + (idx+1) : '')
    if (campo.tipo !== 'texto' || ajustarTexto) return <EntradaItem tipo={campo.tipo} valor={v} label={label}
      descricao={indicacao ? 'origem-'+id : undefined} alterar={definir}/>
    return <Dialog>
      <div className="flex min-w-0 flex-1">
        <Input readOnly aria-label={label} aria-describedby={indicacao ? 'origem-'+id : undefined}
          className="min-w-0 rounded-r-none" value={String(v ?? '').replace(/[\r\n]+/g, ' ')}/>
        <DialogTrigger asChild><Button type="button" variant="outline" className="rounded-l-none border-l-0" aria-label={'Editar ' + label}
          aria-describedby={indicacao ? 'origem-'+id : undefined}>
          <ICONES.editar aria-hidden="true"/>
        </Button></DialogTrigger>
      </div>
      <ConteudoDialogoValor titulo={'Editar ' + label} rodape={<DialogClose asChild><Button type="button">Concluir</Button></DialogClose>}>
        <Textarea aria-label={label} rows={10} maxLength={20000} className="min-h-40 resize-y"
          value={String(v ?? '')} onChange={e => definir(e.target.value || null)}/>
      </ConteudoDialogoValor>
    </Dialog>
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
      {itens.map((x,i) => <div key={i} className="flex flex-wrap gap-1">{input(x, item => item === null && campo.tipo !== 'texto' ? salvarItens(indices.filter(j => j !== i)) : salvarItens(indices, { indice: i, valor: item ?? '' }),i)}
        <Button type="button" variant="outline" disabled={!i} aria-label={'Subir item '+(i+1)} onClick={() => { const ordem = indices.slice(); ordem.splice(i-1,0,...ordem.splice(i,1)); salvarItens(ordem) }}>↑</Button>
        <Button type="button" variant="outline" onClick={() => salvarItens(indices.filter(j => j !== i))}>Remover</Button></div>)}
      {campo.tipo === 'texto' ? <Button type="button" variant="outline" onClick={() => salvarItens([...indices, itens.length], { indice: itens.length, valor: '' })}>Adicionar item</Button> : <div className="flex gap-1">
        {input(proximo,preparar,itens.length)}
        <Button type="button" variant="outline" disabled={proximo === null} onClick={() => { if (proximo !== null) { salvarItens([...indices, itens.length], { indice: itens.length, valor: proximo }); preparar(null) } }}>Adicionar item</Button>
      </div>}
    </> : input(itens[0] ?? null,salvar,0)}
  </fieldset>
}
