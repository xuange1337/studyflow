import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import { App } from "./App";
import type { Task } from "./api/client";

afterEach(() => window.history.replaceState(null, "", "/"));

function task(id: number): Task {
  return { id, course_id: 1, title: `Задача №${id}`, status: "in_progress", due_at: null };
}

it("composes both filters, pages on the server and returns to the previous page after deletion", async () => {
  const user = userEvent.setup();
  let data = Array.from({ length: 21 }, (_, i) => task(i + 1));
  const matchingRequests: string[] = [];

  vi.stubGlobal("fetch", vi.fn(async (input: string, options: RequestInit) => {
    const url = new URL(input, "http://localhost");
    switch (url.pathname) {
      case "/api/courses":
        return Response.json([{ id: 1, name: "Математика" }, { id: 2, name: "История" }]);
      case "/api/summary":
        return Response.json({ total: data.length, todo: 0, in_progress: data.length, done: 0, upcoming: [] });
      case "/api/tasks/21":
        if (options.method === "DELETE") {
          data = data.filter((item) => item.id !== 21);
          return new Response(null, { status: 204 });
        }
        break;
      case "/api/tasks": {
        const course = url.searchParams.get("course_id");
        const status = url.searchParams.get("status");
        const offset = Number(url.searchParams.get("offset"));
        const limit = Number(url.searchParams.get("limit"));
        const matches = data.filter((item) => (!course || item.course_id === Number(course)) && (!status || item.status === status));
        if (course && status) matchingRequests.push(`${course}:${status}:${offset}`);
        return Response.json(matches.slice(offset, offset + limit), { headers: { "X-Total-Count": String(matches.length) } });
      }
    }
    throw new Error(`Unexpected request: ${options.method ?? "GET"} ${url.pathname}`);
  }));

  render(<App />);
  await screen.findByText("1–20 из 21");
  const filters = screen.getByRole("group", { name: "Фильтры задач" });
  await user.selectOptions(within(filters).getByRole("combobox", { name: "Дисциплина" }), "1");
  await user.selectOptions(within(filters).getByRole("combobox", { name: "Статус" }), "in_progress");
  await user.click(await screen.findByRole("button", { name: "Следующая страница" }));
  expect(await screen.findByText("21–21 из 21")).toBeVisible();
  expect(matchingRequests).toContain("1:in_progress:20");

  await user.click(screen.getByRole("button", { name: "Удалить Задача №21" }));
  const confirm = screen.getByRole("dialog", { name: "Удалить задачу?" });
  await user.click(within(confirm).getByRole("button", { name: "Удалить" }));

  expect(await screen.findByText("1–20 из 20")).toBeVisible();
  expect(screen.queryByText("Задача №21")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Следующая страница" })).toBeDisabled();
  await waitFor(() => expect(screen.getByText("Задача удалена.")).toBeVisible());
});

it("keeps a discipline and the confirmation open when the server rejects its deletion", async () => {
  const user = userEvent.setup();
  window.history.replaceState(null, "", "#courses");
  vi.stubGlobal("fetch", vi.fn(async (input: string, options: RequestInit) => {
    if (input === "/api/courses") return Response.json([{ id: 1, name: "Математика" }]);
    if (input === "/api/courses/1" && options.method === "DELETE") {
      return Response.json({
        detail: "Сначала перенеси или удали задачи дисциплины", code: "course_has_tasks",
      }, { status: 409 });
    }
    throw new Error(`Unexpected request ${input}`);
  }));

  render(<App />);
  await user.click(await screen.findByRole("button", { name: "Удалить Математика" }));
  const dialog = screen.getByRole("dialog", { name: "Удалить дисциплину?" });
  await user.click(within(dialog).getByRole("button", { name: "Удалить" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent("Сначала перенеси или удали задачи дисциплины");
  await user.click(within(dialog).getByRole("button", { name: "Отмена" }));
  expect(screen.getByText("Математика")).toBeVisible();
});
