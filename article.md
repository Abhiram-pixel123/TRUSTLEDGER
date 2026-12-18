# TrustLedger: Building Tenant-Scoped Agent Memory for Fraud Investigations

A useful investigation agent should remember what happened in earlier cases. It should not confuse that memory with evidence. That distinction became the central design constraint in TrustLedger.

TrustLedger is an incident-investigation system for vendor-payment fraud and business email compromise. An investigator records an incident, its evidence, and entities such as a vendor, sender domain, or invoice ID. The system can then find related incidents, recall prior context from Hindsight, and generate a structured analysis with proposed observations and hypotheses. The investigator still decides what is verified.

The interesting engineering problem was not how to get a model to write a plausible report. It was how to let an agent use history without letting history silently become a source of truth.

## Separate the record from the memory

PostgreSQL is TrustLedger's system of record. It stores incidents, evidence references, entity links, investigations, findings, feedback, and audit events. Hindsight is a separate memory layer that can retain, recall, and reflect over historical context. It is not a replacement for the relational record, and a memory result does not make an allegation true.

That division is important in fraud work. An email that requests a bank-account change is evidence that a request was made. It is not proof that the vendor sent it, that the account belongs to the vendor, or that a fraud occurred. A shared email domain between two cases is a reason to investigate, not a confirmed relationship.

When TrustLedger prepares an incident for retention, it makes those distinctions part of the stored content. The record carries traceable identifiers and hashes for the submitted evidence, while labeling the description as an unverified allegation:

```python
payload = {
    "incident_id": str(incident.id),
    "title": incident.title,
    "unverified_allegations": [incident.description],
    "observed_evidence_references": [
        {
            "evidence_id": str(item.id),
            "evidence_type": item.evidence_type,
            "source_reference": item.source_reference,
            "content_hash": item.content_hash,
        }
        for item in evidence_rows
    ],
    "verification_status": "unverified",
}
document_id = f"incident-{incident.id}"
```

The stable `document_id` gives retries a consistent identity. The organization ID is also part of the retention record's database uniqueness constraint, so the same document ID in another organization is not the same tenant's record. Bank selection is server-side: the API derives it from the authenticated organization rather than accepting an arbitrary bank ID from a request.

I chose [Hindsight's open-source agent memory](https://github.com/vectorize-io/hindsight) because the system needs more than a nearest-neighbor lookup bolted onto an application. The retain, recall, and reflect operations give the backend an explicit memory interface. The [Hindsight documentation](https://hindsight.vectorize.io/) describes those operations; TrustLedger wraps them behind a small service adapter so the rest of the application does not depend on SDK details.

![TrustLedger architecture showing PostgreSQL as the source of truth and Hindsight as the tenant-scoped memory layer](docs/images/trustledger-architecture.svg)

*The API owns tenant selection, persists incident evidence first, and validates generated citations against the current incident.*

## Make a failed memory write visible

An incident must remain available to investigators even when the memory service is down or its model provider rejects a request. TrustLedger commits the incident and its evidence first, then attempts retention. The retention row records status and attempts independently of the incident itself.

The core behavior is intentionally plain:

```python
try:
    hindsight.retain(
        bank_id=organization.hindsight_bank_id,
        content=retention.content,
        document_id=retention.document_id,
        metadata={
            key: str(value)
            for key, value in retention.metadata_json.items()
        },
        timestamp=str(
            retention.metadata_json.get("event_date")
            or retention.created_at.isoformat()
        ),
    )
except HindsightUnavailable:
    retention.status = "failed"
    retention.last_error = "Hindsight retention failed; retry is available"
    db.commit()
    return False

retention.status = "retained"
retention.last_error = None
db.commit()
return True
```

This is not just error handling. It is a product guarantee: a successful incident create does not imply a successful memory write. The API can report the incident as persisted while showing memory retention as failed or pending. A separate authenticated retry endpoint looks up the retention record for the current organization and reuses the stable document ID. It does not let the caller redirect the retry to another tenant's bank.

There is a subtle operational distinction here. A health endpoint can confirm that PostgreSQL and Hindsight answer requests; it cannot prove that the configured language-model provider can complete fact extraction for a particular retain operation. In a recent local check, both services reported ready, but a real retention retry returned HTTP 503 after the provider rejected fact extraction with HTTP 429 for a token-rate limit. TrustLedger left the record marked failed. I do not count that as a successful memory integration, and the application should not either.

This is one reason the [Vectorize guide to agent memory](https://vectorize.io/what-is-agent-memory) is relevant to the design discussion: an agent's memory is an operational dependency with its own availability and failure modes. Treating it as a magical extension of the prompt makes those failures hard to see.

## Recall context, then constrain the analysis

When an investigator runs an investigation, TrustLedger first loads the incident through an organization-scoped query and finds related records using explicit entity identifiers. It then asks Hindsight to recall historical memories from that organization's bank and to reflect over a structured context. The response is parsed against a Pydantic schema rather than stored as free-form model text.

```python
recalled = hindsight.recall(
    bank_id=organization.hindsight_bank_id,
    query=(
        f"Prior vendor-payment fraud or BEC incidents related to "
        f"{incident.title}: {incident.description}"
    ),
)
memory_used = bool(recalled)
reflection, structured, reflection_sources = hindsight.reflect(
    bank_id=organization.hindsight_bank_id,
    query=REFLECTION_QUERY.format(context=context),
    response_schema=InvestigationAnalysis.model_json_schema(),
)
if structured is None:
    raise HindsightUnavailable(
        "Hindsight reflection did not return structured analysis"
    )
analysis = InvestigationAnalysis.model_validate(structured)

evidence_ids = {item.id for item in incident.evidence}
proposed_ids = {
    evidence_id
    for finding in [*analysis.observations, *analysis.hypotheses]
    for evidence_id in finding.evidence_ids
}
if not proposed_ids.issubset(evidence_ids):
    raise HindsightUnavailable(
        "Hindsight analysis cited evidence outside this incident"
    )
```

That last check is deliberately strict. A model can identify a useful historical pattern, but a finding about the current incident must cite evidence attached to that incident. A memory from another case is context, not a substitute citation. If Hindsight is unavailable or returns invalid structured analysis, TrustLedger creates a degraded investigation rather than pretending the memory-backed analysis happened.

The distinction between retrieval and verification also shapes the UI. The memory constellation draws tenant incidents and their entities, and can display persisted relationships separately. If two incidents share a vendor or domain, the graph can make that overlap visible; it labels shared-entity links as leads rather than proof. When persisted relationship requests fail, the UI shows a warning instead of silently presenting an incomplete graph as complete.

![Live TrustLedger Memory Constellation with four persisted incidents and shared-entity links](docs/images/memory-constellation.png)

*This live UI capture shows four tenant incidents (one separately entered Acme case and three clearly labeled synthetic cases), 13 nodes, no persisted relationship records, and shared-entity links that are not proof of a relationship.*

## A sync SDK still needs an execution model

One failure was less about agent memory than about Python concurrency. FastAPI can serve requests on different worker threads, while the Hindsight Python client uses asynchronous networking internally. Sharing that synchronous client across unrelated request threads produced event-loop affinity errors.

Rather than create a client for every operation or hide the issue behind broad exception handling, the service routes SDK calls through one worker thread:

```python
self._executor = ThreadPoolExecutor(
    max_workers=1,
    thread_name_prefix="hindsight-sdk",
)

def _execute(self, operation, call):
    try:
        return self._executor.submit(call).result()
    except (ApiException, HTTPError, OSError) as exc:
        raise HindsightUnavailable(
            f"Hindsight {operation} request failed"
        ) from exc
```

The client is closed on that same worker during application shutdown. A focused regression test invokes the service concurrently and checks that every SDK call uses the same worker thread. This serializes access, but more importantly it gives the client one consistent execution context. Concurrency boundaries are part of the integration contract, not an implementation detail to ignore because the SDK looks synchronous.

## What an investigator sees

Consider a new supplier email asking to change payment instructions. The investigator enters the incident and attaches the email, invoice, and payment record. TrustLedger stores those records in PostgreSQL, extracts or accepts entity mentions, and records the Hindsight retention outcome separately.

During investigation, explicit entity matching can surface another case that references the same vendor or sender domain. Hindsight can add historical context from the organization's bank. The report separates source records, observations, and hypotheses, keeps evidence IDs attached to findings, and records which memories informed reflection. A reviewer can then confirm, correct, or reject a finding through feedback that is itself audited and retained with its label.

The value is not that the model decides whether a payment request is fraudulent. The value is that an investigator can begin with the current evidence and see relevant organizational history without copying an entire case archive into every prompt. The system can suggest where to look next while preserving the human verification step.

## Lessons I would reuse

First, keep durable business records in the database that owns the workflow. Memory should improve context, not become the only copy of an incident or evidence.

Second, make tenant identity a server-side invariant. Derive a memory bank from the authenticated organization, scope every query and retention row to that organization, and never accept a client-selected bank as authority.

Third, model memory writes as state transitions. Persist the request, use a stable document ID, track attempts, make failures visible, and expose an explicit retry path. A green health check is not proof that a model-backed operation succeeded.

Fourth, treat model output as a proposal. Validate its schema, validate every evidence citation against the current incident, and persist findings as unverified until a human reviews them.

Finally, be careful about what a visualization implies. A graph is good at surfacing overlap. It is not a verifier. Label shared entities as leads, keep proposed relationships distinct from confirmed ones, and make missing data visible.

That is the practical shape of agent memory in TrustLedger: a tenant-scoped historical layer that can help an investigator ask a better question, with PostgreSQL preserving what was actually submitted and the application preserving the boundary between remembered context and verified evidence.
