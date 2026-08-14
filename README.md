# 🛡️ SecureShift v1.0

**Plataforma Full Stack para gestión operativa de servicios de seguridad privada.**

SecureShift centraliza personal, clientes, servicios, turnos, asignaciones, marcajes con geolocalización, rondas QR e incidencias en una única plataforma con vistas diferenciadas para **Administrador, Supervisor y Guardia**.

<p align="center">
  <img src="docs/screenshots/login.png" alt="SecureShift Login" width="900">
</p>

<p align="center">
  <strong>React · Node.js · Express · PostgreSQL · JWT · Docker · Geolocalización · QR</strong>
</p>

---

## ✨ Funcionalidades

- 🔐 Autenticación JWT y control de acceso por roles.
- 👥 Gestión de personal, usuarios y estado operativo.
- 🏢 Administración de clientes y servicios.
- 🕒 Configuración de turnos, incluidos turnos nocturnos.
- 📅 Planificación semanal de asignaciones.
- 📍 Marcaje de entrada y salida con geofence validado en backend.
- 🔳 Rondas con puntos QR y validación GPS por punto.
- 📱 Interfaz responsive para guardias desde el teléfono.
- 📝 Registro de novedades, incidentes y emergencias.
- 📷 Evidencia fotográfica en reportes operativos.
- 🧭 Registro de ubicación GPS en operaciones sensibles.
- 📊 Dashboard operativo para Administración y Supervisión.

---

## 🖥️ Panel administrativo

### Dashboard

<p align="center">
  <img src="docs/screenshots/dashboard-admin.png" alt="Dashboard SecureShift" width="100%">
</p>

El dashboard resume servicios activos, asignaciones del día, guardias en servicio y pendientes de marcaje.

### Clientes y servicios

<p align="center">
  <img src="docs/screenshots/clientes.png" alt="Gestión de clientes" width="49%">
  <img src="docs/screenshots/servicios.png" alt="Gestión de servicios" width="49%">
</p>

Cada servicio puede incluir dirección, coordenadas GPS, radio permitido y consignas operativas.

### Asignaciones

<p align="center">
  <img src="docs/screenshots/asignaciones.png" alt="Asignaciones semanales" width="900">
</p>

SecureShift permite planificar la cobertura semanal por guardia, servicio y turno, evitando superposiciones.

---

## 🔳 Control de rondas QR

<p align="center">
  <img src="docs/screenshots/rondas-admin.png" alt="Administración de rondas" width="900">
</p>

Las rondas se vinculan al servicio operativo vigente. Cada punto QR puede validar:

- Código QR correcto.
- Ronda correspondiente.
- Orden del punto.
- Ubicación GPS.
- Radio máximo permitido.
- Hora de lectura.
- Distancia al punto.
- Finalización automática al completar todos los puntos.

### Flujo de una ronda

```mermaid
flowchart TD
    A[Guardia autenticado] --> B[Servicio asignado actual]
    B --> C[Ronda activa del servicio]
    C --> D[Escaneo de QR]
    D --> E{¿QR pertenece a la ronda?}
    E -- No --> F[Rechazar lectura]
    E -- Sí --> G{¿Orden correcto?}
    G -- No --> H[Solicitar punto correspondiente]
    G -- Sí --> I[Obtener GPS del dispositivo]
    I --> J{¿Dentro del radio permitido?}
    J -- No --> K[Rechazar por geofence]
    J -- Sí --> L[Registrar punto]
    L --> M{¿Quedan puntos pendientes?}
    M -- Sí --> D
    M -- No --> N[Ronda completada]
```

---

## 📱 Experiencia del Guardia

### Mi servicio

<p align="center">
  <img src="docs/screenshots/guardia-servicio.png" alt="Vista Mi Servicio" width="900">
</p>

El guardia visualiza el servicio vigente, turno, consignas, próximas asignaciones y su historial de marcajes.

### Rondas

<p align="center">
  <img src="docs/screenshots/guardia-rondas.png" alt="Vista de rondas del guardia" width="900">
</p>

Solo se muestran rondas asociadas al servicio operativo actual.

### Novedades

<p align="center">
  <img src="docs/screenshots/guardia-novedades.png" alt="Registro de novedades" width="900">
</p>

El guardia puede registrar novedades, incidentes o emergencias con descripción, GPS y evidencia fotográfica.

---

## 🚨 Centro de incidencias

<p align="center">
  <img src="docs/screenshots/incidencias.png" alt="Centro de incidencias SecureShift" width="900">
</p>

Administradores y supervisores pueden revisar eventos, consultar ubicación GPS y realizar seguimiento hasta su resolución.

---

## 🏗️ Arquitectura

```mermaid
flowchart LR
    U1[Administrador] --> FE
    U2[Supervisor] --> FE
    U3[Guardia] --> FE

    FE[React + Vite\nFrontend] --> API[Node.js + Express\nREST API]
    API --> AUTH[JWT + Roles]
    API --> GEO[Validación GPS / Geofence]
    API --> QR[Motor de rondas QR]
    API --> DB[(PostgreSQL)]
    API --> FILES[Uploads de evidencias]
```

### Stack

**Frontend**
- React 18
- Vite
- React Router
- jsQR
- qrcode
- CSS responsive

**Backend**
- Node.js
- Express
- PostgreSQL
- JWT
- bcrypt
- Zod
- Helmet
- Express Rate Limit
- Multer

**Infraestructura**
- Docker / Docker Compose
- PostgreSQL
- Cloudflare Tunnel para pruebas remotas HTTPS

---

## 📂 Estructura

```text
secureshift-v1.0/
├── backend/
│   ├── database/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── seed/
│   │   ├── utils/
│   │   └── server.js
│   ├── uploads/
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
├── docs/
│   └── screenshots/
├── docker-compose.yml
├── .gitignore
└── README.md
```

---

## ⚙️ Puesta en marcha

### Requisitos

- Node.js 20+
- npm
- Docker o PostgreSQL
- Git

### 1. Clonar

```bash
git clone https://github.com/Diego21286/secureshift-v1.0.git
cd secureshift-v1.0
```

### 2. Base de datos

```bash
docker-compose up -d
```

También puede utilizarse:

```bash
docker compose up -d
```

PostgreSQL queda expuesto en:

```text
localhost:5434
```

### 3. Backend

```bash
cd backend
cp .env.example .env
npm install
npm run db:init
npm run seed
npm run migrate:personal
npm run migrate:clientes
npm run migrate:incidencias
npm run migrate:rondas
npm run dev
```

API:

```text
http://localhost:4400
```

Health check:

```text
http://localhost:4400/api/health
```

### 4. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev -- --host 0.0.0.0 --port 5190
```

Frontend:

```text
http://localhost:5190
```

---

## 🌐 Pruebas desde un teléfono

Para probar cámara y geolocalización mediante HTTPS puede utilizarse Cloudflare Tunnel:

```bash
cloudflared tunnel --url http://localhost:5190
```

> Los Quick Tunnels son apropiados para desarrollo y demostraciones, no para producción.

---

## 🔐 Seguridad

El proyecto implementa:

- Contraseñas con hash.
- JWT.
- Roles y autorización.
- Helmet.
- Rate limiting.
- Validación de datos con Zod.
- Validación de geofence en backend.
- Asociación estricta entre asignación, servicio y ronda.
- `.env` excluidos del repositorio.
- Archivos de evidencia separados del código fuente.

Para producción se recomienda agregar HTTPS permanente, rotación de secretos, backups automáticos, auditoría completa y almacenamiento gestionado.

---

## 🧪 Entorno de demostración

El proyecto incluye datos demo para facilitar pruebas locales.

> Las credenciales de demostración son exclusivamente para desarrollo. Deben reemplazarse en cualquier despliegue real.

---

## 📌 Estado

**SecureShift v1.0 — Desarrollo funcional / Portfolio**

| Módulo | Estado |
|---|---|
| Autenticación y roles | ✅ |
| Personal | ✅ |
| Clientes | ✅ |
| Servicios | ✅ |
| Turnos | ✅ |
| Asignaciones | ✅ |
| Marcaje GPS | ✅ |
| Geofence | ✅ |
| Rondas QR | ✅ |
| Validación GPS de puntos | ✅ |
| Novedades e incidencias | ✅ |
| Vista móvil del guardia | ✅ |

---

## 🔮 Roadmap

- Reportes PDF y Excel.
- Dashboard analítico avanzado.
- PWA offline.
- Botón SOS.
- Notificaciones.
- Mapas y monitoreo en tiempo real.
- Auditoría de cambios.
- Estadísticas por cliente y guardia.

---

## 👨‍💻 Autor

**Diego Texeira**

Proyecto Full Stack desarrollado como solución para digitalizar y mejorar el control operativo de empresas de seguridad privada.
