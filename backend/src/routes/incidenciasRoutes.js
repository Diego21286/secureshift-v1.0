const router = require('express').Router();
const {
  crear,
  mias,
  listar,
  actualizarEstado,
  resumen
} = require('../controllers/incidenciasController');
const { auth, rolesPermitidos } = require('../middleware/auth');
const uploadIncidencia = require('../middleware/uploadIncidencia');

router.post(
  '/',
  auth,
  rolesPermitidos('guardia'),
  uploadIncidencia.single('foto'),
  crear
);

router.get('/mias', auth, rolesPermitidos('guardia'), mias);
router.get('/resumen', auth, rolesPermitidos('admin', 'supervisor'), resumen);
router.get('/', auth, rolesPermitidos('admin', 'supervisor'), listar);
router.put('/:id', auth, rolesPermitidos('admin', 'supervisor'), actualizarEstado);

module.exports = router;
