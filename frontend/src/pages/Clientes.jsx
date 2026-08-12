import { useEffect, useMemo, useState } from 'react';
import AppShell from '../components/AppShell';
import { api } from '../api/cliente';
import { useAuth } from '../context/AuthContext';

const vacio = {
  nombre: '',
  rut: '',
  telefono: '',
  email: '',
  direccion: '',
  contacto: '',
  observaciones: '',
  activo: true
};

export default function Clientes() {
  const { usuario } = useAuth();
  const puedeEditar = usuario?.rol === 'admin';

  const [clientes, setClientes] = useState([]);
  const [form, setForm] = useState(vacio);
  const [editando, setEditando] = useState(null);
  const [buscar, setBuscar] = useState('');
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    try {
      setClientes(await api.clientes());
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  const filtrados = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    if (!q) return clientes;

    return clientes.filter((c) =>
      [c.nombre, c.rut, c.telefono, c.email, c.direccion, c.contacto]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [clientes, buscar]);

  const resumen = useMemo(() => ({
    activos: clientes.filter((c) => c.activo).length,
    inactivos: clientes.filter((c) => !c.activo).length,
    servicios: clientes.reduce((total, c) => total + Number(c.servicios_activos || 0), 0)
  }), [clientes]);

  function nuevo() {
    setEditando(null);
    setForm(vacio);
    setError('');
    setMensaje('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function editar(cliente) {
    setEditando(cliente.id);
    setForm({
      nombre: cliente.nombre || '',
      rut: cliente.rut || '',
      telefono: cliente.telefono || '',
      email: cliente.email || '',
      direccion: cliente.direccion || '',
      contacto: cliente.contacto || '',
      observaciones: cliente.observaciones || '',
      activo: Boolean(cliente.activo)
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
      if (editando) {
        await api.actualizarCliente(editando, form);
        setMensaje('Cliente actualizado correctamente.');
      } else {
        await api.crearCliente(form);
        setMensaje('Cliente creado correctamente.');
      }

      setForm(vacio);
      setEditando(null);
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
          <div className="eyebrow">ADMINISTRACIÓN</div>
          <h1>Clientes</h1>
          <p>Empresas y organizaciones a las que SecureShift presta servicios.</p>
        </div>

        {puedeEditar && (
          <button className="btn btn-primary" onClick={nuevo}>+ Nuevo cliente</button>
        )}
      </section>

      {error && <div className="alert alert-error">{error}</div>}
      {mensaje && <div className="alert alert-success">{mensaje}</div>}

      <div className="metrics client-metrics">
        <article className="metric"><span>Clientes activos</span><strong>{resumen.activos}</strong></article>
        <article className="metric"><span>Inactivos</span><strong>{resumen.inactivos}</strong></article>
        <article className="metric"><span>Servicios activos</span><strong>{resumen.servicios}</strong></article>
      </div>

      {puedeEditar && (
        <form className="panel" onSubmit={guardar}>
          <div className="panel-title">
            <div>
              <div className="eyebrow">{editando ? 'EDITAR' : 'NUEVO'}</div>
              <h2>{editando ? 'Cliente' : 'Alta de cliente'}</h2>
            </div>
            {editando && <button type="button" className="btn btn-light" onClick={nuevo}>Cancelar</button>}
          </div>

          <div className="form-grid">
            <label>Razón social / Nombre
              <input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required />
            </label>
            <label>RUT
              <input value={form.rut} onChange={(e) => setForm({ ...form, rut: e.target.value })} placeholder="Ej. 210000000019" />
            </label>
            <label>Persona de contacto
              <input value={form.contacto} onChange={(e) => setForm({ ...form, contacto: e.target.value })} />
            </label>
            <label>Teléfono
              <input value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} />
            </label>
            <label>Correo
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </label>
            <label>Dirección administrativa
              <input value={form.direccion} onChange={(e) => setForm({ ...form, direccion: e.target.value })} />
            </label>
          </div>

          <label>Observaciones
            <textarea value={form.observaciones} onChange={(e) => setForm({ ...form, observaciones: e.target.value })} rows="4" />
          </label>

          <label className="check-row">
            <input type="checkbox" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} />
            <span><strong>Cliente activo</strong><small>Puede tener servicios operativos asociados.</small></span>
          </label>

          <button className="btn btn-primary" disabled={guardando}>
            {guardando ? 'Guardando...' : editando ? 'Guardar cambios' : 'Crear cliente'}
          </button>
        </form>
      )}

      <section className="panel">
        <div className="personal-toolbar">
          <div><div className="eyebrow">CARTERA</div><h2>{clientes.length} clientes</h2></div>
          <input className="search-input" placeholder="Buscar nombre, RUT, contacto o teléfono" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        </div>

        <div className="client-list">
          {filtrados.map((cliente) => (
            <article className="client-card" key={cliente.id}>
              <div className="client-icon">{cliente.nombre.slice(0, 1).toUpperCase()}</div>
              <div className="client-main">
                <div className="person-title">
                  <strong>{cliente.nombre}</strong>
                  <span className={`pill ${cliente.activo ? 'pill-ok' : ''}`}>{cliente.activo ? 'Activo' : 'Inactivo'}</span>
                </div>
                <span>{cliente.contacto || 'Sin contacto principal'}</span>
                <small>{[cliente.rut && `RUT ${cliente.rut}`, cliente.telefono, cliente.email].filter(Boolean).join(' · ')}</small>
                {cliente.direccion && <small>{cliente.direccion}</small>}
              </div>
              <div className="client-services">
                <span>Servicios activos</span>
                <strong>{cliente.servicios_activos}</strong>
                <small>{cliente.servicios_total} total</small>
              </div>
              {puedeEditar && <button className="btn btn-light" onClick={() => editar(cliente)}>Editar</button>}
            </article>
          ))}
          {filtrados.length === 0 && <p className="muted">No hay clientes que coincidan con la búsqueda.</p>}
        </div>
      </section>
    </AppShell>
  );
}
