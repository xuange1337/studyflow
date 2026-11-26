import { Button, Spinner } from "./controls";
import { Icon } from "./Icon";

export function LoadingState({ label, compact = false }: { label: string; compact?: boolean }) {
  return (
    <div role="status" className={`state ${compact ? "compact" : ""}`}>
      <Spinner />{label}
    </div>
  );
}

export function ErrorState({ message, onRetry, compact = false }: {
  message: string;
  onRetry: () => void;
  compact?: boolean;
}) {
  return (
    <div className={`state error-state ${compact ? "compact" : ""}`}>
      <p role="alert">{message}</p>
      <Button variant="secondary" size="sm" onClick={onRetry}>Повторить</Button>
    </div>
  );
}

export function EmptyState({ title, description, action, onAction }: {
  title: string;
  description: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <div className="state">
      <div className="tone-icon info"><Icon name="tasks" /></div>
      <h3>{title}</h3>
      <p>{description}</p>
      <Button variant="secondary" size="sm" onClick={onAction}>{action}</Button>
    </div>
  );
}
