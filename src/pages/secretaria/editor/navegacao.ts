import { useLocation, useNavigate } from 'react-router'

export function caminhoEditor(contexto: string, entidade: 'modelos' | 'documentos' | 'cabecalhos-rodapes', id = 'novo', parametros?: Record<string, string>) {
  const busca = new URLSearchParams(parametros).toString()
  return '/acervo/' + encodeURIComponent(contexto) + '/editor/' + entidade + '/' + encodeURIComponent(id) + (busca ? '?' + busca : '')
}

export function useAbrirEditor(contexto: string) {
  const navegar = useNavigate()
  const origem = useLocation()
  return (entidade: 'modelos' | 'documentos' | 'cabecalhos-rodapes', id?: string, parametros?: Record<string, string>, destino = contexto) =>
    navegar(caminhoEditor(destino, entidade, id, parametros), {
      state: { origem: origem.pathname + origem.search, estadoOrigem: origem.state },
    })
}
