import { apiClient } from './client'
import { novaPagina, paragrafosPagina, type PaginaTexto } from './pagina'
import type { DefinicaoCampo } from './campos'
import type { ResultadoSecretaria, ConfiguracaoModelo } from './secretaria'

export interface ConteudoConjunto {
  versao_formato: 2
  fonte: PaginaTexto['pagina']['fonte']
  tamanho_pt: number
  margem_inferior_cm?: number
  altura_minima_cm: { cabecalho: number; rodape: number }
  espacamento_cm: Pick<PaginaTexto['pagina']['espacamento_cm'], 'cabecalho' | 'rodape'>
  cabecalho: PaginaTexto['cabecalho']
  rodape: PaginaTexto['rodape']
}
export interface DadosConjunto { nome: string; descricao: string; conteudo: ConteudoConjunto }
export interface ResumoVersaoConjunto { id: string; numero: number; nome: string; descricao: string }
export interface VersaoConjunto extends ResumoVersaoConjunto, DadosConjunto { definicoes: Record<string, DefinicaoCampo> }
export interface ResumoConjunto {
  id: string; contexto_id: string; revisao: number; nome: string; descricao: string
  estado: 'EM_EDICAO' | 'PUBLICADO' | 'ARQUIVADO'; ultima_versao: ResumoVersaoConjunto | null
}
export interface Conjunto {
  id: string; contexto_id: string; revisao: number; nome: string; descricao: string; arquivado: boolean
  versoes: ResumoVersaoConjunto[]; rascunho?: (DadosConjunto & { definicoes: Record<string, DefinicaoCampo> }) | null
  contextos_compartilhados?: string[]
}
const base = 'secretaria/cabecalhos-rodapes'
export const conjuntosApi = {
  listarUso: (contexto: string, pagina = 0) => apiClient.get<{ itens: ResumoConjunto[]; tem_proxima: boolean }>(`${base}?${new URLSearchParams({ contexto, visao: 'uso', pagina: String(pagina) })}`),
  preparar: (versao: string, dados: { contexto_id: string; modelo_id?: string; configuracao: ConfiguracaoModelo }) => apiClient.post<{ configuracao: ConfiguracaoModelo; arquivos: string[] }>(`${base}/versoes/${versao}/aplicar`, dados),
  listar: (contexto: string, pagina = 0, arquivados = false) => apiClient.get<{ itens: ResumoConjunto[]; tem_proxima: boolean }>(`${base}?${new URLSearchParams({ contexto, visao: 'gestao', pagina: String(pagina), arquivados: String(arquivados) })}`),
  consultar: (id: string, contexto: string) => apiClient.get<Conjunto>(`${base}/${id}?contexto=${encodeURIComponent(contexto)}`),
  versao: (id: string, contexto: string) => apiClient.get<VersaoConjunto>(`${base}/versoes/${id}?contexto=${encodeURIComponent(contexto)}`),
  criar: (d: DadosConjunto & { contexto_id: string; publicar: boolean; idempotencia: string }) => apiClient.post<ResultadoSecretaria>(base, d),
  salvar: (id: string, d: DadosConjunto & { revisao: number; idempotencia: string }, publicar: boolean) => publicar
    ? apiClient.post<ResultadoSecretaria>(`${base}/${id}/publicar`, d) : apiClient.patch<ResultadoSecretaria>(`${base}/${id}/rascunho`, d),
  editar: (id: string, d: { revisao: number; idempotencia: string }) => apiClient.post<ResultadoSecretaria>(`${base}/${id}/editar`, d),
  arquivar: (id: string, d: { revisao: number; idempotencia: string }) => apiClient.post<ResultadoSecretaria>(`${base}/${id}/arquivar`, d),
  compartilhar: (id: string, d: { revisao: number; idempotencia: string; contextos_ids: string[] }) => apiClient.patch<ResultadoSecretaria>(`${base}/${id}/compartilhamento`, d),
  imagem: (id: string, arquivo: string, contexto?: string) => `${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/${base}/${contexto ? 'versoes/' : ''}${id}/${contexto ? '' : 'rascunho/'}imagens/${arquivo}${contexto ? '?contexto=' + encodeURIComponent(contexto) : ''}`,
}

export function paginaConjunto(c?: ConteudoConjunto): PaginaTexto {
  const p = novaPagina()
  return { ...p, versao_formato: 2, cabecalho: c?.cabecalho ?? [], rodape: c?.rodape ?? [], pagina: {
    ...p.pagina, fonte: c?.fonte ?? p.pagina.fonte, tamanho_pt: c?.tamanho_pt ?? 12,
    margens_cm: { ...p.pagina.margens_cm, inferior: c?.margem_inferior_cm ?? p.pagina.margens_cm.inferior },
    altura_minima_cm: c?.altura_minima_cm ?? { cabecalho: 2.5, rodape: 0 },
    espacamento_cm: { ...p.pagina.espacamento_cm, ...c?.espacamento_cm },
  } }
}
/** O conjunto guarda as medidas das regiões e pode definir a margem inferior. */
export function conteudoConjunto(p: PaginaTexto): ConteudoConjunto {
  return { versao_formato: 2, fonte: p.pagina.fonte, tamanho_pt: p.pagina.tamanho_pt,
    ...(p.pagina.margens_cm.inferior !== 2 && { margem_inferior_cm: p.pagina.margens_cm.inferior }),
    altura_minima_cm: p.pagina.altura_minima_cm ?? { cabecalho: 0, rodape: 0 },
    espacamento_cm: { cabecalho: p.pagina.espacamento_cm.cabecalho, rodape: p.pagina.espacamento_cm.rodape },
    cabecalho: p.cabecalho, rodape: p.rodape }
}
export function conjuntoPreenchido(p: PaginaTexto) {
  const blocos = [...p.cabecalho, ...p.rodape]
  return blocos.some(b => b.tipo === 'imagem' || b.tipo === 'separador') || paragrafosPagina(blocos).some(b => b.trechos.some(t => t.tipo === 'campo' || t.tipo === 'imagem' || t.tipo === 'texto' && t.texto.trim()))
}
