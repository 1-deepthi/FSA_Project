import logging
import secrets
from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

log = logging.getLogger("cypher")

PLACEHOLDERS = {"", "change-me", "changeme", "replace-me", "your-secret-here"}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "development"
    mongodb_uri: str = "mongodb://localhost:27017"
    mongodb_db: str = "cypher"

    jwt_secret: str = ""
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 15
    refresh_token_days: int = 7

    cookie_secure: bool = False
    cookie_samesite: str = "lax"
    cookie_domain: str = ""

    frontend_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    rate_limit_enabled: bool = True

    @field_validator("cookie_samesite")
    @classmethod
    def _samesite(cls, v: str) -> str:
        v = v.lower()
        if v not in {"lax", "strict", "none"}:
            raise ValueError("COOKIE_SAMESITE must be lax, strict or none")
        return v

    @property
    def is_production(self) -> bool:
        return self.app_env.lower() == "production"

    @property
    def origins(self) -> list[str]:
        return [o.strip() for o in self.frontend_origins.split(",") if o.strip()]

    @property
    def ai_enabled(self) -> bool:
        key = self.gemini_api_key.strip().lower()
        return bool(key) and key not in PLACEHOLDERS and not key.startswith("replace")


@lru_cache
def get_settings() -> Settings:
    s = Settings()
    weak = s.jwt_secret.strip().lower() in PLACEHOLDERS or len(s.jwt_secret) < 32
    if weak:
        if s.is_production:
            raise RuntimeError(
                "JWT_SECRET must be set to a random string of 32+ characters in production. "
                'Generate one: python -c "import secrets; print(secrets.token_urlsafe(64))"'
            )
        s.jwt_secret = secrets.token_urlsafe(64)
        log.warning("JWT_SECRET not set (or too short): using a random one for this run. "
                    "Logins will be invalidated on every restart.")
    if s.is_production and not s.cookie_secure:
        raise RuntimeError("COOKIE_SECURE must be true in production (serve the API over HTTPS).")
    if s.cookie_samesite == "none" and not s.cookie_secure:
        raise RuntimeError("COOKIE_SAMESITE=none requires COOKIE_SECURE=true.")
    return s
