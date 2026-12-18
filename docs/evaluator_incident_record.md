# Evaluator Incident Record: Suspicious Vendor Bank Account Change – Acme Supplies

This is a separate, read-only snapshot of the incident already persisted in the local TRUSTLEDGER demo tenant. It is not one of the synthetic constellation examples. The record and allegations are user-provided and **unverified**; they must not be treated as a confirmed fraud finding.

## Incident

| Field | Persisted value |
|---|---|
| Record ID | `d6f85336-f68f-4612-b880-008ad9389d54` |
| Title | Suspicious Vendor Bank Account Change – Acme Supplies |
| Type | `vendor_payment_fraud` |
| Severity | Medium |
| Status | Open |
| Occurred at | Not provided |
| Created at | 2026-12-18 13:49:33 UTC |

### Description

> A suspicious email was received requesting an urgent change to the registered bank account of Acme Supplies Pvt Ltd. The request originated from a domain resembling the vendor's legitimate domain. The same email referenced invoice INV-2026-1042 and requested payment to a newly supplied bank account. Investigation identified a potentially coordinated payment diversion attempt involving a suspicious sender, invoice, vendor, and bank account.

## Attached evidence

These are the evidence descriptions and content hashes stored with the incident. Source references were not provided.

| Evidence type | Description | SHA-256 |
|---|---|---|
| Invoice | INV-2026-1042 requesting payment | `6ddca5318d821286ccc19eae4a2e66caca74d099340bc3056c04909a112a4c9f` |
| Email | Urgent bank change request from accounts@acme-payments.example | `267fb73e3bbe8037014274d9e5f6b50f5fd490c3443b6976c9789bccff52dfb1` |
| Payment record | Payment destination differs from registered vendor account | `4f2c49ca111db479c1671b834d60f36ffba9b413729f7bd769647a0fb02607b6` |

## Extracted entities

| Entity type | Value |
|---|---|
| Invoice ID | `INV-2026-1042` |
| Vendor | Acme Supplies Pvt Ltd |
| Email | accounts@acme-payments.example |
| Domain | acme-payments.example |

Entity extraction and shared-entity links are investigative leads, not proof of a relationship or wrongdoing. Verify the request and payment instructions through an independently known vendor contact before taking action.

## Hindsight status

The local retention record currently reports **failed** after two attempts. No successful Hindsight memory retention is confirmed. Previous Hindsight provider logs showed HTTP 429 quota/rate-limit responses, so the incident's persisted presence in TRUSTLEDGER does not imply it was successfully retained in Hindsight.
