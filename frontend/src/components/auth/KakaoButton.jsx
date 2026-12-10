// 카카오 로그인 버튼 (카카오 디자인 가이드: 노란 배경 #FEE500, 검정 심볼)
const KAKAO_LOGIN_URL = `${import.meta.env.VITE_API_BASE_URL || ''}/api/auth/kakao`;

function KakaoButton({ label = "카카오로 시작하기" }) {
  return (
    <a href={KAKAO_LOGIN_URL} className="kakao-button">
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#000"
          d="M12 3C6.48 3 2 6.5 2 10.82c0 2.79 1.86 5.24 4.66 6.62l-.95 3.48c-.08.3.26.54.52.37l4.15-2.74c.53.06 1.07.1 1.62.1 5.52 0 10-3.5 10-7.83C22 6.5 17.52 3 12 3z"
        />
      </svg>
      {label}
    </a>
  );
}

export default KakaoButton;
