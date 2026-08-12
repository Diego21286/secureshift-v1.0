import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const demos = [
  { rol: 'Administrador', email: 'admin@secureshift.local', password: 'Admin123!' },
  { rol: 'Supervisor', email: 'supervisor@secureshift.local', password: 'Supervisor123!' },
  { rol: 'Guardia', email: 'guardia@secureshift.local', password: 'Guardia123!' }
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('admin@secureshift.local');
  const [password, setPassword] = useState('Admin123!');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setCargando(true);

    try {
      const usuario = await login(email, password);
      navigate(usuario.rol === 'guardia' ? '/guardia' : '/admin');
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  function usarDemo(demo) {
    setEmail(demo.email);
    setPassword(demo.password);
  }

  return (
    <div className="login-page">
      <section className="login-hero">
        <div className="brand-mark">S</div>
        <div className="eyebrow">SECURESHIFT</div>
        <h1>Control operativo para servicios de seguridad.</h1>
        <p>
          Turnos, asignaciones y marcajes con ubicación en una sola plataforma.
        </p>

        <div className="demo-grid">
          {demos.map((demo) => (
            <button key={demo.rol} className="demo-card" onClick={() => usarDemo(demo)}>
              <strong>{demo.rol}</strong>
              <span>{demo.email}</span>
            </button>
          ))}
        </div>
      </section>

      <form className="login-card" onSubmit={submit}>
        <div>
          <div className="eyebrow">PANEL PRIVADO</div>
          <h2>Ingresar</h2>
        </div>

        <label>
          Correo
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            required
          />
        </label>

        <label>
          Contraseña
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            type="password"
            required
          />
        </label>

        {error && <div className="alert alert-error">{error}</div>}

        <button className="btn btn-primary" disabled={cargando}>
          {cargando ? 'Ingresando...' : 'Ingresar'}
        </button>

        <small className="muted">
          Las credenciales incluidas son solo para desarrollo local.
        </small>
      </form>
    </div>
  );
}
