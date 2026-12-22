import { useCallback, useEffect, useState } from "react";
import { request } from "../../lib/api.js";
import PageHeading from "./PageHeading.jsx";

const columns = ["To Do", "In Progress", "In Review", "Completed"];
const priorities = ["Low", "Medium", "High", "Critical"];
const blankTask = {
  title: "",
  description: "",
  project: "",
  assignedTo: "",
  startDate: "",
  dueDate: "",
  priority: "Medium",
  status: "To Do",
};

function dateInput(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}

export default function TasksPage({ session }) {
  const { token, user } = session;
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [filters, setFilters] = useState({ search: "", project: "", priority: "", assignee: "", overdue: false });
  const [form, setForm] = useState(blankTask);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedTask, setSelectedTask] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState("");
  const [commentsLoading, setCommentsLoading] = useState(false);
  const canManage = user.role === "Admin" || user.role === "Project Manager";
  const selectedProject = projects.find((project) => project._id === form.project);
  const projectMembers = [
    ...new Map(
      projects
        .flatMap((project) => project.members ?? [])
        .filter((member) => member.role === "Team Member")
        .map((member) => [member._id, member]),
    ).values(),
  ];

  const loadTasks = useCallback(async () => {
    const params = new URLSearchParams({ page: "1", limit: "100", sortBy: "dueDate", sortOrder: "asc" });
    if (filters.search.trim()) params.set("search", filters.search.trim());
    if (filters.project) params.set("project", filters.project);
    if (filters.priority) params.set("priority", filters.priority);
    if (filters.assignee) params.set("assignee", filters.assignee);
    if (filters.overdue) params.set("overdue", "true");
    const result = await request(`/tasks?${params}`, { token });
    setTasks(result.tasks);
  }, [filters, token]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      page: "1",
      limit: "100",
      sortBy: "dueDate",
      sortOrder: "asc",
    });
    if (filters.search.trim()) params.set("search", filters.search.trim());
    if (filters.project) params.set("project", filters.project);
    if (filters.priority) params.set("priority", filters.priority);
    if (filters.assignee) params.set("assignee", filters.assignee);
    if (filters.overdue) params.set("overdue", "true");
    request(`/tasks?${params}`, { token })
      .then((result) => {
        if (active) setTasks(result.tasks);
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
  }, [filters, token]);

  useEffect(() => {
    let active = true;
    request("/projects?limit=100&sortBy=name&sortOrder=asc", { token })
      .then((result) => {
        if (active) setProjects(result.projects);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [token]);

  function startCreate() {
    setEditingId("");
    setForm({ ...blankTask, project: filters.project || projects[0]?._id || "" });
    setFormOpen(true);
    setError("");
    setNotice("");
  }

  function startEdit(task) {
    setEditingId(task._id);
    setForm({
      title: task.title,
      description: task.description ?? "",
      project: task.project?._id ?? task.project,
      assignedTo: task.assignedTo?._id ?? task.assignedTo,
      startDate: dateInput(task.startDate),
      dueDate: dateInput(task.dueDate),
      priority: task.priority,
      status: task.status,
    });
    setFormOpen(true);
    setError("");
    setNotice("");
  }

  async function submitTask(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await request(editingId ? `/tasks/${editingId}` : "/tasks", {
        token,
        method: editingId ? "PATCH" : "POST",
        body: form,
      });
      await loadTasks();
      setFormOpen(false);
      setNotice(editingId ? "Task updated." : "Task created.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(task, status) {
    if (task.status === status) return;
    setError("");
    setNotice("");
    try {
      await request(`/tasks/${task._id}`, {
        token,
        method: "PATCH",
        body: { status },
      });
      await loadTasks();
      setNotice("Task status updated.");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function deleteTask(task) {
    if (!window.confirm(`Delete "${task.title}"?`)) return;
    setError("");
    setNotice("");
    try {
      await request(`/tasks/${task._id}`, { token, method: "DELETE" });
      await loadTasks();
      setNotice("Task deleted.");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function openComments(task) {
    setSelectedTask(task);
    setComments([]);
    setCommentsLoading(true);
    setError("");
    try {
      const result = await request(`/comments/task/${task._id}`, { token });
      setComments(result.comments);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setCommentsLoading(false);
    }
  }

  async function addComment(event) {
    event.preventDefault();
    if (!selectedTask) return;
    setError("");
    try {
      const result = await request(`/comments/task/${selectedTask._id}`, {
        token,
        method: "POST",
        body: { content: commentText },
      });
      setComments((current) => [...current, result.comment]);
      setCommentText("");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function editComment(comment) {
    const content = window.prompt("Edit your comment", comment.content);
    if (content === null) return;
    setError("");
    try {
      const result = await request(`/comments/${comment._id}`, {
        token,
        method: "PATCH",
        body: { content },
      });
      setComments((current) =>
        current.map((item) => (item._id === comment._id ? result.comment : item)),
      );
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function deleteComment(comment) {
    if (!window.confirm("Delete this comment?")) return;
    setError("");
    try {
      await request(`/comments/${comment._id}`, { token, method: "DELETE" });
      setComments((current) => current.filter((item) => item._id !== comment._id));
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateFilter(field, value) {
    setFilters((current) => ({ ...current, [field]: value }));
  }

  return (
    <>
      <PageHeading
        action={
          canManage ? (
            <button className="team-primary-button" disabled={projects.length === 0} onClick={startCreate} type="button">
              Create task
            </button>
          ) : null
        }
        description="Move assigned work through the review workflow and keep deadlines in view."
        eyebrow="WORK MANAGEMENT"
        title="Tasks"
      />

      {error && <div className="error-message" role="alert">{error}</div>}
      {notice && <div className="notice" role="status">{notice}</div>}

      {formOpen && (
        <section className="content-panel team-form-panel">
          <div className="team-form-heading">
            <div>
              <p className="eyebrow">{editingId ? "TASK DETAILS" : "NEW WORK ITEM"}</p>
              <h2>{editingId ? "Edit task" : "Create a task"}</h2>
            </div>
            <button className="team-text-button" onClick={() => setFormOpen(false)} type="button">Cancel</button>
          </div>
          <form className="workspace-form" onSubmit={submitTask}>
            <label>
              Task title
              <input maxLength={200} onChange={(event) => updateForm("title", event.target.value)} required value={form.title} />
            </label>
            <label>
              Project
              <select onChange={(event) => setForm((current) => ({ ...current, project: event.target.value, assignedTo: "" }))} required value={form.project}>
                <option value="">Select a project</option>
                {projects.map((project) => <option key={project._id} value={project._id}>{project.name}</option>)}
              </select>
              {canManage && (
                <select aria-label="Filter by assignee" onChange={(event) => updateFilter("assignee", event.target.value)} value={filters.assignee}>
                  <option value="">All assignees</option>
                  {projectMembers.map((member) => <option key={member._id} value={member._id}>{member.name}</option>)}
                </select>
              )}
            </label>
            <label className="workspace-form-wide">
              Description
              <textarea maxLength={5000} onChange={(event) => updateForm("description", event.target.value)} rows={3} value={form.description} />
            </label>
            <label>
              Assign to
              <select onChange={(event) => updateForm("assignedTo", event.target.value)} required value={form.assignedTo}>
                <option value="">Select a project member</option>
                {(selectedProject?.members ?? [])
                  .filter((member) => member.role === "Team Member")
                  .map((member) => <option key={member._id} value={member._id}>{member.name}</option>)}
              </select>
            </label>
            <label>
              Priority
              <select onChange={(event) => updateForm("priority", event.target.value)} value={form.priority}>
                {priorities.map((priority) => <option key={priority}>{priority}</option>)}
              </select>
            </label>
            <label>
              Start date
              <input onChange={(event) => updateForm("startDate", event.target.value)} required type="date" value={form.startDate} />
            </label>
            <label>
              Due date
              <input onChange={(event) => updateForm("dueDate", event.target.value)} required type="date" value={form.dueDate} />
            </label>
            {editingId && (
              <label>
                Status
                <select onChange={(event) => updateForm("status", event.target.value)} value={form.status}>
                  {columns.map((status) => <option key={status}>{status}</option>)}
                </select>
              </label>
            )}
            <div className="workspace-form-actions workspace-form-wide">
              <button className="team-primary-button" disabled={saving} type="submit">{saving ? "Saving..." : editingId ? "Save changes" : "Create task"}</button>
              <button className="team-text-button" onClick={() => setFormOpen(false)} type="button">Cancel</button>
            </div>
          </form>
        </section>
      )}

      <section className="content-panel task-board-panel">
        <div className="list-toolbar project-filters">
          <strong className="list-toolbar-label">Kanban board</strong>
          <div className="workspace-filters">
            <input aria-label="Search tasks" onChange={(event) => updateFilter("search", event.target.value)} placeholder="Search tasks" value={filters.search} />
            <select aria-label="Filter by project" onChange={(event) => updateFilter("project", event.target.value)} value={filters.project}>
              <option value="">All projects</option>
              {projects.map((project) => <option key={project._id} value={project._id}>{project.name}</option>)}
            </select>
            <select aria-label="Filter by priority" onChange={(event) => updateFilter("priority", event.target.value)} value={filters.priority}>
              <option value="">All priorities</option>
              {priorities.map((priority) => <option key={priority}>{priority}</option>)}
            </select>
            <label className="workspace-checkbox-filter">
              <input checked={filters.overdue} onChange={(event) => updateFilter("overdue", event.target.checked)} type="checkbox" />
              Overdue only
            </label>
          </div>
        </div>
        {loading ? (
          <p className="list-loading workspace-loading">Loading tasks...</p>
        ) : (
          <div className="kanban-board">
            {columns.map((status) => (
              <section
                aria-label={`${status} tasks`}
                className="kanban-column"
                key={status}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  const task = tasks.find((item) => item._id === event.dataTransfer.getData("text/plain"));
                  if (task) changeStatus(task, status);
                }}
              >
                <header className="kanban-column-heading">
                  <h2>{status}</h2>
                  <span>{tasks.filter((task) => task.status === status).length}</span>
                </header>
                <div className="kanban-card-list">
                  {tasks.filter((task) => task.status === status).length === 0 ? (
                    <p className="kanban-empty">
                      {tasks.length === 0 && status === "To Do"
                        ? canManage
                          ? "Create a task to start tracking work."
                          : "Tasks assigned to you will appear here."
                        : "No tasks in this stage."}
                    </p>
                  ) : tasks.filter((task) => task.status === status).map((task) => (
                    <article
                      className="kanban-card"
                      draggable
                      key={task._id}
                      onDragStart={(event) => event.dataTransfer.setData("text/plain", task._id)}
                    >
                      <div className="kanban-card-top">
                        <span className={`priority-pill priority-${task.priority.toLowerCase()}`}>{task.priority}</span>
                        <select aria-label={`Change status for ${task.title}`} onChange={(event) => changeStatus(task, event.target.value)} value={task.status}>
                          {columns.map((column) => <option key={column}>{column}</option>)}
                        </select>
                      </div>
                      <h3>{task.title}</h3>
                      {task.description && <p>{task.description}</p>}
                      <div className="kanban-card-meta">
                        <span>{task.project?.name ?? "Project"}</span>
                        <span>Due {dateInput(task.dueDate)}</span>
                        <span>{task.assignedTo?.name ?? "Unassigned"}</span>
                      </div>
                      <button className="team-text-button" onClick={() => openComments(task)} type="button">Comments</button>
                      {canManage && (
                        <div className="workspace-record-actions">
                          <button className="team-text-button" onClick={() => startEdit(task)} type="button">Edit</button>
                          <button className="team-delete-button" onClick={() => deleteTask(task)} type="button">Delete</button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </section>
      {selectedTask && (
        <section className="content-panel task-comments-panel">
          <div className="team-form-heading">
            <div>
              <p className="eyebrow">COLLABORATION</p>
              <h2>{selectedTask.title}</h2>
            </div>
            <button className="team-text-button" onClick={() => setSelectedTask(null)} type="button">Close</button>
          </div>
          {commentsLoading ? (
            <p className="list-loading">Loading comments...</p>
          ) : comments.length === 0 ? (
            <p className="dashboard-empty-note">No comments yet. Start the task discussion.</p>
          ) : (
            <div className="task-comment-list">
              {comments.map((comment) => {
                const isAuthor = comment.author?._id === user.id;
                return (
                  <article className="task-comment" key={comment._id}>
                    <div className="task-comment-copy">
                      <strong>{comment.author?.name ?? "Workspace user"}</strong>
                      <p>{comment.content}</p>
                    </div>
                    {(isAuthor || canManage) && (
                      <div className="workspace-record-actions">
                        <button className="team-text-button" onClick={() => editComment(comment)} type="button">Edit</button>
                        <button className="team-delete-button" onClick={() => deleteComment(comment)} type="button">Delete</button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
          <form className="task-comment-form" onSubmit={addComment}>
            <label htmlFor="task-comment-input">Add a comment</label>
            <textarea id="task-comment-input" maxLength={3000} onChange={(event) => setCommentText(event.target.value)} required rows={3} value={commentText} />
            <button className="team-primary-button" disabled={!commentText.trim()} type="submit">Post comment</button>
          </form>
        </section>
      )}
    </>
  );
}
