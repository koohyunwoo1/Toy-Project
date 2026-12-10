
const bcrypt = require('bcryptjs');
const userRepository = require('../repositories/userRepository');
const AppError = require('../utils/AppError');
const { isAdmin } = require('../utils/admin');

async function signup({ username, email, password }) {
  username = username?.trim();
  email = email?.trim().toLowerCase();

  if (!username || !email || !password) {
    throw new AppError(400, '모든 항목을 입력해 주세요.');
  }

  if (username.length > 50) {
    throw new AppError(400, '닉네임은 50자 이하여야 합니다.');
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError(400, '올바른 이메일을 입력해 주세요.');
  }

  if (typeof password !== 'string' || password.length < 8) {
    throw new AppError(400, '비밀번호는 8자 이상이어야 합니다.');
  }

  // bcrypt 입력 길이 제한을 고려
  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new AppError(400, '비밀번호가 너무 깁니다.');
  }

  const existingUser = await userRepository.findByEmail(email);

  if (existingUser) {
    throw new AppError(409, '이미 가입된 이메일입니다.');
  }

  // 비밀번호 원문 대신 해시를 저장
  const hashedPassword = await bcrypt.hash(password, 12);

  try {
    return await userRepository.createUser({
      username,
      email,
      password: hashedPassword,
    });
  } catch (error) {
    // 동시에 같은 이메일로 가입하면 위 중복 확인을 둘 다 통과할 수 있음 → DB UNIQUE 위반으로 잡는다
    if (error.code === '23505') {
      throw new AppError(409, '이미 가입된 이메일입니다.');
    }
    throw error;
  }
}

async function login({ email, password }) {
  email = email?.trim().toLowerCase();

  if (!email || typeof password !== 'string' || !password) {
    throw new AppError(400, '이메일과 비밀번호를 입력해 주세요.');
  }

  const user = await userRepository.findByEmail(email);

  // 카카오로만 가입한 계정은 비밀번호가 없다
  if (!user || !user.password) {
    throw new AppError(401, '이메일 또는 비밀번호가 올바르지 않습니다.');
  }

  const isPasswordValid = await bcrypt.compare(
    password,
    user.password
  );

  if (!isPasswordValid) {
    throw new AppError(401, '이메일 또는 비밀번호가 올바르지 않습니다.');
  }

  // 응답에는 비밀번호 해시를 포함하지 않음
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    isAdmin: isAdmin(user.id),
  };
}

async function getMe(userId) {
  const user = await userRepository.findById(userId);

  if (!user) {
    throw new AppError(401, '사용자를 찾을 수 없습니다. 다시 로그인해 주세요.');
  }

  return { ...user, isAdmin: isAdmin(user.id) };
}

// 소셜 로그인: 이미 연결된 계정 → 그대로, 인증된 같은 이메일 계정 → 연결, 없으면 새로 가입
const DEFAULT_SOCIAL_NAME = '카카오 사용자';

async function loginWithSocial(provider, profile) {
  const linked = await userRepository.findByIdentity(provider, profile.providerUserId);
  if (linked) {
    return userRepository.refreshSocialProfile(linked.id, {
      nickname: profile.nickname?.slice(0, 50) || null,
      profileImageUrl: profile.profileImageUrl,
      defaultName: DEFAULT_SOCIAL_NAME,
    });
  }

  if (profile.email) {
    const existing = await userRepository.findByEmail(profile.email);
    if (existing) {
      await userRepository.linkIdentity({ provider, providerUserId: profile.providerUserId, userId: existing.id });
      return { id: existing.id, username: existing.username, email: existing.email };
    }
  }

  return userRepository.createSocialUser({
    provider,
    providerUserId: profile.providerUserId,
    username: (profile.nickname || DEFAULT_SOCIAL_NAME).slice(0, 50),
    email: profile.email,
    profileImageUrl: profile.profileImageUrl,
  });
}

async function withdraw(userId) {
  const deleted = await userRepository.deleteUser(userId);
  if (!deleted) throw new AppError(404, '이미 탈퇴했거나 없는 계정입니다.');
}

module.exports = {
  withdraw,
  loginWithSocial,
  signup,
  login,
  getMe,
};
