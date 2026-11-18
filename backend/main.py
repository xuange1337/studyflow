from fastapi import FastAPI

from backend.api.router import router
from backend.config import API_PREFIX, APP_TITLE

app = FastAPI(title=APP_TITLE)
app.include_router(router, prefix=API_PREFIX)
