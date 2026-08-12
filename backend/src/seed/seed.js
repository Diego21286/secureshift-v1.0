require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');

async function upsertUsuario({ nombre, email, password, rol, telefono }) {
  const hash = await bcrypt.hash(password, 12);

  const result = await pool.query(
    `
    INSERT INTO usuarios (nombre, email, password_hash, rol, telefono)
    VALUES ($1,$2,$3,$4,$5)
    ON CONFLICT (email)
    DO UPDATE SET
      nombre = EXCLUDED.nombre,
      password_hash = EXCLUDED.password_hash,
      rol = EXCLUDED.rol,
      telefono = EXCLUDED.telefono,
      activo = TRUE
    RETURNING id
    `,
    [nombre, email, hash, rol, telefono]
  );

  return result.rows[0].id;
}

async function seed() {
  try {
    const adminId = await upsertUsuario({
      nombre: 'Administrador Demo',
      email: 'admin@secureshift.local',
      password: 'Admin123!',
      rol: 'admin',
      telefono: '099000001'
    });

    const supervisorId = await upsertUsuario({
      nombre: 'Supervisor Demo',
      email: 'supervisor@secureshift.local',
      password: 'Supervisor123!',
      rol: 'supervisor',
      telefono: '099000002'
    });

    const guardiaId = await upsertUsuario({
      nombre: 'Guardia Demo',
      email: 'guardia@secureshift.local',
      password: 'Guardia123!',
      rol: 'guardia',
      telefono: '099000003'
    });

    const cliente = await pool.query(
      `
      INSERT INTO clientes (nombre, rut, telefono, email)
      VALUES ('Banco Centro Demo', '210000000019', '29000000', 'contacto@demo.local')
      RETURNING id
      `
    );

    const clienteId = cliente.rows[0].id;

    const servicio = await pool.query(
      `
      INSERT INTO servicios (
        cliente_id, nombre, direccion, latitud, longitud, radio_metros, consignas
      )
      VALUES (
        $1,
        'Puesto Banco Centro',
        'Plaza Independencia, Montevideo',
        -34.906853,
        -56.199547,
        300,
        'Controlar accesos, registrar novedades y realizar rondas cada 2 horas.'
      )
      RETURNING id
      `,
      [clienteId]
    );

    const servicioId = servicio.rows[0].id;

    const turno = await pool.query(
      `
      INSERT INTO turnos (servicio_id, nombre, hora_inicio, hora_fin)
      VALUES ($1, 'Turno diurno', '07:00', '19:00')
      RETURNING id
      `,
      [servicioId]
    );

    const turnoId = turno.rows[0].id;

    await pool.query(
      `
      INSERT INTO asignaciones (usuario_id, servicio_id, turno_id, fecha)
      VALUES ($1,$2,$3,CURRENT_DATE)
      ON CONFLICT (usuario_id, turno_id, fecha) DO NOTHING
      `,
      [guardiaId, servicioId, turnoId]
    );

    console.log('Seed completado.');
    console.log('Usuarios demo:');
    console.log('admin@secureshift.local / Admin123!');
    console.log('supervisor@secureshift.local / Supervisor123!');
    console.log('guardia@secureshift.local / Guardia123!');
    console.log('IDs:', { adminId, supervisorId, guardiaId });
  } catch (error) {
    console.error('Error en seed:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

seed();
