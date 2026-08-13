const { z } = require('zod');
const pool = require('../config/db');

const fechaRegex = /^\d{4}-\d{2}-\d{2}$/;
const estadosEditables = ['asignado', 'ausente', 'cancelado'];

const crearSchema = z.object({
  usuario_id: z.coerce.number().int().positive(),
  servicio_id: z.coerce.number().int().positive(),
  turno_id: z.coerce.number().int().positive(),
  fecha: z.string().regex(fechaRegex, 'Fecha inválida')
});

const actualizarSchema = crearSchema.extend({
  estado: z.enum(estadosEditables)
});

async function validarCatalogo(datos) {
  const result = await pool.query(
    `
    SELECT
      u.id AS usuario_id,
      u.nombre AS guardia,
      u.rol,
      u.activo AS usuario_activo,
      s.id AS servicio_id,
      s.nombre AS servicio,
      s.activo AS servicio_activo,
      c.activo AS cliente_activo,
      t.id AS turno_id,
      t.servicio_id AS turno_servicio_id,
      t.nombre AS turno,
      t.activo AS turno_activo
    FROM usuarios u
    CROSS JOIN servicios s
    JOIN clientes c ON c.id = s.cliente_id
    CROSS JOIN turnos t
    WHERE u.id = $1
      AND s.id = $2
      AND t.id = $3
    `,
    [datos.usuario_id, datos.servicio_id, datos.turno_id]
  );

  const item = result.rows[0];

  if (!item) {
    const error = new Error('Guardia, servicio o turno no encontrado');
    error.status = 400;
    throw error;
  }

  if (item.rol !== 'guardia') {
    const error = new Error('Solo podés asignar usuarios con rol Guardia');
    error.status = 400;
    throw error;
  }

  if (!item.usuario_activo) {
    const error = new Error('El guardia seleccionado está inactivo');
    error.status = 400;
    throw error;
  }

  if (!item.servicio_activo || !item.cliente_activo) {
    const error = new Error('El servicio o su cliente están inactivos');
    error.status = 400;
    throw error;
  }

  if (!item.turno_activo) {
    const error = new Error('El turno seleccionado está inactivo');
    error.status = 400;
    throw error;
  }

  if (Number(item.turno_servicio_id) !== Number(datos.servicio_id)) {
    const error = new Error('El turno no pertenece al servicio seleccionado');
    error.status = 400;
    throw error;
  }

  return item;
}

async function validarSolapamiento(datos, excluirId = null) {
  const result = await pool.query(
    `
    WITH nuevo AS (
      SELECT
        $2::date AS fecha,
        t.hora_inicio,
        t.hora_fin
      FROM turnos t
      WHERE t.id = $3
    )
    SELECT
      a.id,
      a.fecha::text AS fecha,
      s.nombre AS servicio,
      t.nombre AS turno,
      LEFT(t.hora_inicio::text, 5) AS hora_inicio,
      LEFT(t.hora_fin::text, 5) AS hora_fin
    FROM asignaciones a
    JOIN turnos t ON t.id = a.turno_id
    JOIN servicios s ON s.id = a.servicio_id
    CROSS JOIN nuevo n
    WHERE a.usuario_id = $1
      AND a.estado IN ('asignado', 'en_servicio')
      AND ($4::bigint IS NULL OR a.id <> $4)
      AND (
        a.fecha + t.hora_inicio
      ) < (
        n.fecha + n.hora_fin
        + CASE WHEN n.hora_fin <= n.hora_inicio THEN INTERVAL '1 day' ELSE INTERVAL '0 day' END
      )
      AND (
        a.fecha + t.hora_fin
        + CASE WHEN t.hora_fin <= t.hora_inicio THEN INTERVAL '1 day' ELSE INTERVAL '0 day' END
      ) > (
        n.fecha + n.hora_inicio
      )
    LIMIT 1
    `,
    [datos.usuario_id, datos.fecha, datos.turno_id, excluirId]
  );

  if (result.rows[0]) {
    const conflicto = result.rows[0];
    const error = new Error(
      `El guardia ya tiene una asignación que se superpone: ${conflicto.servicio} · ${conflicto.turno} (${conflicto.hora_inicio}–${conflicto.hora_fin})`
    );
    error.status = 409;
    throw error;
  }
}

async function listar(req, res, next) {
  try {
    const hoy = new Date();
    const lunes = new Date(hoy);
    const dia = lunes.getDay();
    lunes.setDate(lunes.getDate() + (dia === 0 ? -6 : 1 - dia));

    const domingo = new Date(lunes);
    domingo.setDate(domingo.getDate() + 6);

    const iso = (fecha) => {
      const y = fecha.getFullYear();
      const m = String(fecha.getMonth() + 1).padStart(2, '0');
      const d = String(fecha.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    };

    const desde = req.query.desde || iso(lunes);
    const hasta = req.query.hasta || iso(domingo);

    if (!fechaRegex.test(desde) || !fechaRegex.test(hasta)) {
      return res.status(400).json({ error: 'Rango de fechas inválido' });
    }

    const result = await pool.query(
      `
      SELECT
        a.id,
        a.fecha::text AS fecha,
        a.estado,
        a.usuario_id,
        u.nombre AS guardia,
        u.documento,
        u.telefono,
        a.servicio_id,
        s.nombre AS servicio,
        s.direccion,
        c.id AS cliente_id,
        c.nombre AS cliente,
        a.turno_id,
        t.nombre AS turno,
        LEFT(t.hora_inicio::text, 5) AS hora_inicio,
        LEFT(t.hora_fin::text, 5) AS hora_fin,
        (t.hora_fin <= t.hora_inicio) AS cruza_medianoche,
        COUNT(m.id)::int AS marcajes
      FROM asignaciones a
      JOIN usuarios u ON u.id = a.usuario_id
      JOIN servicios s ON s.id = a.servicio_id
      JOIN clientes c ON c.id = s.cliente_id
      JOIN turnos t ON t.id = a.turno_id
      LEFT JOIN marcajes m ON m.asignacion_id = a.id
      WHERE a.fecha BETWEEN $1::date AND $2::date
      GROUP BY a.id, u.id, s.id, c.id, t.id
      ORDER BY a.fecha ASC, t.hora_inicio ASC, u.nombre ASC
      `,
      [desde, hasta]
    );

    return res.json(result.rows);
  } catch (error) {
    next(error);
  }
}

async function crear(req, res, next) {
  try {
    const datos = crearSchema.parse(req.body);
    await validarCatalogo(datos);
    await validarSolapamiento(datos);

    const result = await pool.query(
      `
      INSERT INTO asignaciones (
        usuario_id, servicio_id, turno_id, fecha, estado
      )
      VALUES ($1,$2,$3,$4,'asignado')
      RETURNING id, usuario_id, servicio_id, turno_id, fecha::text AS fecha, estado
      `,
      [datos.usuario_id, datos.servicio_id, datos.turno_id, datos.fecha]
    );

    return res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        error: 'Ese guardia ya tiene asignado el mismo turno para esa fecha'
      });
    }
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
      return res.status(400).json({ error: 'Asignación inválida' });
    }

    const datos = actualizarSchema.parse(req.body);

    const actual = await pool.query(
      `
      SELECT
        a.id,
        a.estado,
        COUNT(m.id)::int AS marcajes
      FROM asignaciones a
      LEFT JOIN marcajes m ON m.asignacion_id = a.id
      WHERE a.id = $1
      GROUP BY a.id
      `,
      [id]
    );

    if (!actual.rows[0]) {
      return res.status(404).json({ error: 'Asignación no encontrada' });
    }

    if (actual.rows[0].marcajes > 0) {
      return res.status(400).json({
        error: 'No podés modificar una asignación que ya tiene marcajes registrados'
      });
    }

    await validarCatalogo(datos);

    if (datos.estado === 'asignado') {
      await validarSolapamiento(datos, id);
    }

    const result = await pool.query(
      `
      UPDATE asignaciones
      SET
        usuario_id = $1,
        servicio_id = $2,
        turno_id = $3,
        fecha = $4,
        estado = $5
      WHERE id = $6
      RETURNING id, usuario_id, servicio_id, turno_id, fecha::text AS fecha, estado
      `,
      [
        datos.usuario_id,
        datos.servicio_id,
        datos.turno_id,
        datos.fecha,
        datos.estado,
        id
      ]
    );

    return res.json(result.rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        error: 'Ese guardia ya tiene asignado el mismo turno para esa fecha'
      });
    }
    if (error.status) {
      return res.status(error.status).json({ error: error.message });
    }
    next(error);
  }
}

module.exports = { listar, crear, actualizar };
