import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function AppShell({ children }) {
  const { usuario, logout } = useAuth();

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <div className="eyebrow">SECURESHIFT</div>
          <strong>Operaciones de seguridad</strong>
        </div>

        <div className="topbar-user">
          <div>
            <strong>{usuario?.nombre}</strong>
            <small>{usuario?.rol}</small>
          </div>
          <button className="btn btn-light" onClick={logout}>Salir</button>
        </div>
      </header>

      {usuario?.rol !== 'guardia' ? (
        <nav className="admin-nav">
          <NavLink to="/admin">Dashboard</NavLink>
          <NavLink to="/admin/personal">Personal</NavLink>
          <NavLink to="/admin/clientes">Clientes</NavLink>
          <NavLink to="/admin/servicios">Servicios</NavLink>
          <NavLink to="/admin/turnos">Turnos</NavLink>
          <NavLink to="/admin/asignaciones">Asignaciones</NavLink>
          <NavLink to="/admin/rondas">Rondas</NavLink>
          <NavLink to="/admin/incidencias">Novedades</NavLink>
        </nav>
      ) : (
        <nav className="admin-nav">
          <NavLink to="/guardia">Mi servicio</NavLink>
          <NavLink to="/guardia/rondas">Rondas</NavLink>
          <NavLink to="/guardia/novedades">Novedades</NavLink>
        </nav>
      )}

      <main className="content">{children}</main>
    </div>
  );
}
