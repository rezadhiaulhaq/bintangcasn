const express = require('express');
const adminController = require('../controllers/adminController');
const exportController = require('../controllers/exportController');
const { authenticate, requirePermission } = require('../middlewares/auth');
const { uploadImage } = require('../middlewares/upload');

const router = express.Router();

router.use(authenticate);

router.get('/dashboard', requirePermission('VIEW_MONITORING', 'VERIFY_PAYMENTS', 'MANAGE_BATCHES'), adminController.getDashboardStats);

router.get('/users', requirePermission('MANAGE_USERS'), adminController.listUsers);
router.post('/users', requirePermission('MANAGE_USERS'), adminController.createUser);
router.put('/users/:id', requirePermission('MANAGE_USERS'), adminController.updateUserRole);
router.delete('/users/:id', requirePermission('MANAGE_USERS'), adminController.deleteUser);

router.post('/periods', requirePermission('MANAGE_BATCHES'), adminController.createPeriod);
router.put('/periods/:id', requirePermission('MANAGE_BATCHES'), adminController.updatePeriod);

router.post('/batches', requirePermission('MANAGE_BATCHES'), adminController.createBatch);
router.post('/batches/generate-daily', requirePermission('MANAGE_BATCHES'), adminController.generateDailyBatches);
router.put('/batches/:id', requirePermission('MANAGE_BATCHES'), adminController.updateBatch);
router.delete('/batches/:id', requirePermission('MANAGE_BATCHES'), adminController.deleteBatch);

router.get('/payments', requirePermission('VERIFY_PAYMENTS'), adminController.listPayments);
router.post('/payments/:id/verify', requirePermission('VERIFY_PAYMENTS'), adminController.verifyPayment);

router.get('/monitoring', requirePermission('VIEW_MONITORING'), adminController.getMonitoring);
router.post('/attempts/:attemptId/review', requirePermission('VIEW_MONITORING'), adminController.reviewFlaggedAttempt);

router.get('/settings', requirePermission('MANAGE_SETTINGS'), adminController.getSettings);
router.put('/settings', requirePermission('MANAGE_SETTINGS'), adminController.updateSettings);
router.post('/settings/qris-image', requirePermission('MANAGE_SETTINGS'), uploadImage.single('qris'), adminController.uploadQrisImage);

router.get('/audit-logs', requirePermission('VIEW_AUDIT_LOGS'), adminController.getAuditLogs);

router.get('/export/batch-ranking/:batchId', requirePermission('EXPORT_REPORTS'), exportController.exportBatchRanking);
router.get('/export/period-ranking/:periodId', requirePermission('EXPORT_REPORTS'), exportController.exportPeriodRanking);
router.get('/export/payments', requirePermission('EXPORT_REPORTS'), exportController.exportPayments);
router.get('/export/participants', requirePermission('EXPORT_REPORTS'), exportController.exportParticipants);

module.exports = router;
