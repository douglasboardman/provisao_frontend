import type { DefinicaoCampo, Valores } from '../../api/campos'
import type { Antecedente, DescritorCampo, DescritoresCampos, ModeloDocumento, RegraAntecedente, UsoCampoModelo } from '../../api/secretaria'

export interface IndicacaoCampo {
  tipo: DescritorCampo['procedencia'] | 'local'
  selo: string
  detalhe: string
}
export type Procedencias = Record<string, IndicacaoCampo>

export function origensPrevistas(regras: RegraAntecedente[] = [], modelos: ModeloDocumento[]) {
  const fontes = new Map<string, string[]>()
  for (const regra of regras) {
    const modelo = modelos.find(m => m.id === regra.modelo_id)
    for (const destino of Object.keys(regra.campos)) {
      const nomes = fontes.get(destino) ?? []
      nomes.push(modelo?.nome ?? 'modelo anterior')
      fontes.set(destino, nomes)
    }
  }
  const indicacoes: Procedencias = {}
  for (const [id, nomes] of fontes) {
    indicacoes[id] = { tipo: 'aguardando_origem', selo: 'A receber', detalhe: 'A receber de ' + nomes.join(' ou ') }
  }
  return indicacoes
}

export function origensDaVersao(usos: UsoCampoModelo[] = [], modelos: ModeloDocumento[]): Procedencias {
  const indicacoes: Procedencias = {}
  for (const uso of usos) {
    if (!('campo_id' in uso) || uso.fonte.tipo !== 'documento_anterior') continue
    const nomes = uso.fonte.vinculos.map(v => modelos.find(m => m.id === v.modelo_id)?.nome ?? 'modelo anterior')
    indicacoes[uso.campo_id] = { tipo: 'aguardando_origem', selo: 'A receber', detalhe: 'A receber de ' + nomes.join(' ou ') }
  }
  return indicacoes
}

const cadastros: Record<string, string> = { comparecimento: 'Da lista de comparecentes', contexto: 'Do contexto',
  reuniao: 'Da reunião', livro: 'Do livro', mesa: 'Da mesa', pessoa: 'Da pessoa', igreja: 'Da igreja', documento: 'Do documento' }
const locais = { cadastro_previsto: 'Local previsto', texto_previsto: 'Local previsto em texto livre',
  registro_efetivo: 'Local efetivo da sessão', texto_efetivo: 'Local efetivo em texto livre', registro_historico: 'Local registrado na reunião' }

export function origensDoDocumento(descritores: DescritoresCampos, anterior?: Antecedente, previstas: Procedencias = {}, opcional = false, edicao?: Valores) {
  const indicacoes: Procedencias = {}
  for (const [id, campo] of Object.entries(descritores)) {
    const tipo = campo.procedencia
    const origem = campo.origem
    if (campo.fonte === 'codigo') continue
    if (tipo === 'aguardando_origem') {
      indicacoes[id] = { tipo, selo: 'A receber', detalhe: (previstas[id]?.detalhe ?? 'A receber de documento anterior') +
        (opcional ? ' · Vínculo opcional em aberto' : ' · Aguardando documento anterior') }
    } else if (tipo === 'recebido' || tipo === 'recebido_ajustado') {
      const fonte = origem?.tipo === 'documento_anterior' && anterior?.versao_id === origem.versao_id ? anterior.identificacao : 'documento anterior'
      const digitado = edicao?.[id]
      const mesmaOrigem = digitado?.origem.tipo === 'documento_anterior' && origem?.tipo === 'documento_anterior' &&
        digitado.origem.versao_id === origem.versao_id && digitado.origem.campo_id === origem.campo_id
      const selecaoLocal = mesmaOrigem && digitado.lista?.selecao !== undefined
      const ajustado = tipo === 'recebido_ajustado' || selecaoLocal || mesmaOrigem && digitado.ajustado_manualmente
      indicacoes[id] = { tipo: ajustado ? 'recebido_ajustado' : tipo, selo: ajustado ? 'Recepcionado · ajustado' : 'Recepcionado',
        detalhe: 'Recepcionado de ' + fonte + (selecaoLocal && !digitado.ajustado_manualmente ? ' · Seleção de itens ajustada' : ajustado ? ' · Ajustado manualmente' : '') }
    } else {
      const cadastro = origem?.tipo === 'sistema' ? origem : undefined
      const selo = tipo === 'manual' ? 'Manual' : tipo === 'comparecimento' ? cadastros.comparecimento :
        cadastro?.origem_local ? locais[cadastro.origem_local] : cadastro?.origem_data === 'prevista' ? 'Data prevista' :
          cadastro?.origem_data === 'efetiva' ? 'Data efetiva da sessão' : cadastros[cadastro?.cadastro ?? 'documento'] ?? 'Do sistema'
      indicacoes[id] = { tipo, selo, detalhe: selo + (cadastro?.revisao ? ' · revisão ' + cadastro.revisao : '') }
    }
  }
  return indicacoes
}

export function distinguirHomonimos(origens: Procedencias, campos: Record<string, DefinicaoCampo> = {}): Procedencias {
  const nomesRecebidos = new Set(Object.entries(origens).filter(([, o]) => o.tipo === 'recebido' || o.tipo === 'recebido_ajustado' || o.tipo === 'aguardando_origem').map(([id]) => campos[id]?.nome))
  const indicacoes = { ...origens }
  for (const [id, campo] of Object.entries(campos)) {
    if ((!origens[id] || origens[id].tipo === 'manual') && nomesRecebidos.has(campo.nome)) indicacoes[id] = { tipo: 'local', selo: 'Local', detalhe: 'Campo local do modelo' }
  }
  return indicacoes
}

// Campos homônimos continuam selecionáveis antes de configurar a primeira associação.
export function nomesDeCadastro(campos: Record<string, DefinicaoCampo>, distinguir: (id: string) => string | undefined = () => undefined) {
  const frequencias = new Map<string, number>()
  const chave = (id: string) => JSON.stringify([campos[id].nome, distinguir(id)])
  for (const id of Object.keys(campos)) frequencias.set(chave(id), (frequencias.get(chave(id)) ?? 0) + 1)
  return Object.fromEntries(Object.entries(campos).map(([id,c]) => [id,
    frequencias.get(chave(id))! > 1 ? c.nome + ' · ' + (('codigo' in c && c.codigo) || id) : c.nome]))
}
