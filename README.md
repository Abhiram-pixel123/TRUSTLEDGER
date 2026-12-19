# TrustLedger

TrustLedger is an organisation-isolated fraud investigation application for
synthetic vendor-payment fraud and business email compromise (BEC) cases. The
React frontend uses a FastAPI backend. PostgreSQL is the source of truth for
incidents, evidence, findings, feedback, relationships, and audits. Hindsight
is the persistent memory and historical reasoning backbone; it is not replaced
by a local keyword index.

## Status

Implemented: PostgreSQL models and Alembic migration, organisation-scoped
authentication, React frontend, incident/evidence APIs, Hindsight bank setup
and retain/recall/reflect adapter, structured investigation reports, proposed
relationships, feedback auditing, retryable memory retention, Docker Compose,
and unit tests.

Still requires live-service verification: PostgreSQL and Hindsight are not
assumed available just because the API starts. The real Hindsight integration
test and the complete PostgreSQL/Hindsight E2E test are opt-in. A disconnected
Hindsight service produces explicit failed/pending retention or a `degraded`
investigation; it never reports that memory was used when it was not.

## Run with Docker Compose

Prerequisites: Docker Desktop, an LLM API key supported by Hindsight, and
Python 3.11+ for the CLI and tests.

1. From `backend`, copy `.env.example` to `.env`.
2. Set the Hindsight `HINDSIGHT_API_LLM_PROVIDER`, `HINDSIGHT_API_LLM_MODEL`,
   and `HINDSIGHT_API_LLM_API_KEY` values. For Gemini, set the provider to
   `gemini` and use a valid Gemini model and API key. These are server-side
   settings, not TrustLedger API credentials.
3. Replace the local-only `POSTGRES_PASSWORD` and generate a random
   `JWT_SECRET_KEY` with at least 32 characters. Keep `.env` out of source
   control.
4. Start the services:

   ```powershell
   cd backend
   docker compose --env-file .env up --build
   ```

The API container runs `alembic upgrade head` before starting. TrustLedger's
PostgreSQL database and Hindsight's documented embedded PostgreSQL storage use
separate persistent Docker volumes.

- API and Swagger: `http://127.0.0.1:8000/docs`
- Liveness: `http://127.0.0.1:8000/api/health`
- Readiness (database and Hindsight): `http://127.0.0.1:8000/api/health/ready`
- Local Hindsight API: `http://127.0.0.1:8888`

Create the first organisation and administrator through the server-side CLI:

```powershell
cd backend
.\.venv\Scripts\python.exe -m app.cli create-organization
```

The command prompts for the organisation name, administrator email, and
password. It generates the organisation UUID and Hindsight bank ID on the
server. If bank setup is unavailable, the organisation remains recorded with
an unavailable bank status; rerun the command with the same administrator
credentials to retry provisioning.

## Run locally without Docker

Start PostgreSQL and Hindsight separately, copy `backend/.env.example` to
`backend/.env`, and set the service URLs and secrets. From `backend`:

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

The `hindsight-client` dependency is pinned to the verified 1.3.x SDK API
range. Hindsight itself needs an LLM provider configured on its server.

For a frontend-only authentication demo without Docker, run the API against a
local SQLite database from `backend` (this creates `trustledger-local.db`):

```powershell
$env:ENVIRONMENT = "development"
$env:DATABASE_URL = "sqlite+pysqlite:///./trustledger-local.db"
$env:JWT_SECRET_KEY = "replace-with-a-random-secret-at-least-32-characters"
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

In another terminal, run the frontend:

```powershell
cd frontend
npm ci
npm run dev
```

Open the Vite URL shown in the terminal. The demo credentials shown by the
login screen work only when `ENVIRONMENT=development`. Organization
registration provisions a Hindsight bank; if Hindsight is unavailable, the
account is created and can still sign in, while memory-dependent features are
reported as degraded.

## API outline

Organisation-specific endpoints require a bearer token. Obtain one with
`POST /api/auth/token`, supplying `email` and `password`; `organization_id`
may also be supplied when needed. `POST /api/auth/register` provisions a
workspace and administrator. The UI's Demo Analyst access uses
`POST /api/auth/demo`, which is available only in the development environment.
`GET /api/auth/me` returns the authenticated user.

- `GET /api/health`, `GET /api/health/ready`
- `POST`, `GET /api/incidents`; `GET`, `PATCH /api/incidents/{incident_id}`
- `POST /api/investigations/{incident_id}/run`
- `GET /api/investigations/{investigation_id}` and `/report`
- `GET /api/memory/status`, `GET /api/memory/recall?q=...`
- `POST /api/memory/retain` to retry an incident or feedback retention
- `POST /api/feedback`, `GET /api/feedback/{investigation_id}`
- `GET /api/incidents/{incident_id}/relationships`

Full request and response details are in [docs/api_documentation.md](docs/api_documentation.md).

## Memory and verification flow

1. Incident and evidence records are saved in PostgreSQL. Their Hindsight
   retention text labels incident claims as unverified and includes traceable
   IDs, event dates, entity identifiers, and evidence hashes.
2. Investigation recalls memories from the authenticated organisation's bank,
   finds operational incidents sharing explicit entity identifiers, and calls
   Hindsight reflect with a validated Pydantic response schema.
3. Evidence citations are checked against evidence belonging to the current
   incident. Shared-entity relationships are stored as `proposed`, never
   confirmed automatically.
4. Investigator feedback preserves the original finding, reviewer decision,
   optional correction, reviewer identity, and timestamp. Confirmed,
   corrected, and rejected outcomes are retained with their explicit labels.
5. A subsequent investigation queries the same organisation-specific bank.

`MemoryRetention` records keep a retryable record when Hindsight is down.
`POST /api/memory/retain` retries using a stable Hindsight `document_id`; the
client cannot select a bank. A degraded report clearly records that Hindsight
analysis was unavailable. Risk and confidence labels are qualitative, not
calibrated probabilities.

## Synthetic demonstration data

[`sample_data/demo_incidents.json`](sample_data/demo_incidents.json) contains
three fictional cases. They are not real fraud reports. Submit them through
Swagger or the API; they are not automatically loaded into a tenant.

## Tests

Run local unit/API tests from `backend`:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

The live Hindsight integration test creates a uniquely named test bank and
requires an available Hindsight instance configured with an LLM provider:

```powershell
$env:HINDSIGHT_INTEGRATION_TESTS = "1"
.\.venv\Scripts\python.exe -m pytest tests/integration -q
```

The E2E test requires a dedicated, disposable PostgreSQL database in
`TEST_DATABASE_URL`, a configured `JWT_SECRET_KEY`, and a live Hindsight
instance:

```powershell
$env:TEST_DATABASE_URL = "postgresql+psycopg://..."
$env:TRUSTLEDGER_E2E_TESTS = "1"
.\.venv\Scripts\python.exe -m pytest tests/e2e -q
```

Live integration tests do not delete their uniquely named Hindsight banks or
database records. Use a test-only Hindsight deployment and database.

## Documentation

- [DigitalOcean deployment](docs/deployment_digitalocean.md)
- [Railway deployment](docs/deployment_railway.md)
- [Architecture](docs/architecture.md)
- [Hindsight integration](docs/hindsight_integration.md)
- [API documentation](docs/api_documentation.md)
