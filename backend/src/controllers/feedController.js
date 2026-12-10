const feedService = require('../services/feedService');

async function detail(req, res) {
  res.json({ success: true, ...(await feedService.getDetail(req.params.id)) });
}

async function document(req, res) {
  res.json({ success: true, document: await feedService.getDocument(req.params.id) });
}

async function addComment(req, res) {
  res.status(201).json({ success: true, comments: await feedService.addComment(req.params.id, req.userId, req.body?.content) });
}

async function removeComment(req, res) {
  await feedService.deleteComment(req.params.commentId, req.userId);
  res.json({ success: true });
}

module.exports = { detail, document, addComment, removeComment };
