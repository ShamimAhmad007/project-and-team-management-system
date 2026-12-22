import { useEffect, useState } from "react";
import { request } from "../../lib/api.js";
import EmptyState from "./EmptyState.jsx";
import PageHeading from "./PageHeading.jsx";

function activityTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function ActivityPage({ session }) {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    request("/activities?limit=100", { token: session.token })
      .then((result) => {
        if (active) setActivities(result.activities);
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
  }, [session.token]);

  return (
    <>
      <PageHeading
        description="Follow project and task changes across your workspace."
        eyebrow="HISTORY"
        title="Activity"
      />
      {error && <div className="error-message" role="alert">{error}</div>}
      <section className="content-panel">
        {loading ? (
          <p className="list-loading workspace-loading">Loading activity...</p>
        ) : activities.length === 0 ? (
          <EmptyState description="Project and task updates will appear here in chronological order." icon="◷" title="No activity to show yet" />
        ) : (
          <div className="workspace-record-list activity-list">
            {activities.map((activity) => (
              <article className="activity-row" key={activity._id}>
                <span className="activity-marker" aria-hidden="true" />
                <div>
                  <p>{activity.message}</p>
                  <span>{activity.actor?.name ?? "Workspace user"} · {activity.project?.name ?? activity.projectName ?? "Project"} · {activityTime(activity.createdAt)}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
