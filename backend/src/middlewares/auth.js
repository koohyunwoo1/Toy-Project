const jwt = require('jsonwebtoken');
const AppError = require('../utils/AppError');

const COOKIE_NAME = 'token';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function issueToken(res, userId) {
  const token = jwt.sign({ sub: String(userId) }, process.env.JWT_SECRET, { expiresIn: '7d' });

  res.cookie(COOKIE_NAME, token, {
    httpOnly: true, // JS에서 읽을 수 없게 해서 XSS로 토큰이 새는 것을 막음
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: MAX_AGE_MS,
  });
}

function clearToken(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
}

function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];

  if (!token) {
    throw new AppError(401, '로그인이 필요합니다.');
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = payload.sub;
    next();
  } catch {
    throw new AppError(401, '로그인이 만료되었습니다. 다시 로그인해 주세요.');
  }
}

module.exports = { issueToken, clearToken, requireAuth };
