from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException


class ErrorResponse(BaseModel):
    detail: str
    code: str


class Problem(Exception):
    def __init__(self, status: int, code: str, detail: str) -> None:
        super().__init__(detail)
        self.status, self.code, self.detail = status, code, detail


def register_handlers(app: FastAPI) -> None:
    """Оформляет прикладные, HTTP-ошибки и ошибки данных одним контрактом."""

    @app.exception_handler(Problem)
    async def problem_handler(_: Request, exc: Problem) -> JSONResponse:
        return JSONResponse({"detail": exc.detail, "code": exc.code}, status_code=exc.status)

    @app.exception_handler(RequestValidationError)
    async def validation_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
        error = exc.errors()[0]
        location = error["loc"][1:]
        field = ".".join(map(str, location))
        if field and field.split(".")[0] not in {
            "title",
            "name",
            "course_id",
            "task_id",
            "due_at",
            "status",
            "limit",
            "offset",
        }:
            field = ""
        message = {
            "title": "введи от 1 до 200 символов",
            "name": "введи от 1 до 120 символов",
            "due_at": "укажи дату в ISO 8601 с часовым поясом",
            "limit": "укажи целое число от 1 до 100",
            "offset": "укажи допустимое неотрицательное смещение",
        }.get(field, "некорректное значение")
        detail = f"{field}: {message}" if field else "Проверь поля запроса"
        return JSONResponse({"detail": detail, "code": "validation_error"}, status_code=422)

    @app.exception_handler(HTTPException)
    async def http_handler(_: Request, exc: HTTPException) -> JSONResponse:
        code, detail = {
            404: ("not_found", "Ресурс не найден"),
            405: ("method_not_allowed", "Метод не поддерживается"),
        }.get(exc.status_code, ("http_error", "Ошибка HTTP"))
        return JSONResponse(
            {"detail": detail, "code": code}, status_code=exc.status_code, headers=exc.headers
        )
