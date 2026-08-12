const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const pool = require('../config/db');

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(120)
});

async function login(req, res, next) {
  try {
    const datos = loginSchema.parse(req.body);

    const result = await pool.query(
      `SELECT id, nombre, email, password_hash, rol, telefono, activo
       FROM usuarios
       WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [datos.email]
    );

    const usuario = result.rows[0];

    if (!usuario || !usuario.activo) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const ok = await bcrypt.compare(datos.password, usuario.password_hash);
    if (!ok) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const token = jwt.sign(
      {
        sub: String(usuario.id),
        id: usuario.id,
        nombre: usuario.nombre,
        email: usuario.email,
        rol: usuario.rol
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    return res.json({
      token,
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        email: usuario.email,
        rol: usuario.rol,
        telefono: usuario.telefono
      }
    });
  } catch (error) {
    next(error);
  }
}

async function me(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT id, nombre, email, rol, telefono, activo
       FROM usuarios WHERE id = $1`,
      [req.user.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    return res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
}

module.exports = { login, me };
