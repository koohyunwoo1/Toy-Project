const pool = require('../config/db');

const POST_COLUMNS = `
  p.id, p.title, p.stock_code, s.corp_name, p.like_count, p.comment_count, p.view_count,
  p.created_at, p.updated_at, p.user_id, u.username AS author_name, u.profile_image_url AS author_image`;

// filter: { stockCode, watchlistUserId, authorId }, sort: 'latest' | 'popular'
async function findPosts({ stockCode, watchlistUserId, sort, limit, offset, freeOnly }) {
  const order = sort === 'popular' ? 'p.like_count DESC, p.comment_count DESC, p.created_at DESC' : 'p.created_at DESC';
  const result = await pool.query(
    `SELECT ${POST_COLUMNS}, LEFT(p.content, 140) AS preview
     FROM posts p
     JOIN users u ON u.id = p.user_id
     LEFT JOIN stocks s ON s.stock_code = p.stock_code
     WHERE ($1::text IS NULL OR p.stock_code = $1)
       AND ($2::bigint IS NULL OR p.stock_code IN (SELECT stock_code FROM watchlist_items WHERE user_id = $2))
       AND (NOT $3 OR p.stock_code IS NULL)
     ORDER BY ${order}
     LIMIT $4 OFFSET $5`,
    [stockCode || null, watchlistUserId || null, Boolean(freeOnly), limit, offset]
  );
  return result.rows;
}

async function findPostById(id, viewerId) {
  const result = await pool.query(
    `SELECT ${POST_COLUMNS}, p.content,
            EXISTS (SELECT 1 FROM post_likes l WHERE l.post_id = p.id AND l.user_id = $2) AS liked
     FROM posts p
     JOIN users u ON u.id = p.user_id
     LEFT JOIN stocks s ON s.stock_code = p.stock_code
     WHERE p.id = $1`,
    [id, viewerId || null]
  );
  return result.rows[0] || null;
}

async function increaseView(id) {
  await pool.query(`UPDATE posts SET view_count = view_count + 1 WHERE id = $1`, [id]);
}

async function createPost({ userId, stockCode, title, content }) {
  const result = await pool.query(
    `INSERT INTO posts (user_id, stock_code, title, content) VALUES ($1, $2, $3, $4) RETURNING id`,
    [userId, stockCode || null, title, content]
  );
  return result.rows[0].id;
}

async function updatePost(id, { title, content, stockCode }) {
  await pool.query(
    `UPDATE posts SET title = $2, content = $3, stock_code = $4, updated_at = NOW() WHERE id = $1`,
    [id, title, content, stockCode || null]
  );
}

async function deletePost(id) {
  await pool.query(`DELETE FROM posts WHERE id = $1`, [id]);
}

async function findPostOwner(id) {
  const result = await pool.query(`SELECT user_id FROM posts WHERE id = $1`, [id]);
  return result.rows[0]?.user_id ?? null;
}

// 좋아요 토글: 이미 눌렀으면 취소. 카운트는 같은 트랜잭션에서 맞춘다
async function toggleLike(postId, userId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const removed = await client.query(`DELETE FROM post_likes WHERE post_id = $1 AND user_id = $2`, [postId, userId]);
    let liked = false;
    if (removed.rowCount === 0) {
      await client.query(`INSERT INTO post_likes (post_id, user_id) VALUES ($1, $2)`, [postId, userId]);
      liked = true;
    }
    const updated = await client.query(
      `UPDATE posts SET like_count = like_count + $2 WHERE id = $1 RETURNING like_count`,
      [postId, liked ? 1 : -1]
    );
    await client.query('COMMIT');
    return { liked, likeCount: updated.rows[0].like_count };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function findComments(postId) {
  const result = await pool.query(
    `SELECT c.id, c.content, c.created_at, c.user_id, u.username AS author_name, u.profile_image_url AS author_image
     FROM comments c JOIN users u ON u.id = c.user_id
     WHERE c.post_id = $1
     ORDER BY c.created_at`,
    [postId]
  );
  return result.rows;
}

async function createComment({ postId, userId, content }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `INSERT INTO comments (post_id, user_id, content) VALUES ($1, $2, $3) RETURNING id`,
      [postId, userId, content]
    );
    await client.query(`UPDATE posts SET comment_count = comment_count + 1 WHERE id = $1`, [postId]);
    await client.query('COMMIT');
    return result.rows[0].id;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function findComment(id) {
  const result = await pool.query(`SELECT id, post_id, user_id FROM comments WHERE id = $1`, [id]);
  return result.rows[0] || null;
}

async function deleteComment(comment) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`DELETE FROM comments WHERE id = $1`, [comment.id]);
    await client.query(`UPDATE posts SET comment_count = GREATEST(comment_count - 1, 0) WHERE id = $1`, [comment.post_id]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  findPosts,
  findPostById,
  increaseView,
  createPost,
  updatePost,
  deletePost,
  findPostOwner,
  toggleLike,
  findComments,
  createComment,
  findComment,
  deleteComment,
};
