const express = require('express');
const paymentController = require('../controllers/paymentController');
const { authenticate } = require('../middlewares/auth');
const { uploadImage } = require('../middlewares/upload');

const router = express.Router();

router.get('/qris-info', paymentController.getQrisInfo);
router.get('/my', authenticate, paymentController.getMyPayments);
router.get('/:id', authenticate, paymentController.getPaymentDetail);
router.post('/:id/upload-proof', authenticate, uploadImage.single('proof'), paymentController.uploadProof);

module.exports = router;
