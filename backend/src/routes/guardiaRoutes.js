const router = require('express').Router();
const {
  asignacionActual,
  misAsignaciones
} = require('../controllers/guardiaController');
const { auth, rolesPermitidos } = require('../middleware/auth');

router.get('/asignacion-actual', auth, rolesPermitidos('guardia'), asignacionActual);
router.get('/mis-asignaciones', auth, rolesPermitidos('guardia'), misAsignaciones);

module.exports = router;
