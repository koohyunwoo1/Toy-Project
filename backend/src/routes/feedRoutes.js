const express = require('express');
const feedController = require('../controllers/feedController');
const { requireAuth } = require('../middlewares/auth');

const router = express.Router();

router.use(requireAuth);

router.get('/:id', feedController.detail);
router.get('/:id/document', feedController.document);
router.post('/:id/comments', feedController.addComment);
router.delete('/comments/:commentId', feedController.removeComment);

module.exports = router;
