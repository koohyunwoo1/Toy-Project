import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "../../stores/authStore";
import AppLayout from "./AppLayout";
import { returnPath } from "../../utils/returnPath";

// 로그인한 사용자만 접근, 공통 레이아웃 적용. 로그인 화면으로 보낼 때 원래 가려던 주소를 함께 넘긴다
export function ProtectedRoute({ children }) {
  const user = useAuthStore((state) => state.user);
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <AppLayout>{children}</AppLayout>;
}

// 이미 로그인했다면 로그인·회원가입 화면 대신 원래 가려던 곳(없으면 홈)으로
export function GuestRoute({ children }) {
  const user = useAuthStore((state) => state.user);
  const location = useLocation();
  if (user) return <Navigate to={returnPath(location)} replace />;
  return children;
}
