import { useState } from 'react'
import type { CampoIgreja, DefinicaoCampo } from '../../api/campos'
import type { ModeloDocumento, PoliticaDocumento, RegraAntecedente } from '../../api/secretaria'
import { Button } from '../../components/ui/button'
import { Check, Escolha } from './formulario'
import { nomesDeCadastro } from './procedenciaCampos'

const cadastros: Record<string, string> = {
  reuniao: 'Reunião', mesa: 'Mesa da reunião', contexto: 'Contexto', igreja: 'Igreja',
  livro: 'Livro', pessoa: 'Pessoa', documento: 'Documento em edição',
}

export function FontesDeCamposModelo({ biblioteca, usados, ata }: {
  biblioteca: CampoIgreja[] | undefined; usados: string[]; ata: boolean
}) {
  const [cadastro, selecionar] = useState<string>()
  const grupos = new Map<string, CampoIgreja[]>()
  for (const campo of biblioteca ?? []) {
    const origem = campo.mapeamento?.cadastro
    if (!campo.ativo || !origem) continue
    const campos = grupos.get(origem) ?? []
    campos.push(campo)
    grupos.set(origem, campos)
  }
  const fonte = cadastro ?? (ata && grupos.has('reuniao') ? 'reuniao' : '')
  const campos = grupos.get(fonte) ?? []
  const nomes = nomesDeCadastro(Object.fromEntries(campos.map(campo => [campo.id, campo])))

  return <fieldset className="space-y-2">
    <legend className="font-medium">Fontes de campos dinâmicos</legend>
    {ata && <p className="text-sm">Vínculo com reunião obrigatório. Os campos de reunião inseridos na ata são preenchidos pela reunião vinculada.</p>}
    {!!grupos.size && <Escolha label="Cadastro de origem" value={fonte} onChange={selecionar} required={false}>
      <option value="">Consultar campos por cadastro</option>
      {[...grupos.keys()].map(id => <option key={id} value={id}>{cadastros[id] ?? id}</option>)}
    </Escolha>}
    {campos.length > 0 && <ul aria-label="Campos mapeados" className="max-h-48 space-y-1 overflow-auto text-sm">
      {campos.map(campo => <li key={campo.id}>{nomes[campo.id]}{usados.includes(campo.id) && <span className="text-muted-foreground"> · Em uso</span>}</li>)}
    </ul>}
  </fieldset>
}

interface Props {
  modelos: ModeloDocumento[]
  destinos: Record<string, DefinicaoCampo>
  regras: RegraAntecedente[]
  politica: PoliticaDocumento
  alterar: (regras: RegraAntecedente[]) => void
  definirPolitica: (p: PoliticaDocumento) => void
}

export function EncadeamentoModelo({ modelos, destinos, regras, politica, alterar, definirPolitica }: Props) {
  const [escolhido, escolher] = useState('')
  const nomesDestinos = nomesDeCadastro(destinos)
  const manuais = Object.entries(destinos).filter(([,d]) => d.origem === 'manual' && !d.manual_do_modelo)
  const disponiveis = modelos.filter(m => m.versoes.length && !regras.some(r => r.modelo_id === m.id))
  function adicionar() {
    const m = disponiveis.find(m => m.id === escolhido)
    if (!m) return
    const fontes = m.versoes[0]?.configuracao.definicoes ?? {}
    const comuns = manuais.filter(([id,d]) => fontes[id]?.tipo === d.tipo && fontes[id].multiplo === d.multiplo)
    alterar([...regras, { modelo_id: m.id, campos: Object.fromEntries(comuns.map(([id]) => [id,id])) }])
    if (politica === 'NAO_PERMITE') definirPolitica('OPCIONAL')
    escolher('')
  }
  return <fieldset className="space-y-3">
    <legend className="font-medium">Documento anterior</legend>
    <div className="flex items-end gap-2"><Escolha label="Modelo do documento anterior" required={false} value={escolhido} onChange={escolher}>
      <option value="">Selecionar modelo</option>{disponiveis.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}</Escolha>
      <Button type="button" variant="outline" disabled={!escolhido} onClick={adicionar}>Adicionar antecedente</Button></div>
    {regras.length > 0 && <Check label="Exigir documento anterior" checked={politica === 'OBRIGATORIO'} onChange={s => definirPolitica(s ? 'OBRIGATORIO' : 'OPCIONAL')}/>}
    {regras.length > 0 && <p className="text-sm text-muted-foreground">A origem escolhida para cada campo vale para toda esta versão do modelo.</p>}
    {regras.map(regra => {
      const modelo = modelos.find(m => m.id === regra.modelo_id)
      const fontes = Object.entries(modelo?.versoes[0]?.configuracao.definicoes ?? {})
      const nomesFontes = nomesDeCadastro(Object.fromEntries(fontes))
      const comuns = manuais.filter(([id,d]) => !regra.campos[id] && fontes.some(([k,c]) => k === id && c.tipo === d.tipo && c.multiplo === d.multiplo))
      return <fieldset className="space-y-2" key={regra.modelo_id}><legend>{modelo?.nome ?? 'Modelo indisponível'}</legend>
        {comuns.length > 0 && <Button type="button" variant="outline" onClick={() => alterar(regras.map(r => r === regra ? { ...r,
          campos: { ...r.campos, ...Object.fromEntries(comuns.map(([id]) => [id,id])) } } : r))}>Associar campos de mesmo cadastro</Button>}
        {manuais.length === 0 && <p>Insira campos manuais no editor para escolher os valores que o documento receberá.</p>}
        {manuais.map(([id,d]) => <Escolha key={id} label={'Preencher '+nomesDestinos[id]+' a partir de'} value={regra.campos[id] ?? ''} required={false} onChange={fonte => {
          const campos = { ...regra.campos }
          if (fonte) campos[id] = fonte
          else delete campos[id]
          alterar(regras.map(r => r === regra ? { ...r, campos } : r))
        }}><option value="">Preenchimento manual</option>{regra.campos[id] && !fontes.some(([k,c]) => k === regra.campos[id] && c.tipo === d.tipo && c.multiplo === d.multiplo) &&
          <option disabled value={regra.campos[id]}>Campo incompatível com a versão atual</option>}{fontes.filter(([,c]) => c.tipo === d.tipo && c.multiplo === d.multiplo).map(([k]) => <option key={k} value={k}>{nomesFontes[k]}</option>)}</Escolha>)}
        <Button type="button" variant="outline" onClick={() => alterar(regras.filter(r => r !== regra))}>Remover antecedente</Button>
      </fieldset>
    })}
  </fieldset>
}
