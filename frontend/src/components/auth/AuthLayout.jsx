import Brand from "../layout/Brand";
import ThemeToggle from "../layout/ThemeToggle";

// 로그인·회원가입 공통 레이아웃 (왼쪽 소개 + 오른쪽 폼)
function AuthLayout({ children }) {
  return (
    <main className="auth-page">
      <section className="auth-intro">
        <Brand className="auth-logo" />
        <h2>
          관심종목 소식,
          <br />
          <span>한 곳에서 빠르게.</span>
        </h2>
        <ul>
          <li>DART 공시와 뉴스를 자동으로 모아 드려요</li>
          <li>일·주·월봉 차트와 경제 일정을 한눈에</li>
          <li>종목별 토론방에서 의견을 나눠 보세요</li>
        </ul>
      </section>
      <section className="auth-panel">
        <div className="auth-panel-tools">
          <ThemeToggle />
        </div>
        {children}
      </section>
    </main>
  );
}

export default AuthLayout;
