import { useEffect, useState } from "react";
import { request } from "../../lib/api.js";

const navigation = [
  { label: "Dashboard", icon: "grid" },
  { label: "Projects", icon: "folder" },
  { label: "Tasks", icon: "check" },
  { label: "Notifications", icon: "clock" },
  { label: "Teams", icon: "users", roles: ["Admin", "Project Manager"] },
  { label: "Users", icon: "user", roles: ["Admin"] },
  { label: "Activity", icon: "clock" },
  { label: "Profile", icon: "profile" },
  { label: "Settings", icon: "settings", roles: ["Admin"] },
];

const iconPaths = {
  grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
  folder: <><path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H10l2 2h7.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" /><path d="M3.5 10h17" /></>,
  check: <><rect x="4" y="4" width="16" height="17" rx="2" /><path d="M8 3v3m8-3v3M8 11h8m-8 4h5" /></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M5 21a7 7 0 0 1 14 0" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  profile: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1-.1 1.8Z" /></>,
  logout: <><path d="M10 17l5-5-5-5m5 5H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
};

function Icon({ name, size = 19 }) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.7"
      viewBox="0 0 24 24"
      width={size}
    >
      {iconPaths[name]}
    </svg>
  );
}

export default function WorkspaceLayout({
  activePage,
  children,
  onLogout,
  onNavigate,
  settingsError,
  user,
  workspaceName,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);

  const visibleNavigation = navigation.filter(
    (item) => !item.roles || item.roles.includes(user.role),
  );

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  function navigateTo(page) {
    onNavigate(page);
    setMenuOpen(false);
  }

  async function handleLogout() {
    setLogoutBusy(true);
    let logoutMessage = "";
    try {
      await request("/auth/logout", {
        token: window.localStorage.getItem("ptm-session-token"),
        method: "POST",
      });
    } catch (error) {
      logoutMessage = `${error.message} Your local session was cleared.`;
    } finally {
      setLogoutBusy(false);
      setMenuOpen(false);
      onLogout(logoutMessage);
    }
  }

  return (
    <div className="app-shell">
      <header className="app-topbar">
        <button
          aria-label="Go to dashboard"
          className="workspace-brand"
          onClick={() => navigateTo("Dashboard")}
          type="button"
        >
          <span className="workspace-brand-mark">P</span>
          <span className="workspace-brand-name">{workspaceName}</span>
        </button>
        <div className="topbar-right">
          <span className="topbar-user">
            <span className="topbar-avatar">
              {user.name?.slice(0, 1).toUpperCase()}
            </span>
            <span>{user.name}</span>
          </span>
          <button
            aria-expanded={menuOpen}
            aria-controls="navigation-menu"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            className={`menu-toggle ${menuOpen ? "is-open" : ""}`}
            onClick={() => setMenuOpen((open) => !open)}
            type="button"
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </header>

      <main className="app-content">
        {settingsError && (
          <div className="error-message" role="alert">
            Could not load workspace settings: {settingsError}
          </div>
        )}
        <div className="app-content-inner">{children}</div>
      </main>

      <div
        aria-hidden={!menuOpen}
        className={`menu-backdrop ${menuOpen ? "is-visible" : ""}`}
        onClick={() => setMenuOpen(false)}
      />
      <aside
        aria-label="Workspace navigation"
        aria-modal="true"
        className={`navigation-drawer ${menuOpen ? "is-open" : ""}`}
        id="navigation-menu"
        inert={!menuOpen}
        role="dialog"
      >
        <div className="drawer-heading">
          <div className="drawer-user">
            <span className="drawer-avatar">
              {user.name?.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <strong>{user.name}</strong>
              <span>{user.role}</span>
            </div>
          </div>
          <button
            aria-label="Close navigation menu"
            className="drawer-close"
            onClick={() => setMenuOpen(false)}
            type="button"
          >
            ×
          </button>
        </div>
        <p className="drawer-label">WORKSPACE</p>
        <nav className="drawer-nav">
          {visibleNavigation.map((item) => (
            <button
              aria-current={activePage === item.label ? "page" : undefined}
              className={`drawer-link ${activePage === item.label ? "active" : ""}`}
              key={item.label}
              onClick={() => navigateTo(item.label)}
              type="button"
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="drawer-footer">
          <div className="drawer-divider" />
          <button
            className="drawer-link signout-link"
            disabled={logoutBusy}
            onClick={handleLogout}
            type="button"
          >
            <Icon name="logout" />
            <span>{logoutBusy ? "Signing out..." : "Sign out"}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
