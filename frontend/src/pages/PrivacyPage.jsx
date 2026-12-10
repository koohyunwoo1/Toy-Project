import { Link } from "react-router-dom";
import Brand from "../components/layout/Brand";
import ThemeToggle from "../components/layout/ThemeToggle";
import { BRAND_NAME, PRIVACY_CONTACT } from "../utils/brand";

// 개인정보처리방침 (로그인 없이 볼 수 있음)
// 내용을 바꾸면 EFFECTIVE_DATE 도 바꿀 것
const EFFECTIVE_DATE = "2026년 12월 11일";

function PrivacyPage() {
  return (
    <div className="legal-page">
      <header className="legal-header">
        <Brand />
        <ThemeToggle />
      </header>

      <article className="card legal-body">
        <span className="eyebrow">PRIVACY</span>
        <h1>개인정보처리방침</h1>
        <p className="muted">시행일: {EFFECTIVE_DATE}</p>

        <p>
          {BRAND_NAME}(이하 &lsquo;서비스&rsquo;)는 개인이 비상업적 목적으로 운영하는 포트폴리오 서비스입니다. 서비스는
          「개인정보 보호법」에 따라 이용자의 개인정보를 아래와 같이 처리합니다.
        </p>

        <h2>1. 수집하는 개인정보와 수집 방법</h2>
        <table className="legal-table">
          <thead>
            <tr>
              <th>구분</th>
              <th>항목</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>이메일 회원가입</td>
              <td>닉네임, 이메일, 비밀번호(복원할 수 없는 방식으로 암호화해 저장)</td>
            </tr>
            <tr>
              <td>카카오 로그인</td>
              <td>카카오 회원번호, 닉네임, 프로필 사진 주소, 이메일(동의하고 카카오에서 인증된 경우에만)</td>
            </tr>
            <tr>
              <td>서비스 이용 중</td>
              <td>관심종목, 작성한 글·댓글, 좋아요</td>
            </tr>
            <tr>
              <td>자동 생성</td>
              <td>접속 IP, 접속 일시, 브라우저 정보(서버 접속 기록), 로그인 유지용 쿠키</td>
            </tr>
          </tbody>
        </table>

        <h2>2. 이용 목적</h2>
        <ul>
          <li>회원 식별, 로그인과 로그인 상태 유지</li>
          <li>관심종목 공시 피드, 커뮤니티 글·댓글 등 서비스 기능 제공</li>
          <li>오류 확인, 부정 이용 방지 등 서비스 운영과 보안</li>
        </ul>
        <p>광고, 마케팅, 판매 목적으로는 이용하지 않습니다.</p>

        <h2>3. 보유 기간과 파기</h2>
        <ul>
          <li>회원 정보와 이용 중 생긴 정보는 <strong>회원 탈퇴 즉시</strong> 데이터베이스에서 삭제합니다.</li>
          <li>서버 접속 기록은 보안 목적으로 최대 3개월 보관한 뒤 삭제합니다.</li>
          <li>로그인 쿠키는 최대 7일 뒤 자동으로 만료되고, 로그아웃하면 바로 지워집니다.</li>
        </ul>

        <h2>4. 제3자 제공</h2>
        <p>이용자의 개인정보를 제3자에게 제공하지 않습니다. 법령에 따라 요구되는 경우만 예외로 합니다.</p>

        <h2>5. 처리 위탁과 국외 이전</h2>
        <p>서비스 운영을 위해 아래 업체의 클라우드에 개인정보를 저장합니다. 이 업체들은 서비스 운영 외의 목적으로 개인정보를 이용하지 않습니다.</p>
        <table className="legal-table">
          <thead>
            <tr>
              <th>업체 (국가)</th>
              <th>위탁 업무</th>
              <th>이전 항목</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Neon, Inc. (미국, AWS 미국 동부 리전)</td>
              <td>데이터베이스 보관</td>
              <td>1번의 회원 정보와 서비스 이용 정보</td>
            </tr>
            <tr>
              <td>Oracle Corporation (일본 오사카 리전)</td>
              <td>서버 운영</td>
              <td>서버 접속 기록, 처리 중인 요청 정보</td>
            </tr>
          </tbody>
        </table>
        <p className="muted">
          이전 시기와 방법: 서비스 이용 시 암호화된 네트워크로 전송. 보유 기간은 3번과 같습니다. 국외 이전을 원하지 않으면 가입하지 않거나
          탈퇴할 수 있으며, 이 경우 서비스를 이용할 수 없습니다.
        </p>

        <h2>6. 이용자의 권리</h2>
        <ul>
          <li>내 정보는 화면 오른쪽 위 프로필 메뉴에서 확인할 수 있습니다.</li>
          <li>
            프로필 메뉴의 <strong>회원 탈퇴</strong>로 언제든 계정과 관련 정보를 삭제할 수 있습니다.
          </li>
          <li>카카오 로그인 연결은 카카오 계정 설정(연결된 서비스 관리)에서도 끊을 수 있습니다.</li>
          <li>열람·정정·삭제·처리 정지 요청은 아래 연락처로 할 수 있으며, 지체 없이 처리합니다.</li>
        </ul>

        <h2>7. 안전성 확보 조치</h2>
        <ul>
          <li>비밀번호는 단방향 암호화(bcrypt)로 저장합니다.</li>
          <li>모든 통신은 HTTPS로 암호화하고, 로그인 쿠키는 스크립트에서 읽을 수 없게(HttpOnly) 설정합니다.</li>
          <li>데이터베이스 접근 정보는 서버 환경 변수로만 관리합니다.</li>
        </ul>

        <h2>8. 개인정보 보호책임자</h2>
        <p>
          운영자(개인) · 연락처: {PRIVACY_CONTACT || "운영자 연락처를 utils/brand.js 의 PRIVACY_CONTACT 에 입력해 주세요"}
        </p>
        <p className="muted">
          개인정보 침해 신고·상담: 개인정보침해신고센터(privacy.kisa.or.kr, 국번 없이 118), 개인정보분쟁조정위원회(kopico.go.kr,
          1833-6972)
        </p>

        <h2>9. 방침 변경</h2>
        <p>이 방침이 바뀌면 시행 7일 전부터 이 페이지에 알립니다.</p>

        <p className="legal-back">
          <Link to="/">← 처음으로</Link>
        </p>
      </article>
    </div>
  );
}

export default PrivacyPage;
