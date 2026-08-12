const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4400/api';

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
    throw new Error(data.error || 'Error de comunicación');
  }

  return data;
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
    request(`/clientes/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
};
