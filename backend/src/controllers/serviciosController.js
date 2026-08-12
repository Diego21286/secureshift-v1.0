const { z } = require('zod');
const pool = require('../config/db');

const numeroOpcional = z.union([
  z.number(),
  z.string().trim().transform((value, ctx) => {
    if (value === '') return null;
    const numero = Number(value);
    if (!Number.isFinite(numero)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Coordenada inválida' });
      return z.NEVER;
    }
    return numero;
  }),
  z.null()
]);

const servicioSchema = z.object({
  cliente_id: z.coerce.number().int().positive(),
  nombre: z.string().trim().min(2).max(160),
  direccion: z.string().trim().min(3).max(500),
  latitud: numeroOpcional.optional().nullable(),
  longitud: numeroOpcional.optional().nullable(),
  radio_metros: z.coerce.number().int().min(20).max(5000),
  consignas: z.string().trim().max(5000).optional().or(z.literal('')),
  activo: z.boolean().default(true)
}).superRefine((datos, ctx) => {
  const tieneLat = datos.latitud !== null && datos.latitud !== undefined;
  const tieneLng = datos.longitud !== null && datos.longitud !== undefined;

  if (tieneLat !== tieneLng) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Debés indicar latitud y longitud juntas',
      path: ['latitud']
    });
  }

  if (tieneLat && (datos.latitud < -90 || datos.latitud > 90)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Latitud fuera de rango', path: ['latitud'] });
  }

  if (tieneLng && (datos.longitud < -180 || datos.longitud > 180)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Longitud fuera de rango', path: ['longitud'] });
  }
});

function optional(value) {
  const clean = String(value || '').trim();
  return clean || null;
}

async function validarCliente(clienteId, activo) {
  const cliente = await pool.query(
    `SELECT id, nombre, activo FROM clientes WHERE id = $1`,
    [clienteId]
  );

  if (!cliente.rows[0]) {
    const error = new Error('El cliente seleccionado no existe');
    error.status = 400;
    throw error;
  }

  if (activo && !cliente.rows[0].activo) {
    const error = new Error('No podés activar un servicio para un cliente inactivo');
    error.status = 400;
    throw error;
  }
}

async function listar(req, res, next) {
  try {
    const result = await pool.query(`
      SELECT
        s.id,
        s.cliente_id,
        s.nombre,
        s.direccion,
        s.latitud,
        s.longitud,
        s.radio_metros,
        s.consignas,
        s.activo,
        s.created_at,
        c.nombre AS cliente,
        c.activo AS cliente_activo,
        COUNT(a.id) FILTER (
          WHERE a.fecha >= CURRENT_DATE
            AND a.estado IN ('asignado', 'en_servicio')
        )::int AS asignaciones_pendientes
      FROM servicios s
      JOIN clientes c ON c.id = s.cliente_id
      LEFT JOIN asignaciones a ON a.servicio_id = s.id
      GROUP BY s.id, c.id
      ORDER BY s.activo DESC, c.nombre ASC, s.nombre ASC
    `);

    return res.json(result.rows);
  } catch (error) {
    next(error);
  }
}

async function crear(req, res, next) {
  try {
    const datos = servicioSchema.parse(req.body);
    await validarCliente(datos.cliente_id, datos.activo);

    const result = await pool.query(
      `
      INSERT INTO servicios (
        cliente_id, nombre, direccion, latitud, longitud, radio_metros, consignas, activo
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING *
      `,
      [
        datos.cliente_id,
        datos.nombre,
        datos.direccion,
        datos.latitud ?? null,
        datos.longitud ?? null,
        datos.radio_metros,
        optional(datos.consignas),
        datos.activo
      ]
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
      return res.status(400).json({ error: 'Servicio inválido' });
    }

    const datos = servicioSchema.parse(req.body);
    await validarCliente(datos.cliente_id, datos.activo);

    if (!datos.activo) {
      const pendientes = await pool.query(
        `
        SELECT COUNT(*)::int AS total
        FROM asignaciones
        WHERE servicio_id = $1
          AND fecha >= CURRENT_DATE
          AND estado IN ('asignado', 'en_servicio')
        `,
        [id]
      );

      if (pendientes.rows[0].total > 0) {
        return res.status(400).json({
          error: `No podés desactivar el servicio mientras tenga ${pendientes.rows[0].total} asignación(es) vigente(s)`
        });
      }
    }

    const result = await pool.query(
      `
      UPDATE servicios
      SET
        cliente_id = $1,
        nombre = $2,
        direccion = $3,
        latitud = $4,
        longitud = $5,
        radio_metros = $6,
        consignas = $7,
        activo = $8
      WHERE id = $9
      RETURNING *
      `,
      [
        datos.cliente_id,
        datos.nombre,
        datos.direccion,
        datos.latitud ?? null,
        datos.longitud ?? null,
        datos.radio_metros,
        optional(datos.consignas),
        datos.activo,
        id
      ]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Servicio no encontrado' });
    }

    return res.json(result.rows[0]);
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ error: error.message });
    }
    next(error);
  }
}

module.exports = { listar, crear, actualizar };
