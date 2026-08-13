import { useEffect, useMemo, useState } from 'react';
import AppShell from '../components/AppShell';
import { api } from '../api/cliente';
import { useAuth } from '../context/AuthContext';

const vacio = {
  servicio_id: '',
  nombre: '',
  hora_inicio: '07:00',
  hora_fin: '19:00',
  activo: true
};

function minutos(hora) {
  const [h, m] = String(hora || '00:00').split(':').map(Number);
  return h * 60 + m;
}

function cruzaMedianoche(turno) {
  return minutos(turno.hora_fin) <= minutos(turno.hora_inicio);
}

function duracion(turno) {
  const inicio = minutos(turno.hora_inicio);
  let fin = minutos(turno.hora_fin);
  if (fin <= inicio) fin += 24 * 60;
  const total = fin - inicio;
  const horas = Math.floor(total / 60);
  const mins = total % 60;
  return mins ? `${horas} h ${mins} min` : `${horas} h`;
}

export default function Turnos() {
  const { usuario } = useAuth();
  const puedeEditar = usuario?.rol === 'admin';

  const [turnos, setTurnos] = useState([]);
  const [servicios, setServicios] = useState([]);
  const [form, setForm] = useState(vacio);
  const [editando, setEditando] = useState(null);
  const [buscar, setBuscar] = useState('');
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    try {
      const [listaTurnos, listaServicios] = await Promise.all([
        api.turnos(),
        api.servicios()
      ]);
      setTurnos(listaTurnos);
      setServicios(listaServicios);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  const resumen = useMemo(() => ({
    activos: turnos.filter((t) => t.activo).length,
    inactivos: turnos.filter((t) => !t.activo).length,
    nocturnos: turnos.filter((t) => cruzaMedianoche(t)).length
  }), [turnos]);

  const filtrados = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    if (!q) return turnos;

    return turnos.filter((turno) =>
      [turno.nombre, turno.servicio, turno.cliente, turno.hora_inicio, turno.hora_fin]
        .filter(Boolean)
        .some((valor) => String(valor).toLowerCase().includes(q))
    );
  }, [turnos, buscar]);

  const serviciosActivos = servicios.filter((servicio) => servicio.activo && servicio.cliente_activo !== false);

  function nuevo() {
    const primero = serviciosActivos[0];
    setEditando(null);
    setForm({ ...vacio, servicio_id: primero ? String(primero.id) : '' });
    setError('');
    setMensaje('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function editar(turno) {
    setEditando(turno.id);
    setForm({
      servicio_id: String(turno.servicio_id),
      nombre: turno.nombre || '',
      hora_inicio: turno.hora_inicio || '07:00',
      hora_fin: turno.hora_fin || '19:00',
      activo: Boolean(turno.activo)
    });
    setError('');
    setMensaje('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    setError('');
    setMensaje('');

    try {
      const payload = {
        ...form,
        servicio_id: Number(form.servicio_id)
      };

      if (editando) {
        await api.actualizarTurno(editando, payload);
        setMensaje('Turno actualizado correctamente.');
      } else {
        await api.crearTurno(payload);
        setMensaje('Turno creado correctamente.');
      }

      setEditando(null);
      setForm(vacio);
      await cargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <AppShell>
      <section className="page-head">
        <div>
          <div className="eyebrow">PLANIFICACIÓN</div>
          <h1>Turnos</h1>
          <p>Franjas horarias operativas asociadas a cada servicio o puesto.</p>
        </div>

        {puedeEditar && (
          <button className="btn btn-primary" onClick={nuevo}>+ Nuevo turno</button>
        )}
      </section>

      {error && <div className="alert alert-error">{error}</div>}
      {mensaje && <div className="alert alert-success">{mensaje}</div>}

      <div className="metrics shift-metrics">
        <article className="metric"><span>Turnos activos</span><strong>{resumen.activos}</strong></article>
        <article className="metric"><span>Inactivos</span><strong>{resumen.inactivos}</strong></article>
        <article className="metric"><span>Cruzan medianoche</span><strong>{resumen.nocturnos}</strong></article>
      </div>

      {puedeEditar && (
        <form className="panel" onSubmit={guardar}>
          <div className="panel-title">
            <div>
              <div className="eyebrow">{editando ? 'EDITAR' : 'NUEVO'}</div>
              <h2>{editando ? 'Turno operativo' : 'Alta de turno'}</h2>
            </div>
            {editando && (
              <button type="button" className="btn btn-light" onClick={nuevo}>Cancelar</button>
            )}
          </div>

          {serviciosActivos.length === 0 && !editando && (
            <div className="alert alert-error">Primero necesitás al menos un servicio activo.</div>
          )}

          <div className="form-grid">
            <label>Servicio / Puesto
              <select
                value={form.servicio_id}
                onChange={(e) => setForm({ ...form, servicio_id: e.target.value })}
                required
              >
                <option value="">Seleccionar servicio</option>
                {servicios.map((servicio) => (
                  <option
                    key={servicio.id}
                    value={servicio.id}
                    disabled={!servicio.activo && String(servicio.id) !== String(form.servicio_id)}
                  >
                    {servicio.cliente} — {servicio.nombre}{servicio.activo ? '' : ' (inactivo)'}
                  </option>
                ))}
              </select>
            </label>

            <label>Nombre del turno
              <input
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                placeholder="Ej. Turno diurno"
                required
              />
            </label>

            <label>Hora de inicio
              <input
                type="time"
                value={form.hora_inicio}
                onChange={(e) => setForm({ ...form, hora_inicio: e.target.value })}
                required
              />
            </label>

            <label>Hora de finalización
              <input
                type="time"
                value={form.hora_fin}
                onChange={(e) => setForm({ ...form, hora_fin: e.target.value })}
                required
              />
            </label>
          </div>

          {form.hora_inicio && form.hora_fin && form.hora_inicio !== form.hora_fin && (
            <div className="shift-preview">
              <div>
                <span>Vista previa</span>
                <strong>{form.hora_inicio} → {form.hora_fin}</strong>
              </div>
              <div>
                <span>Duración</span>
                <strong>{duracion(form)}</strong>
              </div>
              {cruzaMedianoche(form) && <span className="pill pill-night">Cruza medianoche</span>}
            </div>
          )}

          <label className="check-row">
            <input
              type="checkbox"
              checked={form.activo}
              onChange={(e) => setForm({ ...form, activo: e.target.checked })}
            />
            <span>
              <strong>Turno activo</strong>
              <small>Podrá utilizarse para crear nuevas asignaciones.</small>
            </span>
          </label>

          <button className="btn btn-primary" disabled={guardando || (!serviciosActivos.length && !editando)}>
            {guardando ? 'Guardando...' : editando ? 'Guardar cambios' : 'Crear turno'}
          </button>
        </form>
      )}

      <section className="panel">
        <div className="personal-toolbar">
          <div>
            <div className="eyebrow">HORARIOS</div>
            <h2>{turnos.length} turnos</h2>
          </div>
          <input
            className="search-input"
            placeholder="Buscar turno, puesto, cliente u horario"
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
          />
        </div>

        <div className="shift-admin-list">
          {filtrados.map((turno) => (
            <article className="shift-admin-card" key={turno.id}>
              <div className="shift-admin-main">
                <div>
                  <div className="person-title">
                    <strong>{turno.nombre}</strong>
                    <span className={`pill ${turno.activo ? 'pill-ok' : ''}`}>
                      {turno.activo ? 'Activo' : 'Inactivo'}
                    </span>
                    {cruzaMedianoche(turno) && <span className="pill pill-night">Nocturno</span>}
                  </div>
                  <span>{turno.servicio}</span>
                  <small>{turno.cliente}</small>
                </div>

                <div className="shift-time">
                  <strong>{turno.hora_inicio} → {turno.hora_fin}</strong>
                  <small>{duracion(turno)}</small>
                </div>

                {puedeEditar && (
                  <button className="btn btn-light" onClick={() => editar(turno)}>Editar</button>
                )}
              </div>

              <div className="shift-admin-meta">
                {Number(turno.asignaciones_pendientes) > 0 ? (
                  <span className="pill">{turno.asignaciones_pendientes} asignación(es) vigente(s)</span>
                ) : (
                  <span className="pill">Sin asignaciones vigentes</span>
                )}
              </div>
            </article>
          ))}

          {filtrados.length === 0 && (
            <p className="muted">No hay turnos que coincidan con la búsqueda.</p>
          )}
        </div>
      </section>
    </AppShell>
  );
}
