const pool = require('../config/db');

async function asignacionActual(req, res, next) {
  try {
    const result = await pool.query(
      `
      SELECT
        a.id AS asignacion_id,
        a.fecha,
        a.estado,
        s.id AS servicio_id,
        s.nombre AS servicio,
        s.direccion,
        s.latitud,
        s.longitud,
        s.radio_metros,
        s.consignas,
        t.nombre AS turno,
        t.hora_inicio,
        t.hora_fin,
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
      WHERE a.usuario_id = $1
        AND a.fecha = CURRENT_DATE
        AND a.estado <> 'cancelado'
      ORDER BY t.hora_inicio
      LIMIT 1
      `,
      [req.user.id]
    );

    return res.json(result.rows[0] || null);
  } catch (error) {
    next(error);
  }
}

module.exports = { asignacionActual };
