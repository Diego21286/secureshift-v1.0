require('dotenv').config();

const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { ZodError } = require('zod');

const pool = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const serviciosRoutes = require('./routes/serviciosRoutes');
const guardiaRoutes = require('./routes/guardiaRoutes');
const marcajesRoutes = require('./routes/marcajesRoutes');
const personalRoutes = require('./routes/personalRoutes');
const clientesRoutes = require('./routes/clientesRoutes');
const turnosRoutes = require('./routes/turnosRoutes');
const asignacionesRoutes = require('./routes/asignacionesRoutes');
const incidenciasRoutes = require('./routes/incidenciasRoutes');
const rondasRoutes = require('./routes/rondasRoutes');

const app = express();
const PORT = Number(process.env.PORT || 4400);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);
app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5190'
  })
);
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use(
  '/api',
  rateLimit({
    windowMs: 60 * 1000,
    max: 180,
    standardHeaders: true,
    legacyHeaders: false
  })
);

app.get('/api/health', async (_req, res, next) => {
  try {
    await pool.query('SELECT 1');
    res.json({
      ok: true,
      servicio: 'SecureShift API',
      database: 'PostgreSQL'
    });
  } catch (error) {
    next(error);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/servicios', serviciosRoutes);
app.use('/api/guardia', guardiaRoutes);
app.use('/api/marcajes', marcajesRoutes);
app.use('/api/personal', personalRoutes);
app.use('/api/clientes', clientesRoutes);
app.use('/api/turnos', turnosRoutes);
app.use('/api/asignaciones', asignacionesRoutes);
app.use('/api/incidencias', incidenciasRoutes);
app.use('/api/rondas', rondasRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

app.use((error, _req, res, _next) => {
  console.error(error);

  if (error instanceof ZodError) {
    return res.status(400).json({
      error: 'Datos inválidos',
      detalles: error.issues
    });
  }

  if (error?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      error: 'La foto supera el máximo permitido de 5 MB'
    });
  }

  if (error?.message === 'La evidencia debe ser JPG, PNG o WEBP') {
    return res.status(400).json({ error: error.message });
  }

  return res.status(500).json({
    error: 'Ocurrió un error en el servidor'
  });
});

app.listen(PORT, () => {
  console.log(`SecureShift API corriendo en http://localhost:${PORT}`);
});
