import type { components, operations } from "./types";

type Schema = components["schemas"];
export type Course = Schema["CourseView"];
export type CourseInput = Schema["CourseInput"];
export type Task = Schema["TaskView"];
export type TaskInput = Schema["TaskInput"];
export type TaskPatch = Schema["TaskPatch"];
export type TaskStatus = Schema["TaskStatus"];
export type Summary = Schema["SummaryView"];
export type TaskQuery = NonNullable<operations["list_tasks_api_tasks_get"]["parameters"]["query"]>;
export type TaskPage = { tasks: Task[]; total: number };

const apiOrigin = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "Не удалось выполнить запрос. Попробуй ещё раз.";
}

async function request(path: string, init: RequestInit = {}) {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 10_000);
  const signal = init.signal ? AbortSignal.any([init.signal, timeout.signal]) : timeout.signal;

  try {
    const response = await fetch(`${apiOrigin}/api${path}`, { ...init, signal });
    if (!response.ok) throw await responseError(response);
    const data: unknown = response.status === 204 ? undefined : await response.json();
    return { data, headers: response.headers };
  } catch (error) {
    if (init.signal?.aborted || error instanceof ApiError) throw error;
    if (timeout.signal.aborted) throw new ApiError(0, "timeout", "Сервер не ответил за 10 секунд.");
    if (error instanceof SyntaxError) throw new ApiError(0, "bad_response", "Сервер вернул неверный ответ.");
    throw new ApiError(0, "network_error", "Нет связи с сервером. Проверь подключение.");
  } finally {
    clearTimeout(timer);
  }
}

async function responseError(response: Response) {
  const payload: Partial<Schema["ErrorResponse"]> | null = await response.json().catch(() => null);
  const fallback = response.status === 404 ? "Запись не найдена." : "Не удалось выполнить запрос.";
  return new ApiError(
    response.status,
    typeof payload?.code === "string" ? payload.code : "http_error",
    response.status < 500 && typeof payload?.detail === "string" ? payload.detail : fallback,
  );
}

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  return (await request(path, init)).data as T;
}

function write(method: "POST" | "PATCH", data: CourseInput | TaskInput | TaskPatch): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) };
}

export async function getTasks(query: TaskQuery = {}, signal?: AbortSignal): Promise<TaskPage> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value != null) params.set(key, String(value));
  }
  const { data, headers } = await request(`/tasks${params.size ? `?${params}` : ""}`, { signal });
  const count = headers.get("X-Total-Count");
  const total = Number(count);
  if (count === null || !Number.isSafeInteger(total) || total < 0) {
    throw new ApiError(0, "bad_response", "В ответе сервера отсутствует корректное число задач.");
  }
  return { tasks: data as Task[], total };
}

export function getTask(id: number, signal?: AbortSignal) {
  return json<Task>(`/tasks/${id}`, { signal });
}

export function createTask(data: TaskInput) {
  return json<Task>("/tasks", write("POST", data));
}

export function updateTask(id: number, data: TaskPatch) {
  return json<Task>(`/tasks/${id}`, write("PATCH", data));
}

export function deleteTask(id: number) {
  return json<void>(`/tasks/${id}`, { method: "DELETE" });
}

export function getCourses(signal?: AbortSignal) {
  return json<Course[]>("/courses", { signal });
}

export function createCourse(data: CourseInput) {
  return json<Course>("/courses", write("POST", data));
}

export function updateCourse(id: number, data: CourseInput) {
  return json<Course>(`/courses/${id}`, write("PATCH", data));
}

export function deleteCourse(id: number) {
  return json<void>(`/courses/${id}`, { method: "DELETE" });
}

export function getSummary(signal?: AbortSignal) {
  return json<Summary>("/summary", { signal });
}
