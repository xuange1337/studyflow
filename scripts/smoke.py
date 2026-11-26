import argparse
import json
from datetime import datetime
from http.client import HTTPMessage
from typing import Any
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from uuid import UUID, uuid4


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ValueError(message)


def request(
    base_url: str,
    path: str,
    expected_status: int = 200,
    *,
    method: str = "GET",
    payload: dict[str, Any] | None = None,
    request_id: str | None = None,
) -> tuple[Any, HTTPMessage]:
    headers = {"Accept": "application/json"}
    if payload is not None:
        headers["Content-Type"] = "application/json"
    if request_id is not None:
        headers["X-Request-ID"] = request_id
    data = json.dumps(payload).encode() if payload is not None else None
    req = Request(base_url + path, data=data, headers=headers, method=method)

    try:
        response = urlopen(req, timeout=5)
    except HTTPError as error:
        response = error

    label = f"{method} {path}"
    with response:
        require(
            response.status == expected_status,
            f"{label}: expected HTTP {expected_status}, got {response.status}",
        )
        body = response.read()
        if body:
            require(
                response.headers.get_content_type() == "application/json",
                f"{label}: expected JSON",
            )
        parsed = json.loads(body) if body else None
        print(f"OK {label}: {response.status}")
        return parsed, response.headers


def expect_error(
    base_url: str, path: str, status: int, expected_code: str, *, method: str = "GET"
) -> None:
    body, _ = request(base_url, path, status, method=method)
    require(isinstance(body, dict) and set(body) == {"detail", "code"}, f"{path}: invalid Error")
    require(
        isinstance(body["detail"], str) and bool(body["detail"]) and body["code"] == expected_code,
        f"{path}: expected error code {expected_code}",
    )


def check_read(base_url: str) -> None:
    request_id = str(uuid4())
    live, headers = request(base_url, "/api/health", request_id=request_id)
    require(live["status"] == "ok" and bool(live["version"]), "Invalid liveness response")
    require(live["uptime_seconds"] >= 0, "Invalid liveness uptime")
    timestamp = datetime.fromisoformat(live["timestamp"].replace("Z", "+00:00"))
    require(timestamp.tzinfo is not None, "Invalid timestamp")
    require(headers.get("X-Request-ID") == request_id, "X-Request-ID was not echoed")

    ready, headers = request(base_url, "/api/health/ready", request_id="invalid")
    require(ready["status"] == "ok", "API is not ready")
    generated_id = headers.get("X-Request-ID", "")
    require(str(UUID(generated_id)) == generated_id, "Invalid generated X-Request-ID")

    spec, _ = request(base_url, "/openapi.json")
    require(spec["openapi"].startswith("3."), "Invalid OpenAPI version")
    for path in ("/api/health", "/api/health/ready", "/api/tasks"):
        require("get" in spec["paths"].get(path, {}), f"OpenAPI is missing GET {path}")

    tasks, headers = request(base_url, "/api/tasks")
    require(isinstance(tasks, list), "Expected a JSON array of tasks")
    require(int(headers.get("X-Total-Count", "-1")) >= len(tasks), "Invalid X-Total-Count")
    expect_error(base_url, "/api/__studyflow_smoke_missing__", 404, "not_found")
    expect_error(base_url, "/api/tasks?limit=101", 422, "validation_error")
    expect_error(base_url, "/api/health", 405, "method_not_allowed", method="PUT")


def check_crud(base_url: str) -> None:
    tag = f"Smoke {uuid4()}"
    course, _ = request(base_url, "/api/courses", 201, method="POST", payload={"name": tag})
    course_path = f"/api/courses/{course['id']}"
    try:
        task, _ = request(
            base_url,
            "/api/tasks",
            201,
            method="POST",
            payload={"course_id": course["id"], "title": tag},
        )
        task_path = f"/api/tasks/{task['id']}"
        try:
            tasks, _ = request(base_url, f"/api/tasks?course_id={course['id']}")
            require(any(item["id"] == task["id"] for item in tasks), "Created task is not listed")
            fetched, _ = request(base_url, task_path)
            require(
                fetched["title"] == tag and fetched["course_id"] == course["id"],
                "Unexpected task fields",
            )
            invalid, _ = request(base_url, "/api/tasks", 422, method="POST", payload={"title": ""})
            require(
                bool(invalid["detail"]) and invalid["code"] == "validation_error", "Invalid Error"
            )
        finally:
            request(base_url, task_path, 204, method="DELETE")
        expect_error(base_url, task_path, 404, "task_not_found")
    finally:
        request(base_url, course_path, 204, method="DELETE")


def main() -> None:
    parser = argparse.ArgumentParser(description="Verify the deployed Studyflow API.")
    parser.add_argument("base_url", nargs="?", default="http://127.0.0.1:8000")
    parser.add_argument("--crud", action="store_true", help="Use an isolated test database.")
    args = parser.parse_args()
    base_url = args.base_url.rstrip("/")

    try:
        check_read(base_url)
        if args.crud:
            check_crud(base_url)
    except (OSError, ValueError, KeyError, AttributeError, TypeError) as error:
        parser.exit(1, f"SMOKE FAILED: {error}\n")

    print("SMOKE PASSED")


if __name__ == "__main__":
    main()
