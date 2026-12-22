import { useCallback, useEffect, useState } from "react";
import { request } from "../../lib/api.js";
import EmptyState from "./EmptyState.jsx";
import PageHeading from "./PageHeading.jsx";

const priorities = ["Low", "Medium", "High", "Critical"];
const statuses = ["Not Started", "In Progress", "On Hold", "Completed"];
const blankForm = {
  name: "",
  description: "",
  projectManager: "",
  team: "",
  members: [],
  startDate: "",
  dueDate: "",
  priority: "Medium",
  status: "Not Started",
};

function dateInput(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}

function getTeamOwner(team) {
  return typeof team.createdBy === "string"
    ? team.createdBy
    : (team.createdBy?._id ?? team.createdBy?.id);
}

export default function ProjectsPage({ session }) {
  const { token, user } = session;
  const [projects, setProjects] = useState([]);
  const [teams, setTeams] = useState([]);
  const [users, setUsers] = useState([]);
  const [filters, setFilters] = useState({ search: "", status: "", priority: "" });
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [form, setForm] = useState(blankForm);
  const [editingId, setEditingId] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const canManage = user.role === "Admin" || user.role === "Project Manager";
  const visibleTeams =
    user.role === "Project Manager"
      ? teams.filter((team) => getTeamOwner(team) === user.id)
      : teams;
  const selectedTeam = visibleTeams.find((team) => team._id === form.team);

  const loadProjects = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), limit: "20", sortBy: "dueDate", sortOrder: "asc" });
    if (filters.search.trim()) params.set("search", filters.search.trim());
    if (filters.status) params.set("status", filters.status);
    if (filters.priority) params.set("priority", filters.priority);
    const result = await request(`/projects?${params}`, { token });
    setProjects(result.projects);
    setPages(result.pagination.pages);
  }, [filters, page, token]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      page: "1",
      limit: "20",
      sortBy: "dueDate",
      sortOrder: "asc",
    });
    params.set("page", String(page));
    if (filters.search.trim()) params.set("search", filters.search.trim());
    if (filters.status) params.set("status", filters.status);
    if (filters.priority) params.set("priority", filters.priority);
    request(`/projects?${params}`, { token })
      .then((result) => {
        if (active) {
          setProjects(result.projects);
          setPages(result.pagination.pages);
        }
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
  }, [filters, page, token]);

  useEffect(() => {
    let active = true;
    Promise.all([
      request("/teams", { token }).then((result) => {
        if (active) setTeams(result.teams);
      }),
      ...(user.role === "Admin"
        ? [request("/users", { token }).then((result) => {
            if (active) setUsers(result.users.filter((item) => item.role === "Project Manager"));
          })]
        : []),
    ])
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [token, user.role]);

  function updateFilter(field, value) {
    setPage(1);
    setFilters((current) => ({ ...current, [field]: value }));
  }

  function startCreate() {
    setEditingId("");
    setForm({ ...blankForm, projectManager: user.role === "Admin" ? "" : user.id });
    setFormOpen(true);
    setError("");
    setNotice("");
  }

  function startEdit(project) {
    setEditingId(project._id);
    setForm({
      name: project.name,
      description: project.description ?? "",
      projectManager: project.projectManager?._id ?? project.projectManager,
      team: project.team?._id ?? project.team,
      members: (project.members ?? []).map((member) => member._id ?? member),
      startDate: dateInput(project.startDate),
      dueDate: dateInput(project.dueDate),
      priority: project.priority,
      status: project.status,
    });
    setFormOpen(true);
    setError("");
    setNotice("");
  }

  async function submitProject(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const body = {
        ...form,
        members: form.members,
        ...(user.role !== "Admin" ? { projectManager: user.id } : {}),
      };
      await request(editingId ? `/projects/${editingId}` : "/projects", {
        token,
        method: editingId ? "PATCH" : "POST",
        body,
      });
      await loadProjects();
      setFormOpen(false);
      setNotice(editingId ? "Project updated." : "Project created.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteProject(project) {
    if (!window.confirm(`Delete "${project.name}"?`)) return;
    setError("");
    setNotice("");
    try {
      await request(`/projects/${project._id}`, { token, method: "DELETE" });
      await loadProjects();
      setNotice("Project deleted.");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  return (
    <>
      <PageHeading
        action={
          canManage ? (
            <button className="team-primary-button" onClick={startCreate} type="button">
              Create project
            </button>
          ) : null
        }
        description="Plan work, set priorities, and keep project deadlines visible."
        eyebrow="WORKSPACE"
        title="Projects"
      />

      {error && <div className="error-message" role="alert">{error}</div>}
      {notice && <div className="notice" role="status">{notice}</div>}

      {formOpen && (
        <section className="content-panel team-form-panel">
          <div className="team-form-heading">
            <div>
              <p className="eyebrow">{editingId ? "PROJECT DETAILS" : "NEW WORKSPACE PROJECT"}</p>
              <h2>{editingId ? "Edit project" : "Create a project"}</h2>
            </div>
            <button className="team-text-button" onClick={() => setFormOpen(false)} type="button">
              Cancel
            </button>
          </div>
          <form className="workspace-form" onSubmit={submitProject}>
            <label>
              Project name
              <input maxLength={150} onChange={(event) => updateForm("name", event.target.value)} required value={form.name} />
            </label>
            <label className="workspace-form-wide">
              Description
              <textarea maxLength={3000} onChange={(event) => updateForm("description", event.target.value)} rows={3} value={form.description} />
            </label>
            <label>
              Team
              <select onChange={(event) => setForm((current) => ({ ...current, team: event.target.value, members: [] }))} required value={form.team}>
                <option value="">Select a team</option>
                {visibleTeams.map((team) => <option key={team._id} value={team._id}>{team.name}</option>)}
              </select>
            </label>
            {user.role === "Admin" && (
              <label>
                Project manager
                <select onChange={(event) => updateForm("projectManager", event.target.value)} required value={form.projectManager}>
                  <option value="">Select a manager</option>
                  {users.map((manager) => <option key={manager.id} value={manager.id}>{manager.name}</option>)}
                </select>
              </label>
            )}
            <label>
              Project members
              <select multiple onChange={(event) => updateForm("members", Array.from(event.target.selectedOptions, (option) => option.value))} value={form.members}>
                {(selectedTeam?.members ?? []).map((member) => (
                  <option key={member._id} value={member._id}>{member.name} ({member.role})</option>
                ))}
              </select>
              <small>Use Ctrl (Windows) or Command (Mac) to select more than one.</small>
            </label>
            <label>
              Start date
              <input onChange={(event) => updateForm("startDate", event.target.value)} required type="date" value={form.startDate} />
            </label>
            <label>
              Due date
              <input onChange={(event) => updateForm("dueDate", event.target.value)} required type="date" value={form.dueDate} />
            </label>
            <label>
              Priority
              <select onChange={(event) => updateForm("priority", event.target.value)} value={form.priority}>
                {priorities.map((priority) => <option key={priority}>{priority}</option>)}
              </select>
            </label>
            {editingId && (
              <label>
                Status
                <select onChange={(event) => updateForm("status", event.target.value)} value={form.status}>
                  {statuses.map((status) => <option key={status}>{status}</option>)}
                </select>
              </label>
            )}
            <div className="workspace-form-actions workspace-form-wide">
              <button className="team-primary-button" disabled={saving} type="submit">
                {saving ? "Saving..." : editingId ? "Save changes" : "Create project"}
              </button>
              <button className="team-text-button" onClick={() => setFormOpen(false)} type="button">Cancel</button>
            </div>
          </form>
        </section>
      )}

      <section className="content-panel">
        <div className="list-toolbar project-filters">
          <strong className="list-toolbar-label">Project list</strong>
          <div className="workspace-filters">
            <input aria-label="Search projects" onChange={(event) => updateFilter("search", event.target.value)} placeholder="Search projects" value={filters.search} />
            <select aria-label="Filter by status" onChange={(event) => updateFilter("status", event.target.value)} value={filters.status}>
              <option value="">All statuses</option>
              {statuses.map((status) => <option key={status}>{status}</option>)}
            </select>
            <select aria-label="Filter by priority" onChange={(event) => updateFilter("priority", event.target.value)} value={filters.priority}>
              <option value="">All priorities</option>
              {priorities.map((priority) => <option key={priority}>{priority}</option>)}
            </select>
          </div>
        </div>
        {loading ? (
          <p className="list-loading workspace-loading">Loading projects...</p>
        ) : projects.length === 0 ? (
          <EmptyState description="Try changing the filters or create a project to get started." icon="▱" title="No projects found" />
        ) : (
          <div className="workspace-record-list">
            {projects.map((project) => (
              <article className="workspace-record" key={project._id}>
                <div className="workspace-record-main">
                  <div className="workspace-record-title">
                    <h2>{project.name}</h2>
                    <span className={`status-pill status-${project.status.toLowerCase().replaceAll(" ", "-")}`}>{project.status}</span>
                  </div>
                  <p>{project.description || "No description provided."}</p>
                  <div className="workspace-record-meta">
                    <span>Team: {project.team?.name ?? "—"}</span>
                    <span>Manager: {project.projectManager?.name ?? "—"}</span>
                    <span>Members: {project.members?.length ?? 0}</span>
                    <span>Due {dateInput(project.dueDate)}</span>
                    <span>{project.priority} priority</span>
                  </div>
                </div>
                {canManage && (
                  <div className="workspace-record-actions">
                    <button className="team-text-button" onClick={() => startEdit(project)} type="button">Edit</button>
                    <button className="team-delete-button" onClick={() => deleteProject(project)} type="button">Delete</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
        {!loading && pages > 1 && (
          <nav aria-label="Project pages" className="workspace-pagination">
            <button disabled={page <= 1} onClick={() => setPage((current) => current - 1)} type="button">Previous</button>
            <span>Page {page} of {pages}</span>
            <button disabled={page >= pages} onClick={() => setPage((current) => current + 1)} type="button">Next</button>
          </nav>
        )}
      </section>
    </>
  );
}
