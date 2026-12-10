const communityRepository = require('../repositories/communityRepository');
const stockRepository = require('../repositories/stockRepository');
const AppError = require('../utils/AppError');

const TITLE_MAX = 100;
const CONTENT_MAX = 5000;
const COMMENT_MAX = 1000;

function isSameUser(a, b) {
  return String(a) === String(b);
}

async function validatePostInput({ title, content, stockCode }) {
  title = typeof title === 'string' ? title.trim() : '';
  content = typeof content === 'string' ? content.trim() : '';

  if (!title) throw new AppError(400, '제목을 입력해 주세요.');
  if (title.length > TITLE_MAX) throw new AppError(400, `제목은 ${TITLE_MAX}자 이하여야 합니다.`);
  if (!content) throw new AppError(400, '내용을 입력해 주세요.');
  if (content.length > CONTENT_MAX) throw new AppError(400, `내용은 ${CONTENT_MAX}자 이하여야 합니다.`);

  let code = null;
  if (stockCode) {
    const stock = await stockRepository.findByCode(String(stockCode).toUpperCase());
    if (!stock) throw new AppError(400, '존재하지 않는 종목입니다.');
    code = stock.stock_code;
  }

  return { title, content, stockCode: code };
}

async function listPosts(userId, query) {
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 50);
  const offset = Math.max(parseInt(query.offset, 10) || 0, 0);
  const scope = query.scope; // 'watchlist' | 'free' | undefined

  return communityRepository.findPosts({
    stockCode: query.stock ? String(query.stock).toUpperCase() : null,
    watchlistUserId: scope === 'watchlist' ? userId : null,
    freeOnly: scope === 'free',
    sort: query.sort === 'popular' ? 'popular' : 'latest',
    limit,
    offset,
  });
}

async function getPost(id, viewerId) {
  const postId = parseInt(id, 10);
  if (!postId) throw new AppError(404, '게시글을 찾을 수 없습니다.');

  const post = await communityRepository.findPostById(postId, viewerId);
  if (!post) throw new AppError(404, '게시글을 찾을 수 없습니다.');

  await communityRepository.increaseView(postId);
  const comments = await communityRepository.findComments(postId);

  return { ...post, view_count: post.view_count + 1, is_mine: isSameUser(post.user_id, viewerId), comments };
}

async function createPost(userId, body) {
  const input = await validatePostInput(body ?? {});
  return communityRepository.createPost({ userId, ...input });
}

async function assertOwner(postId, userId) {
  const owner = await communityRepository.findPostOwner(postId);
  if (owner === null) throw new AppError(404, '게시글을 찾을 수 없습니다.');
  if (!isSameUser(owner, userId)) throw new AppError(403, '본인이 쓴 글만 수정·삭제할 수 있습니다.');
}

async function updatePost(userId, id, body) {
  const postId = parseInt(id, 10);
  await assertOwner(postId, userId);
  await communityRepository.updatePost(postId, await validatePostInput(body ?? {}));
}

async function deletePost(userId, id) {
  const postId = parseInt(id, 10);
  await assertOwner(postId, userId);
  await communityRepository.deletePost(postId);
}

async function toggleLike(userId, id) {
  const postId = parseInt(id, 10);
  if ((await communityRepository.findPostOwner(postId)) === null) {
    throw new AppError(404, '게시글을 찾을 수 없습니다.');
  }
  return communityRepository.toggleLike(postId, userId);
}

async function addComment(userId, id, body) {
  const postId = parseInt(id, 10);
  const content = typeof body?.content === 'string' ? body.content.trim() : '';

  if (!content) throw new AppError(400, '댓글 내용을 입력해 주세요.');
  if (content.length > COMMENT_MAX) throw new AppError(400, `댓글은 ${COMMENT_MAX}자 이하여야 합니다.`);
  if ((await communityRepository.findPostOwner(postId)) === null) {
    throw new AppError(404, '게시글을 찾을 수 없습니다.');
  }

  await communityRepository.createComment({ postId, userId, content });
  return communityRepository.findComments(postId);
}

async function deleteComment(userId, commentId) {
  const comment = await communityRepository.findComment(parseInt(commentId, 10));
  if (!comment) throw new AppError(404, '댓글을 찾을 수 없습니다.');
  if (!isSameUser(comment.user_id, userId)) throw new AppError(403, '본인이 쓴 댓글만 삭제할 수 있습니다.');
  await communityRepository.deleteComment(comment);
}

module.exports = { listPosts, getPost, createPost, updatePost, deletePost, toggleLike, addComment, deleteComment };
