from datetime import UTC, datetime
from typing import Annotated, Self

from pydantic import (
    AwareDatetime,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

from backend.models.study import TaskStatus

MAX_SAFE_ID = 2**53 - 1
MAX_OFFSET = 2**31 - 1
Identifier = Annotated[int, Field(strict=True, gt=0, le=MAX_SAFE_ID, examples=[1])]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
CourseName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]


def iso_datetime(value: object) -> object:
    """Допускает ISO 8601 с компонентами даты и времени."""
    if isinstance(value, str) and (len(value) < 11 or value[10] != "T"):
        raise ValueError("Ожидается ISO 8601 с часовым поясом")
    if not isinstance(value, (str, datetime)):
        raise ValueError("Ожидается дата и время")
    return value


DueDate = Annotated[AwareDatetime, BeforeValidator(iso_datetime)]


class CourseInput(BaseModel):
    model_config = ConfigDict(extra="forbid", json_schema_extra={"example": {"name": "Математика"}})
    name: CourseName


class CourseView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: Identifier
    name: str


class TaskInput(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={"example": {"course_id": 1, "title": "Решить задачу"}},
    )
    course_id: Identifier
    title: Title
    status: TaskStatus = TaskStatus.todo
    due_at: DueDate | None = None


class TaskPatch(BaseModel):
    model_config = ConfigDict(
        extra="forbid", json_schema_extra={"example": {"status": "done"}, "minProperties": 1}
    )
    course_id: Identifier = Field(default_factory=int)
    title: Title = Field(default_factory=str)
    status: TaskStatus = TaskStatus.todo
    due_at: DueDate | None = None

    @model_validator(mode="after")
    def require_change(self) -> Self:
        """Проверяет, что частичный запрос содержит хотя бы одно поле."""
        if not self.model_fields_set:
            raise ValueError("Укажи хотя бы одно изменяемое поле")
        return self


class TaskView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: Identifier
    course_id: Identifier
    title: str
    status: TaskStatus
    due_at: datetime | None

    @field_validator("due_at", mode="after")
    @classmethod
    def attach_utc(cls, value: datetime | None) -> datetime | None:
        """Восстанавливает UTC для хранящихся в SQLite дат."""
        return value.replace(tzinfo=UTC) if value is not None else None


class SummaryView(BaseModel):
    total: int
    todo: int
    in_progress: int
    done: int
    upcoming: list[TaskView]
