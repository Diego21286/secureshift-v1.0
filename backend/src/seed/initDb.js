require('dotenv').config();
const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

async function init() {
  try {
    const sql = fs.readFileSync(
      path.join(__dirname, '../../database/schema.sql'),
      'utf8'
    );

    await pool.query(sql);
    console.log('Base de datos inicializada correctamente.');
  } catch (error) {
    console.error('Error inicializando la base:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

init();
