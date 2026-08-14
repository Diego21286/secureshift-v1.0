const router = require('express').Router();
const {
  listar,
  crearRonda,
  actualizarRonda,
  listarPuntos,
  crearPunto,
  actualizarPunto,
  disponiblesGuardia,
  ejecucionActual,
  iniciarRonda,
  escanearPunto,
  ejecuciones,
  detalleEjecucionAdmin
} = require('../controllers/rondasController');
const { auth, rolesPermitidos } = require('../middleware/auth');

router.get(
  '/guardia/disponibles',
  auth,
  rolesPermitidos('guardia'),
  disponiblesGuardia
);

router.get(
  '/guardia/ejecucion-actual',
  auth,
  rolesPermitidos('guardia'),
  ejecucionActual
);

router.post(
  '/guardia/:rondaId/iniciar',
  auth,
  rolesPermitidos('guardia'),
  iniciarRonda
);

router.post(
  '/guardia/escanear',
  auth,
  rolesPermitidos('guardia'),
  escanearPunto
);

router.get(
  '/ejecuciones',
  auth,
  rolesPermitidos('admin', 'supervisor'),
  ejecuciones
);

router.get(
  '/ejecuciones/:id',
  auth,
  rolesPermitidos('admin', 'supervisor'),
  detalleEjecucionAdmin
);

router.get(
  '/:rondaId/puntos',
  auth,
  rolesPermitidos('admin', 'supervisor'),
  listarPuntos
);

router.post(
  '/puntos',
  auth,
  rolesPermitidos('admin', 'supervisor'),
  crearPunto
);

router.put(
  '/puntos/:id',
  auth,
  rolesPermitidos('admin', 'supervisor'),
  actualizarPunto
);

router.get('/', auth, rolesPermitidos('admin', 'supervisor'), listar);
router.post('/', auth, rolesPermitidos('admin', 'supervisor'), crearRonda);
router.put('/:id', auth, rolesPermitidos('admin', 'supervisor'), actualizarRonda);

module.exports = router;
