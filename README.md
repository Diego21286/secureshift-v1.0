# SecureShift v1.0

Plataforma Full Stack para gestión de servicios de seguridad privada.

## Incluye en esta primera versión

- Login con JWT y roles: Administrador, Supervisor y Guardia.
- PostgreSQL en Docker.
- Dashboard básico para Administrador/Supervisor.
- Gestión base de clientes, servicios y turnos.
- Asignaciones de guardias.
- Vista móvil del Guardia.
- Marcaje de entrada/salida con geolocalización.
- Validación de radio (geofence) en el backend.
- Historial personal de marcajes.
- Datos demo para probar inmediatamente.
- Arquitectura preparada para rondas QR, incidentes, novedades, reportes y auditoría.

## Tecnologías

### Frontend
- React
- Vite
- React Router
- CSS responsive

### Backend
- Node.js
- Express
- PostgreSQL
- JWT
- bcrypt
- Zod
- Helmet
- Rate Limit

### Infraestructura
- Docker Compose para PostgreSQL

## Estructura

```text
secureshift-v1.0/
├── backend/
│   ├── database/
│   │   └── schema.sql
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── seed/
│   │   ├── utils/
│   │   └── server.js
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   └── styles/
│   ├── .env.example
│   └── package.json
├── docker-compose.yml
└── README.md
```

## Puesta en marcha

### 1. PostgreSQL

Desde la raíz:

```bash
docker compose up -d
```

La base queda disponible en:

```text
localhost:5434
```

### 2. Backend

```bash
cd backend
cp .env.example .env
npm install
npm run db:init
npm run seed
npm run dev
```

Backend:

```text
http://localhost:4400
```

Health:

```text
http://localhost:4400/api/health
```

### 3. Frontend

En otra terminal:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Frontend:

```text
http://localhost:5190
```

## Usuarios demo

> Son credenciales únicamente para desarrollo local.

### Administrador
```text
admin@secureshift.local
Admin123!
```

### Supervisor
```text
supervisor@secureshift.local
Supervisor123!
```

### Guardia
```text
guardia@secureshift.local
Guardia123!
```

## Prueba rápida

1. Iniciá sesión como **Guardia**.
2. Abrí la vista `Mi servicio`.
3. Permití acceso a ubicación.
4. El servicio demo está configurado cerca del centro de Montevideo y tiene un radio de 300 m.
5. Si estás lejos, el backend rechazará el marcaje indicando la distancia.
6. Para probar desde cualquier ubicación, editá la latitud/longitud del servicio en PostgreSQL o aumentá temporalmente el radio desde la base.

## Próximos módulos previstos

- Rondas mediante QR.
- Novedades del turno.
- Incidentes con fotos.
- Botón SOS.
- Calendario semanal.
- Reemplazos y ausencias.
- Reportes PDF/Excel.
- Auditoría de cambios.
- Notificaciones.
- PWA offline.
- Dashboard avanzado.
- Geolocalización de servicios en mapa.
- Gestión completa de personal.

## Autor

**Diego Texeira**
