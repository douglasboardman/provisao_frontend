import { useState } from 'react'
import { tiposCampoManual, type DefinicaoCampo, type TipoCampoManual, type ReferenciaCampo } from '../../../api/campos'
import { Button } from '../../../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../../components/ui/dialog'
import { Campo, Escolha } from '../formulario'
import { nomesDeCadastro } from '../procedenciaCampos'
import { AmostraCampo, ApresentacaoCampo, type FormatoCampo } from './ApresentacaoCampo'

export function InserirCampoManual({ referencia, campos, tipoPessoa, fechar, restaurar, definir, reutilizar }: {
  referencia?: ReferenciaCampo
  campos: Record<string, DefinicaoCampo>
  tipoPessoa: 'pessoa' | 'pessoa_presente'
  fechar: () => void
  restaurar: () => void
  definir: (nome: string, tipo: TipoCampoManual) => void
  reutilizar: (uso: ReferenciaCampo, nome: string) => void
}) {
  const atual = referencia && campos[referencia.campo_id]
  const opcoes: TipoCampoManual[] = ['texto', 'horario', tipoPessoa]
  const [nome, nomear] = useState(atual?.nome ?? '')
  const [tipo, tipar] = useState<TipoCampoManual>(opcoes.find(opcao => opcao === atual?.tipo) ?? 'texto')
  const [existente, escolher] = useState(referencia?.campo_id ?? '')
  const [formato, formatar] = useState<FormatoCampo>({ apresentacao: referencia?.apresentacao ?? 'em_linha', ...(referencia?.indice && { indice: referencia.indice }) })
  const manuais = Object.fromEntries(Object.entries(campos).filter(([, c]) => c.origem === 'manual' && (!('ativo' in c) || c.ativo !== false)))
  const nomes = nomesDeCadastro(manuais)

  const campo = manuais[existente]
  const uso: ReferenciaCampo = { tipo: 'campo', campo_id: existente, preenchimento_manual: true,
    ...(campo?.multiplo ? formato : { apresentacao: 'individual' }) }
  const apresentacao = campo?.multiplo && <>
    <ApresentacaoCampo multiplo formato={formato} alterar={formatar}/>
    <AmostraCampo campo={campo} uso={uso}/>
  </>
  return <Dialog open onOpenChange={aberto => { if (!aberto) fechar() }}><DialogContent className="max-h-[85vh] overflow-y-auto"
    onCloseAutoFocus={e => { e.preventDefault(); restaurar() }}>
    <DialogTitle>{atual ? 'Editar campo manual' : 'Inserir campo manual'}</DialogTitle>
    <DialogDescription>O valor é preenchido no painel Dados quando o documento estiver em edição.</DialogDescription>
    {atual?.manual_do_modelo && atual.multiplo ? <><p>{atual.nome} · Lista de comparecentes</p>
      {apresentacao}
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={fechar}>Cancelar</Button>
        <Button type="button" onClick={() => reutilizar(uso, atual.nome)}>Aplicar</Button></div></> : <form className="space-y-4" onSubmit={e => {
      e.preventDefault()
      e.stopPropagation()
      if (nome.trim() && nome.trim().length <= 120) definir(nome.trim(), tipo)
    }}>
      <Campo label="Nome do campo" value={nome} onChange={nomear}/>
      <Escolha label="Tipo do campo manual" value={tipo} onChange={opcao => tipar(opcao as TipoCampoManual)}>
        {opcoes.map(opcao => <option key={opcao} value={opcao}>{tiposCampoManual[opcao]}</option>)}
      </Escolha>
      {!atual && Object.keys(manuais).length > 0 && <details className="space-y-2"><summary className="cursor-pointer">Usar campo manual existente</summary>
        <Escolha label="Campo manual existente" required={false} value={existente} onChange={escolher}>
          <option value="">Selecione um campo</option>
          {Object.entries(nomes).map(([id, rotulo]) => <option key={id} value={id}>{rotulo}</option>)}
        </Escolha>
        {apresentacao}
        <Button type="button" variant="outline" disabled={!campo} onClick={() => reutilizar(uso, campo.nome)}>Usar campo existente</Button>
      </details>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={fechar}>Cancelar</Button>
        <Button type="submit" disabled={!nome.trim() || nome.trim().length > 120}>{atual ? 'Aplicar' : 'Inserir campo'}</Button>
      </div>
    </form>}
  </DialogContent></Dialog>
}
