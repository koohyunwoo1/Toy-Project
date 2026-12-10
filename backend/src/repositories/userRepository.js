
const pool = require('../config/db');

async function findByEmail(email) {
  const result = await pool.query(
    `SELECT id, username, email, password
     FROM users
     WHERE email = $1`,
    [email]
  );

  return result.rows[0] || null;
}

async function findById(id) {
  const result = await pool.query(
    `SELECT id, username, email, profile_image_url FROM users WHERE id = $1`,
    [id]
  );

  return result.rows[0] || null;
}

async function createUser({ username, email, password }) {
  const result = await pool.query(
    `INSERT INTO users (
       username,
       email,
       password,
       created_at,
       updated_at
     )
     VALUES (
       $1,
       $2,
       $3,
       TO_CHAR(NOW() AT TIME ZONE 'Asia/Seoul', 'YYYYMMDDHH24MISS'),
       TO_CHAR(NOW() AT TIME ZONE 'Asia/Seoul', 'YYYYMMDDHH24MISS')
     )
     RETURNING id, username, email, created_at, updated_at`,
    [username, email, password]
  );

  return result.rows[0];
}

async function findByIdentity(provider, providerUserId) {
  const result = await pool.query(
    `SELECT u.id, u.username, u.email, u.profile_image_url
     FROM user_identities i JOIN users u ON u.id = i.user_id
     WHERE i.provider = $1 AND i.provider_user_id = $2`,
    [provider, providerUserId]
  );
  return result.rows[0] || null;
}

// 소셜 가입: 사용자 생성 + 계정 연결을 한 트랜잭션으로
async function createSocialUser({ provider, providerUserId, username, email, profileImageUrl }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `INSERT INTO users (username, email, password, profile_image_url, created_at, updated_at)
       VALUES ($1, $2, NULL, $3,
               TO_CHAR(NOW() AT TIME ZONE 'Asia/Seoul', 'YYYYMMDDHH24MISS'),
               TO_CHAR(NOW() AT TIME ZONE 'Asia/Seoul', 'YYYYMMDDHH24MISS'))
       RETURNING id, username, email, profile_image_url`,
      [username, email, profileImageUrl]
    );
    const user = result.rows[0];
    await client.query(
      `INSERT INTO user_identities (provider, provider_user_id, user_id) VALUES ($1, $2, $3)`,
      [provider, providerUserId, user.id]
    );
    await client.query('COMMIT');
    return user;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function linkIdentity({ provider, providerUserId, userId }) {
  await pool.query(
    `INSERT INTO user_identities (provider, provider_user_id, user_id) VALUES ($1, $2, $3)
     ON CONFLICT DO NOTHING`,
    [provider, providerUserId, userId]
  );
}

// 소셜 로그인 때 받은 프로필 반영. 사용자가 직접 바꾼 닉네임은 덮어쓰지 않도록 기본값일 때만 교체
async function refreshSocialProfile(userId, { nickname, profileImageUrl, defaultName }) {
  const result = await pool.query(
    `UPDATE users
     SET username = CASE WHEN username = $4 AND $2::text IS NOT NULL THEN $2 ELSE username END,
         profile_image_url = COALESCE($3, profile_image_url)
     WHERE id = $1
     RETURNING id, username, email, profile_image_url`,
    [userId, nickname, profileImageUrl, defaultName]
  );
  return result.rows[0];
}

// 회원 탈퇴: 계정과 관심종목·글·댓글·좋아요·소셜 연결을 모두 지운다 (FK ON DELETE CASCADE)
// 남의 글에 남긴 좋아요·댓글이 사라지므로 그 글의 숫자를 먼저 맞춰 둔다
async function deleteUser(userId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `UPDATE posts p SET like_count = GREATEST(p.like_count - 1, 0)
       FROM post_likes l WHERE l.post_id = p.id AND l.user_id = $1 AND p.user_id <> $1`,
      [userId]
    );
    await client.query(
      `UPDATE posts p SET comment_count = GREATEST(p.comment_count - c.cnt, 0)
       FROM (SELECT post_id, COUNT(*)::int AS cnt FROM comments WHERE user_id = $1 GROUP BY post_id) c
       WHERE c.post_id = p.id AND p.user_id <> $1`,
      [userId]
    );
    const result = await client.query('DELETE FROM users WHERE id = $1', [userId]);
    await client.query('COMMIT');
    return result.rowCount > 0;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  deleteUser,
  refreshSocialProfile,
  findByIdentity,
  createSocialUser,
  linkIdentity,
  findByEmail,
  findById,
  createUser,
};
