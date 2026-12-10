const express = require('express');
const calendarController = require('../controllers/calendarController');
const { requireAuth } = require('../middlewares/auth');

const router = express.Router();

router.use(requireAuth);

router.get('/', calendarController.month);
router.get('/upcoming', calendarController.upcoming);

module.exports = router;
