import { useEffect, useState } from "react";
import { request } from "../../lib/api.js";
import PageHeading from "./PageHeading.jsx";

export default function SettingsPage({ session, onSettingsUpdated }) {
  const [workspaceName, setWorkspaceName] = useState("");
  const [deadlineReminderHours, setDeadlineReminderHours] = useState("24");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    request("/settings", { token: session.token })
      .then((result) => {
        if (!active) return;
        setWorkspaceName(result.settings.workspaceName);
        setDeadlineReminderHours(String(result.settings.deadlineReminderHours));
        onSettingsUpdated(result.settings.workspaceName);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onSettingsUpdated, session.token]);

  async function saveSettings(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await request("/settings", {
        token: session.token,
        method: "PATCH",
        body: {
          workspaceName,
          deadlineReminderHours: Number(deadlineReminderHours),
        },
      });
      setWorkspaceName(result.settings.workspaceName);
      setDeadlineReminderHours(String(result.settings.deadlineReminderHours));
      onSettingsUpdated(result.settings.workspaceName);
      setNotice("Workspace settings saved.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeading
        description="Set the workspace display name and task deadline reminder window."
        eyebrow="ADMINISTRATION"
        title="Settings"
      />
      {error && <div className="error-message" role="alert">{error}</div>}
      {notice && <div className="notice" role="status">{notice}</div>}
      <section className="content-panel team-form-panel settings-panel">
        {loading ? (
          <p className="list-loading">Loading settings...</p>
        ) : (
          <form className="workspace-form settings-form" onSubmit={saveSettings}>
            <label>
              Workspace name
              <input maxLength={100} onChange={(event) => setWorkspaceName(event.target.value)} required value={workspaceName} />
            </label>
            <label>
              Deadline reminder window
              <select onChange={(event) => setDeadlineReminderHours(event.target.value)} value={deadlineReminderHours}>
                {[12, 24, 48, 72, 168].map((hours) => (
                  <option key={hours} value={hours}>{hours === 168 ? "7 days" : `${hours} hours`}</option>
                ))}
              </select>
              <small>Assigned users are notified when an open task is due within this window.</small>
            </label>
            <div className="workspace-form-actions workspace-form-wide">
              <button className="team-primary-button" disabled={saving} type="submit">
                {saving ? "Saving..." : "Save settings"}
              </button>
            </div>
          </form>
        )}
      </section>
    </>
  );
}
