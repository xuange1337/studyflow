import { useEffect, useState } from "react";

import { checkApiHealth } from "./api/client";

export function App() {
  const [status, setStatus] = useState("Проверяем подключение к API…");

  useEffect(() => {
    const controller = new AbortController();

    void checkApiHealth(controller.signal).then((available) => {
      if (!controller.signal.aborted) {
        setStatus(available ? "API доступен" : "API недоступен");
      }
    });

    return () => controller.abort();
  }, []);

  return (
    <main>
      <h1>Учебный трекер дедлайнов</h1>
      <p role="status">{status}</p>
    </main>
  );
}
