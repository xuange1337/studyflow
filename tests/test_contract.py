import json
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient
from jsonschema import Draft202012Validator, FormatChecker

from backend.main import create_app

SPEC = json.loads((Path(__file__).resolve().parents[1] / "docs/openapi.json").read_text("utf-8"))


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def api(tmp_path):
    app = create_app(f"sqlite:///{(tmp_path / 'contract.db').as_posix()}")
    async with app.router.lifespan_context(app):
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            yield client


def validate_response(response, path, method, status):
    actual = response.status_code
    assert actual == status, (actual, response.text)
    contract = SPEC["paths"][path][method]["responses"][str(status)]
    if status == 204:
        assert response.content == b""
        return
    schema = contract["content"]["application/json"]["schema"]
    validator = Draft202012Validator(
        {"components": SPEC["components"], **schema}, format_checker=FormatChecker()
    )
    validator.validate(response.json())


def test_live_contract_matches_checked_in_specification(tmp_path):
    app = create_app(f"sqlite:///{(tmp_path / 'openapi.db').as_posix()}")
    assert app.openapi() == SPEC


@pytest.mark.anyio
async def test_valid_contract_operations(api):
    courses, course = "/api/courses", "/api/courses/{course_id}"
    tasks, task = "/api/tasks", "/api/tasks/{task_id}"
    health, summary = "/api/health", "/api/summary"
    examples = SPEC["components"]["schemas"]

    validate_response(await api.get(health), health, "get", 200)
    ready = f"{health}/ready"
    validate_response(await api.get(ready), ready, "get", 200)
    validate_response(await api.get(courses), courses, "get", 200)
    created = await api.post(courses, json=examples["CourseInput"]["example"])
    validate_response(created, courses, "post", 201)
    course_id = created.json()["id"]
    course_uri = course.format(course_id=course_id)
    rename = await api.patch(course_uri, json={"name": "Алгебра"})
    validate_response(rename, course, "patch", 200)
    assert rename.json()["name"] == "Алгебра"

    task_payload = examples["TaskInput"]["example"] | {
        "course_id": course_id,
        "due_at": "2027-02-03T16:00:00+05:00",
    }
    created = await api.post(tasks, json=task_payload)
    validate_response(created, tasks, "post", 201)
    task_id = created.json()["id"]
    task_uri = task.format(task_id=task_id)
    assert created.json()["due_at"] == "2027-02-03T11:00:00Z"

    page = await api.get(tasks, params={"course_id": course_id, "status": "todo"})
    validate_response(page, tasks, "get", 200)
    assert page.headers["X-Total-Count"] == "1"
    assert [row["id"] for row in page.json()] == [task_id]
    validate_response(await api.get(task_uri), task, "get", 200)
    updated = await api.patch(task_uri, json=examples["TaskPatch"]["example"] | {"due_at": None})
    validate_response(updated, task, "patch", 200)
    assert updated.json()["status"] == "done" and updated.json()["due_at"] is None
    validate_response(await api.get(summary), summary, "get", 200)
    validate_response(await api.delete(task_uri), task, "delete", 204)
    validate_response(await api.delete(course_uri), course, "delete", 204)


@pytest.mark.anyio
async def test_contract_errors(api):
    courses, course = "/api/courses", "/api/courses/{course_id}"
    tasks, task = "/api/tasks", "/api/tasks/{task_id}"
    created = await api.post(courses, json={"name": "Физика"})
    course_id = created.json()["id"]
    validate_response(await api.post(courses, json={"name": " Физика "}), courses, "post", 409)
    created_task = await api.post(tasks, json={"course_id": course_id, "title": "Работа"})
    uri = task.format(task_id=created_task.json()["id"])
    for patch in ({}, {"title": None}, {"due_at": "2027-03-01T16:00"}, {"status": None}):
        validate_response(await api.patch(uri, json=patch), task, "patch", 422)
    validate_response(await api.delete(course.format(course_id=course_id)), course, "delete", 409)
    validate_response(await api.get(tasks, params={"limit": 101}), tasks, "get", 422)
    validate_response(await api.get(task.format(task_id=999999)), task, "get", 404)
    missing = await api.get("/api/unknown")
    invalid = await api.put(tasks)
    for response, status, code in (
        (missing, 404, "not_found"),
        (invalid, 405, "method_not_allowed"),
    ):
        assert response.status_code == status
        assert response.json()["code"] == code
        assert set(response.json()) == {"detail", "code"}
