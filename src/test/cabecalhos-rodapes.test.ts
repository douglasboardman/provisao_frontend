import { describe, expect, it } from 'vitest'
import { conteudoConjunto, conjuntoPreenchido, paginaConjunto } from '../api/cabecalhos-rodapes'
import { preencherDuasPaginas } from '../pages/secretaria/editor/demonstracaoConjunto'

describe('Conjunto visual: separação entre conteúdo e demonstração', () => {
  it('nunca envia corpo, notas, valores ou margens da demonstração', () => {
    const p = paginaConjunto()
    p.corpo = [{ tipo: 'paragrafo', alinhamento: 'esquerda', trechos: [{ tipo: 'texto', texto: 'Lorem ipsum' }] }]
    p.notas = { exemplo: { texto: 'Não persistir' } }
    p.pagina.margens_cm.superior = 5
    const c = conteudoConjunto(p)
    expect(Object.keys(c).sort()).toEqual(['altura_minima_cm', 'cabecalho', 'espacamento_cm', 'fonte', 'rodape', 'tamanho_pt', 'versao_formato'])
    expect(JSON.stringify(c)).not.toContain('Lorem')
    expect(paginaConjunto(c).corpo).toEqual([])
    expect(paginaConjunto(c).pagina.margens_cm.superior).toBe(2)
  })
  it('não considera alturas, espaço em branco ou corpo como conteúdo publicável', () => {
    const p = paginaConjunto()
    p.cabecalho = [{ tipo: 'paragrafo', alinhamento: 'esquerda', trechos: [{ tipo: 'texto', texto: '  ' }] }]
    p.corpo = [{ tipo: 'imagem', arquivo_id: 'somente-demo', descricao: '' }]
    expect(conjuntoPreenchido(p)).toBe(false)
    p.rodape = [{ tipo: 'paragrafo', alinhamento: 'esquerda', trechos: [{ tipo: 'campo', campo_id: 'campo', apresentacao: 'individual' }] }]
    expect(conjuntoPreenchido(p)).toBe(true)
  })
  it('conserva regiões vazias com medidas explícitas e estilos v2', () => {
    const p = paginaConjunto()
    p.pagina.altura_minima_cm = { cabecalho: 3.25, rodape: 1 }
    p.pagina.espacamento_cm.rodape = { superior: 0.5, inferior: 0 }
    p.cabecalho = [{ tipo: 'paragrafo', alinhamento: 'direita', trechos: [{ tipo: 'texto', texto: 'Identidade', negrito: true }] }]
    expect(paginaConjunto(conteudoConjunto(p))).toEqual(p)
  })
  it('ajusta o texto usando a medição fornecida até duas páginas completas', () => {
    let ultima = 0
    preencherDuasPaginas(blocos => {
      const p = blocos[0]
      ultima = p.tipo === 'paragrafo' && p.trechos[0].tipo === 'texto' ? p.trechos[0].texto.split(' ').length : 0
      return Math.ceil(ultima / 341)
    })
    expect(ultima).toBe(682)
  })
})
