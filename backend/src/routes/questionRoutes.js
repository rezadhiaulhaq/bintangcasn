const express = require('express');
const questionController = require('../controllers/questionController');
const { authenticate, requirePermission } = require('../middlewares/auth');
const { uploadExcel, uploadImage } = require('../middlewares/upload');

const router = express.Router();

router.use(authenticate, requirePermission('MANAGE_QUESTIONS'));

router.get('/categories', questionController.getCategories);
router.post('/subcategories', questionController.createSubcategory);
router.delete('/subcategories/:id', questionController.deleteSubcategory);
router.get('/stats', questionController.getQuestionStats);
router.get('/template', questionController.downloadImportTemplate);
router.get('/export', questionController.exportQuestionsExcel);
router.post('/import', uploadExcel.single('file'), questionController.importQuestionsExcel);
router.post('/upload-media', uploadImage.single('image'), questionController.uploadQuestionMedia);
router.get('/reports', questionController.listQuestionReports);
router.patch('/reports/:id', questionController.reviewQuestionReport);
router.get('/', questionController.listQuestions);
router.post('/', questionController.createQuestion);
router.put('/:id', questionController.updateQuestion);
router.delete('/:id', questionController.deleteQuestion);

module.exports = router;
