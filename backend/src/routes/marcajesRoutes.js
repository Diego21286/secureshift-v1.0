const router = require('express').Router();
const { crear, mios } = require('../controllers/marcajesController');
const { auth, rolesPermitidos } = require('../middleware/auth');

router.post('/', auth, rolesPermitidos('guardia'), crear);
router.get('/mios', auth, rolesPermitidos('guardia'), mios);

module.exports = router;
