import { resultadosResolucao, type Arrolado, type ResolucaoInput } from '../../../api/secretaria'
import type { CarimboAssinatura } from '../../../api/assinaturas'
import type { ResolucaoLeitura } from './complementos-leitura'

export interface SignatarioLeitura { nome: string; carimbo?: CarimboAssinatura }

export interface DadosLeitura {
  signatarios: SignatarioLeitura[]
  resolucoes: ResolucaoLeitura[]
  natureza?: string
  campos: Record<string, string>
  numeroVisivel?: number | null
}
type Assinante = { pessoa_id: string; id?: string }

export function signatariosParaLeitura(arrolados: (Pick<Arrolado, 'assina'> & Assinante)[], ordem?: string[]): Assinante[] {
  if (!ordem) return arrolados.filter(p => p.assina).sort((a, b) => a.pessoa_id.localeCompare(b.pessoa_id))
  const porPessoa = new Map(arrolados.map(p => [p.pessoa_id, p]))
  return ordem.map(pessoa_id => porPessoa.get(pessoa_id) ?? { pessoa_id })
}

export function dadosLeitura(
  signatarios: Assinante[],
  resolucoes: ResolucaoInput[],
  nome: (id: string) => string,
  cargos: (id: string) => string[],
  finalidade: string | undefined,
  campos: Record<string, string>,
  numeroVisivel?: number | null,
  apenasDeliberado = true,
  carimbos?: ReadonlyMap<string, CarimboAssinatura>,
): DadosLeitura {
  const nomes = (ids: string[]) =>
    ids
      .map((id) => {
        const titulos = cargos(id)
        return titulos.length ? nome(id) + ' (' + titulos.join(', ') + ')' : nome(id)
      })
      .sort((a, b) => a.localeCompare(b, 'pt-BR'))
  return {
    signatarios: signatarios.map((p) => {
      const titulos = cargos(p.pessoa_id)
      return {
        nome: [nome(p.pessoa_id), titulos.join(', ')].filter(Boolean).join(' — '),
        carimbo: p.id ? carimbos?.get(p.id) : undefined,
      }
    }),
    resolucoes: [...resolucoes]
      .sort((a, b) => a.ordem - b.ordem)
      .map((r) => ({
        somente_deliberado: apenasDeliberado,
        referencia_texto_id: r.referencia_texto_id,
        ordem: r.ordem,
        assunto: r.assunto,
        proposta: r.texto_proposta,
        deliberado: r.texto_deliberado,
        resultado: resultadosResolucao[r.resultado],
        eficaz: r.eficaz,
        dataEfeito: r.data_efeito?.slice(0, 10),
        secreta: r.votacao_secreta,
        apuracao: r.apuracao,
        proponentes: nomes(r.proponentes_pessoas_ids),
        dissidentes: nomes(r.dissidentes_pessoas_ids),
      })),
    campos,
    numeroVisivel,
    natureza:
      finalidade === 'TERMO_ABERTURA'
        ? 'ABERTURA'
        : finalidade === 'TERMO_ENCERRAMENTO'
          ? 'ENCERRAMENTO'
          : undefined,
  }
}
