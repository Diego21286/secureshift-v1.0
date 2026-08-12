const { z } = require('zod');
const pool = require('../config/db');

const clienteSchema = z.object({
  nombre: z.string().trim().min(2).max(160),
  rut: z.string().trim().max(40).optional().or(z.literal('')),
  telefono: z.string().trim().max(50).optional().or(z.literal('')),
  email: z.union([z.string().trim().email().max(180), z.literal('')]).optional(),
  direccion: z.string().trim().max(500).optional().or(z.literal('')),
  contacto: z.string().trim().max(120).optional().or(z.literal('')),
  observaciones: z.string().trim().max(2000).optional().or(z.literal('')),
  activo: z.boolean().default(true)
});

function optional(value) {
  const clean = String(value || '').trim();
  return clean || null;
}

async function listar(req, res, next) {
  try {
    const result = await pool.query(`
      SELECT
        c.id,
        c.nombre,
        c.rut,
        c.telefono,
        c.email,
        c.direccion,
        c.contacto,
        c.observaciones,
        c.activo,
        c.created_at,
        COUNT(s.id)::int AS servicios_total,
        COUNT(s.id) FILTER (WHERE s.activo = TRUE)::int AS servicios_activos
      FROM clientes c
      LEFT JOIN servicios s ON s.cliente_id = c.id
      GROUP BY c.id
      ORDER BY c.activo DESC, c.nombre ASC
    `);

    return res.json(result.rows);
  } catch (error) {
    next(error);
  }
}

async function crear(req, res, next) {
  try {
    const datos = clienteSchema.parse(req.body);

    const result = await pool.query(
      `
      INSERT INTO clientes (
        nombre, rut, telefono, email, direccion, contacto, observaciones, activo
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING *
      `,
      [
        datos.nombre,
        optional(datos.rut),
        optional(datos.telefono),
        optional(datos.email)?.toLowerCase() || null,
        optional(datos.direccion),
        optional(datos.contacto),
        optional(datos.observaciones),
        datos.activo
      ]
    );

    return res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Ya existe un cliente con ese RUT' });
    }
    next(error);
  }
}

async function actualizar(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Cliente inválido' });
    }

    const datos = clienteSchema.parse(req.body);

    if (!datos.activo) {
      const activos = await pool.query(
        `SELECT COUNT(*)::int AS total FROM servicios WHERE cliente_id = $1 AND activo = TRUE`,
        [id]
      );

      if (activos.rows[0].total > 0) {
        return res.status(400).json({
          error: `No podés desactivar este cliente mientras tenga ${activos.rows[0].total} servicio(s) activo(s)`
        });
      }
    }

    const result = await pool.query(
      `
      UPDATE clientes
      SET
        nombre = $1,
        rut = $2,
        telefono = $3,
        email = $4,
        direccion = $5,
        contacto = $6,
        observaciones = $7,
        activo = $8
      WHERE id = $9
      RETURNING *
      `,
      [
        datos.nombre,
        optional(datos.rut),
        optional(datos.telefono),
        optional(datos.email)?.toLowerCase() || null,
        optional(datos.direccion),
        optional(datos.contacto),
        optional(datos.observaciones),
        datos.activo,
        id
      ]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Cliente no encontrado' });
    }

    return res.json(result.rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Ya existe un cliente con ese RUT' });
    }
    next(error);
  }
}

module.exports = { listar, crear, actualizar };
