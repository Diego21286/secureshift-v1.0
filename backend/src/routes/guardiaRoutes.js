const router = require('express').Router();
const { asignacionActual } = require('../controllers/guardiaController');
const { auth, rolesPermitidos } = require('../middleware/auth');

router.get('/asignacion-actual', auth, rolesPermitidos('guardia'), asignacionActual);

module.exports = router;
