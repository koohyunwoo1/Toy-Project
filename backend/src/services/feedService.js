const feedRepository = require('../repositories/feedRepository');
const dartClient = require('../clients/dartClient');
const { sanitizeDocument } = require('../utils/sanitizeDocument');
const AppError = require('../utils/AppError');

const COMMENT_MAX = 1000;
const RELATED_LIMIT = 6;

async function getItemOrThrow(id) {
  const itemId = parseInt(id, 10);
  const item = itemId ? await feedRepository.findById(itemId) : null;
  if (!item) throw new AppError(404, '소식을 찾을 수 없습니다.');
  return item;
}

// 상세: 본문 정보 + 같은 종목의 다른 소식 + 댓글
async function getDetail(id) {
  const { external_id, ...item } = await getItemOrThrow(id);
  const [related, comments] = await Promise.all([
    feedRepository.findRelated(item.stock_code, item.id, RELATED_LIMIT),
    feedRepository.findComments(item.id),
  ]);
  return { item: { ...item, has_document: item.source_type === 'DISCLOSURE' && dartClient.isConfigured() }, related, comments };
}

// 공시 원문. 처음 볼 때만 DART 에서 받아 정리하고, 이후에는 DB 에 저장된 것을 쓴다
async function getDocument(id) {
  const item = await getItemOrThrow(id);
  if (item.source_type !== 'DISCLOSURE') throw new AppError(400, '공시만 원문을 볼 수 있습니다.');

  const cached = await feedRepository.findDocument(item.external_id);
  if (cached) return cached;

  if (!dartClient.isConfigured()) throw new AppError(503, 'DART API 키가 설정되지 않았습니다.');

  let document;
  try {
    document = sanitizeDocument(await dartClient.fetchDocument(item.external_id));
  } catch (err) {
    console.error('[dart] 원문 조회 실패', item.external_id, err.message);
    throw new AppError(502, '공시 원문을 불러오지 못했습니다. 잠시 후 다시 시도하거나 DART에서 확인해 주세요.');
  }

  await feedRepository.saveDocument(item.external_id, document);
  return document;
}

async function addComment(id, userId, content) {
  const item = await getItemOrThrow(id);
  const text = typeof content === 'string' ? content.trim() : '';
  if (!text) throw new AppError(400, '댓글 내용을 입력해 주세요.');
  if (text.length > COMMENT_MAX) throw new AppError(400, `댓글은 ${COMMENT_MAX}자 이하여야 합니다.`);

  await feedRepository.createComment({ feedItemId: item.id, userId, content: text });
  return feedRepository.findComments(item.id);
}

async function deleteComment(commentId, userId) {
  const id = parseInt(commentId, 10);
  const comment = id ? await feedRepository.findComment(id) : null;
  if (!comment) throw new AppError(404, '댓글을 찾을 수 없습니다.');
  if (String(comment.user_id) !== String(userId)) throw new AppError(403, '본인 댓글만 삭제할 수 있습니다.');
  await feedRepository.deleteComment(id);
}

module.exports = { getDetail, getDocument, addComment, deleteComment };
