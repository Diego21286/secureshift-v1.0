const router = require('express').Router();
const { resumen } = require('../controllers/dashboardController');
const { auth, rolesPermitidos } = require('../middleware/auth');

router.get('/resumen', auth, rolesPermitidos('admin', 'supervisor'), resumen);

module.exports = router;
