import type { Summary, Task } from "../api/client";
import { Card } from "../ui/controls";
import { Icon, type IconName } from "../ui/Icon";
import { deadlineDisplay, taskStatuses } from "./taskData";

const metrics = [
  { key: "total", title: "Всего задач", icon: "tasks", tone: "info" },
  { key: "todo", title: taskStatuses.todo.label, icon: "pending", tone: "neutral" },
  { key: "in_progress", title: taskStatuses.in_progress.label, icon: "clock", tone: "warning" },
  { key: "done", title: taskStatuses.done.label, icon: "check", tone: "success" },
] satisfies { key: Exclude<keyof Summary, "upcoming">; title: string; icon: IconName; tone: string }[];

export function SummaryMetrics({ data }: { data: Summary }) {
  return (
    <div className="metric-grid" aria-label="Сводка задач" role="group">
      {metrics.map(({ key, title, icon, tone }) => (
        <Card key={key} className="metric">
          <strong className="metric-value numeric">{data[key]}</strong>
          <span className="metric-title">{title}</span>
          <span className={`tone-icon metric-icon ${tone}`}><Icon name={icon} /></span>
        </Card>
      ))}
    </div>
  );
}

export function ProgressCard({ done, total }: { done: number; total: number }) {
  const percent = total ? Math.round(done / total * 100) : 0;
  return (
    <Card className="progress-card">
      <header className="progress-head"><h2>Прогресс</h2><Icon name="stats" /></header>
      <p className="progress-value numeric">{percent}%</p>
      <p className="progress-caption numeric">{done} из {total} задач</p>
      <div className="progress-track" role="progressbar" aria-label="Выполнение задач"
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
        <div className="progress-fill" style={{ width: `${percent}%` }} />
      </div>
    </Card>
  );
}

export function NextDeadlines({ tasks, courseNames }: {
  tasks: Task[];
  courseNames: ReadonlyMap<number, string>;
}) {
  return (
    <Card className="upcoming">
      <header><Icon name="calendar" /><h2>Ближайшие сроки</h2></header>
      {tasks.length ? (
        <ul className="upcoming-list">
          {tasks.map((task) => <UpcomingTask key={task.id} task={task} courseName={courseNames.get(task.course_id)} />)}
        </ul>
      ) : <p className="upcoming-empty">Нет задач с ближайшим сроком.</p>}
    </Card>
  );
}

function UpcomingTask({ task, courseName }: { task: Task; courseName?: string }) {
  if (!task.due_at) return null;
  const { day, month, date, time } = deadlineDisplay(task.due_at);
  return (
    <li className="upcoming-item">
      <time className="day-tile numeric" dateTime={task.due_at} aria-label={`${date}, ${time}`}>
        <strong>{day}</strong>{month}
      </time>
      <div>
        <p className="upcoming-name">{task.title}</p>
        <p className="upcoming-meta">{courseName ?? `Дисциплина №${task.course_id}`} · {time}</p>
      </div>
    </li>
  );
}
