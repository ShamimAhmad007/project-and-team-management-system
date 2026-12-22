import { useEffect, useState } from "react";
import { request } from "../../lib/api.js";
import PageHeading from "./PageHeading.jsx";

const roleDescriptions = {
  Admin: "Manage your organization and keep every project moving.",
  "Project Manager": "Plan projects, coordinate teams, and keep work on track.",
  "Team Member": "See your work and stay focused on what comes next.",
};

function dashboardCards(stats, role) {
  const cards = [
    { label: "Projects", value: role === "Admin" ? stats.totalProjects : role === "Project Manager" ? stats.managedProjects : stats.assignedProjects },
    { label: "Active projects", value: stats.activeProjects },
    { label: "Tasks", value: stats.totalTasks },
    { label: "Pending tasks", value: stats.pendingTasks },
    { label: "In progress", value: stats.inProgressTasks },
    { label: "In review", value: stats.inReviewTasks },
    { label: "Completed tasks", value: stats.completedTasks },
    { label: "Overdue tasks", value: stats.overdueTasks },
  ];
  if (role === "Admin") {
    cards.unshift(
      { label: "Registered users", value: stats.registeredUsers },
      { label: "Teams", value: stats.totalTeams },
    );
    cards.push({ label: "Completed projects", value: stats.completedProjects });
  }
  if (role === "Team Member") {
    cards.push({ label: "Upcoming deadlines", value: stats.upcomingDeadlines });
  }
  return cards;
}

export default function DashboardPage({ session }) {
  const { token, user } = session;
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    request("/dashboard", { token })
      .then((result) => {
        if (active) setStats(result.stats);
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

  const taskTotal = stats?.totalTasks ?? 0;
  return (
    <>
      <PageHeading
        description={roleDescriptions[user.role] ?? roleDescriptions["Team Member"]}
        eyebrow="OVERVIEW"
        title={`Welcome back, ${user.name}`}
      />
      {error && <div className="error-message" role="alert">{error}</div>}
      {loading ? (
        <section className="content-panel">
          <p className="list-loading workspace-loading">Loading your dashboard...</p>
        </section>
      ) : (
        <>
          <section className="dashboard-stats-grid" aria-label="Workspace statistics">
            {dashboardCards(stats ?? {}, user.role).map((card) => (
              <article className="dashboard-stat-card" key={card.label}>
                <span>{card.label}</span>
                <strong>{card.value ?? 0}</strong>
              </article>
            ))}
          </section>
          <section className="dashboard-detail-grid">
            <article className="content-panel dashboard-detail-panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">TASK OVERVIEW</p>
                  <h2>Tasks by status</h2>
                </div>
              </div>
              {taskTotal === 0 ? (
                <p className="dashboard-empty-note">Task statistics will show here as work is added.</p>
              ) : (
                <div className="dashboard-bars">
                  {["To Do", "In Progress", "In Review", "Completed"].map((status) => {
                    const value = stats.tasksByStatus?.[status] ?? 0;
                    return (
                      <div className="dashboard-bar-row" key={status}>
                        <div className="dashboard-bar-label">
                          <span>{status}</span>
                          <strong>{value}</strong>
                        </div>
                        <div className="dashboard-bar-track">
                          <span style={{ width: `${(value / taskTotal) * 100}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
            <article className="content-panel dashboard-detail-panel dashboard-trend-panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">TREND</p>
                  <h2>Project completion over time</h2>
                </div>
              </div>
              {stats.progressOverTime?.length ? (
                <div className="dashboard-trend-chart" role="img" aria-label="Monthly project completion percentage over the last 12 months">
                  {stats.progressOverTime.map((month) => (
                    <div className="dashboard-trend-column" key={month.month} title={`${month.month}: ${month.progress}% complete`}>
                      <div className="dashboard-trend-bar">
                        <span style={{ height: `${month.progress}%` }} />
                      </div>
                      <span>{new Intl.DateTimeFormat(undefined, { month: "short" }).format(new Date(`${month.month}-01T00:00:00`))}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="dashboard-empty-note">Completion history will appear as tasks move through the workflow.</p>
              )}
            </article>
            <article className="content-panel dashboard-detail-panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">PROJECT PROGRESS</p>
                  <h2>Your projects</h2>
                </div>
              </div>
              {!stats.projectProgress?.length ? (
                <p className="dashboard-empty-note">Projects you can access will appear here.</p>
              ) : (
                <div className="dashboard-project-list">
                  {stats.projectProgress.map((project) => (
                    <div className="dashboard-project-row" key={project.id}>
                      <div className="dashboard-project-copy">
                        <strong>{project.name}</strong>
                        <span>{project.taskCount} tasks · {project.progress}% complete</span>
                      </div>
                      <div className="dashboard-progress-track" aria-label={`${project.name}: ${project.progress}% complete`}>
                        <span style={{ width: `${project.progress}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>
            <article className="content-panel dashboard-detail-panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">PRIORITIES</p>
                  <h2>Tasks by priority</h2>
                </div>
              </div>
              {!taskTotal ? (
                <p className="dashboard-empty-note">Priority distribution will appear once tasks are created.</p>
              ) : (
                <div className="dashboard-bars">
                  {["Critical", "High", "Medium", "Low"].map((priority) => {
                    const value = stats.tasksByPriority?.[priority] ?? 0;
                    return (
                      <div className="dashboard-bar-row" key={priority}>
                        <div className="dashboard-bar-label">
                          <span>{priority}</span>
                          <strong>{value}</strong>
                        </div>
                        <div className="dashboard-bar-track">
                          <span style={{ width: `${(value / taskTotal) * 100}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
            <article className="content-panel dashboard-detail-panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">WORKLOAD</p>
                  <h2>Assigned tasks by member</h2>
                </div>
              </div>
              {!stats.teamWorkload?.length ? (
                <p className="dashboard-empty-note">Member workload will appear as tasks are assigned.</p>
              ) : (
                <div className="dashboard-workload-list">
                  {stats.teamWorkload.map((member) => (
                    <div className="dashboard-workload-row" key={member.userId}>
                      <span>{member.name ?? "Former user"}</span>
                      <strong>{member.taskCount}</strong>
                    </div>
                  ))}
                </div>
              )}
            </article>
          </section>
          {user.role === "Admin" && (
            <p className="dashboard-role-note">Workspace statistics are calculated from current database records.</p>
          )}
        </>
      )}
    </>
  );
}
