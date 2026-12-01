const express = require('express');
const examController = require('../controllers/examController');
const { authenticate } = require('../middlewares/auth');
const { validateBody } = require('../middlewares/validate');
const { saveAnswerSchema } = require('../validators/schemas');

const router = express.Router();

router.get('/verify-certificate/:attemptId', examController.verifyCertificatePublic);

router.use(authenticate);

router.get('/my-history', examController.getMyHistory);
router.post('/start/:registrationId', examController.startOrResumeExam);
router.get('/:attemptId/questions', examController.getExamQuestions);
router.post('/:attemptId/answer', validateBody(saveAnswerSchema), examController.saveAnswer);
router.post('/:attemptId/answers/sync', examController.syncAnswers);
router.post('/:attemptId/violation', examController.logViolation);
router.post('/:attemptId/submit', examController.submitExam);
router.get('/:attemptId/result', examController.getExamResult);
router.get('/:attemptId/certificate.pdf', examController.downloadCertificatePdf);
router.post('/questions/:questionId/report', examController.reportQuestion);

module.exports = router;
