
const authService = require('../services/authService');
const crypto = require('crypto');
const kakaoClient = require('../clients/kakaoClient');
const { issueToken, clearToken } = require('../middlewares/auth');

const FRONTEND_URL = process.env.FRONTEND_URL || process.env.CORS_ORIGIN || 'http://localhost:5173';
const STATE_COOKIE = 'oauth_state';

// 에러는 Express 5가 errorHandler로 넘겨준다 (AppError의 status 사용)

async function signup(req, res) {
  const user = await authService.signup(req.body ?? {});

  res.status(201).json({
    success: true,
    message: '회원가입 성공',
    user,
  });
}

async function login(req, res) {
  const user = await authService.login(req.body ?? {});
  issueToken(res, user.id);

  res.json({
    success: true,
    message: '로그인 성공',
    user,
  });
}

async function logout(req, res) {
  clearToken(res);
  res.json({ success: true });
}

async function me(req, res) {
  const user = await authService.getMe(req.userId);
  res.json({ success: true, user });
}

// 1) 카카오 로그인 화면으로 보냄. state 로 요청 위조(CSRF)를 막는다
async function kakaoStart(req, res) {
  if (!kakaoClient.isConfigured()) {
    return res.redirect(`${FRONTEND_URL}/login?error=kakao_not_configured`);
  }

  const state = crypto.randomBytes(16).toString('hex');
  res.cookie(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 10 * 60 * 1000,
  });
  res.redirect(kakaoClient.authorizeUrl(state));
}

// 2) 카카오가 code 를 들고 돌아옴 → 토큰 교환 → 사용자 조회/가입 → 로그인 쿠키 발급
async function kakaoCallback(req, res) {
  const { code, state, error } = req.query;
  const savedState = req.cookies?.[STATE_COOKIE];
  res.clearCookie(STATE_COOKIE);

  if (error) {
    return res.redirect(`${FRONTEND_URL}/login?error=kakao_cancelled`);
  }
  if (!code || !state || state !== savedState) {
    return res.redirect(`${FRONTEND_URL}/login?error=kakao_state`);
  }

  try {
    const accessToken = await kakaoClient.exchangeCode(code);
    const profile = await kakaoClient.fetchProfile(accessToken);
    const user = await authService.loginWithSocial('kakao', profile);
    issueToken(res, user.id);
    res.redirect(`${FRONTEND_URL}/`);
  } catch (err) {
    console.error('[kakao]', err.message);
    res.redirect(`${FRONTEND_URL}/login?error=kakao_failed`);
  }
}

function providers(req, res) {
  res.json({ success: true, kakao: kakaoClient.isConfigured() });
}

// 회원 탈퇴 (개인정보처리방침의 파기 절차)
async function withdraw(req, res) {
  await authService.withdraw(req.userId);
  clearToken(res);
  res.json({ success: true });
}

module.exports = {
  withdraw,
  kakaoStart,
  kakaoCallback,
  providers,
  signup,
  login,
  logout,
  me,
};
