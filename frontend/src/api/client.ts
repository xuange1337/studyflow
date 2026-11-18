export async function checkApiHealth(signal: AbortSignal): Promise<boolean> {
  try {
    const response = await fetch("/api/health", { signal });
    if (!response.ok) {
      return false;
    }

    const result: { status?: string } = await response.json();
    return result.status === "ok";
  } catch {
    return false;
  }
}
