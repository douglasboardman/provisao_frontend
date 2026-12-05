import { useLayoutEffect, useRef, useState } from 'react'
import { apresentar, ehCampoNumeracao, origensCampo, type DefinicaoCampo, type ValorCampo } from '../../api/campos'
import type { DescritorCampo, OpcoesDestinatarios, TipoCampo } from '../../api/secretaria'
import { apresentarCampoTextual } from '../../api/pagina'
import { Button } from '../../components/ui/button'
import { cn } from '../../lib/utils'
import type { IndicacaoCampo } from './procedenciaCampos'
import { EntradaCampo } from './ValoresCampos'
import { DestinatariosDocumento } from './DestinatariosDocumento'

export interface CampoDoPainel {
  id: string
  campo: DefinicaoCampo
  valor?: ValorCampo
  indicacao?: IndicacaoCampo
  obrigatorio: boolean
  exigencia?: DescritorCampo['exigencia']
  editaItensEmDialogo?: boolean
  pendente?: boolean
  operacoesLista?: DescritorCampo['operacoes_lista']
  acao: DescritorCampo['acao']
}

interface CodigoDoPainel {
  codigo: string
  tipo?: TipoCampo
  valor: string
  obrigatorio: boolean
  automatico: boolean
  editavel: boolean
}

function CampoPorCodigo({ item, alterar }: { item: CodigoDoPainel; alterar?: (codigo: string, valor: string) => void }) {
  const { codigo, valor, tipo } = item
  const nome = 'Campo: ' + codigo.toLowerCase().replace(/_/g, ' ')
  const id = 'campo-' + codigo
  const editar = (valor: string) => alterar?.(codigo, valor)
  const situacao = item.obrigatorio ? (valor.trim() ? 'Obrigatório' : 'Obrigatório · Pendente') : 'Opcional'
  return <div id={id} tabIndex={-1} className="grid gap-1 text-sm">
    {item.editavel && alterar ? <>
      <label htmlFor={id + '-entrada'}>{nome}</label>
      {tipo === 'SIM_NAO' ? <select id={id + '-entrada'} className="rounded border p-2" value={valor} onChange={e => editar(e.target.value)}>
        <option value="">A preencher</option><option value="SIM">Sim</option><option value="NAO">Não</option>
      </select> : <input id={id + '-entrada'} className="min-w-0 rounded border p-2" type={tipo === 'DATA' ? 'date' : tipo === 'NUMERO' ? 'number' : 'text'}
        step={tipo === 'NUMERO' ? 'any' : undefined} value={valor} onChange={e => editar(e.target.value)}/>}
    </> : <><strong>{nome}</strong><span>{apresentarCampoTextual(valor, tipo, 'Em branco')}</span>
      <small>{item.automatico ? 'Do sistema' : 'Manual'}</small></>}
    <small>{situacao}</small>
  </div>
}

type Pessoa = { id: string; nome: string }
interface Props {
  campos: CampoDoPainel[]
  codigos?: CodigoDoPainel[]
  grupo?: 'preenchimento' | 'conferencia'
  className?: string
  alterar?: (id: string, valor: ValorCampo) => void
  editarItens?: (id: string, devolverFoco: () => void) => void
  alterarCodigo?: (codigo: string, valor: string) => void
  pessoas?: (campo: DefinicaoCampo) => Pessoa[] | undefined
  carregandoPessoas?: (campo: DefinicaoCampo) => boolean
  destinatarios?: OpcoesDestinatarios | null
}

function CampoDocumento({ item, alterar, editarItens, pessoas, carregandoPessoas, destinatarios }: Pick<Props, 'alterar' | 'editarItens' | 'pessoas' | 'carregandoPessoas' | 'destinatarios'> & { item: CampoDoPainel }) {
  const [ajustando, ajustar] = useState(false)
  const ajustador = useRef<HTMLDivElement>(null)
  const botaoAjustar = useRef<HTMLButtonElement>(null)
  const iniciouAjuste = useRef(false)
  useLayoutEffect(() => {
    if (ajustando) {
      iniciouAjuste.current = true
      ajustador.current?.querySelector<HTMLElement>('textarea, input, select, button')?.focus()
    } else if (iniciouAjuste.current) {
      botaoAjustar.current?.focus()
      iniciouAjuste.current = false
    }
  }, [ajustando])
  const { id, campo, valor, indicacao, acao, obrigatorio } = item
  const exigencia = !obrigatorio ? 'opcional' : item.exigencia === 'no_texto' ? 'obrigatório enquanto estiver no texto' : 'obrigatório no documento'
  const texto = apresentar({ tipo: 'campo', campo_id: id, apresentacao: 'em_linha' }, valor)
  const pendente = item.pendente ?? (obrigatorio && !texto && !ehCampoNumeracao(campo.origem))
  const editaDestinatarios = item.operacoesLista?.includes('editar_destinatarios') ?? destinatarios?.campo_id === id
  const ajustavel = acao === 'ajustar' && (item.operacoesLista?.includes('ajustar_redacao') ?? true)
  if (alterar && acao === 'preencher' && editaDestinatarios && destinatarios?.campo_id === id) {
    return <DestinatariosDocumento id={id} nome={campo.nome} valor={valor} opcoes={destinatarios}
      exigencia={exigencia} pendente={pendente} alterar={v => alterar(id, v)}/>
  }
  const selecaoDeDestinatarios = valor?.origem.tipo === 'manual' && valor.origem.destinatarios
  const edicaoLivre = acao === 'preencher' && (item.operacoesLista?.includes('editar_itens') ?? !editaDestinatarios)
  const usaDialogo = item.editaItensEmDialogo
  if (!usaDialogo && !selecaoDeDestinatarios && alterar && (edicaoLivre || ajustavel && ajustando)) return <div ref={ajustador} className="min-w-0 space-y-2">
    <EntradaCampo id={id} campo={campo} valor={valor} indicacao={indicacao} exigencia={exigencia} pendente={pendente}
      ajustarTexto={acao === 'ajustar'} pessoas={pessoas?.(campo)} carregandoPessoas={carregandoPessoas?.(campo)}
      alterar={v => alterar(id, v)}/>
    {acao === 'ajustar' && <Button type="button" variant="outline" onClick={() => ajustar(false)}>Concluir ajuste</Button>}
  </div>
  return <div id={'valor-' + id} tabIndex={-1} className="min-w-0 space-y-1 break-words text-sm">
    <strong>{campo.nome}</strong>
    <p className="whitespace-pre-line">{texto || (ehCampoNumeracao(campo.origem) ? 'Aguardando número da minuta' : 'Em branco')}</p>
    <small id={'origem-' + id} className="block text-muted-foreground">{indicacao?.detalhe ?? origensCampo[campo.origem]}</small>
    {obrigatorio && <small className="block first-letter:uppercase">{exigencia}{pendente && <strong> · Pendente</strong>}</small>}
    {usaDialogo && editarItens && alterar && <Button type="button" size="sm" variant="outline" aria-haspopup="dialog" aria-label={'Editar itens de ' + campo.nome}
      onClick={e => { const botao = e.currentTarget; editarItens(id, () => botao.focus()) }}>Editar itens</Button>}
    {!usaDialogo && alterar && ajustavel && <Button ref={botaoAjustar} type="button" size="sm" variant="outline" aria-label={'Ajustar ' + campo.nome}
      aria-describedby={'origem-' + id} onClick={() => ajustar(true)}>Ajustar</Button>}
  </div>
}

export function PainelCamposDocumento({ campos, codigos = [], grupo, className, alterar, editarItens, alterarCodigo, pessoas, carregandoPessoas, destinatarios }: Props) {
  function secao(titulo: string, editaveis: boolean) {
    const entradas = campos.filter(c => Boolean(alterar && c.acao === 'preencher') === editaveis)
    const porCodigo = codigos.filter(c => Boolean(alterarCodigo && c.editavel) === editaveis)
    if (!entradas.length && !porCodigo.length) return null
    return <section key={titulo} aria-label={titulo} className={cn('min-w-0 space-y-3', className)}>
      <h3 className="font-semibold">{titulo}</h3>
      {entradas.map(item => <CampoDocumento key={item.valor?.origem.tipo === 'documento_anterior' ? item.id + '-' + item.valor.origem.versao_id : item.id}
        item={item} alterar={alterar} editarItens={editarItens} pessoas={pessoas} carregandoPessoas={carregandoPessoas} destinatarios={destinatarios}/>)}
      {porCodigo.map(item => <CampoPorCodigo key={item.codigo} item={item} alterar={alterarCodigo}/>)}
    </section>
  }
  return <>
    {grupo !== 'conferencia' && secao('A preencher', true)}
    {grupo !== 'preenchimento' && secao('Dados para conferência', false)}
  </>
}
