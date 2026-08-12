const router = require('express').Router();
const { listar } = require('../controllers/serviciosController');
const { auth, rolesPermitidos } = require('../middleware/auth');

router.get('/', auth, rolesPermitidos('admin', 'supervisor'), listar);

module.exports = router;
