from datetime import UTC, datetime, timedelta

import pytest
from pydantic import ValidationError

from backend.database import make_engine, make_sessions
from backend.errors import Problem
from backend.models.study import Base, TaskStatus
from backend.schemas.study import CourseInput, TaskInput, TaskPatch
from backend.services.study import (
    add_course,
    add_task,
    change_task,
    list_tasks,
    read_task,
    remove_course,
    remove_task,
    summary,
)


@pytest.fixture
def session(tmp_path):
    engine = make_engine(f"sqlite:///{(tmp_path / 'test.db').as_posix()}")
    Base.metadata.create_all(engine)
    with make_sessions(engine)() as session:
        yield session
    engine.dispose()


def test_title_bounds_and_minimum_creation(session):
    course = add_course(session, CourseInput(name="Математика"))
    task = add_task(session, TaskInput(course_id=course.id, title="  задание  "))
    assert task.title == "задание" and task.status == TaskStatus.todo and task.due_at is None
    assert len(TaskInput(course_id=course.id, title="я" * 200).title) == 200
    for title in (" ", "я" * 201):
        with pytest.raises(ValidationError):
            TaskInput(course_id=course.id, title=title)


def test_filter_sort_and_paginate(session):
    first = add_course(session, CourseInput(name="Математика"))
    second = add_course(session, CourseInput(name="Физика"))
    due = datetime(2027, 2, 3, tzinfo=UTC)
    no_date = add_task(session, TaskInput(course_id=first.id, title="Без даты"))
    early = add_task(session, TaskInput(course_id=first.id, title="С датой", due_at=due))
    add_task(session, TaskInput(course_id=first.id, title="Готово", status=TaskStatus.done))
    add_task(session, TaskInput(course_id=second.id, title="Задача по физике"))
    items, total = list_tasks(session, first.id, TaskStatus.todo, 20, 0)
    assert [item.id for item in items] == [early.id, no_date.id]
    assert total == 2
    items, total = list_tasks(session, first.id, TaskStatus.todo, 1, 1)
    assert [item.id for item in items] == [no_date.id] and total == 2
    assert list_tasks(session, first.id, TaskStatus.todo, 20, 10) == ([], 2)
    with pytest.raises(Problem, match="limit"):
        list_tasks(session, first.id, None, 101, 0)


def test_lifecycle_and_restricted_course_deletion(session):
    course = add_course(session, CourseInput(name="Математика"))
    task = add_task(session, TaskInput(course_id=course.id, title="Задача"))
    course_id, task_id = course.id, task.id
    assert change_task(session, task_id, TaskPatch(status="done")).status == TaskStatus.done
    with pytest.raises(Problem) as blocked:
        remove_course(session, course_id)
    assert blocked.value.status == 409
    remove_task(session, task_id)
    for operation in (read_task, remove_task):
        with pytest.raises(Problem) as missing:
            operation(session, task_id)
        assert missing.value.status == 404
    remove_course(session, course_id)


def test_summary_counts_and_future_unfinished_deadlines(session):
    course = add_course(session, CourseInput(name="Математика"))
    now = datetime.now(UTC)
    future = add_task(
        session, TaskInput(course_id=course.id, title="Скоро", due_at=now + timedelta(hours=1))
    )
    add_task(
        session, TaskInput(course_id=course.id, title="Просрочено", due_at=now - timedelta(days=2))
    )
    add_task(
        session,
        TaskInput(
            course_id=course.id, title="Готово", status="done", due_at=now + timedelta(hours=2)
        ),
    )
    result = summary(session)
    assert (result.total, result.todo, result.in_progress, result.done) == (3, 2, 0, 1)
    assert [item.id for item in result.upcoming] == [future.id]
