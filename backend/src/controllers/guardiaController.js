const pool = require('../config/db');

async function asignacionActual(req, res, next) {
  try {
    const result = await pool.query(
      `
      WITH ahora AS (
        SELECT
          CURRENT_DATE AS hoy,
          CURRENT_TIME AS hora_actual
      )
      SELECT
        a.id AS asignacion_id,
        a.fecha::text AS fecha,
        a.estado,
        s.id AS servicio_id,
        s.nombre AS servicio,
        s.direccion,
        s.latitud,
        s.longitud,
        s.radio_metros,
        s.consignas,
        t.nombre AS turno,
        LEFT(t.hora_inicio::text, 5) AS hora_inicio,
        LEFT(t.hora_fin::text, 5) AS hora_fin,
        (t.hora_fin <= t.hora_inicio) AS cruza_medianoche,
        c.nombre AS cliente,
        (
          SELECT m.tipo
          FROM marcajes m
          WHERE m.asignacion_id = a.id
          ORDER BY m.created_at DESC
          LIMIT 1
        ) AS ultimo_marcaje
      FROM asignaciones a
      JOIN servicios s ON s.id = a.servicio_id
      JOIN turnos t ON t.id = a.turno_id
      JOIN clientes c ON c.id = s.cliente_id
      CROSS JOIN ahora x
      WHERE a.usuario_id = $1
        AND a.estado NOT IN ('cancelado', 'ausente', 'finalizado')
        AND (
          a.fecha = x.hoy
          OR (
            a.fecha = x.hoy - 1
            AND t.hora_fin <= t.hora_inicio
            AND x.hora_actual < t.hora_fin
          )
        )
      ORDER BY
        CASE
          WHEN a.fecha = x.hoy - 1 THEN 0
          WHEN x.hora_actual BETWEEN t.hora_inicio AND
            CASE
              WHEN t.hora_fin > t.hora_inicio THEN t.hora_fin
              ELSE TIME '23:59:59'
            END THEN 1
          ELSE 2
        END,
        t.hora_inicio
      LIMIT 1
      `,
      [req.user.id]
    );

    return res.json(result.rows[0] || null);
  } catch (error) {
    next(error);
  }
}

async function misAsignaciones(req, res, next) {
  try {
    const result = await pool.query(
      `
      SELECT
        a.id AS asignacion_id,
        a.fecha::text AS fecha,
        a.estado,
        s.id AS servicio_id,
        s.nombre AS servicio,
        s.direccion,
        s.radio_metros,
        s.consignas,
        c.nombre AS cliente,
        t.nombre AS turno,
        LEFT(t.hora_inicio::text, 5) AS hora_inicio,
        LEFT(t.hora_fin::text, 5) AS hora_fin,
        (t.hora_fin <= t.hora_inicio) AS cruza_medianoche
      FROM asignaciones a
      JOIN servicios s ON s.id = a.servicio_id
      JOIN clientes c ON c.id = s.cliente_id
      JOIN turnos t ON t.id = a.turno_id
      WHERE a.usuario_id = $1
        AND a.fecha BETWEEN CURRENT_DATE AND CURRENT_DATE + 14
        AND a.estado NOT IN ('cancelado')
      ORDER BY a.fecha ASC, t.hora_inicio ASC
      `,
      [req.user.id]
    );

    return res.json(result.rows);
  } catch (error) {
    next(error);
  }
}

module.exports = { asignacionActual, misAsignaciones };
