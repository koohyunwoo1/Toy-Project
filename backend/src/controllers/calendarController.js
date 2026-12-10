const calendarService = require('../services/calendarService');

async function month(req, res) {
  res.json({ success: true, ...(await calendarService.getMonth(req.userId, req.query.month)) });
}

async function upcoming(req, res) {
  res.json({ success: true, events: await calendarService.getUpcoming() });
}

module.exports = { month, upcoming };
