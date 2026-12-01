const express = require('express');
const paymentController = require('../controllers/paymentController');
const { authenticate } = require('../middlewares/auth');
const { uploadProof } = require('../middlewares/upload');

const router = express.Router();

router.get('/qris-info', paymentController.getQrisInfo);
router.post('/webhook/:provider', paymentController.handleGatewayWebhook);
router.get('/my', authenticate, paymentController.getMyPayments);
router.get('/:id', authenticate, paymentController.getPaymentDetail);
router.get('/:id/proof', authenticate, paymentController.getPaymentProof);
router.post('/:id/upload-proof', authenticate, uploadProof.single('proof'), paymentController.uploadProof);
router.post('/:id/cancel', authenticate, paymentController.cancelPayment);
router.post('/:id/gateway-checkout', authenticate, paymentController.startGatewayCheckout);
router.post('/:id/simulate-webhook', authenticate, paymentController.simulateGatewaySettlement);

module.exports = router;
