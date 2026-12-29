import { useState } from 'react'
import { formatarItemCampo, type DefinicaoCampo, type ItemCampo, type ValorCampo } from '../../api/campos'
import type { DescritorCampo } from '../../api/secretaria'
import { Button } from '../../components/ui/button'
import { Dialog } from '../../components/ui/dialog'
import { ConteudoDialogoValor, EntradaItem } from './ValoresCampos'

type Chave = string | number
type Item = { chave: Chave; valor: ItemCampo | null }

export type EdicaoItensCampo = { id: string; descritor: DescritorCampo; valor?: ValorCampo; devolverFoco: () => void }

function fonteDosItens(d?: DescritorCampo) {
  return JSON.stringify([d?.origem, d?.itens_disponiveis, d?.operacoes_lista])
}

export function permiteEditarItens(d?: DescritorCampo) {
  return !!(d?.operacoes_lista?.includes('editar_itens') ||
    d?.operacoes_lista?.includes('selecionar_itens') && d.itens_disponiveis)
}

export function DialogoItensCampo({ campo, edicao, atual, procedencia, aplicar, fechar, indisponivel, pautaParaAssociar, vinculos = [] }: {
  campo: DefinicaoCampo; edicao: EdicaoItensCampo; atual?: DescritorCampo; procedencia?: string
  pautaParaAssociar?: { id: string; descricao: string; ordem: number }[]
  vinculos?: { chave: string; descricao: string }[]
  aplicar: (v: ValorCampo) => void; fechar: () => void; indisponivel: boolean
}) {
  const { valor: inicial, descritor, devolverFoco } = edicao
  const selecionavel = descritor.operacoes_lista?.includes('selecionar_itens')
  const desatualizado = indisponivel || (selecionavel && !inicial?.lista) || fonteDosItens(descritor) !== fonteDosItens(atual)
  const redacaoLivre = !selecionavel || descritor.operacoes_lista?.includes('ajustar_redacao')
  const pautaDaAta = inicial?.origem.tipo === 'sistema' && inicial.origem.chave === 'pauta_reuniao' ||
    inicial?.origem.tipo === 'documento_anterior' && !!inicial.origem.reuniao_pauta_id
  const fonte = descritor.itens_disponiveis ?? []
  const originais = new Map(fonte.map(item => [item.chave, item.valor]))
  const [itens, definir] = useState<Item[]>(() => {
    const chaves = inicial?.lista?.selecao ?? inicial?.lista?.chaves
    return Array.isArray(inicial?.valor) ? inicial.valor.map((valor, i) => ({ chave: chaves?.[i] ?? i, valor })) : []
  })
  const [completa, usarCompleta] = useState(inicial?.lista?.selecao === undefined)
  const [emRedacao, editar] = useState<Chave | null>(null)
  const [retirados, guardar] = useState(() => new Map<Chave, ItemCampo | null>())
  const escolhidos = new Set(itens.map(i => i.chave))
  const disponiveis = fonte.filter(i => !escolhidos.has(i.chave))
  const formatar = (valor: ItemCampo | null) => valor === null ? '' : formatarItemCampo(campo.tipo, valor)

  const [associacoes, associar] = useState(() => new Map(inicial?.lista?.vinculos_pauta?.map(v => [v.ocorrencia, v.item_id])))
  const vinculosPauta = itens.flatMap(i => {
    const id = typeof i.chave === 'number' && associacoes.get(i.chave)
    return id && typeof i.chave === 'number' ? [{ ocorrencia: i.chave, item_id: id }] : []
  })
  const incluidos = new Set(itens.filter(i => formatar(i.valor)).map(i => typeof i.chave === 'number' ? associacoes.get(i.chave) ?? i.chave : i.chave))
  const conflitos = vinculos.filter(v => !incluidos.has(v.chave))
  function mudar(novos: Item[]) {
    definir(novos)
    usarCompleta(false)
  }
  function remover(item: Item) {
    if (originais.has(item.chave)) guardar(prev => new Map(prev).set(item.chave, item.valor))
    if (typeof item.chave === 'number') associar(atuais => { const novos = new Map(atuais); novos.delete(Number(item.chave)); return novos })
    editar(null)
    mudar(itens.filter(i => i.chave !== item.chave))
  }
  function mover(indice: number, destino: number) {
    const novos = [...itens]
    novos.splice(destino, 0, ...novos.splice(indice, 1))
    mudar(novos)
  }
  function confirmar() {
    const valores = itens.flatMap(i => i.valor === null ? [] : [i.valor])
    if (conflitos.length || desatualizado || valores.length !== itens.length) return
    if (selecionavel) {
      if (!inicial?.lista) return
      const editados = itens.filter(i => originais.has(i.chave) && i.valor !== originais.get(i.chave)).map(i => i.chave)
      aplicar({ ...inicial, valor: valores, ajustado_manualmente: !!editados.length || itens.some(i => !originais.has(i.chave)),
        lista: { ...inicial.lista, vinculos_pauta: vinculosPauta.length ? vinculosPauta : undefined, selecao: completa ? undefined : itens.map(i => i.chave), editados: editados.length ? editados : undefined } })
    } else aplicar({ tipo: campo.tipo, multiplo: true, valor: valores, origem: { tipo: 'manual' }, ajustado_manualmente: true })
    fechar()
  }
  const adicionarItem = redacaoLivre && (inicial?.origem.tipo !== 'sistema' || pautaDaAta) && (
    <Button type="button" variant="outline" disabled={itens.length >= 1000} onClick={() => {
      const chave = 'local:' + crypto.randomUUID()
      mudar([...itens, { chave, valor: campo.tipo === 'texto' ? '' : null }])
      editar(chave)
    }}>Adicionar item</Button>
  )
  return <Dialog open onOpenChange={aberto => { if (!aberto) fechar() }}>
    <ConteudoDialogoValor titulo={'Editar itens · ' + campo.nome} devolverFoco={devolverFoco} rodape={<>
      <Button type="button" variant="outline" onClick={fechar}>Cancelar</Button>
      <Button type="button" disabled={!!conflitos.length || desatualizado || itens.some(i => i.valor === null)} onClick={confirmar}>Aplicar</Button>
    </>}>
      <div className="min-w-0 space-y-3">
        {procedencia && <p className="text-sm text-muted-foreground">{procedencia}</p>}
        {pautaDaAta && redacaoLivre && <p className="text-sm">Você pode acrescentar assuntos e ajustar a pauta apenas nesta ata.</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status" className="text-sm font-semibold">{itens.length === 1 ? '1 item incluído' : itens.length + ' itens incluídos'}</p>
          {pautaDaAta && adicionarItem}
        </div>
        <ol className="space-y-2">{itens.map((item, pos) => {
          const daFonte = originais.has(item.chave)
          const nome = formatar(item.valor) || 'Item em branco'
          return <li key={item.chave} className="space-y-2 rounded border p-3">
            <div className="flex min-w-0 items-baseline gap-2">
              {daFonte && <input type="checkbox" checked aria-label={'Incluir ' + nome} onChange={() => remover(item)}/>}
              <span className="text-sm text-muted-foreground">{pos + 1}.</span>
              <span className="min-w-0 whitespace-pre-line break-words">{nome}</span>
            </div>
            {pautaParaAssociar && typeof item.chave === 'number' && <label className="block text-sm">
              Associar à pauta da reunião
              <select className="block w-full" value={associacoes.get(item.chave) ?? ''} onChange={e => {
                const chave = Number(item.chave), id = e.target.value
                associar(atuais => { const novos = new Map(atuais); if (id) novos.set(chave, id); else novos.delete(chave); return novos })
              }}>
                <option value="">Sem associação</option>
                {pautaParaAssociar.map(p => <option key={p.id} value={p.id} disabled={originais.has(p.id) ||
                  vinculosPauta.some(v => v.item_id === p.id && v.ocorrencia !== item.chave)}>{p.ordem}. {p.descricao}</option>)}
              </select>
            </label>}
            {selecionavel && !daFonte && <small>{pautaDaAta ? 'Incluído nesta ata' : 'Item local'}</small>}
            {daFonte && item.valor !== originais.get(item.chave) && <small className="block break-words">Redação ajustada · Original: {formatar(originais.get(item.chave)!)}</small>}
            {redacaoLivre && emRedacao === item.chave && <EntradaItem autoFocus tipo={campo.tipo} label={'Redação do item ' + (pos + 1)} valor={item.valor}
              alterar={valor => definir(itens.map(i => i.chave === item.chave ? { ...i, valor: valor ?? (campo.tipo === 'texto' ? '' : null) } : i))}/>}
            <div className="flex flex-wrap gap-1">
              <Button type="button" size="sm" variant="outline" aria-label={'Subir item ' + (pos + 1)} disabled={!pos} onClick={() => mover(pos, pos - 1)}>↑</Button>
              <Button type="button" size="sm" variant="outline" aria-label={'Descer item ' + (pos + 1)} disabled={pos + 1 === itens.length} onClick={() => mover(pos, pos + 1)}>↓</Button>
              {redacaoLivre && <Button type="button" size="sm" variant="outline" aria-expanded={emRedacao === item.chave}
                aria-label={(campo.tipo === 'texto' ? 'Editar redação' : 'Editar valor') + ' do item ' + (pos + 1)}
                onClick={() => editar(emRedacao === item.chave ? null : item.chave)}>{campo.tipo === 'texto' ? 'Editar redação' : 'Editar valor'}</Button>}
              {!daFonte && <Button type="button" size="sm" variant="outline" onClick={() => remover(item)}>Remover</Button>}
            </div>
          </li>
        })}</ol>
        {!!disponiveis.length && <fieldset className="space-y-2"><legend className="text-sm font-semibold">Itens fora da seleção</legend>
          {disponiveis.map(item => <label key={item.chave} className="flex items-baseline gap-2">
            <input type="checkbox" aria-label={'Incluir ' + formatar(item.valor)} checked={false} disabled={itens.length >= 1000}
              onChange={() => mudar([...itens, { ...item, valor: retirados.has(item.chave) ? retirados.get(item.chave)! : item.valor }])}/>
            <span className="min-w-0 break-words">{formatar(item.valor)}</span>
          </label>)}</fieldset>}
        <div className="flex flex-wrap gap-2">
          {!pautaDaAta && adicionarItem}
          {selecionavel && <Button type="button" variant="outline" onClick={() => {
            definir(fonte); usarCompleta(true); editar(null); guardar(new Map()); associar(new Map())
          }}>Restaurar lista da origem</Button>}
        </div>
        {!!conflitos.length && <div role="alert">
          <p>Há resoluções vinculadas aos assuntos retirados. Inclua esses assuntos ou cancele e edite o vínculo em Deliberações da reunião.</p>
          <ul>{conflitos.map(v => <li key={v.descricao}>{v.descricao}</li>)}</ul>
        </div>}
        {desatualizado && <p role="alert">Confira a prévia atualizada do documento antes de aplicar a seleção.</p>}
      </div>
    </ConteudoDialogoValor>
  </Dialog>
}
