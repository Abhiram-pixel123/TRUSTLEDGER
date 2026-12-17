import argparse
from getpass import getpass

from app.database.connection import SessionLocal
from app.services.hindsight_service import HindsightService
from app.services.organization_service import provision_organization


def main() -> None:
    parser = argparse.ArgumentParser(prog="trustledger")
    parser.add_argument(
        "command",
        choices=["create-organization"],
        help="Create an organisation and its first administrator.",
    )
    parser.parse_args()

    name = input("Organisation name: ").strip()
    email = input("Administrator email: ").strip()
    password = getpass("Administrator password: ")
    if len(password) < 12:
        parser.error("Administrator password must contain at least 12 characters")
    confirmation = getpass("Confirm password: ")
    if password != confirmation:
        parser.error("Passwords do not match")

    db = SessionLocal()
    hindsight = HindsightService()
    try:
        organization = provision_organization(
            db,
            name=name,
            email=email,
            password=password,
            hindsight=hindsight,
        )
    finally:
        hindsight.close()
        db.close()
    print(f"Organization created or verified: {organization.id}")
    print(f"Hindsight bank status: {organization.hindsight_status}")


if __name__ == "__main__":
    main()
