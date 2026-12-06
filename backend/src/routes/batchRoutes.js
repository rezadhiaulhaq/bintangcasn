const express = require('express');
const batchController = require('../controllers/batchController');
const { authenticate, requireVerifiedEmail } = require('../middlewares/auth');

const router = express.Router();

router.get('/periods', batchController.getPeriods);
router.get('/landing-packages', batchController.getLandingPackages);
router.get('/batches', batchController.getBatches);
router.get('/batches/:id', batchController.getBatchDetail);
router.post('/batches/:id/validate-voucher', batchController.validateVoucher);
router.post('/batches/:id/register', authenticate, requireVerifiedEmail, batchController.registerBatch);
router.get('/my-registrations', authenticate, batchController.myRegistrations);
router.post('/registrations/:registrationId/send-token-email', authenticate, batchController.sendMyExamTokenEmail);

module.exports = router;
