export const tiposCampoManual = { texto: 'Texto', horario: 'Horário', pessoa_presente: 'Pessoa presente', pessoa: 'Pessoa' } as const
export type TipoCampoManual = keyof typeof tiposCampoManual
export const tiposCampoBiblioteca = { texto: 'Texto', numero: 'Número', data: 'Data', sim_nao: 'Sim ou não' }
export const tiposCampo = { ...tiposCampoBiblioteca, ...tiposCampoManual }
export const camposEndereco = {
  endereco_logradouro: 'Logradouro do local da reunião',
  endereco_numero: 'Número do local da reunião',
  endereco_complemento: 'Complemento do local da reunião',
  endereco_bairro: 'Bairro do local da reunião',
  endereco_cep: 'CEP do local da reunião',
  endereco_cidade: 'Cidade do local da reunião',
  endereco_uf: 'UF do local da reunião',
  endereco_extenso: 'Endereço por extenso do local da reunião',
  endereco_declarativo: 'Endereço declarativo do local da reunião',
}
export const camposDataHoraReuniao = {
  horario_inicio_reuniao: 'Horário de início da reunião',
  horario_inicio_reuniao_por_extenso: 'Horário de início da reunião por extenso',
  horario_encerramento_reuniao: 'Horário de encerramento da reunião',
  horario_encerramento_reuniao_por_extenso: 'Horário de encerramento da reunião por extenso',
  data_encerramento_reuniao: 'Data efetiva de encerramento da reunião',
  data_encerramento_reuniao_por_extenso: 'Data efetiva de encerramento da reunião por extenso',
  data_reuniao_por_extenso: 'Data da reunião por extenso',
  dia_reuniao_por_extenso: 'Dia da reunião por extenso',
  mes_reuniao_por_extenso: 'Mês da reunião por extenso',
  ano_reuniao_por_extenso: 'Ano da reunião por extenso',
}
export function ehCampoDataHoraReuniao(origem: string): origem is keyof typeof camposDataHoraReuniao {
  return Object.prototype.hasOwnProperty.call(camposDataHoraReuniao, origem)
}
export function ehCampoNumeracao(origem: string) {
  return origem === 'numero_documento' || origem === 'numero_documento_por_extenso'
}
type ContextoDocumental = { nome: string; sigla: string; por_extenso?: string }

export function valorDoContexto(origem: string, contexto: ContextoDocumental) {
  switch (origem) {
    case 'contexto_nome': return contexto.nome
    case 'contexto_sigla': return contexto.sigla
    case 'contexto_por_extenso': return contexto.por_extenso
  }
}

export const origensCampo = {
  contexto_nome: 'Nome do contexto',
  contexto_sigla: 'Sigla do contexto',
  contexto_por_extenso: 'Contexto por extenso',
  data_prevista_reuniao: 'Data prevista da reunião',
  horario_previsto_reuniao: 'Horário previsto da reunião',
  horario_previsto_reuniao_por_extenso: 'Horário previsto da reunião por extenso',
  local_previsto_reuniao: 'Local previsto da reunião',
  modalidade_reuniao: 'Modalidade da reunião',
  numero_livro: 'Número do livro',
  titular_livro: 'Titular do livro',
  serie_livro: 'Série do livro',
  capacidade_folhas_livro: 'Capacidade em folhas do livro',
  modalidade_livro: 'Modalidade do livro',
  nome_convocante: 'Nome do convocante',
  nome_secretario_livro: 'Secretário responsável pelo livro',
  nome_preparador: 'Nome de quem preparou a minuta',
  nome_presidente_mesa: 'Presidente efetivo da mesa',
  nome_secretario_mesa: 'Secretário eleito da mesa',
 redator_ata: 'Redator da ata', numero_documento: 'Número do documento', numero_documento_por_extenso: 'Número do documento por extenso', ...camposEndereco, ...camposDataHoraReuniao, manual: 'Preenchimento manual', igreja: 'Nome da igreja', assunto: 'Assunto', data_documento: 'Data do documento', local_reuniao: 'Local da reunião', deliberacoes_reuniao: 'Deliberações da reunião', pauta_reuniao: 'Itens da reunião vinculada', presentes: 'Presentes na reunião' }
export interface DefinicaoCampo { mapeamento?: { cadastro: string; propriedade: string; transformacao: string | null } | null; nome: string; tipo: keyof typeof tiposCampo; origem: keyof typeof origensCampo; multiplo: boolean; manual_do_modelo?: true; preenchimento_manual?: true }
export interface CampoIgreja extends DefinicaoCampo { id: string; codigo: string | null; ativo: boolean; revisao: number }
export type Apresentacao = 'individual' | 'em_linha' | 'em_linha_numerada' | 'lista_numerada' | 'lista_marcadores'
export interface ReferenciaCampo { tipo: 'campo'; campo_id: string; apresentacao: Apresentacao; indice?: number }
export function preenchidoPeloRedator(campo?: DefinicaoCampo) {
  return !!(campo?.manual_do_modelo || campo?.preenchimento_manual)
}
export type ItemCampo = string | number | boolean
export type OrigemLocal = 'cadastro_previsto' | 'texto_previsto' | 'registro_efetivo' | 'texto_efetivo' | 'registro_historico'
export interface SelecaoDestinatarios {
  pessoas_ids: string[]
  orgaos_ids: string[]
  textos?: string[]
}
export interface ListaDeOrigem {
  chaves: (string | number)[]
  selecao?: (string | number)[]
  vinculos_pauta?: { ocorrencia: number; item_id: string }[]
  editados?: (string | number)[]
  resumos?: string[]
}
export interface ValorCampo { lista?: ListaDeOrigem; tipo: DefinicaoCampo['tipo']; multiplo: boolean; valor: ItemCampo | ItemCampo[] | null; origem: { tipo: 'manual' | 'sistema'; campo_id?: string; pessoa_id?: string; destinatarios?: SelecaoDestinatarios; chave?: string; cadastro?: string; origem_data?: 'prevista' | 'efetiva'; origem_local?: OrigemLocal; registro_id?: string; revisao?: number; atualizado_em?: string } | { tipo: 'documento_anterior'; versao_id: string; campo_id: string; reuniao_pauta_id?: string }; ajustado_manualmente: boolean }
export type Valores = Record<string, ValorCampo>
export function amostra(d: DefinicaoCampo, quantidade = 3, contexto?: ContextoDocumental): ValorCampo {
  const exemploContexto = valorDoContexto(d.origem, contexto ?? { nome: 'Conselho', sigla: 'CON', por_extenso: 'Conselho da Igreja Exemplo' })
  if (exemploContexto !== undefined) return { tipo: 'texto', multiplo: false, valor: exemploContexto, origem: { tipo: 'sistema', chave: d.origem, cadastro: 'contexto' }, ajustado_manualmente: false }
  if (d.origem === 'local_previsto_reuniao' || d.origem === 'modalidade_reuniao') {
    return { tipo: 'texto', multiplo: false, valor: d.origem === 'local_previsto_reuniao' ? 'Salão social' : 'Presencial',
      origem: { tipo: 'sistema', chave: d.origem, cadastro: 'reuniao' }, ajustado_manualmente: false }
  }
  const exemploData = {
    horario_inicio_reuniao: '19:30', horario_inicio_reuniao_por_extenso: 'dezenove horas e trinta minutos',
    horario_encerramento_reuniao: '22:01', horario_encerramento_reuniao_por_extenso: 'vinte e duas horas e um minuto',
    data_encerramento_reuniao: '2026-11-23',
    data_encerramento_reuniao_por_extenso: 'vinte e três de novembro de dois mil e vinte e seis',
    data_reuniao_por_extenso: 'vinte e dois de novembro de dois mil e vinte e seis',
    dia_reuniao_por_extenso: 'vinte e dois', mes_reuniao_por_extenso: 'novembro', ano_reuniao_por_extenso: 'dois mil e vinte e seis',
  }
  const itens = { texto: d.origem === 'deliberacoes_reuniao' ? ['Reforma do salão — Aprovada', 'Calendário de visitas — Aprovada', 'Compra de equipamento — Adiada'] : d.origem === 'numero_documento_por_extenso' ? ['doze'] : ehCampoDataHoraReuniao(d.origem) ? [exemploData[d.origem]] : ['Ana','Bruno','Carla'], data: d.origem === 'data_encerramento_reuniao' ? [exemploData[d.origem]] : ['2026-11-22','2026-11-23','2026-11-24'], numero: d.origem === 'numero_documento' ? [12] : [1,2,3], sim_nao: [true,false,true],
    horario: ['19:30'], pessoa: ['Ana Souza'], pessoa_presente: ['Ana Souza'] }[d.tipo]
  return { tipo: d.tipo, multiplo: d.multiplo, valor: d.multiplo ? itens.slice(0, quantidade) : itens[0], origem: { tipo: 'manual' }, ajustado_manualmente: false }
}
export function formatarItemCampo(tipo: DefinicaoCampo['tipo'], valor: ItemCampo) {
  if (tipo === 'data') return String(valor).split('-').reverse().join('/')
  if (typeof valor === 'number') return valor.toLocaleString('pt-BR', { maximumFractionDigits: 15 })
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não'
  return valor.trim()
}
export function apresentar(c: ReferenciaCampo, v?: ValorCampo) {
  if (!v || v.valor === null) return ''
  const itens = (Array.isArray(v.valor) ? v.valor : [v.valor]).map(x => formatarItemCampo(v.tipo, x))
  if (c.apresentacao === 'individual') return itens[c.indice ?? 0] ?? ''
  const preenchidos = itens.filter(Boolean)
  if (c.apresentacao === 'em_linha_numerada') return preenchidos.map((item, i) => (i + 1) + ') ' + item).join('; ')
  if (c.apresentacao === 'em_linha') return preenchidos.length < 2 ? preenchidos.join('') : preenchidos.slice(0,-1).join(', ') + ' e ' + preenchidos[preenchidos.length-1]
  return preenchidos.map((x,i) => (c.apresentacao === 'lista_numerada' ? (i+1) + '. ' : '• ') + x).join('\n')
}
