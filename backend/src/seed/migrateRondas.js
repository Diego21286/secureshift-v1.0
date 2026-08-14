require('dotenv').config();
const pool = require('../config/db');

async function migrate() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS rondas (
        id BIGSERIAL PRIMARY KEY,
        servicio_id BIGINT NOT NULL REFERENCES servicios(id) ON DELETE CASCADE,
        nombre VARCHAR(160) NOT NULL,
        descripcion TEXT,
        orden_obligatorio BOOLEAN NOT NULL DEFAULT TRUE,
        activa BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS ronda_puntos (
        id BIGSERIAL PRIMARY KEY,
        ronda_id BIGINT NOT NULL REFERENCES rondas(id) ON DELETE CASCADE,
        nombre VARCHAR(160) NOT NULL,
        descripcion TEXT,
        orden INTEGER NOT NULL CHECK (orden > 0),
        codigo_qr VARCHAR(120) UNIQUE NOT NULL,
        latitud NUMERIC(10,7),
        longitud NUMERIC(10,7),
        radio_metros INTEGER NOT NULL DEFAULT 80 CHECK (radio_metros BETWEEN 10 AND 1000),
        activo BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (ronda_id, orden)
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS ronda_ejecuciones (
        id BIGSERIAL PRIMARY KEY,
        ronda_id BIGINT NOT NULL REFERENCES rondas(id) ON DELETE RESTRICT,
        asignacion_id BIGINT NOT NULL REFERENCES asignaciones(id) ON DELETE CASCADE,
        usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
        estado VARCHAR(20) NOT NULL DEFAULT 'en_curso'
          CHECK (estado IN ('en_curso', 'completada', 'cancelada')),
        started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        completed_at TIMESTAMPTZ
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS ronda_lecturas (
        id BIGSERIAL PRIMARY KEY,
        ejecucion_id BIGINT NOT NULL REFERENCES ronda_ejecuciones(id) ON DELETE CASCADE,
        punto_id BIGINT NOT NULL REFERENCES ronda_puntos(id) ON DELETE RESTRICT,
        usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
        latitud NUMERIC(10,7),
        longitud NUMERIC(10,7),
        precision_metros NUMERIC(10,2),
        distancia_punto_metros NUMERIC(12,2),
        dentro_radio BOOLEAN,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (ejecucion_id, punto_id)
      )
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_rondas_servicio_activa
      ON rondas(servicio_id, activa)
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_ronda_puntos_ronda_orden
      ON ronda_puntos(ronda_id, orden)
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_ronda_ejecuciones_usuario_estado
      ON ronda_ejecuciones(usuario_id, estado, started_at DESC)
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_ronda_ejecuciones_asignacion
      ON ronda_ejecuciones(asignacion_id, started_at DESC)
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_ronda_lecturas_ejecucion
      ON ronda_lecturas(ejecucion_id, created_at)
    `);

    console.log('Migración de Rondas aplicada correctamente.');
  } catch (error) {
    console.error('Error aplicando migración de Rondas:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

migrate();
