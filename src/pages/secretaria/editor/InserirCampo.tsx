import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../../components/ui/dialog'
import { Button } from '../../../components/ui/button'
import type { CampoIgreja, ReferenciaCampo } from '../../../api/campos'
import { nomesDeCadastro, type Procedencias } from '../procedenciaCampos'
import { CadastroCampo, useBiblioteca } from '../BibliotecaCampos'
import { AmostraCampo, ApresentacaoCampo, type FormatoCampo } from './ApresentacaoCampo'

const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function InserirCampo({ procedencias = {}, atual, origem, fechar, inserir, restaurar }: { procedencias?: Procedencias; atual?: ReferenciaCampo; origem?: 'dinamica' | 'manual'; fechar: () => void; inserir: (c: ReferenciaCampo, nome: string) => void; restaurar: () => void }) {
  const b = useBiblioteca()
  const [busca, buscar] = useState('')
  const [id, escolher] = useState(atual?.campo_id ?? '')
  const [formato, formatar] = useState<FormatoCampo>({ apresentacao: atual?.apresentacao ?? 'individual', ...(atual?.indice && { indice: atual.indice }) })
  const [cadastro, cadastrar] = useState<CampoIgreja | 'novo' | null>(null)
  const nomes = nomesDeCadastro(Object.fromEntries((b.data ?? []).map(c => [c.id, c])), procedencias)
  function opcao(c: CampoIgreja) {
    const nome = nomes[c.id]
    const detalhe = procedencias[c.id]?.detalhe ?? (nome !== c.nome ? 'Campo local' : '')
    return detalhe ? nome + ' · ' + detalhe : nome
  }
  const filtrados = (b.data ?? []).filter(c => c.ativo && (!origem ||
    (origem === 'manual') === (c.origem === 'manual' && procedencias[c.id]?.selo !== 'A receber')) &&
    normalizar([opcao(c), c.codigo].join(' ')).includes(normalizar(busca)))
  const campo = filtrados.find(c => c.id === id) ?? filtrados[0]
  const deliberacoes = campo?.origem === 'deliberacoes_reuniao'
  let formatoDoCampo: FormatoCampo = formato
  if (!campo?.multiplo) formatoDoCampo = { apresentacao: 'individual' }
  else if (deliberacoes && formato.apresentacao === 'individual') formatoDoCampo = { apresentacao: 'em_linha' }
  const uso: ReferenciaCampo | undefined = campo && { tipo: 'campo', campo_id: campo.id, ...formatoDoCampo }
  function confirmar() { if (uso && campo) inserir(uso, campo.nome) }
  return <Dialog open onOpenChange={aberto => { if (!aberto) fechar() }}><DialogContent className="max-h-[85vh] overflow-y-auto"
    onCloseAutoFocus={e => { e.preventDefault(); restaurar() }}>
    <DialogTitle>{cadastro ? 'Cadastro de campo' : origem === 'dinamica' ? 'Inserir campo dinâmico' : 'Inserir campo'}</DialogTitle><DialogDescription>Biblioteca de campos da igreja</DialogDescription>
    {cadastro ? <CadastroCampo campo={cadastro === 'novo' ? undefined : cadastro} nome={busca} apenasDinamico={origem === 'dinamica'} concluir={c => { cadastrar(null); buscar(''); escolher(c.id) }} cancelar={() => cadastrar(null)}/> : <>
      <label className="grid gap-1">Pesquisar campo<input className="rounded border p-2" role="combobox" aria-autocomplete="list" aria-controls="campos-disponiveis" aria-expanded="true" aria-activedescendant={campo ? 'op-'+campo.id : undefined}
        value={busca} onChange={e => { buscar(e.target.value); escolher('') }} onKeyDown={e => {
          if (e.key === 'Enter') { e.preventDefault(); confirmar() }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            const i = filtrados.findIndex(c => c.id === campo?.id)
            const proximo = filtrados[Math.max(0, Math.min(filtrados.length-1, i + (e.key === 'ArrowDown' ? 1 : -1)))]
            if (proximo) { escolher(proximo.id); document.getElementById('op-'+proximo.id)?.scrollIntoView({ block: 'nearest' }) }
          }
        }}/></label>
      <div role="listbox" id="campos-disponiveis" aria-label="Campos disponíveis" className="max-h-40 overflow-auto rounded border">{filtrados.map(c => <button type="button" role="option" aria-selected={c.id === campo?.id} key={c.id} id={'op-'+c.id} className="block w-full px-3 py-1 text-left aria-selected:bg-muted" onClick={() => escolher(c.id)}>{opcao(c)}</button>)}</div>
      {b.error && <p role="alert">{b.error.message}</p>}{!filtrados.length && !b.isLoading && <p>Nenhum campo encontrado.</p>}
      {b.gerencia && <div className="flex gap-2"><Button type="button" variant="outline" onClick={() => cadastrar('novo')}>Criar campo</Button>
        {campo && (origem !== 'dinamica' || campo.origem !== 'manual') && <Button type="button" variant="outline" onClick={() => cadastrar(campo)}>Editar campo</Button>}</div>}
      <ApresentacaoCampo formato={formatoDoCampo} alterar={formatar} multiplo={!!campo?.multiplo} grupoObrigatorio={deliberacoes}/>
      {campo?.origem === 'data_reuniao_por_extenso' && <p>Usa a data efetiva de início. Até a abertura, usa a data prevista.</p>}
      {campo && uso && <AmostraCampo campo={campo} uso={uso}/>}
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={fechar}>Cancelar</Button><Button type="button" disabled={!campo} onClick={confirmar}>Inserir</Button></div>
    </>}
  </DialogContent></Dialog>
}
