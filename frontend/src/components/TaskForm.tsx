import type { Course, Task, TaskInput } from "../api/client";
import { Input, Select } from "../ui/controls";
import { Editor, type FieldErrors, type FormResult } from "../ui/Editor";
import { isTaskStatus, taskStatuses, toInputDate } from "./taskData";

const taskFields = ["title", "course_id", "status", "due_at"] as const;

type TaskFormProps = {
  task?: Task;
  courses: Course[];
  preferredCourse?: number;
  onSave: (data: TaskInput) => Promise<unknown>;
  onClose: () => void;
};

function taskValues(form: HTMLFormElement, courses: Course[], task?: Task): FormResult<TaskInput> {
  const values = new FormData(form);
  const errors: FieldErrors = {};
  const title = String(values.get("title") ?? "").trim();
  const courseId = Number(values.get("course_id"));
  const status = String(values.get("status") ?? "");
  const localDate = String(values.get("due_at") ?? "");
  const input = form.elements.namedItem("due_at");
  const parsedDate = localDate ? new Date(localDate) : undefined;

  if (!title) errors.title = "Введи название задачи.";
  else if (Array.from(title).length > 200) errors.title = "В названии должно быть не больше 200 символов.";
  if (!courses.some((course) => course.id === courseId)) errors.course_id = "Выбери дисциплину.";
  if (!isTaskStatus(status)) errors.status = "Выбери статус.";
  if ((input instanceof HTMLInputElement && !input.validity.valid) ||
      (parsedDate && (!Number.isFinite(parsedDate.getTime()) || toInputDate(parsedDate.toISOString()) !== localDate))) {
    errors.due_at = "Укажи корректную дату и время.";
  }

  if (Object.keys(errors).length || !isTaskStatus(status)) return { errors };
  const dueAt = task && localDate === toInputDate(task.due_at)
    ? task.due_at
    : parsedDate?.toISOString() ?? null;
  return { data: { title, course_id: courseId, status, due_at: dueAt } };
}

export function TaskForm({ task, courses, preferredCourse, onSave, onClose }: TaskFormProps) {
  return (
    <Editor title={task ? "Редактировать задачу" : "Новая задача"} fields={taskFields}
      onClose={onClose} onSave={onSave} validate={(form) => taskValues(form, courses, task)}>
      {(errors) => (
        <>
          <Input name="title" label="Название" defaultValue={task?.title} required autoFocus error={errors.title} />
          <Select name="course_id" label="Дисциплина" required
            defaultValue={task?.course_id ?? preferredCourse ?? (courses.length === 1 ? courses[0].id : "")}
            error={errors.course_id}>
            <option value="">Выбери дисциплину</option>
            {courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}
          </Select>
          <Select name="status" label="Статус" defaultValue={task?.status ?? "todo"} error={errors.status}>
            {Object.entries(taskStatuses).map(([value, status]) => (
              <option key={value} value={value}>{status.label}</option>
            ))}
          </Select>
          <Input name="due_at" type="datetime-local" label="Срок" defaultValue={toInputDate(task?.due_at)}
            min="0001-01-01T00:00" max="9999-12-31T23:59"
            hint="Местное время. Можно оставить пустым." error={errors.due_at} />
        </>
      )}
    </Editor>
  );
}
