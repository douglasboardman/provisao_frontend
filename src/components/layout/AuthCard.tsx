import type { ReactNode } from 'react'
import assinatura from '../../assets/logo-assinatura-horizontal-fundo-claro.png'

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="acesso-formulario">
      <img className="acesso-assinatura" src={assinatura} alt="ProVisão" width={220} height={70} />
      <h1>{title}</h1>
      {children}
    </section>
  )
}
