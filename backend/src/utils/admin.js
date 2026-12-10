// 관리자 = 서버 .env 의 ADMIN_USER_IDS 에 적힌 회원번호 (쉼표로 여러 명)
// 닉네임은 중복될 수 있어서 회원번호로만 판단한다
function adminIds() {
  return new Set(
    String(process.env.ADMIN_USER_IDS || '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean)
  );
}

function isAdmin(userId) {
  return userId != null && adminIds().has(String(userId));
}

module.exports = { isAdmin };
