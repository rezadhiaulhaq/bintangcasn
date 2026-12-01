const express = require('express');
const drillingController = require('../controllers/drillingController');
const { authenticate } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticate);

router.get('/options', drillingController.getDrillingOptions);
router.get('/my', drillingController.getMyDrillings);
router.post('/start', drillingController.startDrilling);
router.get('/:id', drillingController.getDrillingSession);
router.post('/:id/submit', drillingController.submitDrilling);

module.exports = router;
