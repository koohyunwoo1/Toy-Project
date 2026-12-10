import { NavLink } from "react-router-dom";
import Brand from "./Brand";
import HeaderSearch from "./HeaderSearch";
import UserMenu from "./UserMenu";
import ThemeToggle from "./ThemeToggle";
import { CalendarIcon, ChartIcon, ChatIcon, HomeIcon } from "./NavIcons";

const MENU = [
  { to: "/", label: "대시보드", short: "홈", Icon: HomeIcon, end: true },
  { to: "/market", label: "주가", short: "주가", Icon: ChartIcon },
  { to: "/community", label: "커뮤니티", short: "커뮤니티", Icon: ChatIcon },
  { to: "/calendar", label: "경제 캘린더", short: "캘린더", Icon: CalendarIcon },
];

// PC: 상단 메뉴 / 모바일: 하단 탭바
function AppLayout({ children }) {
  return (
    <div className="app-shell">
      <header className="app-header">
        <Brand />

        <nav className="app-nav" aria-label="주요 메뉴">
          {MENU.map(({ to, label, end }) => (
            <NavLink key={to} to={to} end={end}>
              {label}
            </NavLink>
          ))}
        </nav>

        <HeaderSearch />
        <ThemeToggle />
        <UserMenu />
      </header>

      <main className="app-main">{children}</main>

      <nav className="tabbar" aria-label="주요 메뉴">
        {MENU.map(({ to, short, Icon, end }) => (
          <NavLink key={to} to={to} end={end}>
            <Icon />
            <span>{short}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default AppLayout;
