const communityService = require('../services/communityService');

async function list(req, res) {
  res.json({ success: true, posts: await communityService.listPosts(req.userId, req.query) });
}

async function detail(req, res) {
  res.json({ success: true, post: await communityService.getPost(req.params.id, req.userId) });
}

async function create(req, res) {
  const id = await communityService.createPost(req.userId, req.body);
  res.status(201).json({ success: true, id });
}

async function update(req, res) {
  await communityService.updatePost(req.userId, req.params.id, req.body);
  res.json({ success: true });
}

async function remove(req, res) {
  await communityService.deletePost(req.userId, req.params.id);
  res.json({ success: true });
}

async function like(req, res) {
  res.json({ success: true, ...(await communityService.toggleLike(req.userId, req.params.id)) });
}

async function addComment(req, res) {
  const comments = await communityService.addComment(req.userId, req.params.id, req.body);
  res.status(201).json({ success: true, comments });
}

async function removeComment(req, res) {
  await communityService.deleteComment(req.userId, req.params.commentId);
  res.json({ success: true });
}

module.exports = { list, detail, create, update, remove, like, addComment, removeComment };
