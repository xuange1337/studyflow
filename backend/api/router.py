from typing import Annotated, Literal

from fastapi import APIRouter, Path, Query, Response

from backend.api.deps import DbSession
from backend.errors import ErrorResponse
from backend.models.study import Course, Task, TaskStatus
from backend.schemas.study import (
    MAX_OFFSET,
    MAX_SAFE_ID,
    CourseInput,
    CourseView,
    SummaryView,
    TaskInput,
    TaskPatch,
    TaskView,
)
from backend.services import study as service

router = APIRouter(
    responses={
        422: {"model": ErrorResponse, "description": "Ошибка данных запроса"},
        500: {"model": ErrorResponse, "description": "Внутренняя ошибка сервиса"},
    }
)
missing = {404: {"model": ErrorResponse, "description": "Ресурс не найден"}}
conflict = {409: {"model": ErrorResponse, "description": "Конфликт данных"}}
identifier = Annotated[int, Path(gt=0, le=MAX_SAFE_ID, examples=[1])]
course_filter = Annotated[int | None, Query(gt=0, le=MAX_SAFE_ID, examples=[1])]
count_header = {
    "X-Total-Count": {
        "schema": {"type": "integer", "minimum": 0},
        "description": "Число совпадений до пагинации",
    }
}


@router.get("/health", summary="Проверка доступности сервиса")
def health_check() -> dict[str, Literal["ok"]]:
    """FR-001. Сообщает, что HTTP-сервис отвечает."""
    return {"status": "ok"}


@router.get("/courses", response_model=list[CourseView], summary="Список дисциплин")
def list_courses(session: DbSession) -> list[Course]:
    """FR-002. Возвращает дисциплины в порядке имени."""
    return service.list_courses(session)


@router.post(
    "/courses",
    response_model=CourseView,
    summary="Создать дисциплину",
    status_code=201,
    responses=conflict,
)
def create_course(data: CourseInput, session: DbSession) -> Course:
    """FR-002. Добавляет дисциплину с уникальным именем."""
    return service.add_course(session, data)


@router.patch(
    "/courses/{course_id}",
    response_model=CourseView,
    summary="Переименовать дисциплину",
    responses=missing | conflict,
)
def patch_course(course_id: identifier, data: CourseInput, session: DbSession) -> Course:
    """FR-008. Меняет имя такой дисциплины."""
    return service.rename_course(session, course_id, data)


@router.delete(
    "/courses/{course_id}",
    status_code=204,
    summary="Удалить дисциплину",
    responses=missing | conflict,
)
def delete_course(course_id: identifier, session: DbSession) -> Response:
    """FR-008. Удаляет дисциплину, в которой больше нет задач."""
    service.remove_course(session, course_id)
    return Response(status_code=204)


@router.get(
    "/tasks",
    response_model=list[TaskView],
    summary="Список задач",
    responses={200: {"headers": count_header}},
)
def list_tasks(
    session: DbSession,
    response: Response,
    course_id: course_filter = None,
    status: TaskStatus | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0, le=MAX_OFFSET)] = 0,
) -> list[Task]:
    """FR-005, FR-006. Фильтрует задачи и возвращает страницу в порядке сроков."""
    items, total = service.list_tasks(session, course_id, status, limit, offset)
    response.headers["X-Total-Count"] = str(total)
    return items


@router.post(
    "/tasks",
    response_model=TaskView,
    summary="Создать задачу",
    status_code=201,
    responses=missing | conflict,
)
def create_task(data: TaskInput, session: DbSession) -> Task:
    """FR-003. Создаёт задачу в указанной дисциплине."""
    return service.add_task(session, data)


@router.get(
    "/tasks/{task_id}", response_model=TaskView, summary="Получить задачу", responses=missing
)
def get_task(task_id: identifier, session: DbSession) -> Task:
    """FR-004. Возвращает задачу по идентификатору."""
    return service.read_task(session, task_id)


@router.patch(
    "/tasks/{task_id}",
    response_model=TaskView,
    summary="Изменить задачу",
    responses=missing | conflict,
)
def patch_task(task_id: identifier, data: TaskPatch, session: DbSession) -> Task:
    """FR-004. Обновляет только переданные поля задачи."""
    return service.change_task(session, task_id, data)


@router.delete("/tasks/{task_id}", status_code=204, summary="Удалить задачу", responses=missing)
def delete_task(task_id: identifier, session: DbSession) -> Response:
    """FR-004. Удаляет задачу по идентификатору."""
    service.remove_task(session, task_id)
    return Response(status_code=204)


@router.get("/summary", response_model=SummaryView, summary="Сводка по задачам")
def get_summary(session: DbSession) -> SummaryView:
    """FR-007. Возвращает счётчики и до пяти ближайших будущих дедлайнов."""
    return service.summary(session)
