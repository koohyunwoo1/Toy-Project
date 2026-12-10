import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { errorMessage } from "../../api/http";
import { useAuthStore } from "../../stores/authStore";

// 프로필 버튼 → 닉네임 + 로그아웃 메뉴
function UserMenu() {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const withdraw = useAuthStore((state) => state.withdraw);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (event.type === "keydown" ? event.key === "Escape" : !boxRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    navigate("/login");
  };

  const handleWithdraw = async () => {
    setOpen(false);
    const ok = window.confirm(
      "정말 탈퇴할까요?\n\n관심종목, 작성한 글·댓글, 좋아요가 모두 바로 삭제되고 되돌릴 수 없어요."
    );
    if (!ok) return;
    try {
      await withdraw();
      window.alert("탈퇴가 완료됐어요. 그동안 이용해 주셔서 감사합니다.");
      navigate("/");
    } catch (err) {
      window.alert(errorMessage(err, "탈퇴하지 못했어요. 잠시 후 다시 시도해 주세요."));
    }
  };

  return (
    <div className="user-menu" ref={boxRef}>
      <button type="button" className="user-menu-button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="menu">
        {user.profile_image_url ? (
          <img className="app-avatar" src={user.profile_image_url} alt="" />
        ) : (
          <span className="app-avatar">{user.username.charAt(0).toUpperCase()}</span>
        )}
        <span className="app-username">{user.username}</span>
      </button>

      {open && (
        <div className="user-menu-panel" role="menu">
          <div className="user-menu-name">
            <strong>{user.username}</strong>
            {user.email && <span>{user.email}</span>}
          </div>
          <button type="button" role="menuitem" onClick={handleLogout}>
            로그아웃
          </button>
          {user.isAdmin && (
            <Link to="/admin/visits" role="menuitem" className="user-menu-link" onClick={() => setOpen(false)}>
              방문 통계
            </Link>
          )}
          <Link to="/privacy" role="menuitem" className="user-menu-link" onClick={() => setOpen(false)}>
            개인정보처리방침
          </Link>
          <button type="button" role="menuitem" className="user-menu-danger" onClick={handleWithdraw}>
            회원 탈퇴
          </button>
        </div>
      )}
    </div>
  );
}

export default UserMenu;
