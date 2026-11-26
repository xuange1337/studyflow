import { useCallback, useEffect, useRef, useState } from "react";

import { createTask, deleteTask, getSummary, getTasks, updateTask,
  type Course, type Task, type TaskInput, type TaskPatch } from "../api/client";
import { useResource, type Resource } from "../api/useResource";
import { NextDeadlines, ProgressCard, SummaryMetrics } from "../components/Summary";
import { TaskFilters, type Filters } from "../components/TaskFilters";
import { TaskForm } from "../components/TaskForm";
import { TaskPagination, TaskTable } from "../components/TaskTable";
import { Button, Card } from "../ui/controls";
import { ConfirmDelete } from "../ui/Editor";
import { Icon } from "../ui/Icon";
import { ErrorState, LoadingState } from "../ui/states";

const pageSize = 20;
const todayFormat = new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long" });
type TaskAction = { type: "create" } | { type: "edit" | "delete"; task: Task };

type TasksPageProps = {
  courses: Resource<Course[]>;
  reloadCourses: () => void;
  onNeedCourse: () => void;
  announce: (message: string) => void;
};

function useTaskList() {
  const [filters, setFilters] = useState<Filters>({});
  const [offset, setOffset] = useState(0);
  const load = useCallback((signal: AbortSignal) => getTasks({ ...filters, limit: pageSize, offset }, signal), [filters, offset]);
  const [page, reload] = useResource(load);
  const total = page.status === "ready" ? page.data.total : undefined;

  useEffect(() => {
    if (total !== undefined && offset && offset >= total) {
      setOffset(Math.floor(Math.max(total - 1, 0) / pageSize) * pageSize);
    }
  }, [offset, total]);

  function changeFilters(value: Filters) {
    setFilters(value);
    setOffset(0);
  }

  return { page, reload, filters, changeFilters, offset, setOffset };
}

export function TasksPage({ courses, reloadCourses, onNeedCourse, announce }: TasksPageProps) {
  const list = useTaskList();
  const [summary, reloadSummary] = useResource(getSummary);
  const [action, setAction] = useState<TaskAction>();
  const tableHeading = useRef<HTMLHeadingElement>(null);
  const courseList = courses.status === "ready" ? courses.data : [];
  const courseNames = new Map(courseList.map((course) => [course.id, course.name]));

  function newTask() {
    if (courses.status === "error") reloadCourses();
    else if (courses.status === "ready") {
      if (courseList.length) setAction({ type: "create" });
      else onNeedCourse();
    }
  }

  function reload(message: string) {
    list.reload();
    reloadSummary();
    announce(message);
  }

  return (
    <>
      <header className="page-heading">
        <div className="heading-copy">
          <p className="today-line"><Icon name="calendar" /><span>{todayFormat.format(new Date())}</span></p>
          <h1>Учебный трекер</h1>
        </div>
        <Button onClick={newTask} disabled={courses.status !== "ready"}>
          <Icon name="plus" />Новая задача
        </Button>
      </header>
      {summary.status === "ready" && <SummaryMetrics data={summary.data} />}
      <div className="dashboard-grid">
        <Card>
          <header className="panel-heading"><h2 ref={tableHeading} tabIndex={-1}>Список задач</h2></header>
          <TaskFilters courses={courseList} value={list.filters} onChange={list.changeFilters} />
          <CourseFeedback courses={courses} onRetry={reloadCourses} />
          <TaskTable page={list.page} courseNames={courseNames}
            filtered={Boolean(list.filters.course_id || list.filters.status)}
            onRetry={list.reload}
            onEmptyAction={list.filters.course_id || list.filters.status ? () => list.changeFilters({}) : newTask}
            onEdit={(task) => setAction({ type: "edit", task })}
            onDelete={(task) => setAction({ type: "delete", task })} />
          {list.page.status === "ready" && list.page.data.tasks.length > 0 && (
            <TaskPagination offset={list.offset} limit={pageSize} total={list.page.data.total}
              onPage={(offset) => {
                list.setOffset(offset);
                tableHeading.current?.focus();
              }} />
          )}
        </Card>
        <aside className="dashboard-aside" aria-label="Сроки и прогресс">
          {summary.status === "loading" && <Card><LoadingState label="Загружаем сводку…" /></Card>}
          {summary.status === "error" && <Card><ErrorState message={summary.error} onRetry={reloadSummary} /></Card>}
          {summary.status === "ready" && (
            <>
              <NextDeadlines tasks={summary.data.upcoming} courseNames={courseNames} />
              <ProgressCard done={summary.data.done} total={summary.data.total} />
            </>
          )}
        </aside>
      </div>
      {action && <TaskDialog action={action} courses={courseList}
        preferredCourse={list.filters.course_id ?? undefined}
        onClose={() => setAction(undefined)} onSaved={reload} />}
    </>
  );
}

function CourseFeedback({ courses, onRetry }: { courses: Resource<Course[]>; onRetry: () => void }) {
  if (courses.status === "loading") return <LoadingState label="Загружаем дисциплины…" compact />;
  if (courses.status === "error") return <ErrorState message={courses.error} onRetry={onRetry} compact />;
  return null;
}

function taskChanges(task: Task, data: TaskInput): TaskPatch {
  const result: TaskPatch = {};
  if (data.title !== task.title) result.title = data.title;
  if (data.course_id !== task.course_id) result.course_id = data.course_id;
  if (data.status !== task.status) result.status = data.status;
  if (data.due_at !== task.due_at) result.due_at = data.due_at;
  return result;
}

function TaskDialog({ action, courses, preferredCourse, onClose, onSaved }: {
  action: TaskAction;
  courses: Course[];
  preferredCourse?: number;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  if (action.type === "delete") {
    return (
      <ConfirmDelete title="Удалить задачу?" onClose={onClose} onDelete={async () => {
        await deleteTask(action.task.id);
        onSaved("Задача удалена.");
      }}>
        «{action.task.title}» будет удалена.
      </ConfirmDelete>
    );
  }

  return (
    <TaskForm task={action.type === "edit" ? action.task : undefined} courses={courses}
      preferredCourse={preferredCourse} onClose={onClose} onSave={async (data) => {
        if (action.type === "edit") {
          const changes = taskChanges(action.task, data);
          if (!Object.keys(changes).length) return;
          await updateTask(action.task.id, changes);
          onSaved("Задача обновлена.");
        } else {
          await createTask(data);
          onSaved("Задача добавлена.");
        }
      }} />
  );
}
