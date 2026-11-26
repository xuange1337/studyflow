import { useCallback, useEffect, useState } from "react";

import { errorMessage } from "./client";

export type Resource<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "error"; error: string };

type Load<T> = (signal: AbortSignal) => Promise<T>;

export function useResource<T>(load: Load<T>): [Resource<T>, () => void] {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ load: Load<T>; revision: number; value: Resource<T> }>();
  const reload = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    function finish(value: Resource<T>) {
      if (!controller.signal.aborted) setResult({ load, revision, value });
    }
    void load(controller.signal).then(
      (data) => finish({ status: "ready", data }),
      (error: unknown) => finish({ status: "error", error: errorMessage(error) }),
    );
    return () => controller.abort();
  }, [load, revision]);

  return [result?.load === load && result.revision === revision ? result.value : { status: "loading" }, reload];
}
