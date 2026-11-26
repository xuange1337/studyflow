from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.models.study import Course, Task, TaskStatus


def courses(session: Session) -> list[Course]:
    """Читает дисциплины в порядке имени и идентификатора."""
    return list(session.scalars(select(Course).order_by(Course.name, Course.id)))


def tasks(
    session: Session,
    course_id: int | None,
    status: TaskStatus | None,
    limit: int,
    offset: int,
) -> tuple[list[Task], int]:
    """Читает страницу и считает совпадения с теми же условиями."""
    query = select(Task)
    count = select(func.count(Task.id))
    conditions = []
    if course_id is not None:
        conditions.append(Task.course_id == course_id)
    if status is not None:
        conditions.append(Task.status == status)
    items = query.where(*conditions).order_by(Task.due_at.asc().nulls_last(), Task.id)
    total = session.scalar(count.where(*conditions)) or 0
    return list(session.scalars(items.limit(limit).offset(offset))), total


def task_counts(session: Session) -> dict[str, int]:
    """Считает задачи каждого статуса."""
    query = select(Task.status, func.count(Task.id)).group_by(Task.status)
    return {status: count for status, count in session.execute(query)}


def upcoming_tasks(session: Session, now: datetime) -> list[Task]:
    """Выбирает до пяти ближайших незавершённых задач."""
    query = (
        select(Task)
        .where(Task.status != TaskStatus.done, Task.due_at >= now)
        .order_by(Task.due_at, Task.id)
        .limit(5)
    )
    return list(session.scalars(query))
