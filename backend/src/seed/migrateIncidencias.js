require('dotenv').config();
const pool = require('../config/db');

async function migrate() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS incidencias (
        id BIGSERIAL PRIMARY KEY,
        asignacion_id BIGINT NOT NULL REFERENCES asignaciones(id) ON DELETE CASCADE,
        usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
        servicio_id BIGINT NOT NULL REFERENCES servicios(id) ON DELETE RESTRICT,
        tipo VARCHAR(20) NOT NULL
          CHECK (tipo IN ('novedad', 'incidente', 'emergencia')),
        descripcion TEXT NOT NULL,
        latitud NUMERIC(10,7),
        longitud NUMERIC(10,7),
        precision_metros NUMERIC(10,2),
        foto_path TEXT,
        estado VARCHAR(20) NOT NULL DEFAULT 'pendiente'
          CHECK (estado IN ('pendiente', 'en_revision', 'resuelto')),
        comentario_revision TEXT,
        revisado_por BIGINT REFERENCES usuarios(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_incidencias_estado_created
      ON incidencias(estado, created_at DESC)
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_incidencias_usuario_created
      ON incidencias(usuario_id, created_at DESC)
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_incidencias_servicio_created
      ON incidencias(servicio_id, created_at DESC)
    `);

    console.log('Migración de Incidencias aplicada correctamente.');
  } catch (error) {
    console.error('Error aplicando migración de Incidencias:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

migrate();
