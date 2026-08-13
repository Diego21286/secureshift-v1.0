const router = require('express').Router();
const {
  listar,
  crear,
  actualizar
} = require('../controllers/asignacionesController');
const { auth, rolesPermitidos } = require('../middleware/auth');

router.get('/', auth, rolesPermitidos('admin', 'supervisor'), listar);
router.post('/', auth, rolesPermitidos('admin', 'supervisor'), crear);
router.put('/:id', auth, rolesPermitidos('admin', 'supervisor'), actualizar);

module.exports = router;
