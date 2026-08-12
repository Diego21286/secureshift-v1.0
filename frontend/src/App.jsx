import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import { useAuth } from './context/AuthContext';
import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import Servicios from './pages/Servicios';
import Guardia from './pages/Guardia';
import Personal from './pages/Personal';
import Clientes from './pages/Clientes';

function HomeRedirect() {
  const { usuario } = useAuth();

  if (!usuario) return <Navigate to="/login" replace />;
  return <Navigate to={usuario.rol === 'guardia' ? '/guardia' : '/admin'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<Login />} />

      <Route
        path="/admin"
        element={
          <ProtectedRoute roles={['admin', 'supervisor']}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/personal"
        element={
          <ProtectedRoute roles={['admin', 'supervisor']}>
            <Personal />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/clientes"
        element={
          <ProtectedRoute roles={['admin', 'supervisor']}>
            <Clientes />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/servicios"
        element={
          <ProtectedRoute roles={['admin', 'supervisor']}>
            <Servicios />
          </ProtectedRoute>
        }
      />

      <Route
        path="/guardia"
        element={
          <ProtectedRoute roles={['guardia']}>
            <Guardia />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
