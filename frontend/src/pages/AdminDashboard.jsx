import { useEffect, useState } from 'react';
import AppShell from '../components/AppShell';
import { api } from '../api/cliente';

export default function AdminDashboard() {
  const [resumen, setResumen] = useState(null);
  const [servicios, setServicios] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.resumen(), api.servicios()])
      .then(([r, s]) => {
        setResumen(r);
        setServicios(s);
      })
      .catch((err) => setError(err.message));
  }, []);

  return (
    <AppShell>
      <section className="page-head">
        <div>
          <div className="eyebrow">OPERACIONES</div>
          <h1>Dashboard</h1>
          <p>Estado general de los servicios y asignaciones del día.</p>
        </div>
      </section>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="metrics">
        <article className="metric">
          <span>Servicios activos</span>
          <strong>{resumen?.serviciosActivos ?? '—'}</strong>
        </article>
        <article className="metric">
          <span>Asignaciones hoy</span>
          <strong>{resumen?.asignacionesHoy ?? '—'}</strong>
        </article>
        <article className="metric">
          <span>Guardias en servicio</span>
          <strong>{resumen?.guardiasEnServicio ?? '—'}</strong>
        </article>
        <article className="metric metric-warn">
          <span>Pendientes de marcaje</span>
          <strong>{resumen?.pendientesMarcaje ?? '—'}</strong>
        </article>
      </div>

      <section className="panel">
        <div className="panel-title">
          <div>
            <div className="eyebrow">SERVICIOS</div>
            <h2>Puestos activos</h2>
          </div>
        </div>

        <div className="service-list">
          {servicios.map((servicio) => (
            <article className="service-row" key={servicio.id}>
              <div>
                <strong>{servicio.nombre}</strong>
                <span>{servicio.cliente}</span>
                <small>{servicio.direccion}</small>
              </div>
              <div className="service-meta">
                <span className="pill">Radio {servicio.radio_metros} m</span>
                <span className={servicio.activo ? 'pill pill-ok' : 'pill'}>
                  {servicio.activo ? 'Activo' : 'Inactivo'}
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
