const express = require('express');
const rankingController = require('../controllers/rankingController');
const { authenticate } = require('../middlewares/auth');

const router = express.Router();

router.get('/batch/:batchId', authenticate, rankingController.getBatchRanking);
router.get('/period/:periodId', authenticate, rankingController.getPeriodRanking);

module.exports = router;
