import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import { useAuth } from './context/AuthContext';
import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import Servicios from './pages/Servicios';
import Guardia from './pages/Guardia';
import Personal from './pages/Personal';
import Clientes from './pages/Clientes';
import Turnos from './pages/Turnos';
import Asignaciones from './pages/Asignaciones';
import Incidencias from './pages/Incidencias';
import GuardiaNovedades from './pages/GuardiaNovedades';
import Rondas from './pages/Rondas';
import GuardiaRondas from './pages/GuardiaRondas';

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
        path="/admin/rondas"
        element={
          <ProtectedRoute roles={['admin', 'supervisor']}>
            <Rondas />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/turnos"
        element={
          <ProtectedRoute roles={['admin', 'supervisor']}>
            <Turnos />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/asignaciones"
        element={
          <ProtectedRoute roles={['admin', 'supervisor']}>
            <Asignaciones />
          </ProtectedRoute>
        }
      />



      <Route
        path="/admin/incidencias"
        element={
          <ProtectedRoute roles={['admin', 'supervisor']}>
            <Incidencias />
          </ProtectedRoute>
        }
      />

      <Route
        path="/guardia/rondas"
        element={
          <ProtectedRoute roles={['guardia']}>
            <GuardiaRondas />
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


      <Route
        path="/guardia/novedades"
        element={
          <ProtectedRoute roles={['guardia']}>
            <GuardiaNovedades />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
