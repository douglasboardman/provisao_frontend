import type { ComponentProps } from 'react'
import { SeletorPesquisavel } from './SeletorPesquisavel'

export function SeletorPessoa(props: Omit<ComponentProps<typeof SeletorPesquisavel>, 'mensagemSelecao'>) {
  return <SeletorPesquisavel placeholder="Digite parte do nome" mensagemSelecao="Selecione um nome da lista." {...props}/>
}
