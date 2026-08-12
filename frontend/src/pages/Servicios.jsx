import { useEffect, useState } from 'react';
import AppShell from '../components/AppShell';
import { api } from '../api/cliente';

export default function Servicios() {
  const [servicios, setServicios] = useState([]);

  useEffect(() => {
    api.servicios().then(setServicios).catch(console.error);
  }, []);

  return (
    <AppShell>
      <section className="page-head">
        <div>
          <div className="eyebrow">ADMINISTRACIÓN</div>
          <h1>Servicios</h1>
          <p>Primera vista del módulo de puestos y consignas.</p>
        </div>
      </section>

      <div className="cards">
        {servicios.map((s) => (
          <article className="panel" key={s.id}>
            <div className="eyebrow">{s.cliente}</div>
            <h2>{s.nombre}</h2>
            <p>{s.direccion}</p>
            <div className="info-block">
              <strong>Consignas</strong>
              <p>{s.consignas || 'Sin consignas cargadas.'}</p>
            </div>
            <span className="pill pill-ok">Radio de marcaje: {s.radio_metros} m</span>
          </article>
        ))}
      </div>
    </AppShell>
  );
}
