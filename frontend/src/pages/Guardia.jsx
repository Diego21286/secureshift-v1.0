import { useEffect, useMemo, useState } from 'react';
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

function hoyLocal() {
  const fecha = new Date();
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function fechaBonita(valor) {
  return new Date(`${valor}T12:00:00`).toLocaleDateString('es-UY', {
    weekday: 'long',
    day: '2-digit',
    month: 'long'
  });
}

const estadoTexto = {
  asignado: 'Planificado',
  en_servicio: 'En servicio',
  finalizado: 'Finalizado',
  ausente: 'Ausente',
  cancelado: 'Cancelado'
};

export default function Guardia() {
  const [asignacion, setAsignacion] = useState(null);
  const [agenda, setAgenda] = useState([]);
  const [marcajes, setMarcajes] = useState([]);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  async function cargar() {
    try {
      setError('');
      const [a, proximas, m] = await Promise.all([
        api.asignacionActual(),
        api.misAsignaciones(),
        api.misMarcajes()
      ]);

      setAsignacion(a);
      setAgenda(proximas);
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
  const hoy = hoyLocal();

  const agendaAgrupada = useMemo(() => {
    return agenda.reduce((acc, item) => {
      if (!acc[item.fecha]) acc[item.fecha] = [];
      acc[item.fecha].push(item);
      return acc;
    }, {});
  }, [agenda]);

  return (
    <AppShell>
      <section className="guard-hero">
        <div className="eyebrow">MI SERVICIO DE HOY</div>
        <h1>{asignacion?.servicio || 'Sin servicio para hoy'}</h1>

        {asignacion ? (
          <>
            <p>{asignacion.cliente}</p>
            <p>{asignacion.direccion}</p>
            <div className="shift-box">
              <span>{asignacion.turno}</span>
              <strong>
                {asignacion.hora_inicio} — {asignacion.hora_fin}
                {asignacion.cruza_medianoche ? ' (+1 día)' : ''}
              </strong>
            </div>
          </>
        ) : (
          <p>Revisá abajo tus próximos servicios programados.</p>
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
            <p>{asignacion.consignas || 'Sin consignas cargadas para este puesto.'}</p>
          </section>
        </>
      )}

      <section className="panel">
        <div className="guard-agenda-head">
          <div>
            <div className="eyebrow">MI AGENDA</div>
            <h2>Próximos servicios</h2>
          </div>
          <span className="pill">{agenda.length} asignación{agenda.length === 1 ? '' : 'es'}</span>
        </div>

        {agenda.length === 0 ? (
          <p className="muted">No tenés servicios programados para los próximos 14 días.</p>
        ) : (
          <div className="guard-agenda">
            {Object.entries(agendaAgrupada).map(([fecha, items]) => (
              <section className="guard-agenda-day" key={fecha}>
                <header>
                  <strong>{fecha === hoy ? 'Hoy' : fechaBonita(fecha)}</strong>
                  <span>{items.length} servicio{items.length === 1 ? '' : 's'}</span>
                </header>

                {items.map((item) => (
                  <article className="guard-agenda-card" key={item.asignacion_id}>
                    <div className="guard-agenda-time">
                      <strong>{item.hora_inicio} → {item.hora_fin}</strong>
                      {item.cruza_medianoche && <small>Finaliza al día siguiente</small>}
                    </div>

                    <div className="guard-agenda-main">
                      <strong>{item.servicio}</strong>
                      <span>{item.cliente}</span>
                      <small>{item.direccion || 'Sin dirección cargada'} · {item.turno}</small>
                    </div>

                    <span className={`pill status-${item.estado}`}>
                      {estadoTexto[item.estado] || item.estado}
                    </span>
                  </article>
                ))}
              </section>
            ))}
          </div>
        )}
      </section>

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
