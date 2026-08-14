import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import AppShell from '../components/AppShell';
import { api } from '../api/cliente';

const rondaVacia = {
  servicio_id: '',
  nombre: '',
  descripcion: '',
  orden_obligatorio: true,
  activa: true
};

const puntoVacio = {
  ronda_id: '',
  nombre: '',
  descripcion: '',
  orden: 1,
  latitud: '',
  longitud: '',
  radio_metros: 80,
  activo: true
};

function hoyLocal() {
  const fecha = new Date();
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function haceDias(dias) {
  const f = new Date();
  f.setDate(f.getDate() - dias);
  const y = f.getFullYear();
  const m = String(f.getMonth() + 1).padStart(2, '0');
  const d = String(f.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function duracion(segundos) {
  const total = Number(segundos || 0);
  const minutos = Math.floor(total / 60);
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return horas > 0 ? `${horas} h ${resto} min` : `${minutos} min`;
}

export default function Rondas() {
  const [servicios, setServicios] = useState([]);
  const [rondas, setRondas] = useState([]);
  const [puntos, setPuntos] = useState([]);
  const [ejecuciones, setEjecuciones] = useState([]);
  const [rondaSeleccionada, setRondaSeleccionada] = useState(null);
  const [formRonda, setFormRonda] = useState(rondaVacia);
  const [formPunto, setFormPunto] = useState(puntoVacio);
  const [editandoRonda, setEditandoRonda] = useState(null);
  const [editandoPunto, setEditandoPunto] = useState(null);
  const [qrUrls, setQrUrls] = useState({});
  const [detalle, setDetalle] = useState(null);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function cargarBase() {
    try {
      setError('');
      const [listaServicios, listaRondas, listaEjecuciones] = await Promise.all([
        api.servicios(),
        api.rondas(),
        api.ejecucionesRonda(haceDias(7), hoyLocal())
      ]);

      setServicios(listaServicios);
      setRondas(listaRondas);
      setEjecuciones(listaEjecuciones);

      if (!formRonda.servicio_id) {
        const primero = listaServicios.find((s) => s.activo);
        if (primero) {
          setFormRonda((actual) => ({
            ...actual,
            servicio_id: String(primero.id)
          }));
        }
      }
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    cargarBase();
  }, []);

  async function seleccionarRonda(ronda) {
    try {
      setRondaSeleccionada(ronda);
      setError('');
      const lista = await api.puntosRonda(ronda.id);
      setPuntos(lista);
      setFormPunto({
        ...puntoVacio,
        ronda_id: String(ronda.id),
        orden: lista.length + 1
      });
      setEditandoPunto(null);

      const pares = await Promise.all(
        lista.map(async (punto) => {
          try {
            const url = await QRCode.toDataURL(punto.qr_payload, {
              width: 220,
              margin: 1
            });
            return [punto.id, url];
          } catch {
            return [punto.id, ''];
          }
        })
      );

      setQrUrls(Object.fromEntries(pares));
    } catch (err) {
      setError(err.message);
    }
  }

  const serviciosActivos = useMemo(
    () => servicios.filter((s) => s.activo),
    [servicios]
  );

  const servicioRonda = useMemo(() => {
    if (!rondaSeleccionada) return null;
    return servicios.find(
      (s) => String(s.id) === String(rondaSeleccionada.servicio_id)
    ) || null;
  }, [servicios, rondaSeleccionada]);

  function nuevaRonda() {
    const primero = serviciosActivos[0];
    setEditandoRonda(null);
    setFormRonda({
      ...rondaVacia,
      servicio_id: primero ? String(primero.id) : ''
    });
    setMensaje('');
    setError('');
  }

  function editarRonda(ronda) {
    setEditandoRonda(ronda.id);
    setFormRonda({
      servicio_id: String(ronda.servicio_id),
      nombre: ronda.nombre || '',
      descripcion: ronda.descripcion || '',
      orden_obligatorio: Boolean(ronda.orden_obligatorio),
      activa: Boolean(ronda.activa)
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function guardarRonda(evento) {
    evento.preventDefault();
    setGuardando(true);
    setError('');
    setMensaje('');

    try {
      const payload = {
        ...formRonda,
        servicio_id: Number(formRonda.servicio_id)
      };

      if (editandoRonda) {
        await api.actualizarRonda(editandoRonda, payload);
        setMensaje('Ronda actualizada correctamente.');
      } else {
        await api.crearRonda(payload);
        setMensaje('Ronda creada correctamente.');
      }

      nuevaRonda();
      await cargarBase();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  function nuevoPunto() {
    if (!rondaSeleccionada) return;
    setEditandoPunto(null);
    setFormPunto({
      ...puntoVacio,
      ronda_id: String(rondaSeleccionada.id),
      orden: puntos.length + 1
    });
    setError('');
    setMensaje('');
  }

  function editarPunto(punto) {
    setEditandoPunto(punto.id);
    setFormPunto({
      ronda_id: String(punto.ronda_id),
      nombre: punto.nombre || '',
      descripcion: punto.descripcion || '',
      orden: punto.orden,
      latitud: punto.latitud ?? '',
      longitud: punto.longitud ?? '',
      radio_metros: punto.radio_metros ?? 80,
      activo: Boolean(punto.activo)
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function usarGpsServicio() {
    if (!servicioRonda?.latitud || !servicioRonda?.longitud) {
      setError('El servicio no tiene coordenadas GPS configuradas.');
      return;
    }

    setFormPunto((actual) => ({
      ...actual,
      latitud: servicioRonda.latitud,
      longitud: servicioRonda.longitud
    }));
  }

  async function guardarPunto(evento) {
    evento.preventDefault();
    setGuardando(true);
    setError('');
    setMensaje('');

    try {
      const payload = {
        ...formPunto,
        ronda_id: Number(formPunto.ronda_id),
        orden: Number(formPunto.orden),
        radio_metros: Number(formPunto.radio_metros)
      };

      if (editandoPunto) {
        await api.actualizarPuntoRonda(editandoPunto, payload);
        setMensaje('Punto actualizado correctamente.');
      } else {
        await api.crearPuntoRonda(payload);
        setMensaje('Punto de control creado. Su QR ya está disponible.');
      }

      await seleccionarRonda(rondaSeleccionada);
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  async function verDetalle(ejecucion) {
    try {
      setError('');
      setDetalle(await api.detalleEjecucionRonda(ejecucion.id));
    } catch (err) {
      setError(err.message);
    }
  }

  function imprimirQr(punto) {
    const html = `
      <html>
        <head>
          <title>${punto.nombre}</title>
          <style>
            body{font-family:Arial,sans-serif;text-align:center;padding:30px}
            img{width:320px;height:320px}
            h1{font-size:28px;margin-bottom:4px}
            p{font-size:18px;margin:6px}
            small{display:block;margin-top:18px;color:#555}
          </style>
        </head>
        <body>
          <h1>${punto.nombre}</h1>
          <p>${rondaSeleccionada?.nombre || ''}</p>
          <p>${rondaSeleccionada?.servicio || ''}</p>
          <img src="${qrUrls[punto.id]}" />
          <small>SecureShift · Punto ${punto.orden}</small>
          <script>window.onload=()=>window.print()</script>
        </body>
      </html>
    `;

    const ventana = window.open('', '_blank', 'width=520,height=700');
    if (!ventana) return;
    ventana.document.write(html);
    ventana.document.close();
  }

  return (
    <AppShell>
      <section className="page-head">
        <div>
          <div className="eyebrow">CONTROL OPERATIVO</div>
          <h1>Rondas</h1>
          <p>Configurá recorridos, puntos QR y controlá su cumplimiento.</p>
        </div>
        <button className="btn btn-primary" onClick={nuevaRonda}>
          + Nueva ronda
        </button>
      </section>

      {error && <div className="alert alert-error">{error}</div>}
      {mensaje && <div className="alert alert-success">{mensaje}</div>}

      <form className="panel" onSubmit={guardarRonda}>
        <div className="panel-title">
          <div>
            <div className="eyebrow">{editandoRonda ? 'EDITAR' : 'NUEVA'}</div>
            <h2>{editandoRonda ? 'Editar ronda' : 'Crear ronda'}</h2>
          </div>
          {editandoRonda && (
            <button type="button" className="btn btn-light" onClick={nuevaRonda}>
              Cancelar
            </button>
          )}
        </div>

        <div className="form-grid">
          <label>
            Servicio / Puesto
            <select
              value={formRonda.servicio_id}
              onChange={(e) => setFormRonda({ ...formRonda, servicio_id: e.target.value })}
              required
            >
              <option value="">Seleccionar servicio</option>
              {serviciosActivos.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.cliente} — {s.nombre}
                </option>
              ))}
            </select>
          </label>

          <label>
            Nombre de la ronda
            <input
              value={formRonda.nombre}
              onChange={(e) => setFormRonda({ ...formRonda, nombre: e.target.value })}
              placeholder="Ej. Ronda perimetral nocturna"
              required
            />
          </label>
        </div>

        <label>
          Descripción
          <textarea
            value={formRonda.descripcion}
            onChange={(e) => setFormRonda({ ...formRonda, descripcion: e.target.value })}
            placeholder="Objetivo, frecuencia o indicaciones generales de la ronda..."
          />
        </label>

        <div className="round-checks">
          <label className="check-row">
            <input
              type="checkbox"
              checked={formRonda.orden_obligatorio}
              onChange={(e) => setFormRonda({ ...formRonda, orden_obligatorio: e.target.checked })}
            />
            <span>
              <strong>Orden obligatorio</strong>
              <small>El guardia debe escanear los puntos en la secuencia definida.</small>
            </span>
          </label>

          <label className="check-row">
            <input
              type="checkbox"
              checked={formRonda.activa}
              onChange={(e) => setFormRonda({ ...formRonda, activa: e.target.checked })}
            />
            <span>
              <strong>Ronda activa</strong>
              <small>Disponible para los guardias asignados al servicio.</small>
            </span>
          </label>
        </div>

        <button className="btn btn-primary" disabled={guardando}>
          {guardando ? 'Guardando...' : editandoRonda ? 'Guardar cambios' : 'Crear ronda'}
        </button>
      </form>

      <section className="panel">
        <div className="panel-title">
          <div>
            <div className="eyebrow">CONFIGURACIÓN</div>
            <h2>{rondas.length} rondas</h2>
          </div>
        </div>

        <div className="round-list">
          {rondas.map((ronda) => (
            <article
              className={`round-card ${rondaSeleccionada?.id === ronda.id ? 'selected' : ''}`}
              key={ronda.id}
            >
              <div>
                <div className="round-card-title">
                  <strong>{ronda.nombre}</strong>
                  <span className={`pill ${ronda.activa ? 'pill-ok' : ''}`}>
                    {ronda.activa ? 'Activa' : 'Inactiva'}
                  </span>
                </div>
                <span>{ronda.cliente} · {ronda.servicio}</span>
                <small>
                  {ronda.puntos_activos} puntos activos · {ronda.orden_obligatorio ? 'orden obligatorio' : 'orden libre'}
                </small>
              </div>

              <div className="round-card-actions">
                <button className="btn btn-light" onClick={() => seleccionarRonda(ronda)}>
                  Puntos QR
                </button>
                <button className="btn btn-light" onClick={() => editarRonda(ronda)}>
                  Editar
                </button>
              </div>
            </article>
          ))}

          {rondas.length === 0 && <p className="muted">Todavía no hay rondas configuradas.</p>}
        </div>
      </section>

      {rondaSeleccionada && (
        <>
          <form className="panel" onSubmit={guardarPunto}>
            <div className="panel-title">
              <div>
                <div className="eyebrow">PUNTOS DE CONTROL</div>
                <h2>{rondaSeleccionada.nombre}</h2>
                <p>{rondaSeleccionada.cliente} · {rondaSeleccionada.servicio}</p>
              </div>
              <button type="button" className="btn btn-light" onClick={nuevoPunto}>
                + Nuevo punto
              </button>
            </div>

            <div className="form-grid">
              <label>
                Nombre del punto
                <input
                  value={formPunto.nombre}
                  onChange={(e) => setFormPunto({ ...formPunto, nombre: e.target.value })}
                  placeholder="Ej. Acceso principal"
                  required
                />
              </label>

              <label>
                Orden
                <input
                  type="number"
                  min="1"
                  value={formPunto.orden}
                  onChange={(e) => setFormPunto({ ...formPunto, orden: e.target.value })}
                  required
                />
              </label>

              <label>
                Latitud (opcional)
                <input
                  value={formPunto.latitud}
                  onChange={(e) => setFormPunto({ ...formPunto, latitud: e.target.value })}
                  placeholder="-34.90..."
                />
              </label>

              <label>
                Longitud (opcional)
                <input
                  value={formPunto.longitud}
                  onChange={(e) => setFormPunto({ ...formPunto, longitud: e.target.value })}
                  placeholder="-56.19..."
                />
              </label>

              <label>
                Radio GPS
                <input
                  type="number"
                  min="10"
                  max="1000"
                  value={formPunto.radio_metros}
                  onChange={(e) => setFormPunto({ ...formPunto, radio_metros: e.target.value })}
                  required
                />
              </label>
            </div>

            <button type="button" className="btn btn-light" onClick={usarGpsServicio}>
              Usar GPS del servicio
            </button>

            <label className="round-point-description">
              Indicación del punto
              <textarea
                value={formPunto.descripcion}
                onChange={(e) => setFormPunto({ ...formPunto, descripcion: e.target.value })}
                placeholder="Ej. Verificar portón, candado e iluminación."
              />
            </label>

            <label className="check-row">
              <input
                type="checkbox"
                checked={formPunto.activo}
                onChange={(e) => setFormPunto({ ...formPunto, activo: e.target.checked })}
              />
              <span>
                <strong>Punto activo</strong>
                <small>Será obligatorio dentro de la ronda.</small>
              </span>
            </label>

            <button className="btn btn-primary" disabled={guardando}>
              {guardando ? 'Guardando...' : editandoPunto ? 'Guardar punto' : 'Crear punto QR'}
            </button>
          </form>

          <section className="panel">
            <div className="panel-title">
              <div>
                <div className="eyebrow">QR PARA INSTALAR</div>
                <h2>{puntos.length} puntos</h2>
              </div>
              <span className="muted">Imprimí cada QR y colocalo físicamente en el punto correspondiente.</span>
            </div>

            <div className="qr-grid">
              {puntos.map((punto) => (
                <article className="qr-card" key={punto.id}>
                  <div className="qr-order">{punto.orden}</div>
                  {qrUrls[punto.id] && (
                    <img src={qrUrls[punto.id]} alt={`QR ${punto.nombre}`} />
                  )}
                  <strong>{punto.nombre}</strong>
                  <span>{punto.descripcion || 'Sin indicación adicional'}</span>
                  <small>
                    {punto.latitud && punto.longitud
                      ? `GPS activo · radio ${punto.radio_metros} m`
                      : 'QR sin validación GPS'}
                  </small>

                  <div className="qr-card-actions">
                    <button className="btn btn-light" onClick={() => editarPunto(punto)}>
                      Editar
                    </button>
                    <button className="btn btn-outline" onClick={() => imprimirQr(punto)}>
                      Imprimir QR
                    </button>
                  </div>
                </article>
              ))}

              {puntos.length === 0 && (
                <p className="muted">Creá el primer punto para generar su código QR.</p>
              )}
            </div>
          </section>
        </>
      )}

      <section className="panel">
        <div className="panel-title">
          <div>
            <div className="eyebrow">SEGUIMIENTO</div>
            <h2>Rondas de los últimos 7 días</h2>
          </div>
        </div>

        <div className="round-execution-list">
          {ejecuciones.map((e) => (
            <article className="round-execution-card" key={e.id}>
              <div>
                <strong>{e.ronda}</strong>
                <span>{e.cliente} · {e.servicio}</span>
                <small>{e.guardia} · {new Date(e.started_at).toLocaleString('es-UY')}</small>
              </div>

              <div className="round-progress">
                <strong>{e.puntos_realizados}/{e.total_puntos}</strong>
                <span>puntos</span>
              </div>

              <div>
                <span className={`pill round-status-${e.estado}`}>
                  {e.estado === 'completada' ? 'Completada' : e.estado === 'en_curso' ? 'En curso' : 'Cancelada'}
                </span>
                <small>{duracion(e.duracion_segundos)}</small>
              </div>

              <button className="btn btn-light" onClick={() => verDetalle(e)}>
                Ver detalle
              </button>
            </article>
          ))}

          {ejecuciones.length === 0 && (
            <p className="muted">Todavía no hay rondas ejecutadas en este período.</p>
          )}
        </div>
      </section>

      {detalle && (
        <section className="panel round-detail-panel">
          <div className="panel-title">
            <div>
              <div className="eyebrow">DETALLE DE RONDA</div>
              <h2>{detalle.ronda}</h2>
              <p>{detalle.guardia} · {detalle.servicio}</p>
            </div>
            <button className="btn btn-light" onClick={() => setDetalle(null)}>
              Cerrar
            </button>
          </div>

          <div className="round-detail-points">
            {detalle.puntos.map((punto) => (
              <article key={punto.id}>
                <span className={`round-point-state ${punto.leido_at ? 'done' : ''}`}>
                  {punto.leido_at ? '✓' : punto.orden}
                </span>
                <div>
                  <strong>{punto.orden}. {punto.nombre}</strong>
                  <small>
                    {punto.leido_at
                      ? new Date(punto.leido_at).toLocaleString('es-UY')
                      : 'No registrado'}
                  </small>
                </div>
                {punto.distancia_punto_metros != null && (
                  <span className="pill pill-ok">
                    {Math.round(Number(punto.distancia_punto_metros))} m
                  </span>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
    </AppShell>
  );
}
