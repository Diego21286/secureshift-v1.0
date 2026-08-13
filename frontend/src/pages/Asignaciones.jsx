import { useEffect, useMemo, useState } from 'react';
import AppShell from '../components/AppShell';
import { api } from '../api/cliente';

function isoLocal(fecha) {
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function desdeISO(valor) {
  return new Date(`${valor}T12:00:00`);
}

function lunesDeSemana(valor) {
  const fecha = typeof valor === 'string' ? desdeISO(valor) : new Date(valor);
  const dia = fecha.getDay();
  fecha.setDate(fecha.getDate() + (dia === 0 ? -6 : 1 - dia));
  return fecha;
}

function sumarDias(fecha, dias) {
  const copia = new Date(fecha);
  copia.setDate(copia.getDate() + dias);
  return copia;
}

function etiquetaFecha(valor) {
  return desdeISO(valor).toLocaleDateString('es-UY', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit'
  });
}

const estadoTexto = {
  asignado: 'Planificado',
  en_servicio: 'En servicio',
  finalizado: 'Finalizado',
  ausente: 'Ausente',
  cancelado: 'Cancelado'
};

const hoy = isoLocal(new Date());

const vacio = {
  fecha: hoy,
  usuario_id: '',
  servicio_id: '',
  turno_id: '',
  estado: 'asignado'
};

export default function Asignaciones() {
  const [referencia, setReferencia] = useState(hoy);
  const [asignaciones, setAsignaciones] = useState([]);
  const [personal, setPersonal] = useState([]);
  const [servicios, setServicios] = useState([]);
  const [turnos, setTurnos] = useState([]);
  const [form, setForm] = useState(vacio);
  const [editando, setEditando] = useState(null);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [guardando, setGuardando] = useState(false);

  const rango = useMemo(() => {
    const lunes = lunesDeSemana(referencia);
    const domingo = sumarDias(lunes, 6);
    return {
      lunes,
      domingo,
      desde: isoLocal(lunes),
      hasta: isoLocal(domingo)
    };
  }, [referencia]);

  const guardias = useMemo(
    () => personal.filter((persona) => persona.rol === 'guardia' && persona.activo),
    [personal]
  );

  const serviciosActivos = useMemo(
    () => servicios.filter((servicio) => servicio.activo && servicio.cliente_activo !== false),
    [servicios]
  );

  const turnosActivos = useMemo(
    () => turnos.filter((turno) => turno.activo && turno.servicio_activo !== false),
    [turnos]
  );

  const turnosDelServicio = useMemo(
    () => turnosActivos.filter((turno) => String(turno.servicio_id) === String(form.servicio_id)),
    [turnosActivos, form.servicio_id]
  );

  const resumen = useMemo(() => ({
    planificadas: asignaciones.filter((a) => a.estado === 'asignado').length,
    enServicio: asignaciones.filter((a) => a.estado === 'en_servicio').length,
    finalizadas: asignaciones.filter((a) => a.estado === 'finalizado').length,
    incidencias: asignaciones.filter((a) => ['ausente', 'cancelado'].includes(a.estado)).length
  }), [asignaciones]);

  const porFecha = useMemo(() => {
    return asignaciones.reduce((acc, asignacion) => {
      if (!acc[asignacion.fecha]) acc[asignacion.fecha] = [];
      acc[asignacion.fecha].push(asignacion);
      return acc;
    }, {});
  }, [asignaciones]);

  async function cargar() {
    try {
      setError('');
      const [listaAsignaciones, listaPersonal, listaServicios, listaTurnos] = await Promise.all([
        api.asignaciones(rango.desde, rango.hasta),
        api.personal(),
        api.servicios(),
        api.turnos()
      ]);

      setAsignaciones(listaAsignaciones);
      setPersonal(listaPersonal);
      setServicios(listaServicios);
      setTurnos(listaTurnos);

      setForm((actual) => {
        if (editando) return actual;

        const guardia = listaPersonal.find((p) => p.rol === 'guardia' && p.activo);
        const servicio = listaServicios.find((s) => s.activo && s.cliente_activo !== false);
        const turno = listaTurnos.find(
          (t) => t.activo && String(t.servicio_id) === String(servicio?.id)
        );

        return {
          ...actual,
          usuario_id: actual.usuario_id || (guardia ? String(guardia.id) : ''),
          servicio_id: actual.servicio_id || (servicio ? String(servicio.id) : ''),
          turno_id: actual.turno_id || (turno ? String(turno.id) : '')
        };
      });
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    cargar();
  }, [rango.desde, rango.hasta]);

  function cambiarServicio(servicioId) {
    const primero = turnosActivos.find(
      (turno) => String(turno.servicio_id) === String(servicioId)
    );

    setForm((actual) => ({
      ...actual,
      servicio_id: servicioId,
      turno_id: primero ? String(primero.id) : ''
    }));
  }

  function nuevo() {
    const guardia = guardias[0];
    const servicio = serviciosActivos[0];
    const turno = turnosActivos.find(
      (item) => String(item.servicio_id) === String(servicio?.id)
    );

    setEditando(null);
    setForm({
      fecha: referencia,
      usuario_id: guardia ? String(guardia.id) : '',
      servicio_id: servicio ? String(servicio.id) : '',
      turno_id: turno ? String(turno.id) : '',
      estado: 'asignado'
    });
    setError('');
    setMensaje('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function editar(asignacion) {
    if (Number(asignacion.marcajes) > 0) return;

    setEditando(asignacion.id);
    setForm({
      fecha: asignacion.fecha,
      usuario_id: String(asignacion.usuario_id),
      servicio_id: String(asignacion.servicio_id),
      turno_id: String(asignacion.turno_id),
      estado: ['ausente', 'cancelado'].includes(asignacion.estado)
        ? asignacion.estado
        : 'asignado'
    });
    setError('');
    setMensaje('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function guardar(evento) {
    evento.preventDefault();
    setGuardando(true);
    setError('');
    setMensaje('');

    try {
      const payload = {
        fecha: form.fecha,
        usuario_id: Number(form.usuario_id),
        servicio_id: Number(form.servicio_id),
        turno_id: Number(form.turno_id)
      };

      if (editando) {
        await api.actualizarAsignacion(editando, {
          ...payload,
          estado: form.estado
        });
        setMensaje('Asignación actualizada correctamente.');
      } else {
        await api.crearAsignacion(payload);
        setMensaje('Asignación creada correctamente.');
      }

      setReferencia(form.fecha);
      setEditando(null);
      setForm((actual) => ({ ...actual, estado: 'asignado' }));
      await cargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  function moverSemana(dias) {
    const nueva = sumarDias(lunesDeSemana(referencia), dias);
    setReferencia(isoLocal(nueva));
    setEditando(null);
    setMensaje('');
    setError('');
  }

  const nombreRango = `${rango.lunes.toLocaleDateString('es-UY', {
    day: '2-digit',
    month: 'short'
  })} — ${rango.domingo.toLocaleDateString('es-UY', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })}`;

  return (
    <AppShell>
      <section className="page-head">
        <div>
          <div className="eyebrow">PLANIFICACIÓN</div>
          <h1>Asignaciones</h1>
          <p>Planificá qué guardia cubre cada puesto y turno de la semana.</p>
        </div>

        <button className="btn btn-primary" onClick={nuevo}>
          + Nueva asignación
        </button>
      </section>

      {error && <div className="alert alert-error">{error}</div>}
      {mensaje && <div className="alert alert-success">{mensaje}</div>}

      <section className="week-toolbar panel">
        <button className="btn btn-light" onClick={() => moverSemana(-7)}>← Semana anterior</button>
        <div>
          <div className="eyebrow">SEMANA</div>
          <strong>{nombreRango}</strong>
        </div>
        <div className="week-actions">
          <button className="btn btn-light" onClick={() => setReferencia(hoy)}>Hoy</button>
          <button className="btn btn-light" onClick={() => moverSemana(7)}>Semana siguiente →</button>
        </div>
      </section>

      <section className="metrics assignment-metrics">
        <article className="metric">
          <span>Planificadas</span>
          <strong>{resumen.planificadas}</strong>
        </article>
        <article className="metric">
          <span>En servicio</span>
          <strong>{resumen.enServicio}</strong>
        </article>
        <article className="metric">
          <span>Finalizadas</span>
          <strong>{resumen.finalizadas}</strong>
        </article>
        <article className="metric metric-warn">
          <span>Ausencias / canceladas</span>
          <strong>{resumen.incidencias}</strong>
        </article>
      </section>

      <form className="panel assignment-form" onSubmit={guardar}>
        <div className="panel-title">
          <div>
            <div className="eyebrow">{editando ? 'EDITAR' : 'NUEVA'}</div>
            <h2>{editando ? 'Editar asignación' : 'Alta de asignación'}</h2>
          </div>
          {editando && (
            <button className="btn btn-light" type="button" onClick={nuevo}>
              Cancelar edición
            </button>
          )}
        </div>

        {guardias.length === 0 && (
          <div className="alert alert-error">Necesitás al menos un usuario Guardia activo.</div>
        )}

        {serviciosActivos.length === 0 && (
          <div className="alert alert-error">Necesitás al menos un servicio activo.</div>
        )}

        <div className="form-grid">
          <label>
            Fecha
            <input
              type="date"
              value={form.fecha}
              onChange={(e) => setForm({ ...form, fecha: e.target.value })}
              required
            />
          </label>

          <label>
            Guardia
            <select
              value={form.usuario_id}
              onChange={(e) => setForm({ ...form, usuario_id: e.target.value })}
              required
            >
              <option value="">Seleccionar guardia</option>
              {guardias.map((guardia) => (
                <option key={guardia.id} value={guardia.id}>
                  {guardia.nombre}{guardia.documento ? ` · ${guardia.documento}` : ''}
                </option>
              ))}
            </select>
          </label>

          <label>
            Servicio / Puesto
            <select
              value={form.servicio_id}
              onChange={(e) => cambiarServicio(e.target.value)}
              required
            >
              <option value="">Seleccionar servicio</option>
              {serviciosActivos.map((servicio) => (
                <option key={servicio.id} value={servicio.id}>
                  {servicio.cliente} — {servicio.nombre}
                </option>
              ))}
            </select>
          </label>

          <label>
            Turno
            <select
              value={form.turno_id}
              onChange={(e) => setForm({ ...form, turno_id: e.target.value })}
              required
            >
              <option value="">Seleccionar turno</option>
              {turnosDelServicio.map((turno) => (
                <option key={turno.id} value={turno.id}>
                  {turno.nombre} · {turno.hora_inicio}–{turno.hora_fin}
                </option>
              ))}
            </select>
          </label>

          {editando && (
            <label>
              Estado
              <select
                value={form.estado}
                onChange={(e) => setForm({ ...form, estado: e.target.value })}
              >
                <option value="asignado">Planificado</option>
                <option value="ausente">Ausente</option>
                <option value="cancelado">Cancelado</option>
              </select>
            </label>
          )}
        </div>

        <button
          className="btn btn-primary"
          disabled={
            guardando ||
            !form.fecha ||
            !form.usuario_id ||
            !form.servicio_id ||
            !form.turno_id
          }
        >
          {guardando ? 'Guardando...' : editando ? 'Guardar cambios' : 'Crear asignación'}
        </button>
      </form>

      <section className="panel">
        <div className="panel-title assignment-list-title">
          <div>
            <div className="eyebrow">COBERTURA SEMANAL</div>
            <h2>{asignaciones.length} asignaciones</h2>
          </div>
          <span className="muted">El sistema bloquea turnos superpuestos para un mismo guardia.</span>
        </div>

        <div className="assignment-days">
          {Array.from({ length: 7 }).map((_, indice) => {
            const fecha = isoLocal(sumarDias(rango.lunes, indice));
            const items = porFecha[fecha] || [];

            return (
              <section className="assignment-day" key={fecha}>
                <header>
                  <strong>{etiquetaFecha(fecha)}</strong>
                  <span>{items.length} servicio{items.length === 1 ? '' : 's'}</span>
                </header>

                {items.length === 0 ? (
                  <p className="muted assignment-empty">Sin cobertura planificada.</p>
                ) : (
                  <div className="assignment-items">
                    {items.map((asignacion) => (
                      <article className={`assignment-card assignment-${asignacion.estado}`} key={asignacion.id}>
                        <div className="assignment-time">
                          <strong>{asignacion.hora_inicio} → {asignacion.hora_fin}</strong>
                          {asignacion.cruza_medianoche && <small>+1 día</small>}
                        </div>

                        <div className="assignment-main">
                          <strong>{asignacion.guardia}</strong>
                          <span>{asignacion.servicio}</span>
                          <small>{asignacion.cliente} · {asignacion.turno}</small>
                        </div>

                        <div className="assignment-status">
                          <span className={`pill status-${asignacion.estado}`}>
                            {estadoTexto[asignacion.estado] || asignacion.estado}
                          </span>
                          {Number(asignacion.marcajes) > 0 && (
                            <small>{asignacion.marcajes} marcaje(s)</small>
                          )}
                        </div>

                        {Number(asignacion.marcajes) === 0 ? (
                          <button className="btn btn-light" onClick={() => editar(asignacion)}>
                            Editar
                          </button>
                        ) : (
                          <span className="assignment-locked">Operativa cerrada</span>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </section>
    </AppShell>
  );
}
