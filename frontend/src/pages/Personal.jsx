import { useEffect, useMemo, useState } from 'react';
import AppShell from '../components/AppShell';
import { api } from '../api/cliente';
import { useAuth } from '../context/AuthContext';

const vacio={nombre:'',documento:'',telefono:'',email:'',rol:'guardia',password:'',activo:true};
const nombreRol={admin:'Administrador',supervisor:'Supervisor',guardia:'Guardia'};

export default function Personal(){
  const {usuario}=useAuth();
  const puedeEditar=usuario?.rol==='admin';
  const [personal,setPersonal]=useState([]),[form,setForm]=useState(vacio),[editando,setEditando]=useState(null);
  const [buscar,setBuscar]=useState(''),[error,setError]=useState(''),[mensaje,setMensaje]=useState(''),[guardando,setGuardando]=useState(false);

  async function cargar(){try{setPersonal(await api.personal())}catch(e){setError(e.message)}}
  useEffect(()=>{cargar()},[]);

  const filtrados=useMemo(()=>{const q=buscar.trim().toLowerCase(); if(!q)return personal; return personal.filter(p=>[p.nombre,p.documento,p.telefono,p.email,p.rol].filter(Boolean).some(v=>String(v).toLowerCase().includes(q)))},[personal,buscar]);
  function nuevo(){setEditando(null);setForm(vacio);setError('');setMensaje('');window.scrollTo({top:0,behavior:'smooth'})}
  function editar(p){setEditando(p.id);setForm({nombre:p.nombre||'',documento:p.documento||'',telefono:p.telefono||'',email:p.email||'',rol:p.rol,password:'',activo:Boolean(p.activo)});setError('');setMensaje('');window.scrollTo({top:0,behavior:'smooth'})}

  async function guardar(e){e.preventDefault();setGuardando(true);setError('');setMensaje('');try{
    if(editando){await api.actualizarEmpleado(editando,form);setMensaje('Empleado actualizado correctamente.')}else{if(!form.password||form.password.length<8)throw new Error('La contraseña inicial debe tener al menos 8 caracteres');await api.crearEmpleado(form);setMensaje('Empleado creado correctamente.')}
    setForm(vacio);setEditando(null);await cargar();
  }catch(e){setError(e.message)}finally{setGuardando(false)}}

  return <AppShell>
    <section className="page-head"><div><div className="eyebrow">ADMINISTRACIÓN</div><h1>Personal</h1><p>Usuarios, roles y acceso operativo a SecureShift.</p></div>{puedeEditar&&<button className="btn btn-primary" onClick={nuevo}>+ Nuevo empleado</button>}</section>
    {error&&<div className="alert alert-error">{error}</div>}{mensaje&&<div className="alert alert-success">{mensaje}</div>}

    {puedeEditar&&<form className="panel personal-form" onSubmit={guardar}>
      <div className="panel-title"><div><div className="eyebrow">{editando?'EDITAR':'NUEVO'}</div><h2>{editando?'Empleado':'Alta de empleado'}</h2></div>{editando&&<button type="button" className="btn btn-light" onClick={nuevo}>Cancelar</button>}</div>
      <div className="form-grid">
        <label>Nombre completo<input value={form.nombre} onChange={e=>setForm({...form,nombre:e.target.value})} required/></label>
        <label>Documento<input value={form.documento} onChange={e=>setForm({...form,documento:e.target.value})} placeholder="Ej. 43049865"/></label>
        <label>Teléfono<input value={form.telefono} onChange={e=>setForm({...form,telefono:e.target.value})} placeholder="099..."/></label>
        <label>Correo<input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} required/></label>
        <label>Rol<select value={form.rol} onChange={e=>setForm({...form,rol:e.target.value})}><option value="guardia">Guardia</option><option value="supervisor">Supervisor</option><option value="admin">Administrador</option></select></label>
        <label>{editando?'Nueva contraseña (opcional)':'Contraseña inicial'}<input type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} required={!editando} placeholder={editando?'Dejar vacío para conservarla':'Mínimo 8 caracteres'}/></label>
      </div>
      <label className="check-row"><input type="checkbox" checked={form.activo} onChange={e=>setForm({...form,activo:e.target.checked})}/><span><strong>Usuario activo</strong><small>Puede iniciar sesión y recibir asignaciones.</small></span></label>
      <button className="btn btn-primary" disabled={guardando}>{guardando?'Guardando...':editando?'Guardar cambios':'Crear empleado'}</button>
    </form>}

    <section className="panel"><div className="personal-toolbar"><div><div className="eyebrow">DIRECTORIO</div><h2>{personal.length} empleados</h2></div><input className="search-input" placeholder="Buscar nombre, documento, teléfono o correo" value={buscar} onChange={e=>setBuscar(e.target.value)}/></div>
      <div className="people-list">{filtrados.map(p=><article className="person-card" key={p.id}><div className="person-avatar">{p.nombre.slice(0,1).toUpperCase()}</div><div className="person-main"><div className="person-title"><strong>{p.nombre}</strong><span className={`pill ${p.activo?'pill-ok':''}`}>{p.activo?'Activo':'Inactivo'}</span></div><span>{nombreRol[p.rol]}</span><small>{[p.documento,p.telefono,p.email].filter(Boolean).join(' · ')}</small></div>{puedeEditar&&<button className="btn btn-light" onClick={()=>editar(p)}>Editar</button>}</article>)}{filtrados.length===0&&<p className="muted">No hay empleados que coincidan con la búsqueda.</p>}</div>
    </section>
  </AppShell>
}
