import { idsDeCamposDaPagina, type PaginaTexto } from '../../api/pagina'
import type { DefinicaoCampo, Valores } from '../../api/campos'
import type { ResolucaoInput } from '../../api/secretaria'

// A mesma composição textual é usada no editor e no retrato congelado da ata.
export function textosDeliberacoes(rs: readonly ResolucaoInput[]) {
  return [...rs].sort((a, b) => a.ordem - b.ordem).map(r => r.texto_deliberado || r.texto_proposta || '')
}

export function preencherDeliberacoes(valores: Valores, definicoes: Record<string, DefinicaoCampo> | undefined, registros: ResolucaoInput[]) {
  for (const [id, campo] of Object.entries(definicoes ?? {})) {
    if (campo.origem !== 'deliberacoes_reuniao' || valores[id]?.ajustado_manualmente || valores[id]?.origem.tipo === 'documento_anterior') continue
    valores[id] = { tipo: 'texto', multiplo: true, ajustado_manualmente: false, origem: { tipo: 'sistema', chave: campo.origem },
      valor: textosDeliberacoes(registros.filter(r => !r.referencia_texto_id)) }
  }
}

export function deliberacoesNaPagina(pagina?: PaginaTexto, valores?: Valores) {
  return [...idsDeCamposDaPagina(pagina)].some(id => {
    const origem = valores?.[id]?.origem
    return origem?.tipo === 'sistema' && origem.chave === 'deliberacoes_reuniao'
  })
}
