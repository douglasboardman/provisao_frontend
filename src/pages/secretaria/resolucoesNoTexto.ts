import { paragrafosPagina, type BlocoPagina, type PaginaTexto, type Paragrafo } from '../../api/pagina'
import type { ResolucaoInput } from '../../api/secretaria'

export function resolucoesAtivas(registros: ResolucaoInput[] | undefined, pagina?: PaginaTexto) {
  const ids = new Set(paragrafosPagina(pagina?.corpo ?? []).flatMap(p =>
    p.trechos.flatMap(t => t.tipo === 'referencia_resolucao' ? [t.referencia_id] : [])))
  return (registros ?? []).filter(r => !r.referencia_texto_id || ids.has(r.referencia_texto_id))
}

export function incluirResolucaoNoTexto(registros: ResolucaoInput[], registro: ResolucaoInput) {
  return [...registros, { ...registro, ordem: Math.max(0, ...registros.map(r => r.ordem)) + 1 }]
}

export function alterarResolucoesNaLateral(registros: ResolucaoInput[], pagina: PaginaTexto | undefined, novas: ResolucaoInput[]) {
  const ativas = new Set(resolucoesAtivas(registros, pagina))
  // Conserve temporariamente os registros das tags excluídas pelo editor para o comando Desfazer.
  let ordem = Math.max(0, ...novas.map(r => r.ordem))
  const historico = registros.filter(r => !ativas.has(r)).map(r => ({ ...r, ordem: ++ordem }))
  const ids = new Set(novas.map(r => r.referencia_texto_id))
  const excluir = new Set(registros.filter(r => ativas.has(r) && r.referencia_texto_id && !ids.has(r.referencia_texto_id))
    .map(r => r.referencia_texto_id))
  if (!pagina || !excluir.size) return { pagina, registros: [...novas, ...historico] }
  const paragrafo = (p: Paragrafo): Paragrafo => ({
    ...p, trechos: p.trechos.filter(t => t.tipo !== 'referencia_resolucao' || !excluir.has(t.referencia_id)),
  })
  const corpo = pagina.corpo.map((b): BlocoPagina => {
    if (b.tipo === 'paragrafo') return paragrafo(b)
    if (b.tipo === 'lista') return { ...b, itens: b.itens.map(i => i.map(paragrafo)) }
    if (b.tipo === 'tabela') return { ...b, linhas: b.linhas.map(l => l.map(c => c.map(paragrafo))) }
    return b
  })
  return { pagina: { ...pagina, corpo }, registros: [...novas, ...historico] }
}
