import { useEffect, useState } from "react";
import { request } from "../../lib/api.js";
import EmptyState from "./EmptyState.jsx";
import PageHeading from "./PageHeading.jsx";

const roles = ["Admin", "Project Manager", "Team Member"];

export default function UsersPage({ session }) {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    request("/users", { token: session.token })
      .then((result) => {
        if (active) setUsers(result.users);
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

  async function changeRole(userId, role) {
    setError("");
    try {
      const result = await request(`/users/${userId}/role`, {
        token: session.token,
        method: "PATCH",
        body: { role },
      });
      setUsers((currentUsers) =>
        currentUsers.map((user) => (user.id === userId ? result.user : user)),
      );
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <>
      <PageHeading
        description="Review registered accounts and assign their workspace roles."
        eyebrow="ADMINISTRATION"
        title="Users"
      />
      <section className="content-panel users-panel">
        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}
        {loading ? (
          <p className="list-loading">Loading users...</p>
        ) : users.length === 0 ? (
          <EmptyState
            description="Registered users will appear here."
            icon="♙"
            title="No users to show yet"
          />
        ) : (
          <div className="user-table">
            <div className="user-table-heading">
              <span>User</span>
              <span>Role</span>
            </div>
            {users.map((user) => (
              <div className="user-table-row" key={user.id}>
                <div className="user-table-person">
                  <span className="user-avatar">
                    {user.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span>
                    <strong>{user.name}</strong>
                    <small>{user.email}</small>
                  </span>
                </div>
                <select
                  aria-label={`Role for ${user.name}`}
                  disabled={user.id === session.user.id}
                  onChange={(event) => changeRole(user.id, event.target.value)}
                  value={user.role}
                >
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
