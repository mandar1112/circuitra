from __future__ import annotations

import os
import sys
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_DIR = BACKEND_DIR.parent
load_dotenv(BACKEND_DIR / ".env", override=False)


def _default_data_dir() -> Path:
    configured = os.getenv("CIRCUITRA_DATA_DIR", "").strip()
    if configured:
        return Path(configured).expanduser().resolve()
    if sys.platform == "win32":
        root = Path(os.getenv("LOCALAPPDATA", Path.home() / "AppData" / "Local"))
        return root / "Circuitra" / "backend"
    return Path.home() / ".local" / "share" / "circuitra" / "backend"


@dataclass
class Settings:
    data_dir: Path = _default_data_dir()
    environment: str = os.getenv("CIRCUITRA_ENV", "development").strip() or "development"
    host: str = os.getenv("CIRCUITRA_HOST", "127.0.0.1").strip() or "127.0.0.1"
    port: int = int(os.getenv("CIRCUITRA_PORT", "8000"))
    catalogue_path: str = os.getenv("CIRCUITRA_CATALOGUE_PATH", "").strip()
    ai_provider: str = os.getenv("AI_PROVIDER", "ollama").strip().lower() or "ollama"
    ai_base_url: str = os.getenv("AI_BASE_URL", "http://127.0.0.1:11434").strip().rstrip("/")
    ai_model: str = os.getenv("AI_MODEL", "").strip()
    ai_api_key: str = os.getenv("AI_API_KEY", "").strip()
    ai_timeout_seconds: float = float(os.getenv("AI_TIMEOUT_SECONDS", "120"))
    ai_num_ctx: int = max(2048, min(32768, int(os.getenv("AI_NUM_CTX", "4096"))))
    build_timeout_seconds: int = int(os.getenv("CIRCUITRA_BUILD_TIMEOUT_SECONDS", "120"))
    upload_timeout_seconds: int = int(os.getenv("CIRCUITRA_UPLOAD_TIMEOUT_SECONDS", "180"))
    allowed_origins_raw: str = os.getenv("CIRCUITRA_ALLOWED_ORIGINS", "").strip()

    @property
    def allowed_origins(self) -> list[str]:
        defaults = [
            "http://127.0.0.1:5173",
            "http://localhost:5173",
            "circuitra://app",
            "null",  # Chromium may use an opaque origin for some packaged contexts.
        ]
        extra = [item.strip() for item in self.allowed_origins_raw.split(",") if item.strip()]
        return list(dict.fromkeys([*defaults, *extra]))

    @property
    def projects_dir(self) -> Path:
        return self.data_dir / "projects"

    @property
    def database_path(self) -> Path:
        return self.data_dir / "circuitra.sqlite3"

    @property
    def essentials_path(self) -> Path:
        return BACKEND_DIR / "data" / "essentials.json"


settings = Settings()
