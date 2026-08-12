const pool = require('../config/db');

async function listar(req, res, next) {
  try {
    const result = await pool.query(`
      SELECT
        s.id,
        s.nombre,
        s.direccion,
        s.radio_metros,
        s.consignas,
        s.activo,
        c.nombre AS cliente
      FROM servicios s
      JOIN clientes c ON c.id = s.cliente_id
      ORDER BY s.activo DESC, s.nombre ASC
    `);

    return res.json(result.rows);
  } catch (error) {
    next(error);
  }
}

module.exports = { listar };
