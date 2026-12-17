import hashlib

from app.schemas.incident import EvidenceInput


def evidence_content_hash(evidence: EvidenceInput) -> str:
    content = "\n".join(
        (evidence.evidence_type, evidence.description, evidence.source_reference or "")
    )
    return hashlib.sha256(content.encode("utf-8")).hexdigest()


def evidence_reference(evidence_id: str, description: str) -> dict[str, str]:
    return {"evidence_id": evidence_id, "description": description}
