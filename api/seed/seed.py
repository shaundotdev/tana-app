"""Rebuild the database from the seed files. Run from api/:  python -m seed.seed"""

from app.seeding import seed

if __name__ == "__main__":
    counts = seed(reset=True)
    print(f"Seeded {counts}")
