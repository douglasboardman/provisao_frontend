import { useSyncExternalStore, type ReactNode } from 'react'

const telaEmDuasColunas = '(min-width: 992px)'

function observarLargura(notificar: () => void) {
  const consulta = window.matchMedia(telaEmDuasColunas)
  consulta.addEventListener('change', notificar)
  return () => consulta.removeEventListener('change', notificar)
}

export function MosaicoDashboard({ pares }: { pares: [ReactNode, ReactNode][] }) {
  const duasColunas = useSyncExternalStore(observarLargura, () => window.matchMedia(telaEmDuasColunas).matches)
  const visiveis = pares.flat().filter(Boolean)
  if (!visiveis.length) return null
  if (!duasColunas) return <div className="grid min-w-0 gap-(--gutter)">{visiveis}</div>

  const esquerda = pares.map(([painel]) => painel).filter(Boolean)
  const direita = pares.map(([, painel]) => painel).filter(Boolean)
  const classeColuna = 'grid min-w-0 flex-1 gap-(--gutter)'
  return <div className="flex min-w-0 items-start gap-(--gutter)">
    {esquerda.length > 0 && <div className={classeColuna}>{esquerda}</div>}
    {direita.length > 0 && <div className={classeColuna}>{direita}</div>}
  </div>
}
