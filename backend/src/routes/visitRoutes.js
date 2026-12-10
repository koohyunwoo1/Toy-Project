// 방문자 수: 기록(누구나) / 통계(관리자만)
const express = require('express');
const visitService = require('../services/visitService');
const { requireAuth } = require('../middlewares/auth');
const { isAdmin } = require('../utils/admin');
const AppError = require('../utils/AppError');

const router = express.Router();

// 화면이 하루 한 번 보내는 방문 신호 (실패해도 화면에는 영향 없음)
router.post('/', async (req, res) => {
  await visitService.recordVisit({ ip: req.ip, userAgent: req.get('user-agent') });
  res.status(204).end();
});

function requireAdmin(req, res, next) {
  if (!isAdmin(req.userId)) throw new AppError(403, '관리자만 볼 수 있습니다.');
  next();
}

router.get('/stats', requireAuth, requireAdmin, async (req, res) => {
  res.json({ success: true, ...(await visitService.getStats()) });
});

module.exports = router;
