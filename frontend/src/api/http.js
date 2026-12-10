
import axios from 'axios';

const http = axios.create({
  // 비워 두면 같은 도메인의 /api 로 요청한다 (배포: Nginx 가 백엔드로 넘겨 줌)
  baseURL: `${import.meta.env.VITE_API_BASE_URL || ''}/api`,
  withCredentials: true, // 로그인 쿠키(httpOnly)를 함께 보냄
  headers: {
    'Content-Type': 'application/json',
  },
});

export function errorMessage(error, fallback = '요청에 실패했습니다.') {
  return error.response?.data?.message || fallback;
}

export default http;
