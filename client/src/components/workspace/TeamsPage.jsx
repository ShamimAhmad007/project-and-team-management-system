import { useEffect, useRef, useState } from "react";
import { request } from "../../lib/api.js";
import EmptyState from "./EmptyState.jsx";
import PageHeading from "./PageHeading.jsx";

function getTeamOwner(team) {
  return typeof team.createdBy === "string"
    ? team.createdBy
    : (team.createdBy?.id ?? team.createdBy?._id);
}

export default function TeamsPage({ session }) {
  const { token, user } = session;
  const [teams, setTeams] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [teamName, setTeamName] = useState("");
  const [teamDescription, setTeamDescription] = useState("");
  const [addUser, setAddUser] = useState(false); // State to manage the visibility of the add user form
  const [addMemberTeamId, setAddMemberTeamId] = useState("");
  const [availableMembers, setAvailableMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [memberSaving, setMemberSaving] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [editingTeamId, setEditingTeamId] = useState("");
  const [edituserquery, setEditUserQuery] = useState(""); // State to manage the search query for editing users
  const [editingName, setEditingName] = useState("");
  const [editingDescription, setEditingDescription] = useState("");
  const memberRequestId = useRef(0);

  const canCreateTeams =
    user.role === "Admin" || user.role === "Project Manager";

  useEffect(() => {
    let active = true;
    Promise.all([
      request("/teams", { token }).then((result) => {
        if (active) setTeams(result.teams);
      }),
      request("/projects?limit=100", { token }).then((result) => {
        if (active) setProjects(result.projects);
      }),
    ])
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

  async function handleCreateTeam(event) {
    event.preventDefault();
    setError("");
    setStatusMessage("");
    setSaving(true);

    try {
      const result = await request("/teams", {
        token,
        method: "POST",
        body: {
          name: teamName.trim(),
          description: teamDescription.trim(),
        },
      });
      setTeams((currentTeams) =>
        [...currentTeams, result.team].sort((a, b) =>
          a.name.localeCompare(b.name),
        ),
      );
      setTeamName("");
      setTeamDescription("");
      setStatusMessage("Team created successfully.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  function beginEdit(team) {
    setEditingTeamId(team._id);

    setEditingName(team.name);
    setEditingDescription(team.description ?? "");
    setError("");
    setStatusMessage("");
  }

  async function handleUpdateTeam(event) {
    event.preventDefault();
    setError("");
    setStatusMessage("");
    setSaving(true);

    try {
      const result = await request(`/teams/${editingTeamId}`, {
        token,
        method: "PATCH",
        body: {
          name: editingName.trim(),
          description: editingDescription.trim(),
        },
      });
      setTeams((currentTeams) =>
        currentTeams
          .map((team) => (team._id === editingTeamId ? result.team : team))
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
      setEditingTeamId("");
      setStatusMessage("Team updated successfully.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTeam(team) {
    if (!window.confirm(`Delete the "${team.name}" team?`)) return;
    setError("");
    setStatusMessage("");

    try {
      await request(`/teams/${team._id}`, { token, method: "DELETE" });
      setTeams((currentTeams) =>
        currentTeams.filter((currentTeam) => currentTeam._id !== team._id),
      );
      if (editingTeamId === team._id) setEditingTeamId("");
      setStatusMessage("Team deleted successfully.");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function toggleAddMembers(team) {
    setError("");
    setStatusMessage("");

    if (addUser && addMemberTeamId === team._id) {
      memberRequestId.current += 1;
      setAddUser(false);
      setAddMemberTeamId("");
      setAvailableMembers([]);
      setSelectedMemberId("");
      setMembersLoading(false);
      return;
    }

    const requestId = memberRequestId.current + 1;
    memberRequestId.current = requestId;
    setAddUser(true);
    setAddMemberTeamId(team._id);
    setAvailableMembers([]);
    setSelectedMemberId("");
    setEditUserQuery("");
    setMembersLoading(true);

    try {
      const result = await request(`/teams/${team._id}/available-members`, {
        token,
      });
      if (memberRequestId.current === requestId) {
        setAvailableMembers(result.users);
      }
    } catch (requestError) {
      if (memberRequestId.current === requestId) setError(requestError.message);
    } finally {
      if (memberRequestId.current === requestId) setMembersLoading(false);
    }
  }

  async function handleAddMember(event, team) {
    event.preventDefault();
    setError("");
    setStatusMessage("");
    setMemberSaving(true);

    try {
      const result = await request(`/teams/${team._id}/members`, {
        token,
        method: "PATCH",
        body: { userId: selectedMemberId },
      });
      setTeams((currentTeams) =>
        currentTeams.map((currentTeam) =>
          currentTeam._id === team._id ? result.team : currentTeam,
        ),
      );
      setAvailableMembers((currentMembers) =>
        currentMembers.filter((member) => member.id !== selectedMemberId),
      );
      setSelectedMemberId("");
      setStatusMessage("Member added to the team.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setMemberSaving(false);
    }
  }

  async function handleRemoveMember(team, member) {
    if (!window.confirm(`Remove ${member.name} from "${team.name}"?`)) return;
    setError("");
    setStatusMessage("");
    try {
      const result = await request(`/teams/${team._id}/members/${member._id}`, {
        token,
        method: "DELETE",
      });
      setTeams((currentTeams) =>
        currentTeams.map((currentTeam) =>
          currentTeam._id === team._id ? result.team : currentTeam,
        ),
      );
      setStatusMessage("Member removed from the team.");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function handleAssignLeader(team, userId) {
    setError("");
    setStatusMessage("");
    try {
      const result = await request(`/teams/${team._id}/leader`, {
        token,
        method: "PATCH",
        body: { userId },
      });
      setTeams((currentTeams) =>
        currentTeams.map((currentTeam) =>
          currentTeam._id === team._id ? result.team : currentTeam,
        ),
      );
      setStatusMessage("Team leader updated.");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function mayManage(team) {
    return (
      user.role === "Admin" ||
      (user.role === "Project Manager" && getTeamOwner(team) === user.id)
    );
  }

  const filteredAvailableMembers = availableMembers.filter((member) =>
    `${member.name} ${member.email}`
      .toLowerCase()
      .includes(edituserquery.trim().toLowerCase()),
  );

  return (
    <>
      <PageHeading
        description="Organize people into teams and keep team ownership clear."
        eyebrow="PEOPLE"
        title="Teams"
      />

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}
      {statusMessage && (
        <div className="notice" role="status">
          {statusMessage}
        </div>
      )}

      {canCreateTeams && (
        <section className="content-panel team-form-panel">
          <div className="team-form-heading">
            <div>
              <p className="eyebrow">TEAM MANAGEMENT</p>
              <h2>Create a team</h2>
            </div>
            <span className="secure-tag">Manager access</span>
          </div>
          <form className="team-form" onSubmit={handleCreateTeam}>
            <label>
              Team name
              <input
                maxLength={100}
                onChange={(event) => setTeamName(event.target.value)}
                placeholder="e.g. Product team"
                required
                value={teamName}
              />
            </label>
            <label>
              Description
              <input
                maxLength={500}
                onChange={(event) => setTeamDescription(event.target.value)}
                placeholder="What does this team work on?"
                value={teamDescription}
              />
            </label>
            <button
              className="team-primary-button"
              disabled={saving}
              type="submit"
            >
              {saving ? "Creating..." : "Create team"}
            </button>
          </form>
        </section>
      )}

      <section className="team-list-section">
        <div className="team-list-heading">
          <div>
            <p className="eyebrow">YOUR WORKSPACE</p>
            <h2>
              All teams <span>{teams.length}</span>
            </h2>
          </div>
        </div>

        {loading ? (
          <div className="content-panel">
            <p className="list-loading">Loading teams...</p>
          </div>
        ) : teams.length === 0 ? (
          <section className="content-panel">
            <EmptyState
              description={
                canCreateTeams
                  ? "Create your first team to start organizing members."
                  : "Teams you belong to will appear here."
              }
              icon="♧"
              title="No teams to show yet"
            />
          </section>
        ) : (
          <div className="team-card-grid">
            {teams.map((team) => (
              <article className="content-panel team-card" key={team._id}>
                {editingTeamId === team._id ? (
                  <form className="team-edit-form" onSubmit={handleUpdateTeam}>
                    <label>
                      Team name
                      <input
                        maxLength={100}
                        onChange={(event) => setEditingName(event.target.value)}
                        required
                        value={editingName}
                      />
                    </label>
                    <label>
                      Description
                      <input
                        maxLength={500}
                        onChange={(event) =>
                          setEditingDescription(event.target.value)
                        }
                        value={editingDescription}
                      />
                    </label>
                    <div className="team-card-actions">
                      <button
                        className="team-primary-button"
                        disabled={saving}
                        type="submit"
                      >
                        {saving ? "Saving..." : "Save changes"}
                      </button>
                      <button
                        className="team-text-button"
                        onClick={() => setEditingTeamId("")}
                        type="button"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="team-card-top">
                      <span className="team-card-icon">♧</span>
                      {mayManage(team) && (
                        <div className="team-card-actions">
                          <button
                            className="team-add-members-trigger"
                            onClick={() => toggleAddMembers(team)}
                            type="button"
                          >
                            {addUser && addMemberTeamId === team._id
                              ? "Close"
                              : "Add members"}
                          </button>
                          <button
                            className="team-text-button"
                            onClick={() => beginEdit(team)}
                            type="button"
                          >
                            Edit
                          </button>
                          <button
                            className="team-delete-button"
                            onClick={() => handleDeleteTeam(team)}
                            type="button"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                    <h3>{team.name}</h3>
                    <p className="team-card-description">
                      {team.description || "No description provided."}
                    </p>
                    <div className="team-card-meta">
                      <span>{team.members?.length ?? 0} members</span>
                      {mayManage(team) ? (
                        <label className="team-leader-select">
                          Leader
                          <select
                            aria-label={`Team leader for ${team.name}`}
                            onChange={(event) =>
                              handleAssignLeader(team, event.target.value)
                            }
                            value={team.teamLeader?._id ?? ""}
                          >
                            {team.members?.map((member) => (
                              <option key={member._id} value={member._id}>
                                {member.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <span>
                          Leader: {team.teamLeader?.name ?? "Not assigned"}
                        </span>
                      )}
                    </div>
                    <div className="team-members-list">
                      <p className="team-members-heading">Team members</p>
                      <div className="team-member-chips">
                        {team.members?.map((member) => (
                          <span
                            className="team-member-chip"
                            key={member._id ?? member.id}
                            title={member.email}
                          >
                            {member.name}
                            {mayManage(team) &&
                              (team.teamLeader?._id ?? team.teamLeader) !==
                                member._id && (
                                <button
                                  aria-label={`Remove ${member.name} from ${team.name}`}
                                  className="team-member-remove"
                                  onClick={() =>
                                    handleRemoveMember(team, member)
                                  }
                                  type="button"
                                >
                                  ×
                                </button>
                              )}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="team-projects-list">
                      <p className="team-members-heading">Projects</p>
                      <div className="team-project-chips">
                        {projects
                          .filter(
                            (project) =>
                              (project.team?._id ?? project.team) === team._id,
                          )
                          .map((project) => (
                            <span
                              className="team-member-chip"
                              key={project._id}
                            >
                              {project.name}
                            </span>
                          ))}
                        {projects.every(
                          (project) =>
                            (project.team?._id ?? project.team) !== team._id,
                        ) && (
                          <span className="team-member-help">
                            No projects yet.
                          </span>
                        )}
                      </div>
                    </div>
                    {addUser && addMemberTeamId === team._id && (
                      <form
                        className="team-add-member-form"
                        onSubmit={(event) => handleAddMember(event, team)}
                      >
                        <label htmlFor={`team-member-${team._id}`}>
                          Add a registered user
                        </label>
                        {membersLoading ? (
                          <p className="team-member-help">Loading users...</p>
                        ) : availableMembers.length === 0 ? (
                          <p className="team-member-help">
                            All registered users are already on this team.
                          </p>
                        ) : filteredAvailableMembers.length === 0 ? (
                          <p className="team-member-help">
                            No users match that search.
                          </p>
                        ) : (
                          <>
                            <input
                              onChange={(event) => {
                                setEditUserQuery(event.target.value);
                                setSelectedMemberId("");
                              }}
                              placeholder="Search users by name or email"
                              type="search"
                              value={edituserquery}
                            />
                            <div className="team-add-member-controls">
                              <select
                                id={`team-member-${team._id}`}
                                onChange={(event) =>
                                  setSelectedMemberId(event.target.value)
                                }
                                required
                                value={selectedMemberId}
                              >
                                <option value="" disabled>
                                  Select a user
                                </option>
                                {filteredAvailableMembers.map((member) => (
                                  <option key={member.id} value={member.id}>
                                    {member.name} ({member.email})
                                  </option>
                                ))}
                              </select>
                              <button
                                className="team-primary-button"
                                disabled={memberSaving || !selectedMemberId}
                                type="submit"
                              >
                                {memberSaving ? "Adding..." : "Add"}
                              </button>
                            </div>
                          </>
                        )}
                      </form>
                    )}
                  </>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
