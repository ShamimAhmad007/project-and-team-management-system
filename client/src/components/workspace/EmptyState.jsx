export default function EmptyState({ title, description, icon = "◇" }) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon" aria-hidden="true">{icon}</span>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  );
}
