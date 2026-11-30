from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Railway injects DATABASE_URL; locally defaults to SQLite so you can start before Postgres exists.
    database_url: str = "sqlite:///./tana.db"

    # Run the simulator inside the API process: one always-on service instead of two (for free hosting).
    run_simulator: bool = False
    port: int = 8000  # set by the host (e.g. Render); the embedded simulator posts to this port


settings = Settings()
