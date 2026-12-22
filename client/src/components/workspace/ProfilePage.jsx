import { useState } from "react";
import { request } from "../../lib/api.js";
import PageHeading from "./PageHeading.jsx";

export default function ProfilePage({ session, onProfileUpdated }) {
  const { user } = session;
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function saveProfile(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const body = { name, email };
      if (newPassword) {
        body.currentPassword = currentPassword;
        body.newPassword = newPassword;
      }
      const result = await request("/users/me", {
        token: session.token,
        method: "PATCH",
        body,
      });
      onProfileUpdated(result.user);
      setName(result.user.name);
      setEmail(result.user.email);
      setCurrentPassword("");
      setNewPassword("");
      setNotice("Profile saved.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeading
        description="Your account information and access level."
        eyebrow="ACCOUNT"
        title="Profile"
      />
      {error && <div className="error-message" role="alert">{error}</div>}
      {notice && <div className="notice" role="status">{notice}</div>}
      <section className="content-panel profile-panel">
        <div className="profile-avatar">
          {user.name?.slice(0, 1).toUpperCase()}
        </div>
        <form className="profile-edit-form" onSubmit={saveProfile}>
          <label>
            Name
            <input maxLength={100} onChange={(event) => setName(event.target.value)} required value={name} />
          </label>
          <label>
            Email address
            <input onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
          </label>
          <label>
            Account role
            <input readOnly value={user.role} />
          </label>
          <div className="profile-password-divider">
            <strong>Change password</strong>
            <span>Leave these fields blank to keep your current password.</span>
          </div>
          <label>
            Current password
            <input autoComplete="current-password" onChange={(event) => setCurrentPassword(event.target.value)} type="password" value={currentPassword} />
          </label>
          <label>
            New password
            <input autoComplete="new-password" minLength={8} onChange={(event) => setNewPassword(event.target.value)} type="password" value={newPassword} />
          </label>
          <button className="team-primary-button profile-save-button" disabled={saving} type="submit">
            {saving ? "Saving..." : "Save profile"}
          </button>
        </form>
      </section>
    </>
  );
}
