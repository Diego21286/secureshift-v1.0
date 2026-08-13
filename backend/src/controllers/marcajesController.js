const { z } = require('zod');
const pool = require('../config/db');
const { distanciaMetros } = require('../utils/geo');

const schema = z.object({
  asignacionId: z.coerce.number().int().positive(),
  tipo: z.enum(['entrada', 'salida']),
  latitud: z.coerce.number().min(-90).max(90),
  longitud: z.coerce.number().min(-180).max(180),
  precisionMetros: z.coerce.number().min(0).max(5000).optional()
});

async function crear(req, res, next) {
  const client = await pool.connect();

  try {
    const datos = schema.parse(req.body);
    await client.query('BEGIN');

    const assignmentResult = await client.query(
      `
      SELECT
        a.id,
        a.estado,
        a.usuario_id,
        s.latitud,
        s.longitud,
        s.radio_metros,
        s.nombre AS servicio,
        t.hora_inicio,
        t.hora_fin
      FROM asignaciones a
      JOIN servicios s ON s.id = a.servicio_id
      JOIN turnos t ON t.id = a.turno_id
      WHERE a.id = $1
        AND a.usuario_id = $2
        AND (
          a.fecha = CURRENT_DATE
          OR (
            a.fecha = CURRENT_DATE - 1
            AND t.hora_fin <= t.hora_inicio
            AND CURRENT_TIME < t.hora_fin
          )
        )
      FOR UPDATE
      `,
      [datos.asignacionId, req.user.id]
    );

    const asignacion = assignmentResult.rows[0];

    if (!asignacion) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Asignación operativa no encontrada para hoy' });
    }

    if (asignacion.latitud == null || asignacion.longitud == null) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'El servicio no tiene coordenadas configuradas' });
    }

    const distancia = distanciaMetros(
      Number(datos.latitud),
      Number(datos.longitud),
      Number(asignacion.latitud),
      Number(asignacion.longitud)
    );

    const dentroRadio = distancia <= Number(asignacion.radio_metros);

    if (!dentroRadio) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: `Estás fuera del radio permitido del servicio`,
        distanciaMetros: Math.round(distancia),
        radioPermitido: Number(asignacion.radio_metros)
      });
    }

    const lastMark = await client.query(
      `
      SELECT tipo
      FROM marcajes
      WHERE asignacion_id = $1
      ORDER BY created_at DESC
      LIMIT 1
      `,
      [datos.asignacionId]
    );

    const ultimo = lastMark.rows[0]?.tipo || null;

    if (datos.tipo === 'entrada' && ultimo === 'entrada') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Ya existe una entrada sin salida posterior' });
    }

    if (datos.tipo === 'salida' && ultimo !== 'entrada') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Primero debés registrar una entrada' });
    }

    const insert = await client.query(
      `
      INSERT INTO marcajes (
        asignacion_id,
        usuario_id,
        tipo,
        latitud,
        longitud,
        precision_metros,
        distancia_servicio_metros,
        dentro_radio
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING *
      `,
      [
        datos.asignacionId,
        req.user.id,
        datos.tipo,
        datos.latitud,
        datos.longitud,
        datos.precisionMetros ?? null,
        distancia,
        dentroRadio
      ]
    );

    await client.query(
      `
      UPDATE asignaciones
      SET estado = $1
      WHERE id = $2
      `,
      [datos.tipo === 'entrada' ? 'en_servicio' : 'finalizado', datos.asignacionId]
    );

    await client.query('COMMIT');

    return res.status(201).json({
      ...insert.rows[0],
      distanciaMetros: Math.round(distancia),
      mensaje:
        datos.tipo === 'entrada'
          ? 'Entrada registrada correctamente'
          : 'Salida registrada correctamente'
    });
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally {
    client.release();
  }
}

async function mios(req, res, next) {
  try {
    const result = await pool.query(
      `
      SELECT
        m.id,
        m.tipo,
        m.created_at,
        m.distancia_servicio_metros,
        s.nombre AS servicio
      FROM marcajes m
      JOIN asignaciones a ON a.id = m.asignacion_id
      JOIN servicios s ON s.id = a.servicio_id
      WHERE m.usuario_id = $1
      ORDER BY m.created_at DESC
      LIMIT 50
      `,
      [req.user.id]
    );

    return res.json(result.rows);
  } catch (error) {
    next(error);
  }
}

module.exports = { crear, mios };
