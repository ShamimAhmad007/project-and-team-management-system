import { useCallback, useEffect, useState } from "react";
import WorkspaceLayout from "./layout/WorkspaceLayout.jsx";
import { request } from "../lib/api.js";
import ActivityPage from "./workspace/ActivityPage.jsx";
import DashboardPage from "./workspace/DashboardPage.jsx";
import ProjectsPage from "./workspace/ProjectsPage.jsx";
import ProfilePage from "./workspace/ProfilePage.jsx";
import SettingsPage from "./workspace/SettingsPage.jsx";
import TasksPage from "./workspace/TasksPage.jsx";
import TeamsPage from "./workspace/TeamsPage.jsx";
import UsersPage from "./workspace/UsersPage.jsx";
import NotificationsPage from "./workspace/NotificationsPage.jsx";

const pageComponents = {
  Dashboard: DashboardPage,
  Projects: ProjectsPage,
  Tasks: TasksPage,
  Teams: TeamsPage,
  Users: UsersPage,
  Activity: ActivityPage,
  Notifications: NotificationsPage,
  Profile: ProfilePage,
  Settings: SettingsPage,
};

export default function Dashboard({ session, onLogout, onProfileUpdated }) {
  const [activePage, setActivePage] = useState("Dashboard");
  const [workspaceName, setWorkspaceName] = useState("PTM Workspace");
  const [settingsError, setSettingsError] = useState("");
  const Page = pageComponents[activePage] ?? DashboardPage;
  const handleSettingsUpdated = useCallback((name) => {
    setWorkspaceName(name);
    setSettingsError("");
  }, []);

  useEffect(() => {
    let active = true;
    request("/settings", { token: session.token })
      .then((result) => {
        if (active) setWorkspaceName(result.settings.workspaceName);
      })
      .catch((error) => {
        if (active) setSettingsError(error.message);
      });
    return () => {
      active = false;
    };
  }, [session.token]);

  return (
    <WorkspaceLayout
      activePage={activePage}
      onLogout={onLogout}
      onNavigate={setActivePage}
      settingsError={settingsError}
      user={session.user}
      workspaceName={workspaceName}
    >
      <Page
        session={session}
        onNavigate={setActivePage}
        onProfileUpdated={onProfileUpdated}
        onSettingsUpdated={handleSettingsUpdated}
      />
    </WorkspaceLayout>
  );
}
