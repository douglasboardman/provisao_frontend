import { expect, test } from '@playwright/test'
import type { ConteudoConjunto } from '../src/api/cabecalhos-rodapes'

test('modelos de cabeçalho e rodapé não oferecem ferramentas de notas', async ({ page }) => {
  const contexto = { id: 'conselho', nome: 'Conselho', tipo: 'ORGAO', editor_pagina: true, pode_gerir_modelos: true }
  const espaco = { superior: 0, inferior: 0 }
  const conteudo: ConteudoConjunto = { versao_formato: 2, fonte: 'Noto Serif', tamanho_pt: 12,
    altura_minima_cm: { cabecalho: 2.5, rodape: 0 }, espacamento_cm: { cabecalho: espaco, rodape: espaco },
    cabecalho: [], rodape: [],
  }
  const headers = { 'Access-Control-Allow-Origin': 'http://127.0.0.1:4179', 'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'content-type,x-provisao-request', 'Access-Control-Allow-Methods': 'GET, OPTIONS' }
  await page.route('http://localhost:3000/**', route => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    const responder = (json: unknown) => route.fulfill({ headers, json })
    switch (new URL(req.url()).pathname) {
      case '/auth/profile': return responder({ sub: 'admin', igreja_id: 'igreja', perfil: 'ADMINISTRADOR' })
      case '/autorizacao/navegacao': return responder({ permissoes: { secretaria: ['view'] } })
      case '/secretaria/contextos': return responder([contexto])
      case '/secretaria/cabecalhos-rodapes/conjunto': return responder({
        id: 'conjunto', contexto_id: contexto.id, revisao: 2, nome: 'Conjunto existente', arquivado: false, versoes: [],
        rascunho: { nome: 'Conjunto existente', descricao: '', conteudo, definicoes: {} },
      })
      default: return responder([])
    }
  })
  for (const id of ['novo', 'conjunto']) {
    await page.goto('/acervo/conselho/editor/cabecalhos-rodapes/' + id)
    const barra = page.getByRole('toolbar', { name: 'Edição da página' })
    await expect(barra.getByRole('button', { name: 'Inserir campo', exact: true })).toBeVisible()
    await expect(barra.getByRole('button', { name: /nota de rodapé|notas de rodapé/i })).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Texto demonstrativo — não editável' })).toBeVisible()
  }
})
