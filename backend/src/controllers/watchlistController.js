const stockService = require('../services/stockService');

async function list(req, res) {
  res.json({ success: true, items: await stockService.getWatchlist(req.userId) });
}

async function add(req, res) {
  const { stock_code, corp_name, market } = await stockService.addToWatchlist(req.userId, req.body?.stockCode);
  res.status(201).json({ success: true, stock: { stock_code, corp_name, market } });
}

async function remove(req, res) {
  await stockService.removeFromWatchlist(req.userId, req.params.code);
  res.json({ success: true });
}

async function feed(req, res) {
  res.json({ success: true, items: await stockService.getUserFeed(req.userId, req.query) });
}

module.exports = { list, add, remove, feed };
