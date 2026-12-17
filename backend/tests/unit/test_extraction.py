from app.services.extraction_service import extract_entities, normalize_entity


def test_extract_entities_and_normalize_email_and_invoice():
    entities = extract_entities(
        "From Billing@Vendor.example about invoice INV-2026-03"
    )

    assert {
        (entity.entity_type, entity.normalized_value) for entity in entities
    } == {
        ("email", "billing@vendor.example"),
        ("domain", "vendor.example"),
        ("invoice_id", "inv-2026-03"),
    }


def test_extractor_does_not_turn_prose_into_vendor_or_invoice_ids():
    entities = extract_entities("A supplier requested an invoice by email.")

    assert not any(
        entity.entity_type in {"vendor_id", "invoice_id"} for entity in entities
    )


def test_normalization_collapses_spaces_and_case():
    assert normalize_entity("  NorthStar   SUPPLY ") == "northstar supply"
