import type { Course, TaskQuery } from "../api/client";
import { Select } from "../ui/controls";
import { isTaskStatus, taskStatuses } from "./taskData";

export type Filters = Pick<TaskQuery, "course_id" | "status">;

export function TaskFilters({ courses, value, onChange }: {
  courses: Course[];
  value: Filters;
  onChange: (value: Filters) => void;
}) {
  return (
    <div className="filters" role="group" aria-label="Фильтры задач">
      <Select label="Дисциплина" value={value.course_id ?? ""} onChange={({ target }) => {
        onChange({ ...value, course_id: target.value ? Number(target.value) : undefined });
      }}>
        <option value="">Все дисциплины</option>
        {courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}
      </Select>
      <Select label="Статус" value={value.status ?? ""} onChange={({ target }) => {
        onChange({ ...value, status: isTaskStatus(target.value) ? target.value : undefined });
      }}>
        <option value="">Все статусы</option>
        {Object.entries(taskStatuses).map(([value, status]) => (
          <option key={value} value={value}>{status.label}</option>
        ))}
      </Select>
    </div>
  );
}
