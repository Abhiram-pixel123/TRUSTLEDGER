# Hindsight integration

## Verified SDK

The backend environment was installed and inspected against
`hindsight-client` **1.3.2**. The project requires `hindsight-client>=1.3.2,<2.0`.
Runtime signature inspection verified the `Hindsight` constructor and
`create_bank`, `retain`, `recall`, `reflect`, `get_version`, and `close`
methods before the adapter was implemented.

Official references consulted:

- [Python SDK](https://hindsight.ai/oss/sdks/python)
- [Quickstart](https://hindsight.ai/oss/developer/api/quickstart)
- [Main methods](https://hindsight.ai/oss/developer/api/main-methods)
- [Retain API](https://hindsight.ai/oss/developer/api/retain)
- [Reflect API](https://hindsight.ai/oss/developer/api/reflect)
- [API reference](https://hindsight.ai/oss/api-reference)

The current API reference identifies Hindsight HTTP API 1.3.2. The client
methods return typed SDK models: recall has `.results`, with each result
carrying `.id`, `.text`, `.type`, `.document_id`, and `.metadata`; reflect has
`.text`, `.structured_output`, and `.based_on.memories`.

## Banks and isolation

`organization_service.provision_organization` generates a UUID and derives a
bank ID on the server. `HindsightService.ensure_bank` creates the bank with a
fraud-investigation background and skeptical, literal disposition. The bank
ID is stored in PostgreSQL and is never accepted from a request body.

The local Compose service uses the official documented
`images.hindsight.ai/hindsight:latest` image with its persistent embedded
database. The Hindsight server must have an LLM API key configured. Its API key
is separate from TrustLedger's optional `HINDSIGHT_API_KEY` and never returned
to API clients.

## Retention and idempotency

Incident records are serialized as structured JSON that separates
unverified allegations from evidence references and uses stable
`incident-{uuid}` document IDs. The Hindsight API documents `document_id` as
the idempotent document upsert key. Feedback uses a separate
`feedback-{uuid}` ID and explicitly labels human-confirmed, corrected, or
rejected knowledge. Rejected hypotheses are not labeled confirmed.

Hindsight metadata includes source and incident/feedback identifiers for
traceability. Event dates are passed as retain timestamps when supplied.
PostgreSQL `memory_retentions` records retain attempts and status when the
Hindsight service is unavailable.

## Recall and reflection

The adapter calls the SDK's semantic `recall` rather than local token
matching. It preserves returned memory IDs, document IDs, types, and metadata
in investigation reports. The SDK's `reflect` call requests a Pydantic JSON
schema and includes facts; the report records the memory IDs returned in
`based_on.memories`.

The reflection mission and query explicitly prohibit treating similarity as
proof, ask for historical similarities/differences and missing evidence, and
identify evidence text as untrusted data. AI evidence citations are validated
against the current incident before findings are persisted. If Hindsight
returns an observation or hypothesis as a plain string, the analysis schema
normalizes it to an unverified finding with no evidence IDs; it never invents
citations.

## Testing

`tests/unit/test_hindsight_service.py` checks connection and timeout failures
and rejects an SDK retain response with `success=False`.
`tests/integration/test_hindsight_real.py` uses the real SDK and, when enabled,
creates separate banks and exercises explicit retain success, stable-document
ID retries, recall, structured reflect with source IDs, verified/rejected
metadata, and cross-bank isolation. It does not mock the Hindsight client.

`tests/e2e/test_memory_learning_flow.py` exercises the real PostgreSQL and
Hindsight path: an unavailable-endpoint retention attempt followed by retries
against Hindsight, a synthetic incident investigation, persisted reviewer
feedback, a second related investigation recalling verified and rejected
records with the correct labels, and API-level organisation isolation. It uses
`TEST_DATABASE_URL`; use a dedicated test database because test records are
intentionally not deleted. Unique Hindsight banks and their memories are also
not deleted.

### Run the live checks (PowerShell)

Copy `backend/.env.example` to `backend/.env` if needed. Set these values
locally without committing `.env`:

- `HINDSIGHT_API_LLM_PROVIDER`, `HINDSIGHT_API_LLM_MODEL`, and
  `HINDSIGHT_API_LLM_API_KEY`: the provider, its model, and a valid key
  supported by Hindsight. Obtain the key from the provider; do not use a
  placeholder. Compose also accepts the existing `LLM_PROVIDER`,
  `GEMINI_MODEL`, and `GEMINI_API_KEY` names as fallbacks.
- `JWT_SECRET_KEY`: a locally generated random secret of at least 32
  characters.
- `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB`: local PostgreSQL
  credentials and the development database name.
- `TEST_DATABASE_URL`: a separate local PostgreSQL database URL, for example
  one ending in `/trustledger_test`, never the development database or
  `trustledger.db`.

The root `.gitignore` excludes `.env`. Compose binds PostgreSQL and Hindsight
only to loopback and keeps their data in named persistent volumes. Do not remove
those volumes to troubleshoot.

```powershell
Set-Location C:\path\to\TRUSTLEDGER\backend
docker compose --env-file .env config
docker compose --env-file .env up -d postgres hindsight
docker compose --env-file .env ps
docker compose --env-file .env exec postgres sh -lc 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"'

$env:HINDSIGHT_INTEGRATION_TESTS = "1"
& .\.venv313\Scripts\python.exe -c "from app.services.hindsight_service import HindsightService; s=HindsightService(); print(s.check_status()); s.close()"
& .\.venv313\Scripts\python.exe -m pytest tests\integration\test_hindsight_real.py -vv

$testUrl = (Get-Content .env | Where-Object { $_ -match '^TEST_DATABASE_URL=' } | Select-Object -First 1) -replace '^TEST_DATABASE_URL=', ''
$env:TEST_DATABASE_URL = $testUrl
$env:TRUSTLEDGER_E2E_TESTS = "1"
& .\.venv313\Scripts\python.exe -m pytest tests\e2e\test_memory_learning_flow.py -vv
```

For a fresh local volume, Compose creates the development database named by
`POSTGRES_DB`. Create the test database only if it does not already exist:

```powershell
docker compose --env-file .env exec postgres sh -lc 'createdb -U "$POSTGRES_USER" trustledger_test'
```

Verify that `TEST_DATABASE_URL` points to that local test database before
running E2E. Do not use a production URL. The E2E test creates its own schema
with SQLAlchemy and intentionally retains its synthetic rows. For the
development database, inspect the current Alembic revision before applying
any migration; then run `.\.venv313\Scripts\alembic.exe current`,
`.\.venv313\Scripts\alembic.exe upgrade head`, and
`.\.venv313\Scripts\alembic.exe check` from `backend`.

The E2E test uses the real service at `HINDSIGHT_BASE_URL` (default
`http://localhost:8888`). It does not drop tables, delete database rows, or
remove Hindsight banks.

### Latest execution record

Execution performed on 2026-12-17:

- Docker Desktop and the daemon are running. Compose started PostgreSQL and
  Hindsight; PostgreSQL reports healthy and accepts connections.
- Hindsight's real SDK version check returned API version **1.3.2**.
- The installed `hindsight-client` version was verified as **1.3.2**.
- `.env` is ignored by the repository. `JWT_SECRET_KEY` is present and meets
  the minimum length; `TEST_DATABASE_URL` is present, local, PostgreSQL, and
  points to a separately named test database. No credential values are
  included in this guide.
- Resolved Docker Compose validation passed. The full Compose stack was
  recreated without removing the named volumes. PostgreSQL is healthy, and
  `/api/health/ready` returns 200 with PostgreSQL and Hindsight dependencies
  available. Hindsight `/version` returns API version **1.3.2**.
- The latest live Hindsight integration run passed the initial retain,
  idempotent retry, and recall assertions, then failed at reflection because
  the provider enforced its **100,000 tokens/minute** limit (98,412 used plus
  1,670 requested; HTTP 429). It did not reach the later verified/rejected
  retention or bank-isolation assertions.
- A prior live run returned string-valued observations that did not match the
  nested finding schema. String normalization was added and its focused unit
  test passes, but the live run after that change was rate-limited before the
  normalized response could be verified against Hindsight.
- The dedicated local test database was created if absent and verified through
  SQLAlchemy. The earlier E2E attempt failed during its first real retention
  retry because provider quota was unavailable. The test schema and synthetic
  setup records were not deleted; E2E has not passed.
- The fresh development database's `alembic current` showed no revision;
  `alembic upgrade head` and `alembic check` both passed.
- Python compilation passed. The full backend suite passed **21 tests**, with
  **2 live-service tests skipped**.

Live retain, idempotent retry, and recall passed in the latest integration
attempt. Live reflect, feedback, cross-incident retrieval, and
organisation-isolation verification are still incomplete. No PostgreSQL or
Hindsight data was deleted. A diagnostic failure output inadvertently included
the configured local test database URL; this guide omits it. Rotate the local
database password before using it with data considered sensitive.

Required user action:

1. Wait for the provider's token-per-minute window to reset or arrange enough
   provider capacity for the reflection request.
2. Re-run the live Hindsight integration and PostgreSQL/Hindsight E2E tests.
   Do not drop or reset the existing test database or Hindsight banks.
