FROM python:3.12-slim-bookworm AS dependencies
WORKDIR /build
COPY requirements.txt .
RUN --mount=type=cache,target=/root/.cache/pip,sharing=locked \
    pip install --prefix=/install --timeout=90 --no-deps -r requirements.txt

FROM python:3.12-slim-bookworm AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    APP_ENV=production DATABASE_URL=sqlite:////data/studyflow.db API_PREFIX=/api
WORKDIR /app
RUN useradd --uid 10001 --create-home app && install -d -o app -g app /data
COPY --from=dependencies /install /usr/local
RUN pip check
COPY backend/ ./backend/
USER app
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=4s --start-period=10s --retries=3 \
    CMD python -c "import os, urllib.request; urllib.request.urlopen('http://127.0.0.1:8000' + os.environ['API_PREFIX'] + '/health', timeout=3).close()"
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
