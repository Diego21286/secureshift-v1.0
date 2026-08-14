CREATE TABLE IF NOT EXISTS usuarios (
  id BIGSERIAL PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  email VARCHAR(180) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  rol VARCHAR(20) NOT NULL CHECK (rol IN ('admin', 'supervisor', 'guardia')),
  telefono VARCHAR(40),
  documento VARCHAR(30),
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS clientes (
  id BIGSERIAL PRIMARY KEY,
  nombre VARCHAR(160) NOT NULL,
  rut VARCHAR(40),
  telefono VARCHAR(50),
  email VARCHAR(180),
  direccion TEXT,
  contacto VARCHAR(120),
  observaciones TEXT,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS servicios (
  id BIGSERIAL PRIMARY KEY,
  cliente_id BIGINT NOT NULL REFERENCES clientes(id) ON DELETE RESTRICT,
  nombre VARCHAR(160) NOT NULL,
  direccion TEXT NOT NULL,
  latitud NUMERIC(10,7),
  longitud NUMERIC(10,7),
  radio_metros INTEGER NOT NULL DEFAULT 150 CHECK (radio_metros BETWEEN 20 AND 5000),
  consignas TEXT,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS turnos (
  id BIGSERIAL PRIMARY KEY,
  servicio_id BIGINT NOT NULL REFERENCES servicios(id) ON DELETE CASCADE,
  nombre VARCHAR(100) NOT NULL,
  hora_inicio TIME NOT NULL,
  hora_fin TIME NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS asignaciones (
  id BIGSERIAL PRIMARY KEY,
  usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  servicio_id BIGINT NOT NULL REFERENCES servicios(id) ON DELETE CASCADE,
  turno_id BIGINT NOT NULL REFERENCES turnos(id) ON DELETE CASCADE,
  fecha DATE NOT NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'asignado'
    CHECK (estado IN ('asignado', 'en_servicio', 'finalizado', 'ausente', 'cancelado')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (usuario_id, turno_id, fecha)
);

CREATE TABLE IF NOT EXISTS marcajes (
  id BIGSERIAL PRIMARY KEY,
  asignacion_id BIGINT NOT NULL REFERENCES asignaciones(id) ON DELETE CASCADE,
  usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('entrada', 'salida')),
  latitud NUMERIC(10,7) NOT NULL,
  longitud NUMERIC(10,7) NOT NULL,
  precision_metros NUMERIC(10,2),
  distancia_servicio_metros NUMERIC(12,2),
  dentro_radio BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_asignaciones_fecha ON asignaciones(fecha);
CREATE INDEX IF NOT EXISTS idx_asignaciones_usuario_fecha ON asignaciones(usuario_id, fecha);
CREATE INDEX IF NOT EXISTS idx_marcajes_usuario_created ON marcajes(usuario_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_marcajes_asignacion ON marcajes(asignacion_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_documento_unique ON usuarios(documento) WHERE documento IS NOT NULL AND documento <> '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_clientes_rut_unique ON clientes(rut) WHERE rut IS NOT NULL AND rut <> '';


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
);

CREATE INDEX IF NOT EXISTS idx_incidencias_estado_created
  ON incidencias(estado, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_incidencias_usuario_created
  ON incidencias(usuario_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_incidencias_servicio_created
  ON incidencias(servicio_id, created_at DESC);


CREATE TABLE IF NOT EXISTS rondas (
  id BIGSERIAL PRIMARY KEY,
  servicio_id BIGINT NOT NULL REFERENCES servicios(id) ON DELETE CASCADE,
  nombre VARCHAR(160) NOT NULL,
  descripcion TEXT,
  orden_obligatorio BOOLEAN NOT NULL DEFAULT TRUE,
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
);

CREATE TABLE IF NOT EXISTS ronda_ejecuciones (
  id BIGSERIAL PRIMARY KEY,
  ronda_id BIGINT NOT NULL REFERENCES rondas(id) ON DELETE RESTRICT,
  asignacion_id BIGINT NOT NULL REFERENCES asignaciones(id) ON DELETE CASCADE,
  usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  estado VARCHAR(20) NOT NULL DEFAULT 'en_curso'
    CHECK (estado IN ('en_curso', 'completada', 'cancelada')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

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
);

CREATE INDEX IF NOT EXISTS idx_rondas_servicio_activa
  ON rondas(servicio_id, activa);

CREATE INDEX IF NOT EXISTS idx_ronda_puntos_ronda_orden
  ON ronda_puntos(ronda_id, orden);

CREATE INDEX IF NOT EXISTS idx_ronda_ejecuciones_usuario_estado
  ON ronda_ejecuciones(usuario_id, estado, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_ronda_ejecuciones_asignacion
  ON ronda_ejecuciones(asignacion_id, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_ronda_lecturas_ejecucion
  ON ronda_lecturas(ejecucion_id, created_at);
