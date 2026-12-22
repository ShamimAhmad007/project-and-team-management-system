import { useCallback, useEffect, useState } from "react";
import { request } from "../../lib/api.js";
import EmptyState from "./EmptyState.jsx";
import PageHeading from "./PageHeading.jsx";

function notificationTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function NotificationsPage({ session }) {
  const { token } = session;
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadNotifications = useCallback(async () => {
    const result = await request("/notifications?limit=100", { token });
    setNotifications(result.notifications);
    setUnreadCount(result.unreadCount);
  }, [token]);

  useEffect(() => {
    let active = true;
    request("/notifications?limit=100", { token })
      .then((result) => {
        if (!active) return;
        setNotifications(result.notifications);
        setUnreadCount(result.unreadCount);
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
  }, [token]);

  async function markRead(notification) {
    try {
      await request(`/notifications/${notification._id}/read`, {
        token,
        method: "PATCH",
      });
      await loadNotifications();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function markAllRead() {
    try {
      await request("/notifications/read-all", { token, method: "PATCH" });
      await loadNotifications();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <>
      <PageHeading
        action={
          unreadCount > 0 ? (
            <button className="team-text-button" onClick={markAllRead} type="button">
              Mark all read
            </button>
          ) : null
        }
        description="Important updates about tasks and projects you’re part of."
        eyebrow="WORKSPACE"
        title="Notifications"
      />
      {error && <div className="error-message" role="alert">{error}</div>}
      <section className="content-panel">
        {loading ? (
          <p className="list-loading workspace-loading">Loading notifications...</p>
        ) : notifications.length === 0 ? (
          <EmptyState description="Task assignments and project updates will appear here." icon="◉" title="You’re all caught up" />
        ) : (
          <div className="workspace-record-list notification-list">
            {notifications.map((notification) => (
              <article className={`notification-row ${notification.readAt ? "" : "is-unread"}`} key={notification._id}>
                <span className="notification-indicator" aria-hidden="true" />
                <div className="notification-copy">
                  <strong>{notification.title}</strong>
                  <p>{notification.message}</p>
                  <span>{notification.project?.name ?? notification.task?.title ?? ""} · {notificationTime(notification.createdAt)}</span>
                </div>
                {!notification.readAt && (
                  <button className="team-text-button" onClick={() => markRead(notification)} type="button">
                    Mark read
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
