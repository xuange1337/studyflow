import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { ApiError, type Course, type Task } from "../api/client";
import { TaskFilters } from "./TaskFilters";
import { TaskForm } from "./TaskForm";
import { TaskTable } from "./TaskTable";
import { ProgressCard, SummaryMetrics } from "./Summary";

const courses: Course[] = [{ id: 1, name: "Математика" }];
const task: Task = {
  id: 1,
  course_id: 1,
  title: "Сдать практику",
  status: "todo",
  due_at: null,
};

it("renders the loading, empty, error and populated list independently", async () => {
  const onRetry = vi.fn();
  const common = {
    courseNames: new Map([[1, "Математика"]]),
    filtered: false,
    onRetry,
    onEmptyAction: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
  };
  const { rerender } = render(<TaskTable {...common} page={{ status: "loading" }} />);
  expect(screen.getByRole("status")).toHaveTextContent("Загружаем задачи");

  rerender(<TaskTable {...common} page={{ status: "ready", data: { tasks: [], total: 0 } }} />);
  expect(screen.getByText("Задач пока нет")).toBeVisible();

  rerender(<TaskTable {...common} page={{ status: "error", error: "Нет связи с сервером." }} />);
  expect(screen.getByRole("alert")).toHaveTextContent("Нет связи с сервером.");
  await userEvent.click(screen.getByRole("button", { name: "Повторить" }));
  expect(onRetry).toHaveBeenCalledTimes(1);

  rerender(<TaskTable {...common} page={{ status: "ready", data: { tasks: [task], total: 1 } }} />);
  const table = screen.getByRole("table");
  expect(within(table).getByText("Сдать практику")).toBeVisible();
  expect(within(table).getByText("Математика")).toBeVisible();
  expect(within(table).getByText("К выполнению")).toBeVisible();
});

it("changes either filter without discarding the other filter", async () => {
  const onChange = vi.fn();
  render(<TaskFilters courses={courses} value={{ status: "done" }} onChange={onChange} />);
  await userEvent.selectOptions(screen.getByRole("combobox", { name: "Дисциплина" }), "1");
  expect(onChange).toHaveBeenCalledWith({ course_id: 1, status: "done" });
});

it("keeps an invalid form local and focuses its first invalid field", async () => {
  const onSave = vi.fn();
  render(<TaskForm courses={courses} onSave={onSave} onClose={vi.fn()} />);
  await userEvent.click(screen.getByRole("button", { name: "Сохранить" }));
  const field = screen.getByRole("textbox", { name: "Название" });
  expect(field).toHaveFocus();
  expect(field).toHaveAccessibleDescription("Введи название задачи.");
  expect(onSave).not.toHaveBeenCalled();
});

it("keeps draft values and attaches a server validation error to the field", async () => {
  const onSave = vi.fn().mockRejectedValue(new ApiError(422, "validation_error", "title: Проверь название."));
  render(<TaskForm courses={courses} onSave={onSave} onClose={vi.fn()} />);
  const field = screen.getByRole("textbox", { name: "Название" });
  await userEvent.type(field, "План работы");
  await userEvent.click(screen.getByRole("button", { name: "Сохранить" }));
  expect(await screen.findByText("Проверь название.")).toBeVisible();
  expect(field).toHaveValue("План работы");
  expect(field).toHaveAccessibleDescription("Проверь название.");
  fireEvent.change(field, { target: { value: "План лабораторной" } });
  expect(field).not.toBeInvalid();
});

it("renders independent summary counts and a rounded completion percentage", () => {
  render(<><SummaryMetrics data={{ total: 7, todo: 2, in_progress: 3, done: 2, upcoming: [] }} />
    <ProgressCard done={2} total={7} /></>);
  const complete = screen.getByRole("progressbar", { name: "Выполнение задач" });
  expect(complete).toHaveAttribute("aria-valuenow", "29");
  expect(screen.getByText("2 из 7 задач")).toBeVisible();
  expect(screen.getByText("В работе").closest("section")).toHaveTextContent("3");
});
