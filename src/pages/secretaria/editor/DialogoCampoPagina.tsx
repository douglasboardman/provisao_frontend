import { useId, useLayoutEffect, useState } from 'react'
import { origensCampo, tiposCampoManual, type CampoIgreja, type DefinicaoCampo, type ReferenciaCampo, type TipoCampoManual } from '../../../api/campos'
import type { ListaComparecentes } from '../../../api/secretaria'
import { Button } from '../../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../../components/ui/dialog'
import { CadastroCampo, useBiblioteca } from '../BibliotecaCampos'
import { Campo, Escolha } from '../formulario'
import { nomesDeCadastro, type Procedencias } from '../procedenciaCampos'
import { AmostraCampo, ApresentacaoCampo, type FormatoCampo } from './ApresentacaoCampo'

export type FiltroCampo = 'todos' | 'manuais' | 'dinamicos'
export interface CamposDoModelo {
  tipoPessoa: 'pessoa' | 'pessoa_presente'
  preenchimentoDefinido: (id: string) => boolean
  usados: string[]
  listas: ListaComparecentes[]
  usarNaRedacao: (id: string) => void
  definir: (id: string, campo: DefinicaoCampo) => void
}
const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR')

function DefinirExclusivo({ campo, nomeInicial, tipoPessoa, concluir, cancelar }: {
  campo?: DefinicaoCampo; nomeInicial: string; tipoPessoa: CamposDoModelo['tipoPessoa']
  concluir: (campo: DefinicaoCampo) => void; cancelar: () => void
}) {
  const [nome, nomear] = useState(campo?.nome ?? nomeInicial)
  const [tipo, tipar] = useState(campo?.tipo ?? 'texto')
  const tipos: TipoCampoManual[] = ['texto', 'horario', tipoPessoa]
  return <form className="space-y-3" onSubmit={e => {
    e.preventDefault()
    e.stopPropagation()
    if (nome.trim() && nome.trim().length <= 120) concluir({ origem: 'manual', manual_do_modelo: true, nome: nome.trim(), tipo, multiplo: false })
  }}>
    <Campo label="Nome do campo" value={nome} onChange={nomear}/>
    <Escolha label="Tipo do campo manual" value={tipo} onChange={v => tipar(v as TipoCampoManual)}>
      {tipos.map(t => <option key={t} value={t}>{tiposCampoManual[t]}</option>)}
    </Escolha>
    <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={cancelar}>Voltar</Button>
      <Button type="submit" disabled={!nome.trim() || nome.trim().length > 120}>{campo ? 'Aplicar' : 'Criar e inserir'}</Button></div>
  </form>
}

export function DialogoCampoPagina({ atual, filtroInicial = 'todos', camposModelo, definicoes, procedencias = {}, fechar, restaurar, inserir }: {
  atual?: ReferenciaCampo; filtroInicial?: FiltroCampo; camposModelo?: CamposDoModelo
  definicoes?: Record<string, DefinicaoCampo>; procedencias?: Procedencias
  fechar: () => void; restaurar: () => void; inserir: (uso: ReferenciaCampo, nome: string, manual?: boolean) => void
}) {
  const biblioteca = useBiblioteca()
  const listbox = useId()
  const [busca, buscar] = useState('')
  const [filtro, filtrar] = useState(filtroInicial)
  const [id, escolher] = useState(atual?.campo_id ?? '')
  const [formato, formatar] = useState<FormatoCampo | undefined>(atual)
  const [exclusivo, editarExclusivo] = useState<'novo' | 'editar' | null>(null)
  const [cadastro, cadastrar] = useState<CampoIgreja | 'novo' | null>(null)
  const bibliotecaPorId = new Map(biblioteca.data?.map(c => [c.id, c]))
  const campos = { ...Object.fromEntries(bibliotecaPorId), ...definicoes }
  const usados = new Set(camposModelo?.usados)
  const listas = new Set(camposModelo?.listas.map(l => l.id))
  const opcoes = Object.entries(campos).flatMap(([id, campo]) => {
    const registro = bibliotecaPorId.get(id)
    const emUso = usados.has(id)
    const existente = id === atual?.campo_id || emUso && biblioteca.isLoading
    if (!campo.manual_do_modelo && !registro?.ativo && !existente) return []

    const lista = listas.has(id)
    const recebido = procedencias[id]?.tipo === 'aguardando_origem'
    const manual = campo.origem === 'manual' && !recebido
    const iniciarNaRedacao = !!camposModelo && manual && !campo.manual_do_modelo && !emUso && !camposModelo.preenchimentoDefinido(id)
    const naRedacao = !recebido && !!(campo.manual_do_modelo || campo.preenchimento_manual || iniciarNaRedacao)
    const escopo = lista ? 'Lista de comparecentes' : campo.manual_do_modelo ? 'Exclusivo do modelo' : 'Biblioteca da igreja'
    let fonte = origensCampo[campo.origem]
    if (lista) fonte = 'Presenças da ata'
    else if (recebido) fonte = procedencias[id].detalhe
    else if (manual && camposModelo) fonte = naRedacao ? 'Preenchido na redação' : 'Preenchido nos metadados'
    return [{ id, campo, registro, manual, emUso, naRedacao, iniciarNaRedacao, detalhe: escopo + ' · ' + fonte }]
  }).sort((a, b) => Number(b.emUso) - Number(a.emUso) || a.campo.nome.localeCompare(b.campo.nome, 'pt-BR'))
  const detalhes = new Map(opcoes.map(op => [op.id, op.detalhe]))
  const nomes = nomesDeCadastro(campos, id => detalhes.get(id))
  const filtradas = opcoes.filter(op => (filtro === 'todos' || (filtro === 'manuais') === op.manual) &&
    normalizar([op.campo.nome, op.registro?.codigo, op.detalhe, op.id].join(' ')).includes(normalizar(busca.trim())))
  const selecionada = filtradas.find(op => op.id === id) ?? filtradas[0]
  const opcaoAtiva = selecionada && listbox + selecionada.id
  useLayoutEffect(() => {
    const opcao = opcaoAtiva && document.getElementById(opcaoAtiva)
    if (!opcao || !opcao.parentElement) return
    const lista = opcao.parentElement
    const topo = opcao.offsetTop
    if (topo < lista.scrollTop) lista.scrollTop = topo
    else if (topo + opcao.offsetHeight > lista.scrollTop + lista.clientHeight) lista.scrollTop = topo + opcao.offsetHeight - lista.clientHeight
  }, [opcaoAtiva, cadastro, exclusivo])
  const campo = selecionada?.campo
  const grupoObrigatorio = campo?.origem === 'deliberacoes_reuniao'
  const apresentacao: FormatoCampo = !campo?.multiplo ? { apresentacao: 'individual' }
    : grupoObrigatorio && formato?.apresentacao === 'individual' ? { apresentacao: 'em_linha' }
    : formato ?? { apresentacao: selecionada.manual || grupoObrigatorio ? 'em_linha' : 'individual' }
  function selecionar(id: string) {
    escolher(id)
    formatar(id === atual?.campo_id ? atual : undefined)
  }
  function confirmar() {
    if (!selecionada) return
    const { id, campo, iniciarNaRedacao, naRedacao } = selecionada
    if (iniciarNaRedacao) camposModelo?.usarNaRedacao(id)
    inserir({ ...apresentacao, tipo: 'campo', campo_id: id }, campo.nome, naRedacao)
  }
  const titulo = exclusivo ? exclusivo === 'novo' ? 'Criar campo exclusivo' : 'Editar campo exclusivo'
    : cadastro ? 'Cadastro na biblioteca da igreja' : atual ? 'Editar ocorrência' : 'Inserir campo'
  return <Dialog open onOpenChange={aberto => { if (!aberto) fechar() }}><DialogContent className="max-h-[85vh] overflow-y-auto"
    onCloseAutoFocus={e => { e.preventDefault(); restaurar() }}>
    <DialogTitle>{titulo}</DialogTitle>
    <DialogDescription>{exclusivo ? 'A definição do campo vale para todas as ocorrências nesta versão do modelo.'
      : cadastro ? 'O cadastro é compartilhado pelos modelos da igreja.' : 'Escolha o campo e sua apresentação neste ponto do texto.'}</DialogDescription>
    {exclusivo && camposModelo ? <DefinirExclusivo nomeInicial={busca} tipoPessoa={camposModelo.tipoPessoa}
      campo={exclusivo === 'editar' ? campo : undefined} cancelar={() => editarExclusivo(null)} concluir={definicao => {
        const id = exclusivo === 'editar' && selecionada ? selecionada.id : crypto.randomUUID()
        camposModelo.definir(id, definicao)
        inserir({ tipo: 'campo', campo_id: id, apresentacao: 'individual' }, definicao.nome, true)
      }}/> : cadastro ? <CadastroCampo campo={cadastro === 'novo' ? undefined : cadastro} nome={busca}
        concluir={c => { cadastrar(null); buscar(''); filtrar('todos'); selecionar(c.id) }} cancelar={() => cadastrar(null)}/> : <>
      <label className="grid gap-1">Pesquisar campo<input className="rounded border p-2" role="combobox" aria-autocomplete="list" aria-controls={listbox}
        aria-expanded="true" aria-activedescendant={opcaoAtiva} value={busca}
        onChange={e => { buscar(e.target.value); selecionar('') }} onKeyDown={e => {
          if (e.key === 'Enter') { e.preventDefault(); confirmar() }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            const i = selecionada ? filtradas.indexOf(selecionada) : 0
            const proxima = filtradas[Math.max(0, Math.min(filtradas.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]
            if (proxima) selecionar(proxima.id)
          }
        }}/></label>
      {camposModelo && <Escolha label="Filtrar campos" required={false} value={filtro} onChange={v => { filtrar(v as FiltroCampo); selecionar('') }}>
        <option value="todos">Todos os campos</option><option value="manuais">{listas.size ? 'Manuais e listas' : 'Manuais'}</option><option value="dinamicos">Automáticos e recebidos</option>
      </Escolha>}
      <div role="listbox" id={listbox} aria-label="Campos disponíveis" className="relative max-h-44 overflow-auto rounded border">
        {filtradas.map(op => <button type="button" role="option" tabIndex={-1} aria-selected={op.id === selecionada?.id} key={op.id} id={listbox + op.id}
          className="block w-full px-3 py-1 text-left aria-selected:bg-muted" onClick={() => selecionar(op.id)}>
          {nomes[op.id]}
          <small className="block text-muted-foreground">{op.detalhe}{op.emUso && ' · Em uso'}{op.registro?.ativo === false && ' · Desativado'}</small>
        </button>)}
      </div>
      {biblioteca.error && <p role="alert">{biblioteca.error.message}</p>}
      {!filtradas.length && <p role="status">{biblioteca.isLoading ? 'Carregando campos…' : 'Nenhum campo encontrado.'}</p>}
      <div className="flex flex-wrap gap-2">
        {camposModelo && <Button type="button" variant="outline" onClick={() => editarExclusivo('novo')}>Criar campo exclusivo</Button>}
        {camposModelo && campo?.manual_do_modelo && !campo.multiplo && !listas.has(selecionada.id) &&
          <Button type="button" variant="outline" onClick={() => editarExclusivo('editar')}>Editar campo exclusivo</Button>}
        {biblioteca.podeCriar && <Button type="button" variant="outline" onClick={() => cadastrar('novo')}>Criar na biblioteca</Button>}
        {biblioteca.podeEditar && selecionada?.registro && <Button type="button" variant="outline" onClick={() => cadastrar(selecionada.registro!)}>Editar na biblioteca</Button>}
      </div>
      {campo && <><ApresentacaoCampo formato={apresentacao} alterar={formatar} multiplo={campo.multiplo} grupoObrigatorio={grupoObrigatorio}/>
        {campo.origem === 'data_reuniao_por_extenso' && <p>Usa a data efetiva de início. Até a abertura, usa a data prevista.</p>}
        <AmostraCampo campo={campo} uso={{ ...apresentacao, tipo: 'campo', campo_id: selecionada.id }}/></>}
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={fechar}>Cancelar</Button>
        <Button type="button" disabled={!campo} onClick={confirmar}>{atual ? 'Aplicar' : 'Inserir'}</Button></div>
    </>}
  </DialogContent></Dialog>
}
