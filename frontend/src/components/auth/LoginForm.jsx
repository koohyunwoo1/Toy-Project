import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { returnPath } from "../../utils/returnPath";
import { useAuthStore } from "../../stores/authStore";
import KakaoButton from "./KakaoButton";

// 카카오 로그인 실패 시 백엔드가 ?error= 로 돌려보낸다
const OAUTH_ERRORS = {
  kakao_not_configured: "카카오 로그인이 아직 설정되지 않았어요. (backend/.env 의 KAKAO_REST_API_KEY)",
  kakao_cancelled: "카카오 로그인을 취소했어요.",
  kakao_state: "로그인 요청이 만료되었어요. 다시 시도해 주세요.",
  kakao_failed: "카카오 로그인에 실패했어요. 잠시 후 다시 시도해 주세요.",
};

function LoginForm() {
  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(OAUTH_ERRORS[params.get("error")] || "");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login({ email, password });
      navigate(returnPath(location), { replace: true });
    } catch (error) {
      setError(error.response?.data?.message || "로그인에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <h1>로그인</h1>
      <p className="auth-sub">다시 오신 걸 환영해요.</p>

      <KakaoButton label="카카오로 로그인" />
      <div className="auth-divider">
        <span>또는 이메일로 로그인</span>
      </div>

      <div className="field">
        <label htmlFor="login-email">이메일</label>
        <input
          id="login-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </div>

      <div className="field">
        <label htmlFor="login-password">비밀번호</label>
        <input
          id="login-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </div>

      {error && <p className="form-error">{error}</p>}

      <button type="submit" className="btn-primary btn-block" disabled={loading}>
        {loading ? "로그인 중..." : "로그인"}
      </button>

      <p className="auth-switch">
        계정이 없나요? <Link to="/signup">회원가입</Link>
      </p>
    </form>
  );
}

export default LoginForm;
