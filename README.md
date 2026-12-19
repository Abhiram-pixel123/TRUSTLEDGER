# TRUSTLEDGER
### Every investigation makes the next one smarter.

**An AI-assisted fraud investigation workspace that turns isolated alerts into an auditable, organisation-specific memory of what investigators have learned.**

TrustLedger is built for a problem traditional fraud workflows often leave unsolved: an investigation closes, the people involved move on, and the next analyst starts almost from zero. TrustLedger connects current evidence with relevant history, surfaces possible links across cases, and lets investigators correct the system so future investigations can use that feedback.

> **The core idea:** A shared identifier should create a lead to investigate—not a verdict. TrustLedger is designed to preserve that distinction.

[Live Demo](https://trustledger-production-276eedb1.up.railway.app/) · [Architecture](docs/architecture.md) · [API Documentation](docs/api_documentation.md) · [Hindsight Integration](docs/hindsight_integration.md) · [Railway Deployment](docs/deployment_railway.md)

---

## Why TrustLedger?

Fraud investigations are fragmented. Evidence is scattered across emails, invoices, payment records, and analyst notes. Similar incidents may be investigated by different people weeks apart. Without durable organisational memory, recurring entities and previously rejected hypotheses can be missed—or rediscovered at a cost.

TrustLedger brings three capabilities into one workflow:

- **Investigate:** organise incidents, evidence, entities, findings, and investigation reports.
- **Connect:** retrieve relevant organisational history and surface cross-incident relationships for human review.
- **Learn:** record investigator decisions—including corrections and rejected hypotheses—as durable, labelled feedback for future investigations.

This is not an autonomous fraud verdict engine. It is an investigation-support system built around traceability, tenant boundaries, and human verification.

## What makes it different?

| Typical alert workflow | TrustLedger approach |
|---|---|
| Each case is treated in isolation | Current cases can draw on organisation-specific historical memory |
| Similarity can be mistaken for proof | Shared entities create proposed leads, not automatic conclusions |
| AI output can be difficult to audit | Findings retain evidence references and investigation records |
| Analyst corrections disappear into notes | Feedback is recorded with reviewer identity, decision, and timestamp |
| A memory-service outage can be hidden | Retention failures are recorded and retryable; investigations can be marked degraded |

**The differentiator is the feedback loop:** the system does not just produce an answer; it records what a human investigator verified, corrected, or rejected, so that later work can be better informed.

## How it works

```mermaid
flowchart TD
    A[Incident + evidence] --> B[PostgreSQL system of record]
    B --> C[Queue organisation-scoped memory retention]
    C --> D[Hindsight persistent memory]
    D --> E[Recall relevant history]
    B --> F[Find same-tenant entity matches]
    E --> G[Structured investigation]
    F --> G
    G --> H[Evidence-linked findings + proposed leads]
    H --> I[Human investigator review]
    I --> J[Confirmed / corrected / rejected feedback]
    J --> K[Audited feedback retention]
    K --> D
```

### Investigation lifecycle

1. **Capture:** an authenticated investigator creates an incident and attaches evidence descriptions and entity identifiers.
2. **Preserve:** PostgreSQL stores the incident, evidence hashes, entities, investigation records, and audit events. A retryable memory-retention record is created.
3. **Recall:** TrustLedger queries the authenticated organisation's Hindsight bank for relevant historical context.
4. **Correlate:** the backend checks for other incidents in the same organisation that share explicit entity identifiers.
5. **Reflect:** Hindsight is asked to produce a structured analysis that distinguishes observations, hypotheses, missing evidence, and recommended next steps.
6. **Validate:** evidence references are checked against evidence belonging to the current incident. Cross-incident relationships remain proposed until reviewed.
7. **Learn:** investigators can confirm, correct, or reject findings. Their decisions are separately recorded and retained with explicit labels.

## The design decision that matters: evidence is not inference

TrustLedger deliberately separates three kinds of information:

- **Observed evidence** — source material and evidence references recorded for the case.
- **AI-generated hypotheses** — possible explanations or connections that still require verification.
- **Human decisions** — an investigator's confirmation, correction, or rejection, stored as a separate auditable event.

A matching email address, vendor, or invoice identifier is a reason to investigate a connection. It is not proof of wrongdoing. AI-generated confidence and risk labels are qualitative indicators, not calibrated probabilities.

## Demonstration scenario

The included demonstration dataset contains fictional vendor-payment and business-email-compromise scenarios:

- A supplier requests an urgent change to payment details.
- A second fictional supplier uses the same sender address.
- An invoice contains inconsistent supplier and remittance details.

The intended investigation question is not simply *“Are these cases connected?”* It is:

**“What does the available evidence establish, what is only a lead, what should an investigator verify next, and how should the outcome inform future investigations?”**

The demo records are synthetic and are clearly marked as such. They are not real fraud allegations or real organisations.

## Key capabilities

- Organisation-scoped authentication and incident access.
- Incident creation, listing, detail inspection, and status updates.
- Evidence provenance with SHA-256 content hashes.
- Entity-based cross-incident relationship discovery.
- Hindsight-backed semantic recall and structured reflection.
- Structured investigation reports and evidence-reference validation.
- Human feedback for confirmed, corrected, and rejected findings.
- Audit records for investigator actions and feedback.
- Retryable memory retention when Hindsight is unavailable.
- Explicit degraded-state handling rather than pretending memory was consulted.
- Docker-based local development and Railway deployment configuration.

## Architecture

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS | Analyst-facing investigation workspace |
| API | Python, FastAPI, Pydantic | Authenticated application and investigation endpoints |
| System of record | PostgreSQL, SQLAlchemy, Alembic | Incidents, evidence, entities, findings, feedback, and audit history |
| Persistent memory | Vectorize Hindsight | Organisation-specific retain, recall, and reflect |
| Deployment | Docker, Nginx, Railway | Containerised services and same-origin API proxy |

### Why PostgreSQL and Hindsight are separate

They solve different problems.

- **PostgreSQL is authoritative** for application records, evidence, reviewer decisions, and audit history.
- **Hindsight is the memory and reasoning layer** for semantic recall and historical reflection.

Hindsight does not replace the database, determine guilt, or own the audit trail. Each organisation receives a server-generated bank identifier. The client cannot choose another organisation's bank.

### Tenant isolation

The API derives the organisation from the authenticated user context, then scopes application queries and Hindsight operations to that organisation. Bank identifiers are generated and stored server-side, never accepted from request payloads.

> **Implementation note:** tenant isolation is enforced in application services and queries. PostgreSQL row-level security is not currently configured.

## Technology stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS
- **Backend:** Python, FastAPI, Pydantic, SQLAlchemy
- **Database & migrations:** PostgreSQL, Alembic
- **Memory:** Vectorize Hindsight Python SDK
- **Infrastructure:** Docker Compose, Nginx, Railway
- **Testing:** pytest, unit tests, opt-in live Hindsight integration and PostgreSQL/Hindsight end-to-end tests

## Run locally

### Prerequisites

- Docker Desktop with Docker Compose
- Python 3.11+
- An API key for an LLM provider supported by Hindsight

### 1. Configure environment

From the repository root:

```powershell
Copy-Item backend/.env.example backend/.env
```

Edit `backend/.env` and configure the Hindsight LLM provider, model, and API key. Set a strong, unique `POSTGRES_PASSWORD` and a random `JWT_SECRET_KEY` of at least 32 characters. Never commit `.env` or expose provider credentials in frontend code.

### 2. Start the application

```powershell
cd backend
docker compose --env-file .env up --build
```

The API container applies Alembic migrations before starting.

| Service | Local address |
|---|---|
| API / Swagger | http://127.0.0.1:8000/docs |
| API liveness | http://127.0.0.1:8000/api/health |
| Dependency readiness | http://127.0.0.1:8000/api/health/ready |
| Hindsight API | http://127.0.0.1:8888 |

### 3. Create an organisation administrator

In another terminal:

```powershell
cd backend
.\.venv\Scripts\python.exe -m app.cli create-organization
```

Follow the prompts to create an organisation and its first administrator. The command provisions the organisation's Hindsight bank when the service is available.

### 4. Start the frontend

```powershell
cd frontend
npm ci
npm run dev
```

Open the local Vite URL printed in the terminal and sign in with the administrator account.

## Tests

Run the backend unit and API tests from `backend`:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

Live Hindsight integration tests are opt-in and require a running Hindsight service with a configured LLM provider:

```powershell
$env:HINDSIGHT_INTEGRATION_TESTS = "1"
.\.venv\Scripts\python.exe -m pytest tests/integration -q
```

The PostgreSQL + Hindsight end-to-end test requires a separate disposable database configured through `TEST_DATABASE_URL`:

```powershell
$env:TRUSTLEDGER_E2E_TESTS = "1"
.\.venv\Scripts\python.exe -m pytest tests/e2e -q
```

Do not point integration or end-to-end tests at production data. See [Hindsight integration notes](docs/hindsight_integration.md) for setup and the latest verification record.

## Current status and honest limitations

TrustLedger is an active prototype with a working analyst-facing application, API, PostgreSQL-backed records, synthetic demonstration cases, and an implemented Hindsight integration path.

A few boundaries are important:

- Hindsight availability and provider quota affect live memory operations. If it is unavailable, retention is recorded for retry and the investigation must show a degraded state; a successful database write is not proof that memory was retained.
- The complete live Hindsight reflection and end-to-end feedback-learning path still requires successful verification under available provider quota.
- Retention retries are explicit API operations; there is no automatic background worker in this MVP.
- Entity extraction currently focuses on email addresses, invoice IDs, vendor IDs, and investigator-supplied identifiers. It is not a general-purpose entity intelligence engine.
- The included scenarios are synthetic. The system is an investigation-support prototype, not a production-certified fraud decision system.
- Risk and confidence labels are qualitative, not calibrated probabilities.

These limitations are documented intentionally: an investigation platform should make uncertainty visible rather than conceal it.

## Roadmap

- Complete repeatable live Hindsight reflection and end-to-end feedback-loop verification.
- Add a background worker for scheduled retry of failed memory retention.
- Expand evidence ingestion and entity extraction beyond the current structured inputs.
- Strengthen tenant isolation with database-level row security.
- Add richer investigator review and case-export workflows.
- Evaluate the system against a larger, clearly labelled synthetic investigation benchmark.

## Repository structure

```text
TRUSTLEDGER/
├── backend/
│   ├── app/
│   │   ├── api/              # Authenticated FastAPI routes
│   │   ├── database/         # SQLAlchemy models and connection setup
│   │   ├── schemas/          # Request and response validation
│   │   ├── services/         # Investigation, evidence, memory, and audit logic
│   │   └── data/             # Synthetic demo incidents
│   └── tests/                # Unit, integration, and E2E tests
├── frontend/
│   └── src/                  # React analyst workspace
├── docs/                     # Architecture, API, deployment, Hindsight
└── sample_data/              # Synthetic sample scenarios
```

## Security and responsible use

- Never commit secrets, access tokens, production data, or real customer evidence.
- Use synthetic or properly authorised data in demos and tests.
- Treat evidence content as untrusted input.
- Do not use an AI-generated hypothesis as the sole basis for a payment hold, accusation, or adverse action.
- Verify supplier payment changes through a previously known, independent communication channel.

## Team and contribution

Built as a hackathon project. Contributions, issues, and constructive feedback are welcome. When extending the investigation flow, preserve the separation between evidence, AI hypotheses, and human decisions—and ensure every tenant-scoped query uses the authenticated organisation context.

---

<p align="center">
  <strong>TRUSTLEDGER</strong><br/>
  Every investigation makes the next one smarter.
</p>
