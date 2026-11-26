import { Button } from "./controls";
import { Icon } from "./Icon";

export function RowActions({ name, onEdit, onDelete }: {
  name: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="row-actions">
      <Button size="sm" variant="ghost" className="icon-button" aria-label={`Редактировать ${name}`} title="Редактировать" onClick={onEdit}>
        <Icon name="edit" />
      </Button>
      <Button size="sm" variant="ghost" className="icon-button delete-button" aria-label={`Удалить ${name}`} title="Удалить" onClick={onDelete}>
        <Icon name="delete" />
      </Button>
    </div>
  );
}
