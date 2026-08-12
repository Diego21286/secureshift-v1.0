import { useEffect, useState } from 'react';
import AppShell from '../components/AppShell';
import { api } from '../api/cliente';

function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Este navegador no dispone de geolocalización'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitud: pos.coords.latitude,
          longitud: pos.coords.longitude,
          precisionMetros: pos.coords.accuracy
        }),
      () => reject(new Error('No se pudo obtener tu ubicación')),
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0
      }
    );
  });
}

export default function Guardia() {
  const [asignacion, setAsignacion] = useState(null);
  const [marcajes, setMarcajes] = useState([]);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  async function cargar() {
    try {
      const [a, m] = await Promise.all([
        api.asignacionActual(),
        api.misMarcajes()
      ]);
      setAsignacion(a);
      setMarcajes(m);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  async function marcar(tipo) {
    if (!asignacion) return;

    setMensaje('');
    setError('');
    setCargando(true);

    try {
      const ubicacion = await getPosition();

      const result = await api.crearMarcaje({
        asignacionId: asignacion.asignacion_id,
        tipo,
        ...ubicacion
      });

      setMensaje(`${result.mensaje}. Distancia al puesto: ${result.distanciaMetros} m.`);
      await cargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  const ultimo = asignacion?.ultimo_marcaje;
  const puedeEntrada = !ultimo || ultimo === 'salida';
  const puedeSalida = ultimo === 'entrada';

  return (
    <AppShell>
      <section className="guard-hero">
        <div className="eyebrow">MI SERVICIO DE HOY</div>
        <h1>{asignacion?.servicio || 'Sin servicio asignado'}</h1>

        {asignacion && (
          <>
            <p>{asignacion.cliente}</p>
            <p>{asignacion.direccion}</p>
            <div className="shift-box">
              <span>{asignacion.turno}</span>
              <strong>
                {String(asignacion.hora_inicio).slice(0, 5)} — {String(asignacion.hora_fin).slice(0, 5)}
              </strong>
            </div>
          </>
        )}
      </section>

      {mensaje && <div className="alert alert-success">{mensaje}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {asignacion && (
        <>
          <section className="panel mark-panel">
            <div>
              <div className="eyebrow">GEOFENCE</div>
              <h2>Marcaje con ubicación</h2>
              <p>
                El servidor valida que estés dentro de un radio de {asignacion.radio_metros} metros.
              </p>
            </div>

            <div className="mark-actions">
              <button
                className="btn btn-primary btn-big"
                disabled={!puedeEntrada || cargando}
                onClick={() => marcar('entrada')}
              >
                Registrar entrada
              </button>

              <button
                className="btn btn-outline btn-big"
                disabled={!puedeSalida || cargando}
                onClick={() => marcar('salida')}
              >
                Registrar salida
              </button>
            </div>
          </section>

          <section className="panel">
            <div className="eyebrow">CONSIGNAS</div>
            <h2>Indicaciones del puesto</h2>
            <p>{asignacion.consignas}</p>
          </section>
        </>
      )}

      <section className="panel">
        <div className="eyebrow">HISTORIAL</div>
        <h2>Mis últimos marcajes</h2>

        <div className="service-list">
          {marcajes.length === 0 && <p className="muted">Todavía no hay marcajes.</p>}

          {marcajes.map((m) => (
            <article className="service-row" key={m.id}>
              <div>
                <strong>{m.tipo === 'entrada' ? 'Entrada' : 'Salida'}</strong>
                <span>{m.servicio}</span>
              </div>
              <div className="service-meta">
                <small>{new Date(m.created_at).toLocaleString()}</small>
                <span className="pill pill-ok">
                  {Math.round(Number(m.distancia_servicio_metros || 0))} m
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
