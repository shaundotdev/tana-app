from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Railway injects DATABASE_URL; locally defaults to SQLite so you can start before Postgres exists.
    database_url: str = "sqlite:///./tana.db"


settings = Settings()
