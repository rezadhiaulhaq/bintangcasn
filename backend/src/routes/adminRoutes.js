const express = require('express');
const adminController = require('../controllers/adminController');
const exportController = require('../controllers/exportController');
const { authenticate, requirePermission } = require('../middlewares/auth');
const { validateBody } = require('../middlewares/validate');
const {
  createPeriodSchema,
  updatePeriodSchema,
  createBatchSchema,
  updateBatchSchema,
  verifyPaymentSchema,
  broadcastAnnouncementSchema,
} = require('../validators/schemas');
const { uploadImage } = require('../middlewares/upload');

const router = express.Router();

router.use(authenticate);

router.get('/dashboard', requirePermission('VIEW_MONITORING', 'VERIFY_PAYMENTS', 'MANAGE_BATCHES'), adminController.getDashboardStats);

router.get('/users', requirePermission('MANAGE_USERS'), adminController.listUsers);
router.post('/users', requirePermission('MANAGE_USERS'), adminController.createUser);
router.put('/users/:id', requirePermission('MANAGE_USERS'), adminController.updateUserRole);
router.delete('/users/:id', requirePermission('MANAGE_USERS'), adminController.deleteUser);

router.get('/periods', requirePermission('MANAGE_BATCHES'), adminController.listPeriods);
router.post('/periods', requirePermission('MANAGE_BATCHES'), validateBody(createPeriodSchema), adminController.createPeriod);
router.put('/periods/:id', requirePermission('MANAGE_BATCHES'), validateBody(updatePeriodSchema), adminController.updatePeriod);
router.delete('/periods/:id', requirePermission('MANAGE_BATCHES'), adminController.deletePeriod);

router.post('/batches', requirePermission('MANAGE_BATCHES'), validateBody(createBatchSchema), adminController.createBatch);
router.post('/batches/generate-daily', requirePermission('MANAGE_BATCHES'), adminController.generateDailyBatches);
router.put('/batches/:id', requirePermission('MANAGE_BATCHES'), validateBody(updateBatchSchema), adminController.updateBatch);
router.delete('/batches/:id', requirePermission('MANAGE_BATCHES'), adminController.deleteBatch);
router.get('/batches/:id/participants', requirePermission('MANAGE_BATCHES', 'VIEW_MONITORING'), adminController.listBatchParticipants);
router.post('/registrations/:id/reschedule', requirePermission('MANAGE_BATCHES'), adminController.rescheduleRegistration);
router.get('/batches/:id/package', requirePermission('MANAGE_BATCHES', 'MANAGE_QUESTIONS'), adminController.getBatchPackage);
router.put('/batches/:id/package/replace', requirePermission('MANAGE_BATCHES', 'MANAGE_QUESTIONS'), adminController.replacePackageQuestion);

router.get('/vouchers', requirePermission('MANAGE_BATCHES', 'MANAGE_SETTINGS'), adminController.listVouchers);
router.post('/vouchers', requirePermission('MANAGE_BATCHES', 'MANAGE_SETTINGS'), adminController.createVoucher);
router.put('/vouchers/:id', requirePermission('MANAGE_BATCHES', 'MANAGE_SETTINGS'), adminController.updateVoucher);
router.delete('/vouchers/:id', requirePermission('MANAGE_BATCHES', 'MANAGE_SETTINGS'), adminController.deleteVoucher);

router.get('/payments', requirePermission('VERIFY_PAYMENTS'), adminController.listPayments);
router.post('/payments/:id/verify', requirePermission('VERIFY_PAYMENTS'), validateBody(verifyPaymentSchema), adminController.verifyPayment);

router.get('/monitoring', requirePermission('VIEW_MONITORING'), adminController.getMonitoring);
router.post('/attempts/:attemptId/review', requirePermission('VIEW_MONITORING'), adminController.reviewFlaggedAttempt);
router.post('/attempts/:attemptId/force-submit', requirePermission('VIEW_MONITORING'), adminController.forceSubmitAttempt);
router.post('/attempts/:attemptId/extend-time', requirePermission('VIEW_MONITORING'), adminController.extendAttemptTime);
router.post('/attempts/:attemptId/reset', requirePermission('VIEW_MONITORING'), adminController.resetAttempt);

router.get('/settings', requirePermission('MANAGE_SETTINGS'), adminController.getSettings);
router.put('/settings', requirePermission('MANAGE_SETTINGS'), adminController.updateSettings);
router.get('/landing-packages', requirePermission('MANAGE_SETTINGS', 'MANAGE_BATCHES'), adminController.getLandingPackagesAdmin);
router.put('/landing-packages', requirePermission('MANAGE_SETTINGS', 'MANAGE_BATCHES'), adminController.updateLandingPackagesAdmin);
router.post('/settings/qris-image', requirePermission('MANAGE_SETTINGS'), uploadImage.single('qris'), adminController.uploadQrisImage);
router.post('/settings/test-whatsapp', requirePermission('MANAGE_SETTINGS'), adminController.testWhatsAppGateway);
router.post('/announcements/broadcast', requirePermission('MANAGE_SETTINGS', 'MANAGE_BATCHES', 'MANAGE_USERS'), validateBody(broadcastAnnouncementSchema), adminController.broadcastAnnouncement);
router.delete('/announcements/active', requirePermission('MANAGE_SETTINGS', 'MANAGE_BATCHES', 'MANAGE_USERS'), adminController.clearActiveAnnouncement);

router.get('/audit-logs', requirePermission('VIEW_AUDIT_LOGS'), adminController.getAuditLogs);

router.get('/export/batch-ranking/:batchId', requirePermission('EXPORT_REPORTS'), exportController.exportBatchRanking);
router.get('/export/period-ranking/:periodId', requirePermission('EXPORT_REPORTS'), exportController.exportPeriodRanking);
router.get('/export/payments', requirePermission('EXPORT_REPORTS'), exportController.exportPayments);
router.get('/export/participants', requirePermission('EXPORT_REPORTS'), exportController.exportParticipants);

module.exports = router;
