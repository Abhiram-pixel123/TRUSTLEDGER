import re
from dataclasses import dataclass


EMAIL_PATTERN = re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.I)
INVOICE_PATTERN = re.compile(
    r"\bINV[- ][A-Z0-9]*\d[A-Z0-9]*(?:[-_][A-Z0-9]+)*\b", re.I
)
VENDOR_PATTERN = re.compile(
    r"\b(?:VENDOR|SUPPLIER)[- ][A-Z0-9]*\d[A-Z0-9]*\b", re.I
)


@dataclass(frozen=True)
class ExtractedEntity:
    entity_type: str
    value: str
    normalized_value: str


def extract_entities(text: str) -> list[ExtractedEntity]:
    candidates: set[tuple[str, str]] = set()
    for match in EMAIL_PATTERN.finditer(text):
        address = match.group(0)
        candidates.add(("email", address))
        candidates.add(("domain", address.rsplit("@", 1)[1]))
    candidates.update(
        ("invoice_id", match.group(0)) for match in INVOICE_PATTERN.finditer(text)
    )
    candidates.update(
        ("vendor_id", match.group(0)) for match in VENDOR_PATTERN.finditer(text)
    )
    return [
        ExtractedEntity(entity_type, value, normalize_entity(value))
        for entity_type, value in sorted(candidates)
    ]


def normalize_entity(value: str) -> str:
    return " ".join(value.casefold().split())
