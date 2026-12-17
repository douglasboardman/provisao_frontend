import type { ReactNode } from 'react'
import logo from '../../assets/logo-128.png'

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="acesso-formulario">
      <div className="acesso-assinatura">
        <img src={logo} alt="" width={40} height={40} />
        <span>Pro<span className="text-primary">Visão</span></span>
      </div>
      <h1>{title}</h1>
      {children}
    </section>
  )
}
