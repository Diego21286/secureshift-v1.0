const crypto = require('crypto');
const { z } = require('zod');
const pool = require('../config/db');
const { distanciaMetros } = require('../utils/geo');

const rondaSchema = z.object({
  servicio_id: z.coerce.number().int().positive(),
  nombre: z.string().trim().min(2).max(160),
  descripcion: z.string().trim().max(3000).optional().or(z.literal('')),
  orden_obligatorio: z.boolean().default(true),
  activa: z.boolean().default(true)
});

const puntoSchema = z.object({
  ronda_id: z.coerce.number().int().positive(),
  nombre: z.string().trim().min(2).max(160),
  descripcion: z.string().trim().max(2000).optional().or(z.literal('')),
  orden: z.coerce.number().int().positive(),
  latitud: z.union([z.coerce.number().min(-90).max(90), z.literal(''), z.null()]).optional(),
  longitud: z.union([z.coerce.number().min(-180).max(180), z.literal(''), z.null()]).optional(),
  radio_metros: z.coerce.number().int().min(10).max(1000),
  activo: z.boolean().default(true)
});

const escaneoSchema = z.object({
  ejecucionId: z.coerce.number().int().positive(),
  codigo: z.string().trim().min(4).max(300),
  latitud: z.coerce.number().min(-90).max(90).optional(),
  longitud: z.coerce.number().min(-180).max(180).optional(),
  precisionMetros: z.coerce.number().min(0).optional()
});

function nullableNumero(valor) {
  if (valor === '' || valor === null || valor === undefined) return null;
  return Number(valor);
}

function payloadQR(codigo) {
  return `SECURESHIFT:PUNTO:${codigo}`;
}

function extraerCodigo(valor) {
  const texto = String(valor || '').trim();
  const prefijo = 'SECURESHIFT:PUNTO:';
  return texto.startsWith(prefijo) ? texto.slice(prefijo.length) : texto;
}

async function asignacionOperativa(usuarioId) {
  const result = await pool.query(
    `
    SELECT
      a.id,
      a.servicio_id,
      a.fecha::text AS fecha,
      a.estado,
      s.nombre AS servicio,
      c.nombre AS cliente,
      t.nombre AS turno,
      LEFT(t.hora_inicio::text, 5) AS hora_inicio,
      LEFT(t.hora_fin::text, 5) AS hora_fin
    FROM asignaciones a
    JOIN servicios s ON s.id = a.servicio_id
    JOIN clientes c ON c.id = s.cliente_id
    JOIN turnos t ON t.id = a.turno_id
    WHERE a.usuario_id = $1
      AND a.estado NOT IN ('cancelado', 'ausente', 'finalizado')
      AND (
        a.fecha = CURRENT_DATE
        OR (
          a.fecha = CURRENT_DATE - 1
          AND t.hora_fin <= t.hora_inicio
          AND CURRENT_TIME < t.hora_fin
        )
      )
    ORDER BY
      CASE WHEN a.fecha = CURRENT_DATE - 1 THEN 0 ELSE 1 END,
      t.hora_inicio
    LIMIT 1
    `,
    [usuarioId]
  );

  return result.rows[0] || null;
}

async function listar(req, res, next) {
  try {
    const result = await pool.query(`
      SELECT
        r.id,
        r.servicio_id,
        r.nombre,
        r.descripcion,
        r.orden_obligatorio,
        r.activa,
        r.created_at,
        s.nombre AS servicio,
        s.direccion,
        s.latitud AS servicio_latitud,
        s.longitud AS servicio_longitud,
        c.nombre AS cliente,
        COUNT(p.id)::int AS puntos,
        COUNT(p.id) FILTER (WHERE p.activo)::int AS puntos_activos
      FROM rondas r
      JOIN servicios s ON s.id = r.servicio_id
      JOIN clientes c ON c.id = s.cliente_id
      LEFT JOIN ronda_puntos p ON p.ronda_id = r.id
      GROUP BY r.id, s.id, c.id
      ORDER BY r.activa DESC, c.nombre, s.nombre, r.nombre
    `);

    return res.json(result.rows);
  } catch (error) {
    next(error);
  }
}

async function crearRonda(req, res, next) {
  try {
    const datos = rondaSchema.parse(req.body);

    const servicio = await pool.query(
      `SELECT id, activo FROM servicios WHERE id = $1`,
      [datos.servicio_id]
    );

    if (!servicio.rows[0]) {
      return res.status(404).json({ error: 'Servicio no encontrado' });
    }

    if (datos.activa && !servicio.rows[0].activo) {
      return res.status(400).json({ error: 'No podés activar una ronda de un servicio inactivo' });
    }

    const result = await pool.query(
      `
      INSERT INTO rondas (
        servicio_id, nombre, descripcion, orden_obligatorio, activa
      )
      VALUES ($1,$2,$3,$4,$5)
      RETURNING *
      `,
      [
        datos.servicio_id,
        datos.nombre,
        datos.descripcion || null,
        datos.orden_obligatorio,
        datos.activa
      ]
    );

    return res.status(201).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
}

async function actualizarRonda(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Ronda inválida' });
    }

    const datos = rondaSchema.parse(req.body);

    if (!datos.activa) {
      const abierta = await pool.query(
        `
        SELECT 1
        FROM ronda_ejecuciones
        WHERE ronda_id = $1
          AND estado = 'en_curso'
        LIMIT 1
        `,
        [id]
      );

      if (abierta.rows[0]) {
        return res.status(400).json({
          error: 'No podés desactivar una ronda que está siendo ejecutada'
        });
      }
    }

    const result = await pool.query(
      `
      UPDATE rondas
      SET
        servicio_id = $1,
        nombre = $2,
        descripcion = $3,
        orden_obligatorio = $4,
        activa = $5
      WHERE id = $6
      RETURNING *
      `,
      [
        datos.servicio_id,
        datos.nombre,
        datos.descripcion || null,
        datos.orden_obligatorio,
        datos.activa,
        id
      ]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Ronda no encontrada' });
    }

    return res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
}

async function listarPuntos(req, res, next) {
  try {
    const rondaId = Number(req.params.rondaId);
    if (!Number.isInteger(rondaId) || rondaId <= 0) {
      return res.status(400).json({ error: 'Ronda inválida' });
    }

    const result = await pool.query(
      `
      SELECT
        p.id,
        p.ronda_id,
        p.nombre,
        p.descripcion,
        p.orden,
        p.codigo_qr,
        p.latitud,
        p.longitud,
        p.radio_metros,
        p.activo,
        r.nombre AS ronda,
        r.servicio_id,
        s.nombre AS servicio,
        c.nombre AS cliente
      FROM ronda_puntos p
      JOIN rondas r ON r.id = p.ronda_id
      JOIN servicios s ON s.id = r.servicio_id
      JOIN clientes c ON c.id = s.cliente_id
      WHERE p.ronda_id = $1
      ORDER BY p.orden
      `,
      [rondaId]
    );

    return res.json(
      result.rows.map((p) => ({
        ...p,
        qr_payload: payloadQR(p.codigo_qr)
      }))
    );
  } catch (error) {
    next(error);
  }
}

async function crearPunto(req, res, next) {
  try {
    const datos = puntoSchema.parse(req.body);

    const ronda = await pool.query(
      `
      SELECT r.id, r.activa, s.activo AS servicio_activo
      FROM rondas r
      JOIN servicios s ON s.id = r.servicio_id
      WHERE r.id = $1
      `,
      [datos.ronda_id]
    );

    if (!ronda.rows[0]) {
      return res.status(404).json({ error: 'Ronda no encontrada' });
    }

    const codigo = crypto.randomUUID();

    const result = await pool.query(
      `
      INSERT INTO ronda_puntos (
        ronda_id,
        nombre,
        descripcion,
        orden,
        codigo_qr,
        latitud,
        longitud,
        radio_metros,
        activo
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      RETURNING *
      `,
      [
        datos.ronda_id,
        datos.nombre,
        datos.descripcion || null,
        datos.orden,
        codigo,
        nullableNumero(datos.latitud),
        nullableNumero(datos.longitud),
        datos.radio_metros,
        datos.activo
      ]
    );

    return res.status(201).json({
      ...result.rows[0],
      qr_payload: payloadQR(codigo)
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        error: 'Ya existe un punto con ese número de orden en la ronda'
      });
    }
    next(error);
  }
}

async function actualizarPunto(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Punto inválido' });
    }

    const datos = puntoSchema.parse(req.body);

    const result = await pool.query(
      `
      UPDATE ronda_puntos
      SET
        ronda_id = $1,
        nombre = $2,
        descripcion = $3,
        orden = $4,
        latitud = $5,
        longitud = $6,
        radio_metros = $7,
        activo = $8
      WHERE id = $9
      RETURNING *
      `,
      [
        datos.ronda_id,
        datos.nombre,
        datos.descripcion || null,
        datos.orden,
        nullableNumero(datos.latitud),
        nullableNumero(datos.longitud),
        datos.radio_metros,
        datos.activo,
        id
      ]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Punto no encontrado' });
    }

    return res.json({
      ...result.rows[0],
      qr_payload: payloadQR(result.rows[0].codigo_qr)
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        error: 'Ya existe un punto con ese número de orden en la ronda'
      });
    }
    next(error);
  }
}

async function disponiblesGuardia(req, res, next) {
  try {
    const asignacion = await asignacionOperativa(req.user.id);

    if (!asignacion) {
      return res.json({
        asignacion: null,
        rondas: [],
        ejecucion: null
      });
    }

    const [rondas, ejecucion] = await Promise.all([
      pool.query(
        `
        SELECT
          r.id,
          r.nombre,
          r.descripcion,
          r.orden_obligatorio,
          r.servicio_id,
          COUNT(p.id) FILTER (WHERE p.activo)::int AS puntos
        FROM rondas r
        LEFT JOIN ronda_puntos p ON p.ronda_id = r.id
        WHERE r.servicio_id = $1
          AND r.activa = TRUE
        GROUP BY r.id
        HAVING COUNT(p.id) FILTER (WHERE p.activo) > 0
        ORDER BY r.nombre
        `,
        [asignacion.servicio_id]
      ),

      pool.query(
        `
        SELECT
          e.id,
          e.ronda_id,
          e.asignacion_id,
          e.estado,
          e.started_at,
          r.nombre AS ronda,
          r.orden_obligatorio,
          COUNT(p.id) FILTER (WHERE p.activo)::int AS total_puntos,
          COUNT(l.id)::int AS puntos_realizados
        FROM ronda_ejecuciones e
        JOIN rondas r ON r.id = e.ronda_id
        LEFT JOIN ronda_puntos p ON p.ronda_id = r.id
        LEFT JOIN ronda_lecturas l
          ON l.ejecucion_id = e.id
          AND l.punto_id = p.id
        WHERE e.usuario_id = $1
          AND e.asignacion_id = $2
          AND e.estado = 'en_curso'
        GROUP BY e.id, r.id
        ORDER BY e.started_at DESC
        LIMIT 1
        `,
        [req.user.id, asignacion.id]
      )
    ]);

    return res.json({
      asignacion,
      rondas: rondas.rows,
      ejecucion: ejecucion.rows[0] || null
    });
  } catch (error) {
    next(error);
  }
}

async function detalleEjecucion(ejecucionId, usuarioId) {
  const cabecera = await pool.query(
    `
    SELECT
      e.id,
      e.ronda_id,
      e.asignacion_id,
      e.usuario_id,
      e.estado,
      e.started_at,
      e.completed_at,
      r.nombre AS ronda,
      r.descripcion,
      r.orden_obligatorio,
      s.nombre AS servicio,
      c.nombre AS cliente
    FROM ronda_ejecuciones e
    JOIN rondas r ON r.id = e.ronda_id
    JOIN servicios s ON s.id = r.servicio_id
    JOIN clientes c ON c.id = s.cliente_id
    WHERE e.id = $1
      AND e.usuario_id = $2
    `,
    [ejecucionId, usuarioId]
  );

  if (!cabecera.rows[0]) return null;

  const puntos = await pool.query(
    `
    SELECT
      p.id,
      p.nombre,
      p.descripcion,
      p.orden,
      p.latitud,
      p.longitud,
      p.radio_metros,
      p.activo,
      l.id AS lectura_id,
      l.created_at AS leido_at,
      l.distancia_punto_metros,
      l.dentro_radio
    FROM ronda_puntos p
    LEFT JOIN ronda_lecturas l
      ON l.punto_id = p.id
      AND l.ejecucion_id = $1
    WHERE p.ronda_id = $2
      AND p.activo = TRUE
    ORDER BY p.orden
    `,
    [ejecucionId, cabecera.rows[0].ronda_id]
  );

  return {
    ...cabecera.rows[0],
    puntos: puntos.rows
  };
}

async function ejecucionActual(req, res, next) {
  try {
    const asignacion = await asignacionOperativa(req.user.id);

    if (!asignacion) {
      return res.json(null);
    }

    const result = await pool.query(
      `
      SELECT e.id
      FROM ronda_ejecuciones e
      JOIN rondas r ON r.id = e.ronda_id
      WHERE e.usuario_id = $1
        AND e.asignacion_id = $2
        AND e.estado = 'en_curso'
        AND r.servicio_id = $3
      ORDER BY e.started_at DESC
      LIMIT 1
      `,
      [
        req.user.id,
        asignacion.id,
        asignacion.servicio_id
      ]
    );

    if (!result.rows[0]) {
      return res.json(null);
    }

    return res.json(
      await detalleEjecucion(result.rows[0].id, req.user.id)
    );
  } catch (error) {
    next(error);
  }
}

async function iniciarRonda(req, res, next) {
  try {
    const rondaId = Number(req.params.rondaId);

    if (!Number.isInteger(rondaId) || rondaId <= 0) {
      return res.status(400).json({ error: 'Ronda inválida' });
    }

    const asignacion = await asignacionOperativa(req.user.id);

    if (!asignacion) {
      return res.status(400).json({
        error: 'Necesitás un servicio operativo para iniciar una ronda'
      });
    }

    await pool.query(
      `
      UPDATE ronda_ejecuciones
      SET estado = 'cancelada'
      WHERE usuario_id = $1
        AND estado = 'en_curso'
        AND asignacion_id <> $2
      `,
      [req.user.id, asignacion.id]
    );

    const abierta = await pool.query(
      `
      SELECT id
      FROM ronda_ejecuciones
      WHERE usuario_id = $1
        AND asignacion_id = $2
        AND estado = 'en_curso'
      LIMIT 1
      `,
      [req.user.id, asignacion.id]
    );

    if (abierta.rows[0]) {
      return res.status(409).json({
        error: 'Ya tenés una ronda en curso. Completala antes de iniciar otra.'
      });
    }

    const ronda = await pool.query(
      `
      SELECT
        r.id,
        r.servicio_id,
        r.activa,
        COUNT(p.id) FILTER (WHERE p.activo)::int AS puntos
      FROM rondas r
      LEFT JOIN ronda_puntos p ON p.ronda_id = r.id
      WHERE r.id = $1
      GROUP BY r.id
      `,
      [rondaId]
    );

    const item = ronda.rows[0];

    if (!item || !item.activa) {
      return res.status(404).json({
        error: 'Ronda activa no encontrada'
      });
    }

    if (Number(item.servicio_id) !== Number(asignacion.servicio_id)) {
      return res.status(403).json({
        error: 'La ronda no pertenece a tu servicio actual'
      });
    }

    if (Number(item.puntos) === 0) {
      return res.status(400).json({
        error: 'La ronda no tiene puntos de control activos'
      });
    }

    const result = await pool.query(
      `
      INSERT INTO ronda_ejecuciones (
        ronda_id,
        asignacion_id,
        usuario_id,
        estado
      )
      VALUES ($1,$2,$3,'en_curso')
      RETURNING id
      `,
      [
        rondaId,
        asignacion.id,
        req.user.id
      ]
    );

    return res.status(201).json(
      await detalleEjecucion(result.rows[0].id, req.user.id)
    );
  } catch (error) {
    next(error);
  }
}

async function escanearPunto(req, res, next) {
  const client = await pool.connect();

  try {
    const datos = escaneoSchema.parse(req.body);
    const codigo = extraerCodigo(datos.codigo);

    await client.query('BEGIN');

    const ejecucion = await client.query(
      `
      SELECT
        e.id,
        e.ronda_id,
        e.estado,
        r.orden_obligatorio
      FROM ronda_ejecuciones e
      JOIN rondas r ON r.id = e.ronda_id
      WHERE e.id = $1
        AND e.usuario_id = $2
      FOR UPDATE
      `,
      [datos.ejecucionId, req.user.id]
    );

    const ejec = ejecucion.rows[0];

    if (!ejec || ejec.estado !== 'en_curso') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'No existe una ronda activa para este escaneo' });
    }

    const punto = await client.query(
      `
      SELECT
        id,
        ronda_id,
        nombre,
        orden,
        latitud,
        longitud,
        radio_metros,
        activo
      FROM ronda_puntos
      WHERE codigo_qr = $1
      `,
      [codigo]
    );

    const p = punto.rows[0];

    if (!p || !p.activo || Number(p.ronda_id) !== Number(ejec.ronda_id)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'El QR no corresponde a un punto activo de esta ronda'
      });
    }

    const yaLeido = await client.query(
      `
      SELECT 1
      FROM ronda_lecturas
      WHERE ejecucion_id = $1
        AND punto_id = $2
      LIMIT 1
      `,
      [ejec.id, p.id]
    );

    if (yaLeido.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        error: 'Este punto ya fue registrado en la ronda actual'
      });
    }

    if (ejec.orden_obligatorio) {
      const siguiente = await client.query(
        `
        SELECT p.id, p.nombre, p.orden
        FROM ronda_puntos p
        LEFT JOIN ronda_lecturas l
          ON l.punto_id = p.id
          AND l.ejecucion_id = $1
        WHERE p.ronda_id = $2
          AND p.activo = TRUE
          AND l.id IS NULL
        ORDER BY p.orden
        LIMIT 1
        `,
        [ejec.id, ejec.ronda_id]
      );

      if (siguiente.rows[0] && Number(siguiente.rows[0].id) !== Number(p.id)) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          error: `Debés registrar primero el punto ${siguiente.rows[0].orden}: ${siguiente.rows[0].nombre}`
        });
      }
    }

    let distancia = null;
    let dentroRadio = null;

    const puntoTieneGps = p.latitud !== null && p.longitud !== null;

    if (puntoTieneGps) {
      if (datos.latitud === undefined || datos.longitud === undefined) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          error: 'Este punto exige ubicación GPS para validar el escaneo'
        });
      }

      distancia = distanciaMetros(
        Number(datos.latitud),
        Number(datos.longitud),
        Number(p.latitud),
        Number(p.longitud)
      );

      dentroRadio = distancia <= Number(p.radio_metros);

      if (!dentroRadio) {
        await client.query('ROLLBACK');
        return res.status(403).json({
          error: `Estás a ${Math.round(distancia)} m del punto. El radio permitido es ${p.radio_metros} m.`
        });
      }
    }

    await client.query(
      `
      INSERT INTO ronda_lecturas (
        ejecucion_id,
        punto_id,
        usuario_id,
        latitud,
        longitud,
        precision_metros,
        distancia_punto_metros,
        dentro_radio
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      `,
      [
        ejec.id,
        p.id,
        req.user.id,
        datos.latitud ?? null,
        datos.longitud ?? null,
        datos.precisionMetros ?? null,
        distancia,
        dentroRadio
      ]
    );

    const pendientes = await client.query(
      `
      SELECT COUNT(*)::int AS pendientes
      FROM ronda_puntos p
      LEFT JOIN ronda_lecturas l
        ON l.punto_id = p.id
        AND l.ejecucion_id = $1
      WHERE p.ronda_id = $2
        AND p.activo = TRUE
        AND l.id IS NULL
      `,
      [ejec.id, ejec.ronda_id]
    );

    const completada = Number(pendientes.rows[0].pendientes) === 0;

    if (completada) {
      await client.query(
        `
        UPDATE ronda_ejecuciones
        SET
          estado = 'completada',
          completed_at = NOW()
        WHERE id = $1
        `,
        [ejec.id]
      );
    }

    await client.query('COMMIT');

    const detalle = await detalleEjecucion(ejec.id, req.user.id);

    return res.status(201).json({
      mensaje: completada
        ? 'Punto registrado. Ronda completada.'
        : `Punto ${p.orden} registrado correctamente.`,
      punto: p.nombre,
      distanciaMetros: distancia === null ? null : Math.round(distancia),
      completada,
      ejecucion: detalle
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Ese punto ya fue registrado' });
    }
    next(error);
  } finally {
    client.release();
  }
}

async function ejecuciones(req, res, next) {
  try {
    const desde = String(req.query.desde || '').trim();
    const hasta = String(req.query.hasta || '').trim();

    const valores = [];
    const condiciones = [];

    if (desde) {
      valores.push(desde);
      condiciones.push(`e.started_at::date >= $${valores.length}::date`);
    }

    if (hasta) {
      valores.push(hasta);
      condiciones.push(`e.started_at::date <= $${valores.length}::date`);
    }

    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';

    const result = await pool.query(
      `
      SELECT
        e.id,
        e.estado,
        e.started_at,
        e.completed_at,
        e.usuario_id,
        u.nombre AS guardia,
        r.id AS ronda_id,
        r.nombre AS ronda,
        s.nombre AS servicio,
        c.nombre AS cliente,
        COUNT(p.id) FILTER (WHERE p.activo)::int AS total_puntos,
        COUNT(l.id)::int AS puntos_realizados,
        EXTRACT(
          EPOCH FROM (COALESCE(e.completed_at, NOW()) - e.started_at)
        )::int AS duracion_segundos
      FROM ronda_ejecuciones e
      JOIN usuarios u ON u.id = e.usuario_id
      JOIN rondas r ON r.id = e.ronda_id
      JOIN servicios s ON s.id = r.servicio_id
      JOIN clientes c ON c.id = s.cliente_id
      LEFT JOIN ronda_puntos p ON p.ronda_id = r.id
      LEFT JOIN ronda_lecturas l
        ON l.ejecucion_id = e.id
        AND l.punto_id = p.id
      ${where}
      GROUP BY e.id, u.id, r.id, s.id, c.id
      ORDER BY e.started_at DESC
      LIMIT 250
      `,
      valores
    );

    return res.json(result.rows);
  } catch (error) {
    next(error);
  }
}

async function detalleEjecucionAdmin(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Ejecución inválida' });
    }

    const result = await pool.query(
      `
      SELECT
        e.id,
        e.estado,
        e.started_at,
        e.completed_at,
        u.nombre AS guardia,
        r.nombre AS ronda,
        s.nombre AS servicio,
        c.nombre AS cliente,
        p.id AS punto_id,
        p.nombre AS punto,
        p.orden,
        l.created_at AS leido_at,
        l.latitud,
        l.longitud,
        l.distancia_punto_metros,
        l.dentro_radio
      FROM ronda_ejecuciones e
      JOIN usuarios u ON u.id = e.usuario_id
      JOIN rondas r ON r.id = e.ronda_id
      JOIN servicios s ON s.id = r.servicio_id
      JOIN clientes c ON c.id = s.cliente_id
      JOIN ronda_puntos p ON p.ronda_id = r.id AND p.activo = TRUE
      LEFT JOIN ronda_lecturas l
        ON l.ejecucion_id = e.id
        AND l.punto_id = p.id
      WHERE e.id = $1
      ORDER BY p.orden
      `,
      [id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ error: 'Ejecución no encontrada' });
    }

    const primera = result.rows[0];

    return res.json({
      id: primera.id,
      estado: primera.estado,
      started_at: primera.started_at,
      completed_at: primera.completed_at,
      guardia: primera.guardia,
      ronda: primera.ronda,
      servicio: primera.servicio,
      cliente: primera.cliente,
      puntos: result.rows.map((fila) => ({
        id: fila.punto_id,
        nombre: fila.punto,
        orden: fila.orden,
        leido_at: fila.leido_at,
        latitud: fila.latitud,
        longitud: fila.longitud,
        distancia_punto_metros: fila.distancia_punto_metros,
        dentro_radio: fila.dentro_radio
      }))
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listar,
  crearRonda,
  actualizarRonda,
  listarPuntos,
  crearPunto,
  actualizarPunto,
  disponiblesGuardia,
  ejecucionActual,
  iniciarRonda,
  escanearPunto,
  ejecuciones,
  detalleEjecucionAdmin
};
