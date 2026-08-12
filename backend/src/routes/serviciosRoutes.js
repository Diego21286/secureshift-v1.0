const router = require('express').Router();
const { listar, crear, actualizar } = require('../controllers/serviciosController');
const { auth, rolesPermitidos } = require('../middleware/auth');

router.get('/', auth, rolesPermitidos('admin', 'supervisor'), listar);
router.post('/', auth, rolesPermitidos('admin'), crear);
router.put('/:id', auth, rolesPermitidos('admin'), actualizar);

module.exports = router;
