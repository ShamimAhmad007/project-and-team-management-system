import { useEffect, useState } from "react";
import AuthPage from "./components/AuthPage.jsx";
import Dashboard from "./components/Dashboard.jsx";
import { request } from "./lib/api.js";

const TOKEN_KEY = "ptm-session-token";

export default function App() {
  const [session, setSession] = useState(null);
  const [storedToken] = useState(() => window.localStorage.getItem(TOKEN_KEY));
  const [checkingSession, setCheckingSession] = useState(Boolean(storedToken));
  const [notice, setNotice] = useState("");
  // const [adduser, setadduser] = useState(false);
  // Add  users in teams and assign them the tasks
  useEffect(() => {
    if (!storedToken) return undefined;

    let active = true;
    request("/auth/me", { token: storedToken })
      .then((result) => {
        if (active) setSession({ token: storedToken, user: result.user });
      })
      .catch((error) => {
        window.localStorage.removeItem(TOKEN_KEY);
        if (active) {
          setNotice(
            error.status === 401
              ? "Your session expired. Please sign in again."
              : error.message,
          );
        }
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, [storedToken]);

  function handleAuthenticated(result) {
    window.localStorage.setItem(TOKEN_KEY, result.token);
    setSession({ token: result.token, user: result.user });
    setNotice("");
  }

  function handleLogout(message = "") {
    window.localStorage.removeItem(TOKEN_KEY);
    setSession(null);
    setNotice(message);
  }

  function handleProfileUpdated(user) {
    setSession((current) => ({ ...current, user }));
  }

  if (checkingSession) {
    return (
      <main className="loading-screen">
        <span className="brand-mark">P</span>
        <p>Loading your workspace...</p>
      </main>
    );
  }

  return session ? (
    <Dashboard
      session={session}
      onLogout={handleLogout}
      onProfileUpdated={handleProfileUpdated}
    />
  ) : (
    <AuthPage onAuthenticated={handleAuthenticated} notice={notice} />
  );
}
