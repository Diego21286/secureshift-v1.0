const { z } = require('zod');
const pool = require('../config/db');

const horaRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

const turnoSchema = z.object({
  servicio_id: z.coerce.number().int().positive(),
  nombre: z.string().trim().min(2).max(100),
  hora_inicio: z.string().regex(horaRegex, 'Hora de inicio inválida'),
  hora_fin: z.string().regex(horaRegex, 'Hora de fin inválida'),
  activo: z.boolean().default(true)
}).superRefine((datos, ctx) => {
  if (datos.hora_inicio === datos.hora_fin) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'La hora de inicio y fin no pueden ser iguales',
      path: ['hora_fin']
    });
  }
});

async function validarServicio(servicioId, activo) {
  const result = await pool.query(
    `
    SELECT s.id, s.nombre, s.activo, c.activo AS cliente_activo
    FROM servicios s
    JOIN clientes c ON c.id = s.cliente_id
    WHERE s.id = $1
    `,
    [servicioId]
  );

  const servicio = result.rows[0];

  if (!servicio) {
    const error = new Error('El servicio seleccionado no existe');
    error.status = 400;
    throw error;
  }

  if (activo && !servicio.activo) {
    const error = new Error('No podés activar un turno de un servicio inactivo');
    error.status = 400;
    throw error;
  }

  if (activo && !servicio.cliente_activo) {
    const error = new Error('No podés activar un turno de un cliente inactivo');
    error.status = 400;
    throw error;
  }
}

async function listar(req, res, next) {
  try {
    const servicioId = req.query.servicio_id ? Number(req.query.servicio_id) : null;

    if (req.query.servicio_id && (!Number.isInteger(servicioId) || servicioId <= 0)) {
      return res.status(400).json({ error: 'Servicio inválido' });
    }

    const result = await pool.query(
      `
      SELECT
        t.id,
        t.servicio_id,
        t.nombre,
        LEFT(t.hora_inicio::text, 5) AS hora_inicio,
        LEFT(t.hora_fin::text, 5) AS hora_fin,
        t.activo,
        s.nombre AS servicio,
        s.activo AS servicio_activo,
        c.id AS cliente_id,
        c.nombre AS cliente,
        c.activo AS cliente_activo,
        COUNT(a.id) FILTER (
          WHERE a.fecha >= CURRENT_DATE
            AND a.estado IN ('asignado', 'en_servicio')
        )::int AS asignaciones_pendientes
      FROM turnos t
      JOIN servicios s ON s.id = t.servicio_id
      JOIN clientes c ON c.id = s.cliente_id
      LEFT JOIN asignaciones a ON a.turno_id = t.id
      WHERE ($1::bigint IS NULL OR t.servicio_id = $1)
      GROUP BY t.id, s.id, c.id
      ORDER BY t.activo DESC, c.nombre ASC, s.nombre ASC, t.hora_inicio ASC
      `,
      [servicioId]
    );

    return res.json(result.rows);
  } catch (error) {
    next(error);
  }
}

async function crear(req, res, next) {
  try {
    const datos = turnoSchema.parse(req.body);
    await validarServicio(datos.servicio_id, datos.activo);

    const repetido = await pool.query(
      `
      SELECT id
      FROM turnos
      WHERE servicio_id = $1
        AND LOWER(nombre) = LOWER($2)
      LIMIT 1
      `,
      [datos.servicio_id, datos.nombre]
    );

    if (repetido.rows[0]) {
      return res.status(409).json({ error: 'Ya existe un turno con ese nombre en el servicio seleccionado' });
    }

    const result = await pool.query(
      `
      INSERT INTO turnos (servicio_id, nombre, hora_inicio, hora_fin, activo)
      VALUES ($1,$2,$3,$4,$5)
      RETURNING
        id,
        servicio_id,
        nombre,
        LEFT(hora_inicio::text, 5) AS hora_inicio,
        LEFT(hora_fin::text, 5) AS hora_fin,
        activo
      `,
      [datos.servicio_id, datos.nombre, datos.hora_inicio, datos.hora_fin, datos.activo]
    );

    return res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ error: error.message });
    }
    next(error);
  }
}

async function actualizar(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Turno inválido' });
    }

    const datos = turnoSchema.parse(req.body);
    await validarServicio(datos.servicio_id, datos.activo);

    const actual = await pool.query(`SELECT id FROM turnos WHERE id = $1`, [id]);
    if (!actual.rows[0]) {
      return res.status(404).json({ error: 'Turno no encontrado' });
    }

    const repetido = await pool.query(
      `
      SELECT id
      FROM turnos
      WHERE servicio_id = $1
        AND LOWER(nombre) = LOWER($2)
        AND id <> $3
      LIMIT 1
      `,
      [datos.servicio_id, datos.nombre, id]
    );

    if (repetido.rows[0]) {
      return res.status(409).json({ error: 'Ya existe otro turno con ese nombre en el servicio seleccionado' });
    }

    if (!datos.activo) {
      const pendientes = await pool.query(
        `
        SELECT COUNT(*)::int AS total
        FROM asignaciones
        WHERE turno_id = $1
          AND fecha >= CURRENT_DATE
          AND estado IN ('asignado', 'en_servicio')
        `,
        [id]
      );

      if (pendientes.rows[0].total > 0) {
        return res.status(400).json({
          error: `No podés desactivar el turno mientras tenga ${pendientes.rows[0].total} asignación(es) vigente(s)`
        });
      }
    }

    const result = await pool.query(
      `
      UPDATE turnos
      SET
        servicio_id = $1,
        nombre = $2,
        hora_inicio = $3,
        hora_fin = $4,
        activo = $5
      WHERE id = $6
      RETURNING
        id,
        servicio_id,
        nombre,
        LEFT(hora_inicio::text, 5) AS hora_inicio,
        LEFT(hora_fin::text, 5) AS hora_fin,
        activo
      `,
      [datos.servicio_id, datos.nombre, datos.hora_inicio, datos.hora_fin, datos.activo, id]
    );

    return res.json(result.rows[0]);
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ error: error.message });
    }
    next(error);
  }
}

module.exports = { listar, crear, actualizar };
