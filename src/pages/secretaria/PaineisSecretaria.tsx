import type { ComponentProps } from 'react'
import { Abas } from '../../components/ui/abas'

export type { Aba as AbaSecretaria } from '../../components/ui/abas'

export function PaineisSecretaria(props: Omit<ComponentProps<typeof Abas>, 'variante'>) {
  return <Abas {...props} variante="dados" />
}
