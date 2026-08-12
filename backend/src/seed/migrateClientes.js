require('dotenv').config();

const pool = require('../config/db');

async function migrate() {
  try {
    await pool.query(`
      ALTER TABLE clientes
      ADD COLUMN IF NOT EXISTS contacto VARCHAR(120)
    `);

    await pool.query(`
      ALTER TABLE clientes
      ADD COLUMN IF NOT EXISTS direccion TEXT
    `);

    await pool.query(`
      ALTER TABLE clientes
      ADD COLUMN IF NOT EXISTS observaciones TEXT
    `);

    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_clientes_rut_unique
      ON clientes(rut)
      WHERE rut IS NOT NULL AND rut <> ''
    `);

    console.log('Migración de Clientes aplicada correctamente.');
  } catch (error) {
    console.error('Error aplicando migración de Clientes:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

migrate();
