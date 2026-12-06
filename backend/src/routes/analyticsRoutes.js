const express = require('express');
const analyticsController = require('../controllers/analyticsController');

const router = express.Router();

router.post('/track', analyticsController.trackVisitorEvent);

module.exports = router;
