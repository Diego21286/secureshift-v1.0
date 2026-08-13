import { useEffect, useMemo, useState } from 'react';
import AppShell from '../components/AppShell';
import { api } from '../api/cliente';

const tipoTexto = {
  novedad: 'Novedad',
  incidente: 'Incidente',
  emergencia: 'Emergencia'
};

const estadoTexto = {
  pendiente: 'Pendiente',
  en_revision: 'En revisión',
  resuelto: 'Resuelto'
};

export default function Incidencias() {
  const [incidencias, setIncidencias] = useState([]);
  const [resumen, setResumen] = useState(null);
  const [estado, setEstado] = useState('');
  const [tipo, setTipo] = useState('');
  const [buscar, setBuscar] = useState('');
  const [comentarios, setComentarios] = useState({});
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  async function cargar() {
    try {
      setError('');
      const [lista, stats] = await Promise.all([
        api.incidencias({ estado, tipo }),
        api.resumenIncidencias()
      ]);
      setIncidencias(lista);
      setResumen(stats);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    cargar();
  }, [estado, tipo]);

  const filtradas = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    if (!q) return incidencias;

    return incidencias.filter((item) =>
      [
        item.guardia,
        item.documento,
        item.servicio,
        item.cliente,
        item.descripcion,
        item.tipo,
        item.estado
      ]
        .filter(Boolean)
        .some((valor) => String(valor).toLowerCase().includes(q))
    );
  }, [incidencias, buscar]);

  async function actualizar(item, nuevoEstado) {
    try {
      setError('');
      setMensaje('');

      await api.actualizarIncidencia(item.id, {
        estado: nuevoEstado,
        comentario: comentarios[item.id] || ''
      });

      setMensaje(
        nuevoEstado === 'resuelto'
          ? 'Novedad marcada como resuelta.'
          : 'Novedad tomada en revisión.'
      );

      await cargar();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <AppShell>
      <section className="page-head">
        <div>
          <div className="eyebrow">CENTRO DE NOVEDADES</div>
          <h1>Incidencias</h1>
          <p>Seguimiento de reportes enviados por los guardias desde sus puestos.</p>
        </div>
      </section>

      {error && <div className="alert alert-error">{error}</div>}
      {mensaje && <div className="alert alert-success">{mensaje}</div>}

      <section className="metrics">
        <article className="metric metric-warn">
          <span>Pendientes</span>
          <strong>{resumen?.pendientes ?? '—'}</strong>
        </article>
        <article className="metric">
          <span>En revisión</span>
          <strong>{resumen?.en_revision ?? '—'}</strong>
        </article>
        <article className="metric incident-emergency-metric">
          <span>Emergencias abiertas</span>
          <strong>{resumen?.emergencias_abiertas ?? '—'}</strong>
        </article>
        <article className="metric">
          <span>Resueltas hoy</span>
          <strong>{resumen?.resueltas_hoy ?? '—'}</strong>
        </article>
      </section>

      <section className="panel incident-toolbar">
        <input
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
          placeholder="Buscar guardia, puesto, cliente o descripción"
        />

        <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
          <option value="">Todos los tipos</option>
          <option value="novedad">Novedades</option>
          <option value="incidente">Incidentes</option>
          <option value="emergencia">Emergencias</option>
        </select>

        <select value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="">Todos los estados</option>
          <option value="pendiente">Pendientes</option>
          <option value="en_revision">En revisión</option>
          <option value="resuelto">Resueltas</option>
        </select>
      </section>

      <section className="incident-list admin-incident-list">
        {filtradas.length === 0 && (
          <div className="panel">
            <p className="muted">No hay novedades que coincidan con los filtros.</p>
          </div>
        )}

        {filtradas.map((item) => {
          const mapsUrl =
            item.latitud != null && item.longitud != null
              ? `https://www.google.com/maps?q=${item.latitud},${item.longitud}`
              : null;

          return (
            <article className={`panel incident-card incident-${item.tipo}`} key={item.id}>
              <div className="incident-card-head">
                <div>
                  <div className="incident-tags">
                    <span className={`pill incident-badge-${item.tipo}`}>{tipoTexto[item.tipo]}</span>
                    <span className={`pill status-${item.estado}`}>{estadoTexto[item.estado]}</span>
                  </div>
                  <h2>{item.servicio}</h2>
                  <p>{item.cliente}</p>
                </div>
                <time>{new Date(item.created_at).toLocaleString('es-UY')}</time>
              </div>

              <div className="incident-admin-grid">
                <div className="incident-details">
                  <div>
                    <small>Guardia</small>
                    <strong>{item.guardia}</strong>
                    <span>{item.documento || 'Sin documento'} · {item.telefono || 'Sin teléfono'}</span>
                  </div>
                  <div>
                    <small>Turno</small>
                    <strong>{item.turno}</strong>
                    <span>{item.hora_inicio}–{item.hora_fin}</span>
                  </div>
                  <div>
                    <small>Ubicación del reporte</small>
                    {mapsUrl ? (
                      <a href={mapsUrl} target="_blank" rel="noreferrer">
                        Ver ubicación GPS
                      </a>
                    ) : (
                      <span>Sin ubicación registrada</span>
                    )}
                  </div>
                </div>

                {item.foto_path && (
                  <a
                    href={api.archivoUrl(item.foto_path)}
                    target="_blank"
                    rel="noreferrer"
                    className="incident-admin-photo-link"
                  >
                    <img
                      className="incident-photo"
                      src={api.archivoUrl(item.foto_path)}
                      alt="Evidencia reportada"
                    />
                  </a>
                )}
              </div>

              <div className="incident-description-box">
                <strong>Descripción</strong>
                <p>{item.descripcion}</p>
              </div>

              {item.comentario_revision && (
                <div className="incident-review-note">
                  <strong>Seguimiento</strong>
                  <span>{item.comentario_revision}</span>
                  {item.revisado_por_nombre && <small>Por {item.revisado_por_nombre}</small>}
                </div>
              )}

              {item.estado !== 'resuelto' && (
                <div className="incident-review-actions">
                  <textarea
                    value={comentarios[item.id] || ''}
                    onChange={(e) =>
                      setComentarios({
                        ...comentarios,
                        [item.id]: e.target.value
                      })
                    }
                    placeholder="Comentario de supervisión / resolución..."
                    maxLength={2000}
                  />

                  <div>
                    {item.estado === 'pendiente' && (
                      <button
                        className="btn btn-outline"
                        onClick={() => actualizar(item, 'en_revision')}
                      >
                        Tomar en revisión
                      </button>
                    )}
                    <button
                      className="btn btn-primary"
                      onClick={() => actualizar(item, 'resuelto')}
                    >
                      Marcar resuelta
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </section>
    </AppShell>
  );
}
