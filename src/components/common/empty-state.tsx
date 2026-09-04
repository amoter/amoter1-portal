import { FeatherIcon } from "./icons";

type EmptyStateProps = {
  title: string;
  description: string;
  compact?: boolean;
};

export function EmptyState({ title, description, compact = false }: EmptyStateProps) {
  return (
    <div className={`empty-state${compact ? " transfer-empty" : ""}`}>
      <span aria-hidden="true">
        <FeatherIcon size={20} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}
