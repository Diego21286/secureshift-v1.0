const pool = require('../config/db');

async function resumen(req, res, next) {
  try {
    const [servicios, asignaciones, enServicio, sinMarcar] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS total FROM servicios WHERE activo = TRUE`),
      pool.query(`
        SELECT COUNT(*)::int AS total
        FROM asignaciones
        WHERE fecha = CURRENT_DATE AND estado <> 'cancelado'
      `),
      pool.query(`
        SELECT COUNT(DISTINCT usuario_id)::int AS total
        FROM asignaciones
        WHERE fecha = CURRENT_DATE AND estado = 'en_servicio'
      `),
      pool.query(`
        SELECT COUNT(*)::int AS total
        FROM asignaciones a
        WHERE a.fecha = CURRENT_DATE
          AND a.estado = 'asignado'
          AND NOT EXISTS (
            SELECT 1 FROM marcajes m
            WHERE m.asignacion_id = a.id AND m.tipo = 'entrada'
          )
      `)
    ]);

    return res.json({
      serviciosActivos: servicios.rows[0].total,
      asignacionesHoy: asignaciones.rows[0].total,
      guardiasEnServicio: enServicio.rows[0].total,
      pendientesMarcaje: sinMarcar.rows[0].total
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { resumen };
