import json
from pathlib import Path

from app.database.connection import SessionLocal
from app.services.demo_seed_service import seed_demo_incidents
from app.services.hindsight_service import HindsightService


def main() -> None:
    data_path = Path(__file__).parent / "data" / "demo_incidents.json"
    records = json.loads(data_path.read_text(encoding="utf-8"))
    if not isinstance(records, list):
        raise ValueError(f"Demo seed data must be a JSON list: {data_path}")

    hindsight = HindsightService()
    try:
        with SessionLocal() as db:
            result = seed_demo_incidents(db, records, hindsight)
    finally:
        hindsight.close()

    print(
        f"Demo organization {result.organization_id}: "
        f"created {result.created_incidents}, skipped {result.skipped_incidents}"
    )


if __name__ == "__main__":
    main()
