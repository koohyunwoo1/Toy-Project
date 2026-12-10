import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import HomePage from "./pages/HomePage";
import StockDetailPage from "./pages/StockDetailPage";
import CalendarPage from "./pages/CalendarPage";
import MarketPage from "./pages/MarketPage";
import SectorPage from "./pages/SectorPage";
import CommunityPage from "./pages/CommunityPage";
import PostDetailPage from "./pages/PostDetailPage";
import PostEditorPage from "./pages/PostEditorPage";
import FeedDetailPage from "./pages/FeedDetailPage";
import { ProtectedRoute, GuestRoute } from "./components/layout/ProtectedRoute";
import { useAuthStore } from "./stores/authStore";

function App() {
  const initialized = useAuthStore((state) => state.initialized);
  const init = useAuthStore((state) => state.init);

  // 새로고침해도 로그인 유지: 쿠키로 /auth/me 확인
  useEffect(() => {
    init();
  }, [init]);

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
        <Route path="/market/:kind/:no" element={<ProtectedRoute><SectorPage /></ProtectedRoute>} />
        <Route path="/calendar" element={<ProtectedRoute><CalendarPage /></ProtectedRoute>} />
        <Route path="/community" element={<ProtectedRoute><CommunityPage /></ProtectedRoute>} />
        <Route path="/community/write" element={<ProtectedRoute><PostEditorPage /></ProtectedRoute>} />
        <Route path="/community/:id" element={<ProtectedRoute><PostDetailPage /></ProtectedRoute>} />
        <Route path="/community/:id/edit" element={<ProtectedRoute><PostEditorPage /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
