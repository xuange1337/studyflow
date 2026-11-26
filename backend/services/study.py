from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.errors import Problem
from backend.models.study import Course, Task, TaskStatus
from backend.repository import study as repo
from backend.schemas.study import (
    MAX_OFFSET,
    CourseInput,
    SummaryView,
    TaskInput,
    TaskPatch,
    TaskView,
)


@contextmanager
def transaction(session: Session, conflict: Problem) -> Iterator[None]:
    """Откатывает нарушения ограничений и скрывает детали SQLite."""
    try:
        with session.begin():
            yield
    except IntegrityError as exc:
        raise conflict from exc


def existing_course(session: Session, course_id: int) -> Course:
    """Возвращает дисциплину или сообщает, что она отсутствует."""
    row = session.get(Course, course_id)
    if row is None:
        raise Problem(404, "course_not_found", "Дисциплина не найдена")
    return row


def existing_task(session: Session, task_id: int) -> Task:
    """Возвращает задачу или сообщает, что она отсутствует."""
    row = session.get(Task, task_id)
    if row is None:
        raise Problem(404, "task_not_found", "Задача не найдена")
    return row


def list_courses(session: Session) -> list[Course]:
    """FR-002. Возвращает дисциплины."""
    with session.begin():
        return repo.courses(session)


def add_course(session: Session, data: CourseInput) -> Course:
    """FR-002. Создаёт уникальную дисциплину."""
    with transaction(session, Problem(409, "course_name_exists", "Такое имя уже используется")):
        row = Course(name=data.name)
        session.add(row)
    return row


def rename_course(session: Session, course_id: int, data: CourseInput) -> Course:
    """FR-008. Меняет имя существующей дисциплины."""
    with transaction(session, Problem(409, "course_name_exists", "Такое имя уже используется")):
        row = existing_course(session, course_id)
        row.name = data.name
    return row


def remove_course(session: Session, course_id: int) -> None:
    """FR-008. Удаляет только дисциплину без связанных задач."""
    conflict = Problem(409, "course_has_tasks", "Сначала перенеси или удали задачи дисциплины")
    with transaction(session, conflict):
        session.delete(existing_course(session, course_id))


def list_tasks(
    session: Session, course_id: int | None, status: TaskStatus | None, limit: int, offset: int
) -> tuple[list[Task], int]:
    """FR-005, FR-006. Возвращает фильтрованную страницу с общим количеством."""
    if not 1 <= limit <= 100:
        raise Problem(422, "validation_error", "limit: укажи целое число от 1 до 100")
    if not 0 <= offset <= MAX_OFFSET:
        raise Problem(422, "validation_error", "offset: укажи допустимое смещение")
    with session.begin():
        return repo.tasks(session, course_id, status, limit, offset)


def utc_naive(value: datetime | None) -> datetime | None:
    """Переводит смещение в UTC перед записью в SQLite."""
    return value.astimezone(UTC).replace(tzinfo=None) if value is not None else None


def add_task(session: Session, data: TaskInput) -> Task:
    """FR-003. Добавляет задачу в существующую дисциплину."""
    with transaction(session, Problem(409, "task_conflict", "Не удалось сохранить задачу")):
        existing_course(session, data.course_id)
        row = Task(
            course_id=data.course_id,
            title=data.title,
            status=data.status,
            due_at=utc_naive(data.due_at),
        )
        session.add(row)
    return row


def read_task(session: Session, task_id: int) -> Task:
    """FR-004. Читает одну задачу."""
    with session.begin():
        return existing_task(session, task_id)


def change_task(session: Session, task_id: int, patch: TaskPatch) -> Task:
    """FR-004. Меняет только переданные поля задачи."""
    updates = patch.model_dump(exclude_unset=True)
    with transaction(session, Problem(409, "task_conflict", "Не удалось сохранить задачу")):
        row = existing_task(session, task_id)
        if "course_id" in updates:
            existing_course(session, updates["course_id"])
        if "due_at" in updates:
            updates["due_at"] = utc_naive(updates["due_at"])
        for field, value in updates.items():
            setattr(row, field, value)
    return row


def remove_task(session: Session, task_id: int) -> None:
    """FR-004. Удаляет существующую задачу."""
    with session.begin():
        session.delete(existing_task(session, task_id))


def summary(session: Session) -> SummaryView:
    """FR-007. Возвращает счётчики и будущие сроки незавершённых задач."""
    with session.begin():
        counts = repo.task_counts(session)
        upcoming = repo.upcoming_tasks(session, datetime.now(UTC).replace(tzinfo=None))
        return SummaryView(
            total=sum(counts.values()),
            todo=counts.get(TaskStatus.todo, 0),
            in_progress=counts.get(TaskStatus.in_progress, 0),
            done=counts.get(TaskStatus.done, 0),
            upcoming=[TaskView.model_validate(item) for item in upcoming],
        )
