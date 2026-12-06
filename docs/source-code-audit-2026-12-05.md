# Source Code Audit — 2026-12-05

> Updated 06/12/2026 with the project operator's Java 25 and SQL Server test execution evidence.

## Scope and method

This report records the implementation state through 05/12/2026, following the follow-up work on SQL-backed reservations, member accounts, staff administration, encrypted backup import, and SQL Server CI. Evidence was checked against the backend controller/service/repository, Flyway migrations V1–V6, frontend API clients, importer, workflow, and automated tests.

The report distinguishes source/configuration evidence from runtime evidence. A configured CI job is not evidence that a hosted run passed; a test skipped for missing SQL credentials is not an SQL integration pass.

## Current architecture

- `backend/src/main/java/vn/anyen/Server.java` wires the HTTP controller to reservation, member, and staff repositories. SQL mode initializes HikariCP and runs Flyway before opening the HTTP listener. Memory fallback remains available for local demo mode unless `ANYEN_REQUIRE_DATABASE=true`.
- `backend/src/main/java/vn/anyen/controller/ReservationController.java` exposes system health/readiness, public tables/reservations, member authentication/profile, and staff routes.
- Business validation is split between `ReservationService`, `MemberService`, and `RestaurantAdminService`; SQL persistence is in the corresponding repository implementations.
- `admin.html` loads `frontend/src/js/data/staff-api.js` and `frontend/src/js/pages/admin.js`; the admin page no longer loads AnyenDB. The customer reservation, public table-board, and member pages use SQL API clients.
- `frontend/src/js/data/anyen-db.js` and local browser backup tooling remain in the repository for legacy/demo and data export purposes; their presence alone does not mean the active admin/customer paths use that data store.

## Database and migration evidence

| Migration | Purpose evidenced in source |
|---|---|
| V1 | Core ERD tables and supporting tables/constraints for accounts, staff, customers, zones, tables, menu, invoices, invoice details/history, vouchers/wallet, sessions, and idempotency. |
| V2 | Idempotent seed of roles, dining zones/tables, and voucher offers. |
| V3 | Unique index for staff session hashes. |
| V4 | Legacy invoice code `HOA_DON.ma_cu` and filtered unique index. |
| V5 | Member voucher-wallet lookup index. |
| V6 | Aligns minimum-order thresholds for the named voucher offers. |

`SqlServerDatabase` connects with `ANYEN_DB_URL`, `ANYEN_DB_USER`, and `ANYEN_DB_PASSWORD`, applies migrations on startup, and uses the optional migration credential pair. Source review confirms transaction-oriented SQL paths for reservation creation, invoice item changes, voucher operations, checkout, member registration, and the CLI commit path. This report does not claim that migrations were applied to a production database.

## API and security

- Public reservation routes validate input, require an idempotency key for creation, normalize contact numbers, and keep phone numbers out of public response bodies. The public today-board route returns aggregate table information.
- Member registration/login uses PBKDF2 password hashing and opaque Bearer sessions stored as hashes in SQL; the member profile exposes points and wallet vouchers.
- SQL staff routes authenticate Bearer sessions; employee management is restricted to the `Quản lý` role in the controller, and the service validates supplied fields/passwords.
- SQL is parameterized for values. SQL identifiers used by the importer are constrained against a fixed table list and checked column-name pattern.
- Error response shapes are not fully uniform: the centralized validation/persistence path returns `error`, `code`, and `correlationId`, while some legacy staff authentication responses return only `error`. `docs/openapi.yaml` documents these current differences rather than implying a uniform envelope.
- Reservation idempotency is implemented for reservation creation. The general-purpose database idempotency table is not evidence that payment, voucher exchange, or every other write route is idempotent.

## Importer and CI

- `LocalDataImportCli` reads the browser backup envelope, decrypts AES-256-GCM using PBKDF2-derived key material, validates snapshot tables/IDs/relationships, reports source and SQL counts, checks conflicts, and offers `--dry-run` and `--commit`.
- `--dry-run` performs decryption, validation, target count comparison, and conflict preflight without writing. It is not a transactional simulation of every SQL constraint.
- `--commit` inserts through a single JDBC transaction and calls rollback on SQL/runtime failure. The SQL integration fixture inserts valid records before a later menu price overflow; the test checks that the imported member cannot log in afterward and that a repeated dry-run reports ready. It does not compare counts for every target table.
- `.github/workflows/ci.yml` declares SQL Server 2022, creates a test database, builds with Java 25, and runs the SQL persistence/admin suite with DB variables. This is configuration evidence only; hosted workflow success must be verified from an actual Actions run.

## Verification state

- **Update 06/12/2026 — execution evidence supplied by the project operator:** Maven build and test processes were run on Temurin 25.0.5.1+2 LTS, removing the Java 21/runtime mismatch for that run.
- **In-memory, REST API, and browser suite (operator-reported):** `node --test tests/*.cjs` — 37 passed, 0 failed, 1 skipped (18.48 s). The skipped case is the SQL integration test when no DB is configured.
- **SQL Server integration (operator-reported):** `node --test tests/sqlserver-persistence.cjs` with `ANYEN_REQUIRE_DATABASE=true` against SQL Server Express `AnYen_Reservation_Dev` — 1 passed, 0 failed (22.97 s). Reported coverage includes Flyway V1–V6, persistence over three backend restarts, concurrency/409, idempotency, RBAC, zero-value checkout, and importer rollback.
- The rollback test now imports valid account/customer/location/table/category/menu data before triggering a decimal overflow on a later menu item. After the failed commit it checks that member login returns 401 and a repeated dry-run reports `ready: true`.
- **Scope of rollback assertion:** the current test does not compare before/after counts for every target table. The two assertions provide useful evidence against a leaked member account and duplicate-key conflict, but should not be described as a direct all-table count comparison.
- The above SQL and suite results were supplied for this report update and were not rerun in this assistant session. A hosted GitHub Actions run remains separate evidence.

## Findings and residual risk

1. **Preserve SQL integration evidence.** The operator reports a successful local SQL Server Express run; confirm the hosted SQL Server CI job also runs and passes rather than skipping.
2. **Importer dry-run is preflight, not full dry execution.** Keep it read-only and use an isolated database for the transactional failure test before production imports.
3. **Restore has not been demonstrated by this code change.** `docs/RUNBOOK.md` describes backup/restore and verification steps; an operator must rehearse a restore into a separate database and record the result.
4. **Not production-ready by source review alone.** The server currently binds to loopback; deployment, external TLS/proxy configuration, monitoring/alerting, operational secrets, retention, and recovery objectives are outside this repository change.
5. **Session and request controls are application-instance scoped in places.** Do not assume process-local rate budgets or demo memory sessions provide a distributed production control plane.
6. **Documentation drift was present.** Some README paragraphs still described admin/local import/CI as unimplemented despite later source changes; those sections are synchronized with the current implementation and linked to the OpenAPI contract and runbook.

## P0–P7 snapshot

Scores are progress estimates for the stages, not a substitute for release approval.

| Stage | Score | Evidence-based status |
|---|---:|---|
| P0 — Source audit | 8/10 | Current architecture, migrations, admin API, importer, CI, and unresolved validation are documented here. |
| P1 — Database | 8/10 | V1–V6 and SQL repositories exist; production database application and complete hosted SQL test evidence are not established. |
| P2 — Security/authentication | 7/10 | PBKDF2, Bearer session hashing, role checks, and server-side validation exist; production threat-model/security sign-off remains outstanding. |
| P3 — Backend/API contracts | 8/10 | Booking/member/staff route contracts are captured in OpenAPI 3.0; runtime contract-drift automation and all-write idempotency remain gaps. |
| P4 — Data migration | 7/10 | Encrypted import, preflight, transactional commit, and an operator-reported SQL rollback run exist; all-table reconciliation and restore evidence remain gaps. |
| P5 — Quality assurance | 8/10 | Operator-reported 37 passing non-DB tests and a passing SQL Server integration run; hosted CI evidence and broader live workflow acceptance remain outstanding. |
| P6 — Operations/deployment | 5/10 | Runbook now documents probes, backup/restore, and migration incidents; restore rehearsal, deployment pipeline, monitoring, and on-call ownership are not evidenced. |
| P7 — UI/UX | 7/10 | Active public/admin paths use API clients and browser smoke checks cover entry pages; real-device and full authenticated SQL workflow acceptance remain outstanding. |

## Recommended release gates

1. Obtain a green GitHub Actions run showing Java 25 build and SQL Server integration executed without skips.
2. Consider asserting all target table counts before/after a mid-import failure; the current rollback test checks member login rejection and dry-run readiness, not full table-count equality.
3. Rehearse `BACKUP`, `VERIFYONLY`, and restore into a separate SQL database; record `DBCC CHECKDB`, Flyway history, and application readiness.
4. Review the OpenAPI contract against the latest controller changes whenever routes or payloads change.
5. Keep production deployment blocked until network exposure, TLS, secrets, monitoring, backup policy, and access controls have an approved owner/runbook.
