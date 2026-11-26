import { useState } from "react";

import { createCourse, deleteCourse, updateCourse, type Course, type CourseInput } from "../api/client";
import type { Resource } from "../api/useResource";
import { CourseForm } from "../components/CourseForm";
import { Button, Card } from "../ui/controls";
import { ConfirmDelete } from "../ui/Editor";
import { Icon } from "../ui/Icon";
import { RowActions } from "../ui/RowActions";
import { EmptyState, ErrorState, LoadingState } from "../ui/states";

type CourseAction = { type: "create" } | { type: "edit" | "delete"; course: Course };

type CoursesPageProps = {
  courses: Resource<Course[]>;
  reload: () => void;
  announce: (message: string) => void;
};

export function CoursesPage({ courses, reload, announce }: CoursesPageProps) {
  const [action, setAction] = useState<CourseAction>();
  const close = () => setAction(undefined);
  const newCourse = () => setAction({ type: "create" });

  async function save(data: CourseInput) {
    if (action?.type === "edit") await updateCourse(action.course.id, data);
    else await createCourse(data);
    announce(action?.type === "edit" ? "Дисциплина обновлена." : "Дисциплина добавлена.");
    reload();
  }

  return (
    <>
      <header className="page-heading">
        <h1>Дисциплины</h1>
        <Button onClick={newCourse}><Icon name="plus" />Новая дисциплина</Button>
      </header>
      <Card>
        <header className="panel-heading"><h2>Список дисциплин</h2></header>
        <CoursesList courses={courses} onRetry={reload} onAdd={newCourse}
          onEdit={(course) => setAction({ type: "edit", course })}
          onDelete={(course) => setAction({ type: "delete", course })} />
      </Card>
      {action?.type === "delete" && (
        <ConfirmDelete title="Удалить дисциплину?" onClose={close} onDelete={async () => {
          await deleteCourse(action.course.id);
          announce("Дисциплина удалена.");
          reload();
        }}>
          «{action.course.name}». Дисциплину можно удалить, если в ней нет задач.
        </ConfirmDelete>
      )}
      {(action?.type === "create" || action?.type === "edit") && (
        <CourseForm course={action.type === "edit" ? action.course : undefined} onSave={save} onClose={close} />
      )}
    </>
  );
}

type CourseListProps = Pick<CoursesPageProps, "courses"> & {
  onRetry: () => void;
  onAdd: () => void;
  onEdit: (course: Course) => void;
  onDelete: (course: Course) => void;
};

function CoursesList({ courses, onRetry, onAdd, onEdit, onDelete }: CourseListProps) {
  if (courses.status === "loading") return <LoadingState label="Загружаем дисциплины…" />;
  if (courses.status === "error") return <ErrorState message={courses.error} onRetry={onRetry} />;
  if (!courses.data.length) {
    return <EmptyState title="Дисциплин пока нет" description="Добавь предмет, к которому относятся учебные задачи."
      action="Добавить дисциплину" onAction={onAdd} />;
  }
  return (
    <ul className="course-list">
      {courses.data.map((course) => (
        <li key={course.id}>
          <span className="tone-icon info"><Icon name="books" /></span>
          <span className="course-title">{course.name}</span>
          <RowActions name={course.name} onEdit={() => onEdit(course)} onDelete={() => onDelete(course)} />
        </li>
      ))}
    </ul>
  );
}
