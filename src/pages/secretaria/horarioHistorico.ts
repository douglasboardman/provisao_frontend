import { dataCivil } from '../../components/shared/Workspace'

export function horarioHistorico(valor: string, fuso?: string) {
  const instante = new Date(valor)
  if (!Number.isFinite(instante.getTime())) return valor
  if (fuso) {
    try {
      return new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, dateStyle: 'short', timeStyle: 'short' }).format(instante) + ' · ' + fuso
    } catch {
      // Exibe o horário preservado se o fuso histórico estiver indisponível.
    }
  }
  const [dia, horario] = valor.split('T')
  return horario ? dataCivil(dia) + ' ' + horario.replace(/\.\d+(?=Z|[+-]|$)/, '').replace(/Z$/, ' UTC') : dataCivil(dia)
}
