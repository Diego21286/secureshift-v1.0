require('dotenv').config();
const pool = require('../config/db');

async function migrate() {
  try {
    await pool.query(`ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS documento VARCHAR(30)`);
    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_documento_unique
      ON usuarios(documento)
      WHERE documento IS NOT NULL AND documento <> ''
    `);
    console.log('Migración de Personal aplicada correctamente.');
  } catch (error) {
    console.error('Error aplicando migración de Personal:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

migrate();
