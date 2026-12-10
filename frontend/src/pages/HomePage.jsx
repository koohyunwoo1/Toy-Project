import { useAuthStore } from "../stores/authStore";
import LandingPage from "./LandingPage";
import AppLayout from "../components/layout/AppLayout";
import DashboardPage from "./DashboardPage";

function HomePage() {
  const user = useAuthStore((state) => state.user);

  // 로그인 전에는 랜딩 페이지, 로그인 후에는 대시보드
  if (!user) {
    return <LandingPage />;
  }

  return (
    <AppLayout>
      <DashboardPage />
    </AppLayout>
  );
}

export default HomePage;
