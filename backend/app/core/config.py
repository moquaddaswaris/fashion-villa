from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    app_name: str = "StitchVilla"
    shop_name: str = "Fashion Villa"
    database_url: str = f"sqlite:///{(BASE_DIR / 'stitchvilla.db').as_posix()}"
    jwt_secret: str = "stitchvilla-dev-access-secret-change-in-production"
    jwt_refresh_secret: str = "stitchvilla-dev-refresh-secret-change-in-production"
    access_token_expire_minutes: int = 60
    refresh_token_expire_days: int = 14
    frontend_url: str = "http://localhost:3000"
    upload_dir: str = str(BASE_DIR / "uploads")
    cloudinary_url: str = ""
    whatsapp_api_token: str = ""
    whatsapp_phone_number_id: str = ""
    email_api_key: str = ""
    sms_api_key: str = ""
    sentry_dsn: str = ""

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
