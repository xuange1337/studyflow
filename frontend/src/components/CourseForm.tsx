import type { Course, CourseInput } from "../api/client";
import { Input } from "../ui/controls";
import { Editor, type FormResult } from "../ui/Editor";

const courseFields = ["name"] as const;

function courseValues(form: HTMLFormElement): FormResult<CourseInput> {
  const name = String(new FormData(form).get("name") ?? "").trim();
  if (!name) return { errors: { name: "Введи название дисциплины." } };
  if (Array.from(name).length > 120) {
    return { errors: { name: "В названии должно быть не больше 120 символов." } };
  }
  return { data: { name } };
}

export function CourseForm({ course, onSave, onClose }: {
  course?: Course;
  onSave: (data: CourseInput) => Promise<unknown>;
  onClose: () => void;
}) {
  return (
    <Editor title={course ? "Редактировать дисциплину" : "Новая дисциплина"} fields={courseFields}
      onClose={onClose} onSave={onSave} validate={courseValues}>
      {(errors) => (
        <Input name="name" label="Название" defaultValue={course?.name} error={errors.name} required autoFocus />
      )}
    </Editor>
  );
}
