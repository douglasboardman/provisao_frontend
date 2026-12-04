import { expect, it } from 'vitest'
import { novaPagina } from '../api/pagina'
import { deliberacoesNaPagina } from '../pages/secretaria/deliberacoes'

it('reconhece as deliberações referenciadas apenas numa nota para suprimir a seção automática', () => {
  const pagina = novaPagina('Reunião')
  const valores = { decisoes: { tipo: 'texto' as const, multiplo: true, valor: ['Aprovado'], ajustado_manualmente: false,
    origem: { tipo: 'sistema' as const, chave: 'deliberacoes_reuniao' } } }
  expect(deliberacoesNaPagina(pagina, valores)).toBe(false)
  pagina.notas.fim = { texto: 'Decidido', trechos: [{ tipo: 'campo', campo_id: 'decisoes', apresentacao: 'em_linha' }] }
  expect(deliberacoesNaPagina(pagina, valores)).toBe(true)
})
