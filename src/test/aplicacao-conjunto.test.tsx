// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AplicarConjunto } from '../pages/secretaria/AplicarConjunto'
import { conjuntosApi, paginaConjunto } from '../api/cabecalhos-rodapes'
import { novaPagina } from '../api/pagina'
import type { ConfiguracaoModelo } from '../api/secretaria'
import { regioesPersonalizadas, restaurarRegioes, retratoRegioes } from '../pages/secretaria/editor/aplicacaoConjunto'
vi.mock('../pages/secretaria/editor/EditorPagina', () => ({ EditorPagina: () => <p>Prévia de duas páginas</p> }))
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals() })
const config = (): ConfiguracaoModelo => ({ perfil: 'CARTA', contexto: 'ORGAO', tipos_orgao: ['CONSELHO'], constituicoes: ['OFICIAL'], motivador: 'NAO_PERMITE', resolucoes: 'NAO_PERMITE', registro_livro: false, campos_obrigatorios: [], papeis_obrigatorios: [], cargos_obrigatorios: [], composicao_padrao: novaPagina() })
function montar(assinatura = 'inicial', configuracao = config()) {
  vi.spyOn(conjuntosApi, 'listarUso').mockResolvedValue({ itens: [{ id: 'conjunto', contexto_id: 'ctx', nome: 'Identidade', descricao: '', estado: 'PUBLICADO', revisao: 1, ultima_versao: { id: 'versao', nome: 'Identidade', descricao: '', numero: 1 } }], tem_proxima: false })
  vi.spyOn(conjuntosApi, 'versao').mockResolvedValue({ id: 'versao', numero: 1, nome: 'Identidade', descricao: '', definicoes: {}, conteudo: { versao_formato: 2, fonte: 'Noto Serif', tamanho_pt: 12, cabecalho: [], rodape: [], altura_minima_cm: { cabecalho: 3, rodape: 0 }, espacamento_cm: { cabecalho: { superior: 0, inferior: 0 }, rodape: { superior: 0, inferior: 0 } } } })
  const aplicar = vi.fn(), fechar = vi.fn(), client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const elemento = (valor: string) => <QueryClientProvider client={client}><AplicarConjunto contexto="ctx" configuracao={configuracao} assinatura={valor} aplicar={aplicar} fechar={fechar}/></QueryClientProvider>
  const resultado = render(elemento(assinatura))
  return { ...resultado, aplicar, fechar, elemento }
}
async function selecionar() {
  fireEvent.change(await screen.findByLabelText('Modelo publicado'), { target: { value: 'versao' } })
  await screen.findByText('Prévia de duas páginas')
}
describe('Aplicação no composer', () => {
  it('aguarda todas as validações antes da única substituição', async () => {
    let resolver!: (v: Awaited<ReturnType<typeof conjuntosApi.preparar>>) => void
    vi.spyOn(conjuntosApi, 'preparar').mockImplementation(() => new Promise(r => { resolver = r }))
    const r = montar(); await selecionar(); fireEvent.click(screen.getByText('Usar este modelo'))
    expect(r.aplicar).not.toHaveBeenCalled()
    resolver({ configuracao: config(), arquivos: [] })
    await waitFor(() => expect(r.aplicar).toHaveBeenCalledTimes(1))
    expect(r.fechar).toHaveBeenCalledTimes(1)
  })
  it('descarta resposta se o destino mudou enquanto carregava', async () => {
    let resolver!: (v: Awaited<ReturnType<typeof conjuntosApi.preparar>>) => void
    vi.spyOn(conjuntosApi, 'preparar').mockImplementation(() => new Promise(r => { resolver = r }))
    const r = montar(); await selecionar(); fireEvent.click(screen.getByText('Usar este modelo'))
    r.rerender(r.elemento('editado')); resolver({ configuracao: config(), arquivos: [] })
    await screen.findByText(/alterado durante o carregamento/)
    expect(r.aplicar).not.toHaveBeenCalled()
  })
  it('cancelar invalida resposta pendente e erro não substitui regiões', async () => {
    let resolver!: (v: Awaited<ReturnType<typeof conjuntosApi.preparar>>) => void
    vi.spyOn(conjuntosApi, 'preparar').mockImplementation(() => new Promise(r => { resolver = r }))
    const r = montar(); await selecionar(); fireEvent.click(screen.getByText('Usar este modelo')); fireEvent.click(screen.getByText('Cancelar'))
    resolver({ configuracao: config(), arquivos: [] }); await new Promise(r => setTimeout(r, 0))
    expect(r.aplicar).not.toHaveBeenCalled(); expect(r.fechar).toHaveBeenCalledTimes(1)
  })
  it('pede substituição inclusive quando apenas as dimensões foram alteradas', async () => {
    const c = config(); c.composicao_padrao = paginaConjunto()
    const preparar = vi.spyOn(conjuntosApi, 'preparar').mockRejectedValue(new Error('Origem indisponível'))
    const r = montar('inicial', c); await selecionar(); fireEvent.click(screen.getByText('Usar este modelo'))
    expect(preparar).not.toHaveBeenCalled(); expect(screen.getByRole('alert').textContent).toContain('O cabeçalho atual ficará vazio.'); expect(screen.getByRole('alert').textContent).toContain('O rodapé atual ficará vazio.'); fireEvent.click(screen.getByText('Substituir as duas regiões'))
    await screen.findByText('Origem indisponível'); expect(r.aplicar).not.toHaveBeenCalled()
  })
  it('falha na segunda imagem mantém o destino e libera a primeira imagem carregada', async () => {
    const revogar = vi.fn()
    vi.stubGlobal('URL', class extends URL {
      static createObjectURL = vi.fn(() => 'blob:ensaio')
      static revokeObjectURL = revogar
    })
    vi.stubGlobal('Image', class { src = ''; decode = vi.fn().mockResolvedValue(undefined) })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({ ok: true, blob: async () => new Blob(['imagem']) }).mockResolvedValueOnce({ ok: false }))
    vi.spyOn(conjuntosApi, 'preparar').mockResolvedValue({ configuracao: config(), arquivos: ['primeira', 'segunda'] })
    const r = montar(); await selecionar(); fireEvent.click(screen.getByText('Usar este modelo'))
    await screen.findByText(/Não foi possível carregar uma imagem/)
    expect(r.aplicar).not.toHaveBeenCalled(); expect(r.fechar).not.toHaveBeenCalled()
    expect(revogar).toHaveBeenCalledWith('blob:ensaio')
  })
  it('desfazer conserva corpo, notas, margens e medidas do corpo editados após a aplicação', () => {
    const antes = novaPagina(); const retrato = retratoRegioes(antes)
    const atual = paginaConjunto(); atual.corpo = [{ tipo: 'paragrafo', alinhamento: 'esquerda', trechos: [{ tipo: 'texto', texto: 'Edição posterior' }] }]
    atual.notas = { nota: { texto: 'Nota posterior' } }; atual.pagina.margens_cm.esquerda = 3; atual.pagina.espacamento_cm.corpo.superior = 0.5
    const desfeito = restaurarRegioes(atual, retrato)
    expect(retratoRegioes(desfeito)).toEqual(retrato); expect(desfeito.corpo).toEqual(atual.corpo); expect(desfeito.notas).toEqual(atual.notas)
    expect(desfeito.pagina.margens_cm).toEqual(atual.pagina.margens_cm); expect(desfeito.pagina.espacamento_cm.corpo).toEqual(atual.pagina.espacamento_cm.corpo)
    expect(regioesPersonalizadas(antes)).toBe(false); expect(regioesPersonalizadas(atual)).toBe(true)
  })
})
