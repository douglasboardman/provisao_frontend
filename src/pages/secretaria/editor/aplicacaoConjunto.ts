import { novaPagina, type PaginaTexto } from '../../../api/pagina'

export function retratoRegioes(p: PaginaTexto) {
  return structuredClone({ cabecalho: p.cabecalho, rodape: p.rodape,
    margemInferior: p.pagina.margens_cm.inferior,
    alturas: p.pagina.altura_minima_cm ?? { cabecalho: 0, rodape: 0 },
    espacos: { cabecalho: p.pagina.espacamento_cm.cabecalho, rodape: p.pagina.espacamento_cm.rodape } })
}
export function restaurarRegioes(atual: PaginaTexto, anterior: ReturnType<typeof retratoRegioes>): PaginaTexto {
  return { ...atual, cabecalho: structuredClone(anterior.cabecalho), rodape: structuredClone(anterior.rodape),
    pagina: { ...atual.pagina, altura_minima_cm: structuredClone(anterior.alturas),
      margens_cm: { ...atual.pagina.margens_cm, inferior: anterior.margemInferior },
      espacamento_cm: { ...atual.pagina.espacamento_cm, ...anterior.espacos } } }
}
export const regioesPersonalizadas = (p: PaginaTexto) => JSON.stringify(retratoRegioes(p)) !== JSON.stringify(retratoRegioes(novaPagina()))
