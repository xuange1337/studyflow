import json
from pathlib import Path

from backend.config import API_PREFIX
from backend.main import create_app
from backend.settings import Settings

if __name__ == "__main__":
    app = create_app(settings=Settings(_env_file=None, api_prefix=API_PREFIX))
    schema = json.dumps(app.openapi(), ensure_ascii=False, indent=2)
    output = Path(__file__).resolve().parents[1] / "docs/openapi.json"
    output.write_text(schema + "\n", encoding="utf-8", newline="\n")
