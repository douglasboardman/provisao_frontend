import process from 'node:process'
import { log } from 'node:console'
import { loadEnv } from 'vite'

const configuracao = { ...loadEnv('production', process.cwd(), 'VITE_'), ...process.env }
const recursos = ['GOVERNANCA', 'ORGAOS', 'ORGAOS_GESTAO', 'SECRETARIA', 'SECRETARIA_LIVROS', 'SECRETARIA_ASSINATURAS']
const ausentes = recursos.filter(recurso => configuracao[`VITE_FEATURE_${recurso}`] !== 'true')
if (ausentes.length) throw new Error(`Build de produção com recursos desabilitados: ${ausentes.join(', ')}`)
if (!['/api', 'https://provisao.dbdev.com.br/api'].includes(configuracao.VITE_API_URL)) {
  throw new Error('Build de produção exige a URL da API de produção.')
}
log('Configuração de produção validada: API e seis recursos habilitados.')
