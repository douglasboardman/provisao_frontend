import { NavLink, Outlet } from 'react-router'
import './acesso.css'

export function AuthLayout() {
  return (
    <main className="acesso">
      <div className="acesso-principal">
        <nav aria-label="Acesso">
          <NavLink to="/sobre">Sobre</NavLink>
          <NavLink to="/register">Registre-se</NavLink>
          <NavLink to="/login">Log in</NavLink>
        </nav>
        <Outlet />
      </div>
      <aside className="acesso-marca">
        <strong>Gestão eclesiástica</strong>
        <p>ProVisão © {new Date().getFullYear()}</p>
      </aside>
    </main>
  )
}
