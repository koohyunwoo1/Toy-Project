import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import HomePage from "./pages/HomePage";
import StockDetailPage from "./pages/StockDetailPage";
import CalendarPage from "./pages/CalendarPage";
import MarketPage from "./pages/MarketPage";
import CommunityPage from "./pages/CommunityPage";
import PostDetailPage from "./pages/PostDetailPage";
import PostEditorPage from "./pages/PostEditorPage";
import FeedDetailPage from "./pages/FeedDetailPage";
import PrivacyPage from "./pages/PrivacyPage";
import AdminVisitsPage from "./pages/AdminVisitsPage";
import { adminApi } from "./api/stockApi";
import { ProtectedRoute, GuestRoute } from "./components/layout/ProtectedRoute";
import { useAuthStore } from "./stores/authStore";

function App() {
  const initialized = useAuthStore((state) => state.initialized);
  const init = useAuthStore((state) => state.init);

  // 새로고침해도 로그인 유지: 쿠키로 /auth/me 확인
  useEffect(() => {
    init();
  }, [init]);

  // 방문자 수 집계: 브라우저마다 하루 한 번만 서버에 알린다
  // 서버가 받은 뒤에만 '오늘 보냄'으로 표시 → 서버가 꺼져 있었으면 다음 접속 때 다시 보낸다
  useEffect(() => {
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
    const KEY = "visitPingOn";
    try {
      if (localStorage.getItem(KEY) === today) return;
    } catch {
      // 저장소를 못 쓰는 브라우저는 매번 보내도 서버가 하루 1명으로 걸러 준다
    }
    adminApi
      .recordVisit()
      .then(() => {
        try {
          localStorage.setItem(KEY, today);
        } catch {
          // 무시
        }
      })
      .catch(() => {});
  }, []);

  if (!initialized) {
    return <div className="app-loading">불러오는 중...</div>;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
        <Route path="/signup" element={<GuestRoute><SignupPage /></GuestRoute>} />
        <Route path="/" element={<HomePage />} />
        <Route path="/stocks/:code" element={<ProtectedRoute><StockDetailPage /></ProtectedRoute>} />
        <Route path="/feed/:id" element={<ProtectedRoute><FeedDetailPage /></ProtectedRoute>} />
        <Route path="/market" element={<ProtectedRoute><MarketPage /></ProtectedRoute>} />
        <Route path="/calendar" element={<ProtectedRoute><CalendarPage /></ProtectedRoute>} />
        <Route path="/community" element={<ProtectedRoute><CommunityPage /></ProtectedRoute>} />
        <Route path="/community/write" element={<ProtectedRoute><PostEditorPage /></ProtectedRoute>} />
        <Route path="/community/:id" element={<ProtectedRoute><PostDetailPage /></ProtectedRoute>} />
        <Route path="/community/:id/edit" element={<ProtectedRoute><PostEditorPage /></ProtectedRoute>} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/admin/visits" element={<ProtectedRoute><AdminVisitsPage /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
