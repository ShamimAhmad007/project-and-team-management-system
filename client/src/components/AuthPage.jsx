import { useState } from "react";
import { request } from "../lib/api.js";

export default function AuthPage({ onAuthenticated, notice }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adminSetupKey, setAdminSetupKey] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isRegistering = mode === "register";

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      const body = { email, password };
      if (isRegistering) {
        body.name = name;
        if (adminSetupKey.trim()) body.adminSetupKey = adminSetupKey.trim();
      }

      const result = await request(
        isRegistering ? "/auth/register" : "/auth/login",
        { method: "POST", body },
      );
      onAuthenticated(result);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function changeMode(nextMode) {
    setMode(nextMode);
    setError("");
    setAdminSetupKey("");
  }

  return (
    <main className="auth-layout">
      <section className="auth-card">
        <div className="auth-logo" aria-label="PTM Workspace">
          <span className="brand-mark" aria-hidden="true">
            P
          </span>
        </div>
        <p className="eyebrow">
          {isRegistering ? "GET STARTED" : "WELCOME BACK"}
        </p>
        <h2>
          {isRegistering ? "Create your account" : "Sign in to your account"}
        </h2>
        <p className="form-subtitle">
          {isRegistering
            ? "Create an account to start using your workspace."
            : "Enter your details to continue to your workspace."}
        </p>

        {notice && (
          <div className="notice" role="status">
            {notice}
          </div>
        )}
        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {isRegistering && (
            <label>
              Full name
              <input
                autoComplete="name"
                maxLength={100}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your name"
                required
                value={name}
              />
            </label>
          )}
          <label>
            Email address
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
              type="email"
              value={email}
            />
          </label>
          <label>
            Password
            <input
              autoComplete={isRegistering ? "new-password" : "current-password"}
              minLength={isRegistering ? 8 : undefined}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={
                isRegistering ? "At least 8 characters" : "Your password"
              }
              required
              type="password"
              value={password}
            />
          </label>
          {isRegistering && (
            <details className="setup-key">
              <summary>Creating the first Admin?</summary>
              <label>
                Admin setup key
                <input
                  autoComplete="off"
                  onChange={(event) => setAdminSetupKey(event.target.value)}
                  placeholder="Optional; provided by the system owner"
                  type="password"
                  value={adminSetupKey}
                />
              </label>
              <span>
                Never share this key. Other registrations become Team Members.
              </span>
            </details>
          )}
          <button className="primary-button" disabled={busy} type="submit">
            {busy
              ? "Please wait..."
              : isRegistering
                ? "Create account"
                : "Sign in"}
          </button>
        </form>

        <p className="switch-mode">
          {isRegistering ? "Already have an account?" : "New to PTM Workspace?"}{" "}
          <button
            onClick={() => changeMode(isRegistering ? "login" : "register")}
            type="button"
          >
            {isRegistering ? "Sign in" : "Create account"}
          </button>
        </p>
        {/* <p className="role-note">
          New accounts are Team Members. An Admin can assign other roles.
        </p> */}
      </section>
    </main>
  );
}
