
const express = require('express');
const authController = require('../controllers/authController');
const { requireAuth } = require('../middlewares/auth');

const router = express.Router();

router.post('/signup', authController.signup);
router.post('/login', authController.login);
router.post('/logout', authController.logout);
router.get('/me', requireAuth, authController.me);
router.delete('/me', requireAuth, authController.withdraw);
router.get('/providers', authController.providers);
router.get('/kakao', authController.kakaoStart);
router.get('/kakao/callback', authController.kakaoCallback);

module.exports = router;
