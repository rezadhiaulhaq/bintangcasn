const express = require('express');
const examController = require('../controllers/examController');
const { authenticate } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticate);

router.get('/my-history', examController.getMyHistory);
router.post('/start/:registrationId', examController.startOrResumeExam);
router.get('/:attemptId/questions', examController.getExamQuestions);
router.post('/:attemptId/answer', examController.saveAnswer);
router.post('/:attemptId/answers/sync', examController.syncAnswers);
router.post('/:attemptId/violation', examController.logViolation);
router.post('/:attemptId/submit', examController.submitExam);
router.get('/:attemptId/result', examController.getExamResult);

module.exports = router;
