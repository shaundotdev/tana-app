from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import settings

url = settings.database_url
# Railway gives postgres://...; SQLAlchemy + psycopg 3 wants postgresql+psycopg://...
if url.startswith("postgres://"):
    url = url.replace("postgres://", "postgresql+psycopg://", 1)
elif url.startswith("postgresql://"):
    url = url.replace("postgresql://", "postgresql+psycopg://", 1)

# Neon's free tier suspends the database after ~5 idle minutes, closing pooled connections.
# pre_ping checks each connection before use and reconnects instead of failing with a 500;
# recycle retires connections before they get that old anyway.
engine = create_engine(url, pool_pre_ping=True, pool_recycle=240)
SessionLocal = sessionmaker(bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
