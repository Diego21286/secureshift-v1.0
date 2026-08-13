import { useEffect, useMemo, useState } from 'react';
import AppShell from '../components/AppShell';
import { api } from '../api/cliente';

function obtenerUbicacion() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Este dispositivo no dispone de geolocalización'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({
        latitud: pos.coords.latitude,
        longitud: pos.coords.longitude,
        precisionMetros: pos.coords.accuracy
      }),
      () => reject(new Error('No se pudo obtener tu ubicación. Revisá los permisos del navegador.')),
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0
      }
    );
  });
}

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

export default function GuardiaNovedades() {
  const [asignacion, setAsignacion] = useState(null);
  const [historial, setHistorial] = useState([]);
  const [tipo, setTipo] = useState('novedad');
  const [descripcion, setDescripcion] = useState('');
  const [foto, setFoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function cargar() {
    try {
      setError('');
      const [actual, mias] = await Promise.all([
        api.asignacionActual(),
        api.misIncidencias()
      ]);
      setAsignacion(actual);
      setHistorial(mias);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  useEffect(() => {
    if (!foto) {
      setPreview('');
      return;
    }

    const url = URL.createObjectURL(foto);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [foto]);

  const abiertas = useMemo(
    () => historial.filter((item) => item.estado !== 'resuelto').length,
    [historial]
  );

  async function enviar(evento) {
    evento.preventDefault();

    if (!asignacion) {
      setError('No tenés un servicio operativo para asociar la novedad.');
      return;
    }

    setEnviando(true);
    setError('');
    setMensaje('');

    try {
      const ubicacion = await obtenerUbicacion();
      const datos = new FormData();

      datos.append('asignacionId', asignacion.asignacion_id);
      datos.append('tipo', tipo);
      datos.append('descripcion', descripcion.trim());
      datos.append('latitud', ubicacion.latitud);
      datos.append('longitud', ubicacion.longitud);
      datos.append('precisionMetros', ubicacion.precisionMetros);

      if (foto) {
        datos.append('foto', foto);
      }

      const resultado = await api.crearIncidencia(datos);

      const precision = Number(ubicacion.precisionMetros || 0);
      const detallePrecision = precision > 1000
        ? ` La ubicación fue aproximada (precisión estimada: ${Math.round(precision)} m).`
        : '';

      setMensaje(
        `${resultado.mensaje}. Quedó asociada a ${resultado.servicio}.${detallePrecision}`
      );
      setTipo('novedad');
      setDescripcion('');
      setFoto(null);
      await cargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <AppShell>
      <section className="page-head">
        <div>
          <div className="eyebrow">REPORTE OPERATIVO</div>
          <h1>Novedades</h1>
          <p>Registrá hechos del servicio con hora, ubicación y evidencia fotográfica.</p>
        </div>
      </section>

      {error && <div className="alert alert-error">{error}</div>}
      {mensaje && <div className="alert alert-success">{mensaje}</div>}

      <section className="incident-context panel">
        <div>
          <div className="eyebrow">SERVICIO ASOCIADO</div>
          <h2>{asignacion?.servicio || 'Sin servicio operativo'}</h2>
          {asignacion && (
            <p>
              {asignacion.cliente} · {asignacion.turno} · {asignacion.hora_inicio}–{asignacion.hora_fin}
            </p>
          )}
        </div>
        <span className="pill">{abiertas} abierta{abiertas === 1 ? '' : 's'}</span>
      </section>

      <form className="panel" onSubmit={enviar}>
        <div className="panel-title">
          <div>
            <div className="eyebrow">NUEVO REPORTE</div>
            <h2>Registrar novedad</h2>
          </div>
        </div>

        {!asignacion && (
          <div className="alert alert-error">
            Para reportar una novedad necesitás tener un servicio operativo hoy.
          </div>
        )}

        <div className="incident-type-grid">
          {[
            ['novedad', 'Novedad', 'Hecho informativo o situación rutinaria.'],
            ['incidente', 'Incidente', 'Situación que requiere seguimiento.'],
            ['emergencia', 'Emergencia', 'Hecho crítico que necesita atención inmediata.']
          ].map(([valor, titulo, ayuda]) => (
            <button
              type="button"
              key={valor}
              className={`incident-type ${tipo === valor ? 'active' : ''} incident-type-${valor}`}
              onClick={() => setTipo(valor)}
            >
              <strong>{titulo}</strong>
              <span>{ayuda}</span>
            </button>
          ))}
        </div>

        <label className="incident-description">
          Descripción
          <textarea
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Describí qué ocurrió, personas involucradas, acciones tomadas y cualquier dato relevante..."
            minLength={5}
            maxLength={3000}
            required
          />
        </label>

        <div className="incident-evidence">
          <label className="photo-picker">
            <span>Evidencia fotográfica (opcional)</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              onChange={(e) => setFoto(e.target.files?.[0] || null)}
            />
            <small>JPG, PNG o WEBP · máximo 5 MB</small>
          </label>

          {preview && (
            <div className="photo-preview">
              <img src={preview} alt="Vista previa de evidencia" />
              <button type="button" className="btn btn-light" onClick={() => setFoto(null)}>
                Quitar foto
              </button>
            </div>
          )}
        </div>

        <div className="incident-location-note">
          Al enviar, SecureShift obtiene tu ubicación GPS automáticamente y registra la hora del servidor.
        </div>

        <button
          className={`btn btn-big ${tipo === 'emergencia' ? 'btn-danger' : 'btn-primary'}`}
          disabled={enviando || !asignacion || descripcion.trim().length < 5}
        >
          {enviando ? 'Registrando ubicación y enviando...' : `Enviar ${tipoTexto[tipo].toLowerCase()}`}
        </button>
      </form>

      <section className="panel">
        <div className="panel-title">
          <div>
            <div className="eyebrow">HISTORIAL</div>
            <h2>Mis reportes</h2>
          </div>
          <span className="pill">{historial.length}</span>
        </div>

        <div className="incident-list">
          {historial.length === 0 && (
            <p className="muted">Todavía no registraste novedades.</p>
          )}

          {historial.map((item) => (
            <article className={`incident-card incident-${item.tipo}`} key={item.id}>
              <div className="incident-card-head">
                <div>
                  <span className={`pill incident-badge-${item.tipo}`}>{tipoTexto[item.tipo]}</span>
                  <strong>{item.servicio}</strong>
                  <small>{item.cliente} · {new Date(item.created_at).toLocaleString('es-UY')}</small>
                </div>
                <span className={`pill status-${item.estado}`}>
                  {estadoTexto[item.estado]}
                </span>
              </div>

              <p>{item.descripcion}</p>

              {item.foto_path && (
                <img
                  className="incident-photo"
                  src={api.archivoUrl(item.foto_path)}
                  alt="Evidencia de la novedad"
                />
              )}

              {item.comentario_revision && (
                <div className="incident-review-note">
                  <strong>Respuesta de supervisión</strong>
                  <span>{item.comentario_revision}</span>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
