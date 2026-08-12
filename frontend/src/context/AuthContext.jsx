import { createContext, useContext, useMemo, useState } from 'react';
import { api } from '../api/cliente';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => {
    const raw = localStorage.getItem('secureshift_usuario');
    return raw ? JSON.parse(raw) : null;
  });

  async function login(email, password) {
    const data = await api.login(email, password);
    localStorage.setItem('secureshift_token', data.token);
    localStorage.setItem('secureshift_usuario', JSON.stringify(data.usuario));
    setUsuario(data.usuario);
    return data.usuario;
  }

  function logout() {
    localStorage.removeItem('secureshift_token');
    localStorage.removeItem('secureshift_usuario');
    setUsuario(null);
  }

  const value = useMemo(
    () => ({ usuario, login, logout, autenticado: Boolean(usuario) }),
    [usuario]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
