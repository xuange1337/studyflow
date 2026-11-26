import { expect, it, vi } from "vitest";

import { createTask, getTasks } from "./client";

it("uses both task filters and the server's pagination count", async () => {
  const fetchRequest = vi.fn().mockResolvedValue(
    new Response("[]", { headers: { "X-Total-Count": "47" } }),
  );
  vi.stubGlobal("fetch", fetchRequest);
  const result = await getTasks({ course_id: 2, status: "done", limit: 20, offset: 40 });
  expect(result).toEqual({ tasks: [], total: 47 });
  expect(fetchRequest.mock.calls[0][0]).toBe("/api/tasks?course_id=2&status=done&limit=20&offset=40");
});

it("carries parsed HTTP validation errors to the calling form", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
    Response.json({ code: "validation_error", detail: "title: Обязательное поле." }, { status: 422 }),
  ));
  await expect(createTask({ course_id: 2, title: "Черновик" })).rejects.toMatchObject({
    status: 422,
    code: "validation_error",
    message: "title: Обязательное поле.",
  });
});

it("aborts a stalled request after ten seconds", async () => {
  vi.useFakeTimers();
  try {
    vi.stubGlobal("fetch", vi.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
      init.signal?.addEventListener("abort", () => reject(init.signal?.reason), { once: true });
    })));
    const assertion = expect(getTasks()).rejects.toMatchObject({ code: "timeout", status: 0 });
    await vi.advanceTimersByTimeAsync(10_000);
    await assertion;
  } finally {
    vi.useRealTimers();
  }
});
