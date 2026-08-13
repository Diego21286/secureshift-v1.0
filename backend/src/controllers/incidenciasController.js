const fs = require('fs');
const { z } = require('zod');
const pool = require('../config/db');

const crearSchema = z.object({
  asignacionId: z.coerce.number().int().positive(),
  tipo: z.enum(['novedad', 'incidente', 'emergencia']),
  descripcion: z.string().trim().min(5).max(3000),
  latitud: z.coerce.number().min(-90).max(90).optional(),
  longitud: z.coerce.number().min(-180).max(180).optional(),
  precisionMetros: z.coerce.number().min(0).optional()
});

const revisarSchema = z.object({
  estado: z.enum(['pendiente', 'en_revision', 'resuelto']),
  comentario: z.string().trim().max(2000).optional().or(z.literal(''))
});

function borrarArchivo(file) {
  if (!file?.path) return;
  fs.unlink(file.path, () => {});
}

function fotoRelativa(file) {
  if (!file) return null;
  return `/uploads/incidencias/${file.filename}`;
}

async function validarAsignacionOperativa(asignacionId, usuarioId) {
  const result = await pool.query(
    `
    SELECT
      a.id,
      a.servicio_id,
      a.estado,
      s.nombre AS servicio,
      c.nombre AS cliente,
      t.nombre AS turno,
      t.hora_inicio,
      t.hora_fin
    FROM asignaciones a
    JOIN servicios s ON s.id = a.servicio_id
    JOIN clientes c ON c.id = s.cliente_id
    JOIN turnos t ON t.id = a.turno_id
    WHERE a.id = $1
      AND a.usuario_id = $2
      AND a.estado NOT IN ('cancelado', 'ausente', 'finalizado')
      AND (
        a.fecha = CURRENT_DATE
        OR (
          a.fecha = CURRENT_DATE - 1
          AND t.hora_fin <= t.hora_inicio
          AND CURRENT_TIME < t.hora_fin
        )
      )
    `,
    [asignacionId, usuarioId]
  );

  return result.rows[0] || null;
}

async function crear(req, res, next) {
  try {
    const datos = crearSchema.parse(req.body);
    const asignacion = await validarAsignacionOperativa(datos.asignacionId, req.user.id);

    if (!asignacion) {
      borrarArchivo(req.file);
      return res.status(400).json({
        error: 'Solo podés reportar novedades sobre tu servicio operativo de hoy'
      });
    }

    const result = await pool.query(
      `
      INSERT INTO incidencias (
        asignacion_id,
        usuario_id,
        servicio_id,
        tipo,
        descripcion,
        latitud,
        longitud,
        precision_metros,
        foto_path
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      RETURNING
        id,
        tipo,
        descripcion,
        latitud,
        longitud,
        precision_metros,
        foto_path,
        estado,
        created_at
      `,
      [
        asignacion.id,
        req.user.id,
        asignacion.servicio_id,
        datos.tipo,
        datos.descripcion,
        datos.latitud ?? null,
        datos.longitud ?? null,
        datos.precisionMetros ?? null,
        fotoRelativa(req.file)
      ]
    );

    return res.status(201).json({
      ...result.rows[0],
      servicio: asignacion.servicio,
      cliente: asignacion.cliente,
      mensaje: 'Novedad registrada correctamente'
    });
  } catch (error) {
    borrarArchivo(req.file);
    next(error);
  }
}

async function mias(req, res, next) {
  try {
    const result = await pool.query(
      `
      SELECT
        i.id,
        i.tipo,
        i.descripcion,
        i.latitud,
        i.longitud,
        i.precision_metros,
        i.foto_path,
        i.estado,
        i.comentario_revision,
        i.created_at,
        i.updated_at,
        s.nombre AS servicio,
        c.nombre AS cliente,
        a.fecha::text AS fecha_servicio,
        t.nombre AS turno
      FROM incidencias i
      JOIN asignaciones a ON a.id = i.asignacion_id
      JOIN servicios s ON s.id = i.servicio_id
      JOIN clientes c ON c.id = s.cliente_id
      JOIN turnos t ON t.id = a.turno_id
      WHERE i.usuario_id = $1
      ORDER BY i.created_at DESC
      LIMIT 50
      `,
      [req.user.id]
    );

    return res.json(result.rows);
  } catch (error) {
    next(error);
  }
}

async function listar(req, res, next) {
  try {
    const estado = String(req.query.estado || '').trim();
    const tipo = String(req.query.tipo || '').trim();

    const valores = [];
    const condiciones = [];

    if (estado) {
      valores.push(estado);
      condiciones.push(`i.estado = $${valores.length}`);
    }

    if (tipo) {
      valores.push(tipo);
      condiciones.push(`i.tipo = $${valores.length}`);
    }

    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';

    const result = await pool.query(
      `
      SELECT
        i.id,
        i.tipo,
        i.descripcion,
        i.latitud,
        i.longitud,
        i.precision_metros,
        i.foto_path,
        i.estado,
        i.comentario_revision,
        i.created_at,
        i.updated_at,
        u.nombre AS guardia,
        u.documento,
        u.telefono,
        s.nombre AS servicio,
        s.direccion,
        c.nombre AS cliente,
        a.fecha::text AS fecha_servicio,
        t.nombre AS turno,
        LEFT(t.hora_inicio::text, 5) AS hora_inicio,
        LEFT(t.hora_fin::text, 5) AS hora_fin,
        revisor.nombre AS revisado_por_nombre
      FROM incidencias i
      JOIN usuarios u ON u.id = i.usuario_id
      JOIN asignaciones a ON a.id = i.asignacion_id
      JOIN servicios s ON s.id = i.servicio_id
      JOIN clientes c ON c.id = s.cliente_id
      JOIN turnos t ON t.id = a.turno_id
      LEFT JOIN usuarios revisor ON revisor.id = i.revisado_por
      ${where}
      ORDER BY
        CASE i.tipo
          WHEN 'emergencia' THEN 0
          WHEN 'incidente' THEN 1
          ELSE 2
        END,
        i.created_at DESC
      LIMIT 250
      `,
      valores
    );

    return res.json(result.rows);
  } catch (error) {
    next(error);
  }
}

async function actualizarEstado(req, res, next) {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Novedad inválida' });
    }

    const datos = revisarSchema.parse(req.body);

    const result = await pool.query(
      `
      UPDATE incidencias
      SET
        estado = $1,
        comentario_revision = $2,
        revisado_por = $3,
        updated_at = NOW()
      WHERE id = $4
      RETURNING id, estado, comentario_revision, updated_at
      `,
      [
        datos.estado,
        datos.comentario || null,
        req.user.id,
        id
      ]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Novedad no encontrada' });
    }

    return res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
}

async function resumen(req, res, next) {
  try {
    const result = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE estado = 'pendiente')::int AS pendientes,
        COUNT(*) FILTER (WHERE estado = 'en_revision')::int AS en_revision,
        COUNT(*) FILTER (
          WHERE tipo = 'emergencia'
            AND estado <> 'resuelto'
        )::int AS emergencias_abiertas,
        COUNT(*) FILTER (
          WHERE estado = 'resuelto'
            AND updated_at::date = CURRENT_DATE
        )::int AS resueltas_hoy
      FROM incidencias
    `);

    return res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  crear,
  mias,
  listar,
  actualizarEstado,
  resumen
};
