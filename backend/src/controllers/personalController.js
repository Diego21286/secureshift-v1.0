const bcrypt = require('bcryptjs');
const { z } = require('zod');
const pool = require('../config/db');

const baseSchema = z.object({
  nombre: z.string().trim().min(2).max(120),
  documento: z.string().trim().max(30).optional().or(z.literal('')),
  telefono: z.string().trim().max(40).optional().or(z.literal('')),
  email: z.string().trim().email().max(180),
  rol: z.enum(['admin', 'supervisor', 'guardia']),
  activo: z.boolean().default(true)
});

const createSchema = baseSchema.extend({ password: z.string().min(8).max(120) });
const updateSchema = baseSchema.extend({ password: z.string().min(8).max(120).optional().or(z.literal('')) });
const nullable = (v) => String(v || '').trim() || null;

async function listar(_req, res, next) {
  try {
    const result = await pool.query(`
      SELECT id, nombre, documento, telefono, email, rol, activo, created_at
      FROM usuarios
      ORDER BY activo DESC, nombre ASC
    `);
    res.json(result.rows);
  } catch (error) { next(error); }
}

async function crear(req, res, next) {
  try {
    const d = createSchema.parse(req.body);
    const hash = await bcrypt.hash(d.password, 12);
    const result = await pool.query(`
      INSERT INTO usuarios (nombre, documento, telefono, email, password_hash, rol, activo)
      VALUES ($1,$2,$3,$4,$5,$6,$7)
      RETURNING id, nombre, documento, telefono, email, rol, activo, created_at
    `,[d.nombre,nullable(d.documento),nullable(d.telefono),d.email.toLowerCase(),hash,d.rol,d.activo]);
    res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      const msg=String(error.constraint||'').includes('documento')?'Ya existe un empleado con ese documento':'Ya existe un usuario con ese correo';
      return res.status(409).json({error:msg});
    }
    next(error);
  }
}

async function actualizar(req, res, next) {
  try {
    const id=Number(req.params.id);
    if(!Number.isInteger(id)||id<=0) return res.status(400).json({error:'Empleado inválido'});
    const d=updateSchema.parse(req.body);

    if(id===Number(req.user.id)){
      const actual=await pool.query('SELECT rol FROM usuarios WHERE id=$1',[id]);
      if(!actual.rows[0]) return res.status(404).json({error:'Empleado no encontrado'});
      if(!d.activo) return res.status(400).json({error:'No podés desactivar tu propio usuario'});
      if(d.rol!==actual.rows[0].rol) return res.status(400).json({error:'No podés cambiar tu propio rol'});
    }

    const hash=d.password?await bcrypt.hash(d.password,12):null;
    const result=await pool.query(`
      UPDATE usuarios SET nombre=$1, documento=$2, telefono=$3, email=$4, rol=$5, activo=$6,
        password_hash=COALESCE($7,password_hash)
      WHERE id=$8
      RETURNING id, nombre, documento, telefono, email, rol, activo, created_at
    `,[d.nombre,nullable(d.documento),nullable(d.telefono),d.email.toLowerCase(),d.rol,d.activo,hash,id]);
    if(!result.rows[0]) return res.status(404).json({error:'Empleado no encontrado'});
    res.json(result.rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      const msg=String(error.constraint||'').includes('documento')?'Ya existe un empleado con ese documento':'Ya existe un usuario con ese correo';
      return res.status(409).json({error:msg});
    }
    next(error);
  }
}

module.exports={listar,crear,actualizar};
