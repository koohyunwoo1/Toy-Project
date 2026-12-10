import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuthStore } from "../../stores/authStore";
import KakaoButton from "./KakaoButton";

function SignUpForm() {
  const signup = useAuthStore((state) => state.signup);
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await signup({ username, email, password });

      alert("회원가입 성공! 로그인해 주세요.");
      navigate("/login");
    } catch (error) {
      setError(error.response?.data?.message || "회원가입에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <h1>회원가입</h1>
      <p className="auth-sub">3초면 끝나요. 카카오로 바로 시작할 수도 있어요.</p>

      <KakaoButton />
      <div className="auth-divider">
        <span>또는 이메일로 가입</span>
      </div>

      <div className="field">
        <label htmlFor="username">닉네임</label>
        <input
          id="username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          maxLength={50}
          required
        />
      </div>

      <div className="field">
        <label htmlFor="signup-email">이메일</label>
        <input
          id="signup-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </div>

      <div className="field">
        <label htmlFor="signup-password">비밀번호</label>
        <input
          id="signup-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          minLength={8}
          placeholder="8자 이상"
          required
        />
      </div>

      {error && <p className="form-error">{error}</p>}

      <button type="submit" className="btn-primary btn-block" disabled={loading}>
        {loading ? "가입 중..." : "회원가입"}
      </button>

      <p className="auth-switch">
        이미 계정이 있나요? <Link to="/login">로그인</Link>
      </p>
    </form>
  );
}

export default SignUpForm;
