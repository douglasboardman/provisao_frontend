import { Plugin, type Selection } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { schemaTexto } from './texto'
import { apresentar, type DefinicaoCampo, type Valores } from '../../../api/campos'
import { paragrafosPagina, referenciasNotasPagina, type NotaPagina, type PaginaTexto } from '../../../api/pagina'

export function ordemNotas(p: PaginaTexto) {
  return p.ordem_notas ?? referenciasNotasPagina(p)
}

export function mostrarNota(nota: NotaPagina, definicoes?: Record<string, DefinicaoCampo>, valores?: Valores, contar?: (n: number) => void) {
  if (!nota.trechos) {
    contar?.(nota.texto.length)
    return nota.texto
  }
  return nota.trechos.map(t => {
    let texto: string
    if (t.tipo === 'texto') texto = t.texto
    else if (valores) texto = apresentar(t, valores[t.campo_id])
    else {
      const campo = definicoes?.[t.campo_id]
      texto = (campo?.manual_do_modelo || t.preenchimento_manual) ? '[' + (campo?.nome ?? 'Campo') + ']' : '{' + (campo?.nome ?? 'Campo') + '}'
    }
    contar?.(texto.length)
    return texto
  }).join('')
}

export function notasParaPrevia(p: PaginaTexto, definicoes?: Record<string, DefinicaoCampo>, valores?: Valores) {
  let tamanho = 0
  function contar(n: number) {
    tamanho += n
    if (tamanho > 500000) throw new Error('Reduza o texto dos campos ou a quantidade de repetições no documento e nas notas de rodapé.')
  }
  if (valores) {
    for (const bloco of paragrafosPagina([...p.cabecalho, ...p.corpo, ...p.rodape]))
      for (const t of bloco.trechos)
        if (t.tipo === 'campo') contar(apresentar(t, valores[t.campo_id]).length)
  }
  if (!p.ordem_notas) {
    for (const nota of Object.values(p.notas)) contar(nota.texto.length)
    return p.notas
  }
  return Object.fromEntries(p.ordem_notas.map((id, i) => [id, { texto: mostrarNota(p.notas[id], definicoes, valores, contar), numero: i + 1 }]))
}

export function referenciasNoCorpo(corpo: boolean, editavel: boolean, ordem: () => string[]) {
  return new Plugin({
    props: { decorations(state) {
      const marcadores: Decoration[] = []
      const numeros = new Map(ordem().map((id, i) => [id, i + 1]))
      state.doc.descendants((n, pos) => {
        if (n.type !== schemaTexto.nodes.nota) return
        const numero = String(numeros.get(n.attrs.id) ?? marcadores.length + 1)
        marcadores.push(Decoration.node(pos, pos + 1, { 'data-numero': numero, 'aria-label': 'Nota ' + numero, ...(editavel && { role: 'button', tabindex: '0' }) }))
      })
      return DecorationSet.create(state.doc, marcadores)
    } },
    appendTransaction(transacoes, _anterior, atual) {
      if (!transacoes.some(t => t.docChanged)) return null
      const usados = new Set<string>(), tr = atual.tr
      atual.doc.descendants((n, pos) => {
        if (n.type !== schemaTexto.nodes.nota) return
        if (!corpo || usados.has(n.attrs.id)) tr.delete(tr.mapping.map(pos), tr.mapping.map(pos + 1))
        else if (n.marks.length) tr.setNodeMarkup(pos, undefined, n.attrs, [])
        usados.add(n.attrs.id)
      })
      return tr.docChanged ? tr : null
    },
  })
}

export function fimDaReferenciaNota(selecao: Selection) {
  const p = selecao.$from
  const campo = schemaTexto.nodes.campo
  if (selecao.empty && p.nodeBefore?.type === campo) return p.pos
  const seguinte = p.nodeAfter
  if (seguinte?.type === campo && (selecao.empty || selecao.to === p.pos + seguinte.nodeSize)) {
    return p.pos + seguinte.nodeSize
  }

  // textBetween conserva a posição dos campos e independe das marcas de formatação.
  const texto = p.parent.textBetween(0, p.parent.content.size, '', '\uFFFC')
  for (const palavra of texto.matchAll(/[\p{L}\p{N}\p{M}]+(?:[-’'][\p{L}\p{N}\p{M}]+)*/gu)) {
    const fim = palavra.index! + palavra[0].length
    if (palavra.index! <= p.parentOffset && p.parentOffset <= fim) return p.start() + fim
  }
  return null
}
