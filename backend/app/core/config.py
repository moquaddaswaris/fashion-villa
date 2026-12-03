from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    app_name: str = "StitchVilla"
    shop_name: str = "Fashion Villa"
    environment: str = "development"  # development | staging | production
    database_url: str = f"sqlite:///{(BASE_DIR / 'stitchvilla.db').as_posix()}"
    jwt_secret: str = "stitchvilla-dev-access-secret-change-in-production"
    jwt_refresh_secret: str = "stitchvilla-dev-refresh-secret-change-in-production"
    access_token_expire_minutes: int = 60
    refresh_token_expire_days: int = 14
    frontend_url: str = "http://localhost:3000"
    allowed_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    upload_dir: str = str(BASE_DIR / "uploads")
    cloudinary_url: str = ""

    # Email service (SMTP or Resend/API key)
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = "atelier@fashionvilla.in"
    smtp_use_tls: bool = True
    email_api_key: str = ""
    sentry_dsn: str = ""

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    def model_post_init(self, __context) -> None:
        if self.database_url.startswith("sqlite:///./"):
            rel_path = self.database_url.removeprefix("sqlite:///./")
            self.database_url = f"sqlite:///{(BASE_DIR / rel_path).as_posix()}"
        elif self.database_url.startswith(("postgres://", "postgresql://", "postgresql+psycopg://")):
            if self.database_url.startswith("postgres://"):
                self.database_url = self.database_url.replace("postgres://", "postgresql+psycopg://", 1)
            elif self.database_url.startswith("postgresql://") and "+psycopg" not in self.database_url:
                self.database_url = self.database_url.replace("postgresql://", "postgresql+psycopg://", 1)
            # Safely URL-encode unencoded '@' inside credentials if present
            scheme, rest = self.database_url.split("://", 1)
            if rest.count("@") > 1:
                creds, host_part = rest.rsplit("@", 1)
                if ":" in creds:
                    user, pwd = creds.split(":", 1)
                    creds = f"{user}:{pwd.replace('@', '%40')}"
                self.database_url = f"{scheme}://{creds}@{host_part}"
            if "supabase." in self.database_url and "sslmode=" not in self.database_url:
                sep = "&" if "?" in self.database_url else "?"
                self.database_url = f"{self.database_url}{sep}sslmode=require"
        if self.upload_dir.startswith("./"):
            self.upload_dir = str(BASE_DIR / self.upload_dir.removeprefix("./"))


settings = Settings()
