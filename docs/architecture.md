# TrustLedger backend architecture

## Responsibilities

- **FastAPI routes** validate transport input and delegate to services.
- **Authentication dependencies** decode signed bearer tokens, reload the user
  and organisation from PostgreSQL, and provide trusted organisation context.
- **PostgreSQL** stores the auditable source records: incidents, evidence,
  entities, investigations, findings, relationships, feedback, and audit logs.
- **Hindsight** stores persistent organisation-specific memory and performs
  semantic recall and historical reflection.
- **Services** own tenant filtering, business rules, database transactions, and
  Hindsight calls. Routes never accept a memory-bank ID.

## Investigation path

1. The authenticated request provides an incident and evidence descriptions.
   Input size and field lengths are bounded.
2. The API persists the incident, evidence hashes, and extracted or
   investigator-supplied entities in PostgreSQL.
3. A retention record is written in the same transaction. The service then
   retains the incident in the organisation's bank with a stable
   `incident-{uuid}` document ID and metadata.
4. Investigation recalls Hindsight memories, queries same-organisation
   operational records sharing explicit entity IDs, then requests structured
   reflection from Hindsight.
5. Hindsight output is validated. Evidence IDs must belong to this incident;
   relationships are generated only from real same-tenant records that share
   entity identifiers.
6. The report, findings, proposed relationships, and audit event are committed.
   Any Hindsight failure yields a persisted degraded report, not a success
   claim that memory was used.
7. Investigator feedback updates only verification status. The original AI
   finding remains unchanged; a correction and decision are separately
   recorded and audited. A uniquely identified feedback document is retained
   in Hindsight with confirmed/rejected labeling.

## Tenant boundary

The signed token's organisation claim is checked against the user's
organisation in PostgreSQL. Service queries additionally filter by that
organisation. Hindsight bank IDs are generated and stored server-side as
`trustledger_org_{uuid_hex}` and are never accepted from API input. Hindsight
requests use only the authenticated organisation's stored bank ID.

The application currently enforces isolation in its service queries; database
row-level security is not configured. Any new query over tenant data must
include organisation scoping or join through an already scoped parent.

## Failure behavior and source of truth

PostgreSQL remains authoritative for all incident and investigator records.
`memory_retentions` acts as a retryable retention queue: failed operations are
visible and can be retried through the authenticated memory endpoint. Hindsight
is authoritative for semantic memory and historical reflection, not for
reviewer identity or audit records.

No background worker is included in this MVP. Retention retries are explicit
API operations. The Hindsight SDK is configured for one request attempt; the
application-level retry is controlled by stable document IDs and recorded
attempt status.

## Safety and limitations

- AI output is not evidence of guilt. Similarity produces a proposed lead only.
- Evidence descriptions are treated as untrusted data and are not instructions.
- Confidence and risk labels are qualitative, not probability estimates.
- Entity extraction is deterministic and currently handles email addresses,
  invoice IDs, vendor IDs, and investigator-supplied identifiers. It is not a
  general-purpose NLP extractor.
- No frontend, public registration, file upload, or automatic background
  retention worker is part of this backend MVP.
