import { useEffect, useMemo, useState } from 'react';
import AppShell from '../components/AppShell';
import { api } from '../api/cliente';
import { useAuth } from '../context/AuthContext';

const vacio = {
  cliente_id: '',
  nombre: '',
  direccion: '',
  latitud: '',
  longitud: '',
  radio_metros: 150,
  consignas: '',
  activo: true
};

function normalizarNumero(value) {
  if (value === '' || value === null || value === undefined) return '';
  return String(value);
}

export default function Servicios() {
  const { usuario } = useAuth();
  const puedeEditar = usuario?.rol === 'admin';

  const [servicios, setServicios] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [form, setForm] = useState(vacio);
  const [editando, setEditando] = useState(null);
  const [buscar, setBuscar] = useState('');
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [ubicando, setUbicando] = useState(false);

  async function cargar() {
    try {
      const [listaServicios, listaClientes] = await Promise.all([
        api.servicios(),
        api.clientes()
      ]);
      setServicios(listaServicios);
      setClientes(listaClientes);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  const filtrados = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    if (!q) return servicios;

    return servicios.filter((s) =>
      [s.nombre, s.cliente, s.direccion, s.consignas]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [servicios, buscar]);

  const resumen = useMemo(() => ({
    activos: servicios.filter((s) => s.activo).length,
    inactivos: servicios.filter((s) => !s.activo).length,
    geofence: servicios.filter((s) => s.latitud !== null && s.longitud !== null).length
  }), [servicios]);

  function nuevo() {
    const primerClienteActivo = clientes.find((c) => c.activo);
    setEditando(null);
    setForm({ ...vacio, cliente_id: primerClienteActivo ? String(primerClienteActivo.id) : '' });
    setError('');
    setMensaje('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function editar(servicio) {
    setEditando(servicio.id);
    setForm({
      cliente_id: String(servicio.cliente_id),
      nombre: servicio.nombre || '',
      direccion: servicio.direccion || '',
      latitud: normalizarNumero(servicio.latitud),
      longitud: normalizarNumero(servicio.longitud),
      radio_metros: Number(servicio.radio_metros || 150),
      consignas: servicio.consignas || '',
      activo: Boolean(servicio.activo)
    });
    setError('');
    setMensaje('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function usarUbicacionActual() {
    setError('');

    if (!navigator.geolocation) {
      setError('Este navegador no permite obtener la ubicación.');
      return;
    }

    setUbicando(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setForm((actual) => ({
          ...actual,
          latitud: position.coords.latitude.toFixed(7),
          longitud: position.coords.longitude.toFixed(7)
        }));
        setUbicando(false);
      },
      (err) => {
        setError(`No se pudo obtener la ubicación: ${err.message}`);
        setUbicando(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    setError('');
    setMensaje('');

    try {
      const payload = {
        ...form,
        cliente_id: Number(form.cliente_id),
        radio_metros: Number(form.radio_metros),
        latitud: form.latitud === '' ? null : Number(form.latitud),
        longitud: form.longitud === '' ? null : Number(form.longitud)
      };

      if (editando) {
        await api.actualizarServicio(editando, payload);
        setMensaje('Servicio actualizado correctamente.');
      } else {
        await api.crearServicio(payload);
        setMensaje('Servicio creado correctamente.');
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

  const hayClienteActivo = clientes.some((c) => c.activo);

  return (
    <AppShell>
      <section className="page-head">
        <div>
          <div className="eyebrow">ADMINISTRACIÓN</div>
          <h1>Servicios</h1>
          <p>Puestos de vigilancia, ubicación, geofence y consignas operativas.</p>
        </div>

        {puedeEditar && (
          <button className="btn btn-primary" onClick={nuevo}>+ Nuevo servicio</button>
        )}
      </section>

      {error && <div className="alert alert-error">{error}</div>}
      {mensaje && <div className="alert alert-success">{mensaje}</div>}

      <div className="metrics service-metrics">
        <article className="metric"><span>Servicios activos</span><strong>{resumen.activos}</strong></article>
        <article className="metric"><span>Inactivos</span><strong>{resumen.inactivos}</strong></article>
        <article className="metric"><span>Con geofence</span><strong>{resumen.geofence}</strong></article>
      </div>

      {puedeEditar && (
        <form className="panel" onSubmit={guardar}>
          <div className="panel-title">
            <div>
              <div className="eyebrow">{editando ? 'EDITAR' : 'NUEVO'}</div>
              <h2>{editando ? 'Servicio / Puesto' : 'Alta de servicio'}</h2>
            </div>
            {editando && <button type="button" className="btn btn-light" onClick={nuevo}>Cancelar</button>}
          </div>

          {!hayClienteActivo && !editando && (
            <div className="alert alert-error">Primero necesitás crear o activar al menos un cliente.</div>
          )}

          <div className="form-grid">
            <label>Cliente
              <select
                value={form.cliente_id}
                onChange={(e) => setForm({ ...form, cliente_id: e.target.value })}
                required
              >
                <option value="">Seleccionar cliente</option>
                {clientes.map((cliente) => (
                  <option key={cliente.id} value={cliente.id} disabled={!cliente.activo && String(cliente.id) !== String(form.cliente_id)}>
                    {cliente.nombre}{cliente.activo ? '' : ' (inactivo)'}
                  </option>
                ))}
              </select>
            </label>

            <label>Nombre del puesto
              <input
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                placeholder="Ej. Puesto Supermercado Centro"
                required
              />
            </label>

            <label className="form-span-2">Dirección del servicio
              <input
                value={form.direccion}
                onChange={(e) => setForm({ ...form, direccion: e.target.value })}
                placeholder="Calle, número, ciudad"
                required
              />
            </label>

            <label>Latitud
              <input
                type="number"
                step="any"
                min="-90"
                max="90"
                value={form.latitud}
                onChange={(e) => setForm({ ...form, latitud: e.target.value })}
                placeholder="-34.9011123"
              />
            </label>

            <label>Longitud
              <input
                type="number"
                step="any"
                min="-180"
                max="180"
                value={form.longitud}
                onChange={(e) => setForm({ ...form, longitud: e.target.value })}
                placeholder="-56.1645312"
              />
            </label>

            <label>Radio permitido (metros)
              <input
                type="number"
                min="20"
                max="5000"
                value={form.radio_metros}
                onChange={(e) => setForm({ ...form, radio_metros: e.target.value })}
                required
              />
            </label>

            <div className="location-action">
              <span>Coordenadas GPS</span>
              <button type="button" className="btn btn-outline" onClick={usarUbicacionActual} disabled={ubicando}>
                {ubicando ? 'Obteniendo ubicación...' : 'Usar mi ubicación actual'}
              </button>
              <small>Ideal para configurar el puesto estando físicamente en el lugar.</small>
            </div>
          </div>

          <label>Consignas del puesto
            <textarea
              rows="5"
              value={form.consignas}
              onChange={(e) => setForm({ ...form, consignas: e.target.value })}
              placeholder="Control de accesos, rondas, llaves, novedades, contactos de emergencia..."
            />
          </label>

          <label className="check-row">
            <input type="checkbox" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} />
            <span><strong>Servicio activo</strong><small>Puede recibir turnos, asignaciones y marcajes.</small></span>
          </label>

          <button className="btn btn-primary" disabled={guardando || (!hayClienteActivo && !editando)}>
            {guardando ? 'Guardando...' : editando ? 'Guardar cambios' : 'Crear servicio'}
          </button>
        </form>
      )}

      <section className="panel">
        <div className="personal-toolbar">
          <div><div className="eyebrow">PUESTOS</div><h2>{servicios.length} servicios</h2></div>
          <input
            className="search-input"
            placeholder="Buscar puesto, cliente, dirección o consigna"
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
          />
        </div>

        <div className="services-admin-list">
          {filtrados.map((servicio) => {
            const tieneGps = servicio.latitud !== null && servicio.longitud !== null;
            const mapsUrl = tieneGps
              ? `https://www.google.com/maps?q=${servicio.latitud},${servicio.longitud}`
              : null;

            return (
              <article className="service-admin-card" key={servicio.id}>
                <div className="service-admin-head">
                  <div>
                    <div className="person-title">
                      <strong>{servicio.nombre}</strong>
                      <span className={`pill ${servicio.activo ? 'pill-ok' : ''}`}>
                        {servicio.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </div>
                    <span>{servicio.cliente}</span>
                    <small>{servicio.direccion}</small>
                  </div>

                  {puedeEditar && <button className="btn btn-light" onClick={() => editar(servicio)}>Editar</button>}
                </div>

                <div className="service-admin-meta">
                  <span className="pill">Radio {servicio.radio_metros} m</span>
                  <span className={`pill ${tieneGps ? 'pill-ok' : ''}`}>{tieneGps ? 'GPS configurado' : 'Sin GPS'}</span>
                  {Number(servicio.asignaciones_pendientes) > 0 && (
                    <span className="pill">{servicio.asignaciones_pendientes} asignación(es)</span>
                  )}
                  {mapsUrl && <a className="service-map-link" href={mapsUrl} target="_blank" rel="noreferrer">Ver ubicación</a>}
                </div>

                <div className="info-block service-consignas">
                  <strong>Consignas</strong>
                  <p>{servicio.consignas || 'Sin consignas cargadas.'}</p>
                </div>
              </article>
            );
          })}

          {filtrados.length === 0 && <p className="muted">No hay servicios que coincidan con la búsqueda.</p>}
        </div>
      </section>
    </AppShell>
  );
}
