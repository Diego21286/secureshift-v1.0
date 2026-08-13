const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4400/api';


function mensajeErrorApi(data) {
  if (Array.isArray(data?.detalles) && data.detalles.length > 0) {
    const detalle = data.detalles[0];
    const campo = Array.isArray(detalle.path) && detalle.path.length
      ? detalle.path.join('.')
      : 'datos';
    return `${data.error || 'Datos inválidos'}: ${campo} — ${detalle.message}`;
  }

  return data?.error || 'Error de comunicación';
}

async function request(path, options = {}) {
  const token = localStorage.getItem('secureshift_token');

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && path !== '/auth/login') {
      localStorage.removeItem('secureshift_token');
      localStorage.removeItem('secureshift_usuario');

      if (window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    }

    throw new Error(mensajeErrorApi(data));
  }

  return data;
}


async function requestForm(path, formData, options = {}) {
  const token = localStorage.getItem('secureshift_token');

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    method: options.method || 'POST',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    },
    body: formData
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem('secureshift_token');
      localStorage.removeItem('secureshift_usuario');

      if (window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    }

    throw new Error(mensajeErrorApi(data));
  }

  return data;
}

function archivoUrl(path) {
  if (!path) return null;
  const base = API_URL.replace(/\/api\/?$/, '');
  return `${base}${path}`;
}

export const api = {
  login: (email, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    }),

  me: () => request('/auth/me'),

  resumen: () => request('/dashboard/resumen'),

  servicios: () => request('/servicios'),

  crearServicio: (payload) =>
    request('/servicios', { method: 'POST', body: JSON.stringify(payload) }),

  actualizarServicio: (id, payload) =>
    request(`/servicios/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  asignacionActual: () => request('/guardia/asignacion-actual'),

  misAsignaciones: () => request('/guardia/mis-asignaciones'),

  crearMarcaje: (payload) =>
    request('/marcajes', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  misMarcajes: () => request('/marcajes/mios'),

  personal: () => request('/personal'),

  crearEmpleado: (payload) =>
    request('/personal', { method: 'POST', body: JSON.stringify(payload) }),

  actualizarEmpleado: (id, payload) =>
    request(`/personal/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  clientes: () => request('/clientes'),

  crearCliente: (payload) =>
    request('/clientes', { method: 'POST', body: JSON.stringify(payload) }),

  actualizarCliente: (id, payload) =>
    request(`/clientes/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  turnos: () => request('/turnos'),

  crearTurno: (payload) =>
    request('/turnos', { method: 'POST', body: JSON.stringify(payload) }),

  actualizarTurno: (id, payload) =>
    request(`/turnos/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  asignaciones: (desde, hasta) => {
    const params = new URLSearchParams();
    if (desde) params.set('desde', desde);
    if (hasta) params.set('hasta', hasta);
    return request(`/asignaciones?${params.toString()}`);
  },

  crearAsignacion: (payload) =>
    request('/asignaciones', { method: 'POST', body: JSON.stringify(payload) }),

  actualizarAsignacion: (id, payload) =>
    request(`/asignaciones/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  crearIncidencia: (formData) =>
    requestForm('/incidencias', formData),

  misIncidencias: () => request('/incidencias/mias'),

  incidencias: (filtros = {}) => {
    const params = new URLSearchParams();
    if (filtros.estado) params.set('estado', filtros.estado);
    if (filtros.tipo) params.set('tipo', filtros.tipo);
    const query = params.toString();
    return request(`/incidencias${query ? `?${query}` : ''}`);
  },

  resumenIncidencias: () => request('/incidencias/resumen'),

  actualizarIncidencia: (id, payload) =>
    request(`/incidencias/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),

  archivoUrl
};
