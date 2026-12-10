const express = require('express');
const communityController = require('../controllers/communityController');
const { requireAuth } = require('../middlewares/auth');

const router = express.Router();

router.use(requireAuth);

router.get('/posts', communityController.list);
router.post('/posts', communityController.create);
router.get('/posts/:id', communityController.detail);
router.put('/posts/:id', communityController.update);
router.delete('/posts/:id', communityController.remove);
router.post('/posts/:id/like', communityController.like);
router.post('/posts/:id/comments', communityController.addComment);
router.delete('/comments/:commentId', communityController.removeComment);

module.exports = router;
