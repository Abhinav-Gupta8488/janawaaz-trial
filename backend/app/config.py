from functools import lru_cache
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


class Settings:
    APP_NAME: str = os.getenv("APP_NAME", "JanAwaaz API")
    DEMO_MODE: bool = os.getenv("DEMO_MODE", "true").lower() in ("1", "true", "yes")
    DEMO_OTP: str = os.getenv("DEMO_OTP", "123456")

    JWT_SECRET: str = os.getenv("JWT_SECRET", "janawaaz-dev-secret-change-in-production")
    JWT_EXPIRE_HOURS: int = int(os.getenv("JWT_EXPIRE_HOURS", "72"))

    DATABASE_URL: str = os.getenv("DATABASE_URL", "").strip() or (
        f"sqlite:///{(BASE_DIR / 'janawaaz.db').as_posix()}"
    )

    UPLOAD_DIR: Path = BASE_DIR / "uploads"

    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    GEMINI_EMBED_MODEL: str = os.getenv("GEMINI_EMBED_MODEL", "text-embedding-004")

    CLUSTER_SIMILARITY_THRESHOLD: float = float(os.getenv("CLUSTER_SIMILARITY_THRESHOLD", "0.68"))
    MIN_POLL_QUORUM: int = int(os.getenv("MIN_POLL_QUORUM", "3"))
    POLL_WINDOW_HOURS: int = int(os.getenv("POLL_WINDOW_HOURS", "48"))

    CORS_ORIGINS: list[str] = [
        origin.strip().rstrip("/")
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]
    CORS_ORIGIN_REGEX: str = os.getenv(
        "CORS_ORIGIN_REGEX", r"https://.*\.vercel\.app"
    ).strip()


@lru_cache
def get_settings() -> Settings:
    s = Settings()
    s.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    return s
