import { useLayoutEffect, useRef, useState } from 'react'
import { EditorState, TextSelection } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'
import { keymap } from 'prosemirror-keymap'
import { baseKeymap } from 'prosemirror-commands'
import { history, redo, undo } from 'prosemirror-history'
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react'
import type { DefinicaoCampo, ReferenciaCampo } from '../../../api/campos'
import type { NotaPagina, TrechoNota } from '../../../api/pagina'
import { Button } from '../../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../../components/ui/dialog'
import type { Procedencias } from '../procedenciaCampos'
import { DialogoCampoPagina, type CamposDoModelo, type FiltroCampo } from './DialogoCampoPagina'
import { carregar, referenciaDoCampo, schemaTexto, serializar } from './texto'

export type LinhaNota = { id: string; numero: number; texto: string; atribuida: boolean }

export function EditorNota({ atual, modelo, definicoes, procedencias, camposModelo, fechar, restaurar, gravar, excluir }: {
  atual?: NotaPagina; modelo?: boolean; definicoes?: Record<string, DefinicaoCampo>; procedencias?: Procedencias
  camposModelo?: CamposDoModelo; fechar: () => void; restaurar: () => void
  gravar: (nota: NotaPagina) => void; excluir?: () => void
}) {
  const [host, montar] = useState<HTMLDivElement | null>(null)
  const view = useRef<EditorView | null>(null)
  const [entrada, alterar] = useState<NotaPagina>(atual ?? { texto: '' })
  const [campo, abrirCampo] = useState<{ from: number; to: number; filtro: FiltroCampo; referencia?: ReferenciaCampo } | null>(null)
  useLayoutEffect(() => {
    if (!host) return
    const trechos: TrechoNota[] = atual?.trechos ?? [{ tipo: 'texto', texto: atual?.texto ?? '' }]
    const doc = carregar([{ tipo: 'paragrafo', alinhamento: 'esquerda', trechos }], definicoes, undefined, false, { procedencias })
    function solicitarCampo(texto: string, from: number, to: number) {
      if (!modelo || (texto !== '{' && (texto !== '[' || !camposModelo))) return false
      abrirCampo({ from, to, filtro: texto === '[' ? 'manuais' : camposModelo ? 'dinamicos' : 'todos' })
      return true
    }
    const v = new EditorView(host, {
      state: EditorState.create({ doc, plugins: [history(), keymap({ 'Mod-z': undo, 'Mod-Shift-z': redo, 'Mod-y': redo }), keymap(baseKeymap)] }),
      attributes: { role: 'textbox', 'aria-label': 'Texto da nota', 'aria-multiline': 'true' },
      handleClickOn: (_v, _pos, n, pos) => {
        if (!modelo || n.type !== schemaTexto.nodes.campo) return false
        abrirCampo({ from: pos, to: pos + n.nodeSize, filtro: 'todos', referencia: referenciaDoCampo(n) })
        return true
      },
      handleTextInput: (_v, from, to, texto) => solicitarCampo(texto, from, to),
      handleKeyDown: (v, e) => !e.metaKey && (!e.ctrlKey || e.getModifierState('AltGraph')) && !e.isComposing &&
        solicitarCampo(e.key, v.state.selection.from, v.state.selection.to),
      dispatchTransaction(tr) {
        v.updateState(v.state.apply(tr))
        if (!tr.docChanged) return
        const paragrafos = serializar(v.state.doc).filter(b => b.tipo === 'paragrafo')
        const trechos = paragrafos.flatMap((p, i): TrechoNota[] => [
          ...(i ? [{ tipo: 'texto' as const, texto: '\n' }] : []),
          ...p.trechos.filter(t => t.tipo === 'campo' || t.tipo === 'texto'),
        ])
        const texto = trechos.map(t => t.tipo === 'texto' ? t.texto : '').join('').trim()
        alterar(trechos.some(t => t.tipo === 'campo') ? { texto, trechos } : { texto })
      },
    })
    view.current = v
    v.focus()
    return () => { v.destroy(); view.current = null }
    // O diálogo mantém a transação e a seleção ao cadastrar um campo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host])
  function inserir(c: ReferenciaCampo, nome: string, manual = false) {
    const v = view.current
    if (!v || !campo) return
    const n = schemaTexto.nodes.campo.create({ ...c, rotulo: manual ? '[' + nome + ']' : nome, manual }, null, campo.referencia ? v.state.doc.nodeAt(campo.from)?.marks : undefined)
    const tr = v.state.tr.replaceWith(campo.from, campo.to, n)
    v.dispatch(tr.setSelection(TextSelection.create(tr.doc, campo.from + n.nodeSize)))
    abrirCampo(null)
  }
  function cancelarCampo() {
    const v = view.current
    if (v && campo) v.dispatch(v.state.tr.setSelection(TextSelection.create(v.state.doc, campo.from, campo.to)))
    abrirCampo(null)
  }
  const [novasDefinicoes, definirCampo] = useState<Record<string, DefinicaoCampo>>({})
  const [naRedacao, marcarNaRedacao] = useState<string[]>([])
  const idsDaNota = entrada.trechos?.flatMap(t => t.tipo === 'campo' ? [t.campo_id] : []) ?? []
  function salvarNota() {
    for (const id of new Set(idsDaNota)) {
      if (novasDefinicoes[id]) camposModelo?.definir(id, novasDefinicoes[id])
      if (naRedacao.includes(id)) camposModelo?.usarNaRedacao(id)
    }
    gravar(entrada)
  }
  const valido = !!(entrada.texto.trim() || entrada.trechos?.length) && entrada.texto.length <= 20000 && (entrada.trechos?.length ?? 0) <= 1000
  return <Dialog open onOpenChange={aberto => { if (!aberto) fechar() }}><DialogContent
    onOpenAutoFocus={e => { if (view.current) { e.preventDefault(); view.current.focus() } }}
    onCloseAutoFocus={e => { e.preventDefault(); restaurar() }}>
    <DialogTitle>{atual ? 'Editar entrada de nota de rodapé' : 'Criar entrada de nota de rodapé'}</DialogTitle>
    <DialogDescription>{modelo ? 'Use [ para procurar campos manuais e { para campos automáticos ou recebidos.' :
      'Digite o texto da nota de rodapé.'}</DialogDescription>
    {modelo && <Button type="button" variant="outline" onClick={() => {
      const selecao = view.current?.state.selection
      if (selecao) abrirCampo({ from: selecao.from, to: selecao.to, filtro: 'todos' })
    }}>Inserir campo</Button>}
    <div ref={montar} className="nota-editor rounded border p-2"/>
    <div className="flex flex-wrap justify-end gap-2">
      {excluir && <Button type="button" variant="outline" onClick={excluir}>Excluir entrada</Button>}
      <Button type="button" variant="outline" onClick={fechar}>Cancelar</Button>
      <Button type="button" disabled={!valido} onClick={salvarNota}>{atual ? 'Salvar entrada' : 'Inserir entrada'}</Button>
    </div>
    {campo && <DialogoCampoPagina atual={campo.referencia} filtroInicial={campo.filtro}
      camposModelo={camposModelo && { ...camposModelo, usados: [...camposModelo.usados, ...idsDaNota],
        definir: (id, d) => definirCampo(atuais => ({ ...atuais, [id]: d })),
        usarNaRedacao: id => marcarNaRedacao(ids => [...new Set([...ids, id])]) }}
      definicoes={{ ...definicoes, ...Object.fromEntries(naRedacao.filter(id => definicoes?.[id]).map(id => [id, { ...definicoes![id], preenchimento_manual: true }])), ...novasDefinicoes }} procedencias={procedencias} inserir={inserir}
      fechar={cancelarCampo} restaurar={() => view.current?.focus()}/>}
  </DialogContent></Dialog>
}

export function AtribuirNota({ notas, fechar, restaurar, atribuir }: {
  notas: LinhaNota[]; fechar: () => void; restaurar: () => void; atribuir: (id: string) => void
}) {
  const [id, selecionar] = useState('')
  return <Dialog open onOpenChange={aberto => { if (!aberto) fechar() }}><DialogContent onCloseAutoFocus={e => { e.preventDefault(); restaurar() }}>
    <DialogTitle>Atribuir nota de rodapé</DialogTitle>
    <DialogDescription>Selecione uma entrada. Se ela já estiver atribuída, a referência será movida para a palavra ou o campo selecionado.</DialogDescription>
    <div role="listbox" aria-label="Entradas de notas de rodapé" className="max-h-64 space-y-1 overflow-auto">
      {notas.map((n, i) => <button key={n.id} type="button" role="option" aria-selected={id === n.id}
        data-atribuida={n.atribuida} className="block w-full whitespace-pre-wrap rounded border px-3 py-2 text-left data-[atribuida=true]:bg-violet-100 aria-selected:ring-2 aria-selected:ring-primary"
        onClick={() => selecionar(n.id)} onKeyDown={e => {
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
          e.preventDefault()
          const vizinha = notas[i + (e.key === 'ArrowUp' ? -1 : 1)]
          if (!vizinha) return
          selecionar(vizinha.id)
          const el = e.key === 'ArrowUp' ? e.currentTarget.previousElementSibling : e.currentTarget.nextElementSibling
          if (el instanceof HTMLElement) el.focus()
        }}>
        <sup className="mr-1">{n.numero}</sup>{n.texto}{n.atribuida && <small className="ml-2 font-medium">Atribuída</small>}
      </button>)}
    </div>
    <div className="flex justify-end gap-2">
      <Button type="button" variant="outline" onClick={fechar}>Cancelar</Button>
      <Button type="button" disabled={!id} onClick={() => atribuir(id)}>Atribuir</Button>
    </div>
  </DialogContent></Dialog>
}

export function OrdenarNotas({ notas, fechar, restaurar, gravar }: {
  notas: LinhaNota[]; fechar: () => void; restaurar: () => void; gravar: (ordem: string[]) => void
}) {
  const [ordem, ordenar] = useState(notas)
  const [arrastada, arrastar] = useState('')
  function mover(de: number, para: number) {
    if (de === para || !ordem[de] || !ordem[para]) return
    const nova = [...ordem]
    const [item] = nova.splice(de, 1)
    nova.splice(para, 0, item)
    ordenar(nova)
  }
  return <Dialog open onOpenChange={aberto => { if (!aberto) fechar() }}><DialogContent onCloseAutoFocus={e => { e.preventDefault(); restaurar() }}>
    <DialogTitle>Ordenar notas de rodapé</DialogTitle>
    <DialogDescription>Arraste as entradas ou use as setas. As referências acompanham a nova numeração.</DialogDescription>
    <ol className="max-h-72 space-y-1 overflow-auto">
      {ordem.map((n, i) => <li key={n.id} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-2"
        onDragOver={e => { if (arrastada) e.preventDefault() }} onDrop={e => {
          e.preventDefault()
          mover(ordem.findIndex(item => item.id === arrastada), i)
          arrastar('')
        }}>
        <span className="text-center tabular-nums">{i + 1}</span>
        <div draggable className="flex cursor-grab items-center gap-2 rounded border p-2"
          onDragStart={e => { arrastar(n.id); e.dataTransfer.setData('text/plain', n.id); e.dataTransfer.effectAllowed = 'move' }}
          onDragEnd={() => arrastar('')}>
          <GripVertical size={16} aria-hidden="true"/><span className="whitespace-pre-wrap break-words">{n.texto}</span>
        </div>
        <div className="flex">
          <Button type="button" variant="ghost" size="icon" disabled={i === 0} onClick={() => mover(i, i - 1)} aria-label={`Subir nota ${i + 1}`}><ChevronUp/></Button>
          <Button type="button" variant="ghost" size="icon" disabled={i === ordem.length - 1} onClick={() => mover(i, i + 1)} aria-label={`Descer nota ${i + 1}`}><ChevronDown/></Button>
        </div>
      </li>)}
    </ol>
    <div className="flex justify-end gap-2">
      <Button type="button" variant="outline" onClick={fechar}>Cancelar</Button>
      <Button type="button" onClick={() => gravar(ordem.map(n => n.id))}>Aplicar ordem</Button>
    </div>
  </DialogContent></Dialog>
}
