import type { Task, TaskPage } from "../api/client";
import type { Resource } from "../api/useResource";
import { Badge, Button } from "../ui/controls";
import { Icon } from "../ui/Icon";
import { RowActions } from "../ui/RowActions";
import { EmptyState, ErrorState, LoadingState } from "../ui/states";
import { deadlineDisplay, taskStatuses } from "./taskData";

type TaskCallbacks = { onEdit: (task: Task) => void; onDelete: (task: Task) => void };
type TaskTableProps = TaskCallbacks & {
  page: Resource<TaskPage>;
  courseNames: ReadonlyMap<number, string>;
  filtered: boolean;
  onRetry: () => void;
  onEmptyAction: () => void;
};

export function TaskTable({ page, filtered, onRetry, onEmptyAction, courseNames, onEdit, onDelete }: TaskTableProps) {
  if (page.status === "loading") return <LoadingState label="Загружаем задачи…" />;
  if (page.status === "error") return <ErrorState message={page.error} onRetry={onRetry} />;
  if (!page.data.tasks.length) {
    return filtered ? (
      <EmptyState title="По фильтрам ничего не найдено" description="Попробуй изменить условия поиска."
        action="Сбросить фильтры" onAction={onEmptyAction} />
    ) : (
      <EmptyState title="Задач пока нет" description="Добавь учебное задание, чтобы отслеживать его срок."
        action="Добавить задачу" onAction={onEmptyAction} />
    );
  }
  return (
    <div className="table-scroll">
      <table className="task-table" aria-label="Задачи" role="table">
        <thead role="rowgroup">
          <tr role="row">
            {["Задача", "Дисциплина", "Срок", "Статус", "Действия"].map((column) => (
              <th key={column} scope="col" role="columnheader">{column}</th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {page.data.tasks.map((task) => (
            <TaskRow key={task.id} task={task} courseName={courseNames.get(task.course_id)} {...{ onEdit, onDelete }} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TaskRow({ task, courseName, onEdit, onDelete }: TaskCallbacks & { task: Task; courseName?: string }) {
  const { label, tone } = taskStatuses[task.status];
  return (
    <tr role="row">
      <td role="cell" className="task-title">{task.title}</td>
      <td role="cell" className="task-course">{courseName ?? `Дисциплина №${task.course_id}`}</td>
      <td role="cell" className="task-due"><DueDate task={task} /></td>
      <td role="cell" className="task-status"><Badge tone={tone}>{label}</Badge></td>
      <td role="cell" className="task-actions">
        <RowActions name={task.title} onEdit={() => onEdit(task)} onDelete={() => onDelete(task)} />
      </td>
    </tr>
  );
}

function DueDate({ task }: { task: Task }) {
  if (!task.due_at) return <span className="muted">Без срока</span>;
  const due = deadlineDisplay(task.due_at);
  const overdue = due.past && task.status !== "done";
  return (
    <time dateTime={task.due_at} className={overdue ? "overdue" : undefined}>
      <span>{due.date}</span>
      <small>{due.time}{overdue && " · Просрочено"}</small>
    </time>
  );
}

export function TaskPagination({ offset, limit, total, onPage }: {
  offset: number; limit: number; total: number; onPage: (offset: number) => void;
}) {
  return (
    <nav className="pagination" aria-label="Страницы задач">
      <span className="pagination-status numeric">{offset + 1}–{Math.min(offset + limit, total)} из {total}</span>
      <div className="pagination-buttons">
        <Button size="sm" variant="secondary" className="icon-button" aria-label="Предыдущая страница"
          disabled={offset === 0} onClick={() => onPage(Math.max(offset - limit, 0))}>
          <Icon name="left" />
        </Button>
        <Button size="sm" variant="secondary" className="icon-button" aria-label="Следующая страница"
          disabled={offset + limit >= total} onClick={() => onPage(offset + limit)}>
          <Icon name="right" />
        </Button>
      </div>
    </nav>
  );
}
