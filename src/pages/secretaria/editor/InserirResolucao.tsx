import { useState } from 'react'
import { resultadosResolucao, rotulosApuracao, type ResolucaoInput } from '../../../api/secretaria'
import { SeletorPessoa } from '../../../components/shared/SeletorPessoa'
import { Button } from '../../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../../components/ui/dialog'
import { Area, Campo, Check, Escolha } from '../formulario'

const apuracaoCampos = Object.keys(rotulosApuracao) as (keyof typeof rotulosApuracao)[]
const aprovada = (r: ResolucaoInput['resultado']) => r === 'APROVADA' || r === 'APROVADA_COM_ALTERACOES'

export type PessoaResolucao = { id: string; nome: string; podePropor: boolean }
export type ItemPautaResolucao = { id?: string; descricao: string; ordem: number }

function novaResolucao(ordem: number): ResolucaoInput {
  return {
    ordem, assunto: '', texto_proposta: null, texto_deliberado: null,
    resultado: 'APROVADA', eficaz: false, data_efeito: null,
    votacao_secreta: false, apuracao: null, proponentes_pessoas_ids: [], dissidentes_pessoas_ids: [],
  }
}

function EscolherPauta({ pauta = [], valor, alterar }: {
  pauta?: ItemPautaResolucao[]; valor?: string | null; alterar: (id: string | null) => void
}) {
  return <Escolha required={false} label="Item de pauta" value={valor ?? ''} onChange={id => alterar(id || null)}>
    <option value="">Sem item de pauta vinculado</option>
    {valor && !pauta.some(item => item.id === valor) && <option value={valor} disabled>Item fora da pauta disponível</option>}
    {pauta.filter(item => item.id).map(item => <option key={item.id} value={item.id}>{item.ordem}. {item.descricao}</option>)}
  </Escolha>
}

export function InserirResolucao({ atual, pauta = [], pessoas = [], fechar, restaurar, aplicar }: {
  atual?: ResolucaoInput
  pauta?: ItemPautaResolucao[]
  pessoas?: PessoaResolucao[]
  fechar: () => void
  restaurar?: () => void
  aplicar: (resolucao: ResolucaoInput) => void
}) {
  const [r, definir] = useState(() => atual ?? novaResolucao(1))
  const atualizar = (patch: Partial<ResolucaoInput>) => definir(v => ({ ...v, ...patch }))
  const item = pauta.find(i => i.id && i.id === r.item_pauta_id)
  const assunto = r.assunto.trim() || (item && Array.from(item.descricao.trim()).slice(0, 255).join('')) || ''
  const teor = (r.texto_deliberado ?? '').trim()
  const valido = (!r.item_pauta_id || !!item) && assunto.length > 0 && assunto.length <= 255 && teor.length > 0 && teor.length <= 20000
  const marcar = (campo: 'proponentes_pessoas_ids' | 'dissidentes_pessoas_ids', id: string, checked: boolean) =>
    atualizar({ [campo]: checked ? [...r[campo], id] : r[campo].filter(p => p !== id) })
  const contar = (campo: keyof typeof rotulosApuracao, value: string) => {
    const apuracao = { ...r.apuracao }
    if (value === '') delete apuracao[campo]
    else apuracao[campo] = Number(value)
    atualizar({ apuracao: Object.keys(apuracao).length ? apuracao : null })
  }
  const candidatos = pessoas.filter(p => p.podePropor || r.proponentes_pessoas_ids.includes(p.id))

  return <Dialog open onOpenChange={aberto => { if (!aberto) fechar() }}><DialogContent
    onCloseAutoFocus={restaurar ? e => { e.preventDefault(); restaurar() } : undefined}
    className="max-w-2xl grid-cols-[minmax(0,1fr)] p-4 sm:p-6">
    <DialogTitle>{atual ? 'Editar resolução' : 'Inserir resolução'}</DialogTitle>
    <DialogDescription>O texto deliberado é a redação que aparece na ata.</DialogDescription>
    <form className="min-w-0 space-y-4 [&_fieldset]:min-w-0 [&_label]:min-w-0 [&_select]:w-full [&_select]:min-w-0" onSubmit={e => {
      e.preventDefault()
      e.stopPropagation()
      if (valido) aplicar({ ...r, assunto, texto_deliberado: teor })
    }}>
      <EscolherPauta pauta={pauta} valor={r.item_pauta_id} alterar={id => atualizar({ item_pauta_id: id, assunto: id ? '' : assunto })}/>
      <fieldset className="space-y-1"><legend>Proponentes (opcional)</legend>
        {!r.proponentes_pessoas_ids.length && <p className="text-sm text-muted-foreground">Sem proponente informado</p>}
        {!candidatos.length && <p className="text-sm text-muted-foreground">Para indicar autoria, arrole a pessoa e registre sua competência para propor.</p>}
        <SeletorPessoa rotulo="Adicionar proponente" value="" opcoes={candidatos.filter(p => !r.proponentes_pessoas_ids.includes(p.id))}
          onChange={id => marcar('proponentes_pessoas_ids', id, true)} />
        {candidatos.filter(p => r.proponentes_pessoas_ids.includes(p.id)).map(p =>
          <Button key={p.id} type="button" variant="outline" size="sm" onClick={() => marcar('proponentes_pessoas_ids', p.id, false)}>Retirar {p.nome}{!p.podePropor && ' (competência pendente)'}</Button>)}
      </fieldset>
      {!r.item_pauta_id && <Campo label="Assunto da resolução" value={r.assunto} onChange={assunto => atualizar({ assunto })}/>}
      <Area label="Texto deliberado" value={r.texto_deliberado ?? ''} onChange={texto_deliberado => atualizar({ texto_deliberado })}/>
      <Escolha label="Resultado da resolução" value={r.resultado} onChange={s => {
        const resultado = s as ResolucaoInput['resultado']
        atualizar(aprovada(resultado) ? { resultado } : { resultado, eficaz: false, data_efeito: null })
      }}>{Object.entries(resultadosResolucao).map(([k, nome]) => <option key={k} value={k}>{nome}</option>)}</Escolha>
      <details className="space-y-3 rounded border p-3">
        <summary>Votação, apuração e eficácia</summary>
        {atual?.texto_proposta && <p className="whitespace-pre-wrap break-words"><strong>Proposta registrada</strong> {atual.texto_proposta}</p>}
        {aprovada(r.resultado) && <Check label="Registrar eficácia da decisão" checked={r.eficaz}
          onChange={eficaz => atualizar(eficaz ? { eficaz } : { eficaz, data_efeito: null })} />}
        {r.eficaz && <Campo label="Data de efeito" type="date" required={false} value={r.data_efeito ?? ''} onChange={s => atualizar({ data_efeito: s || null })} />}
        <Check label="Votação secreta" checked={r.votacao_secreta} disabled={r.dissidentes_pessoas_ids.length > 0}
          onChange={votacao_secreta => atualizar({ votacao_secreta })} />
        {r.dissidentes_pessoas_ids.length > 0 && <p className="text-sm text-muted-foreground">Retire os dissidentes nominais para registrar votação secreta.</p>}
        {!r.votacao_secreta && <fieldset className="space-y-1"><legend>Dissidentes (opcional)</legend>
          <SeletorPessoa rotulo="Adicionar dissidente" value="" opcoes={pessoas.filter(p => !r.dissidentes_pessoas_ids.includes(p.id))}
            onChange={id => marcar('dissidentes_pessoas_ids', id, true)} />
          {pessoas.filter(p => r.dissidentes_pessoas_ids.includes(p.id)).map(p =>
            <Button key={p.id} type="button" variant="outline" size="sm" onClick={() => marcar('dissidentes_pessoas_ids', p.id, false)}>Retirar {p.nome}</Button>)}
        </fieldset>}
        <fieldset className="grid gap-2 sm:grid-cols-3"><legend>Apuração (opcional)</legend>
          {apuracaoCampos.map(k => <label className="grid gap-1 text-sm" key={k}>{rotulosApuracao[k]}
            <input className="min-w-0 w-full rounded border bg-background p-2" type="number" min={0} max={1000000} value={r.apuracao?.[k] ?? ''} onChange={e => contar(k, e.target.value)} />
          </label>)}
        </fieldset>
      </details>
      {teor.length > 20000 && <p role="alert">O texto deliberado pode ter até 20.000 caracteres.</p>}
      {assunto.length > 255 && <p role="alert">O assunto pode ter até 255 caracteres.</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={fechar}>Cancelar</Button>
        <Button type="submit" disabled={!valido}>{atual ? 'Aplicar' : 'Inserir resolução'}</Button>
      </div>
    </form>
  </DialogContent></Dialog>
}
