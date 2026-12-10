// 카카오 로그인 (https://developers.kakao.com) — KAKAO_REST_API_KEY 필요
function config() {
  return {
    clientId: process.env.KAKAO_REST_API_KEY,
    clientSecret: process.env.KAKAO_CLIENT_SECRET, // 콘솔에서 Client Secret 을 켰을 때만
    redirectUri: process.env.KAKAO_REDIRECT_URI || 'http://localhost:5000/api/auth/kakao/callback',
  };
}

function isConfigured() {
  return Boolean(process.env.KAKAO_REST_API_KEY);
}

function authorizeUrl(state) {
  const { clientId, redirectUri } = config();
  const params = new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: redirectUri, state });
  // 이미 연결된 사용자에게 새 동의항목(닉네임 등)을 추가로 받으려면 scope 로 요청해야 한다
  // 콘솔 동의항목에 설정하지 않은 항목을 넣으면 KOE205 에러가 나니, 설정한 항목만 적을 것
  if (process.env.KAKAO_SCOPE) params.set('scope', process.env.KAKAO_SCOPE);
  return `https://kauth.kakao.com/oauth/authorize?${params}`;
}

async function exchangeCode(code) {
  const { clientId, clientSecret, redirectUri } = config();
  const body = new URLSearchParams({ grant_type: 'authorization_code', client_id: clientId, redirect_uri: redirectUri, code });
  if (clientSecret) body.set('client_secret', clientSecret);

  const response = await fetch('https://kauth.kakao.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' },
    body,
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(`카카오 토큰 발급 실패: ${data.error_description || data.error || response.status}`);
  }
  return data.access_token;
}

async function fetchProfile(accessToken) {
  const response = await fetch('https://kapi.kakao.com/v2/user/me', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(`카카오 사용자 정보 조회 실패: ${data.msg || response.status}`);
  }

  const account = data.kakao_account || {};
  const verifiedEmail = account.is_email_valid && account.is_email_verified ? account.email : null;

  return {
    providerUserId: String(data.id),
    nickname: account.profile?.nickname || data.properties?.nickname || null,
    profileImageUrl: account.profile?.profile_image_url || null,
    email: verifiedEmail ? verifiedEmail.toLowerCase() : null,
  };
}

module.exports = { isConfigured, authorizeUrl, exchangeCode, fetchProfile };
