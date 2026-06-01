# Backend Agent Rules

These rules apply to `backend/` in addition to the repository root `AGENTS.md`.

## Architecture

- Express routes live under `backend/routes/` and are mounted from `backend/server.ts`.
- Local development uses Better-SQLite3 through `backend/db.ts`; migrations use Knex in `backend/migrations/`.
- Keep route shape and response envelopes consistent: `{ status: "success", data }` or `{ status: "error", message }`.
- Use existing helpers before creating new infrastructure: `protect`, `restrictTo`, `validate`, `catchAsync`, `AppError`, `qGet`, `qAll`, and `qRun`.

## Security And Tenancy

- Protected school routes must use `protect` and scope school data by `req.user.school_id`.
- Direct individual data is scoped by `individual_account_id`.
- Provider data is detached from school tenancy unless explicitly acting on a selected school.
- Enforce authorization on the server. Frontend role checks are not security.
- Do not expose cross-tenant records, raw SQL errors, passwords, tokens, or provider secrets.

## Route Implementation

- Wrap route handlers with `catchAsync`.
- Validate request bodies, params, and query values with Zod schemas from `backend/validations/` when accepting input.
- Use explicit SQL column lists. Avoid `SELECT *`.
- Use parameterized queries only.
- Check existence before update/delete and return the right `AppError` status.
- Use transactions for multi-step writes that must stay consistent.
- Keep DB row interfaces aligned with actual SQL columns.

## Completion

- Run `pnpm run lint` after backend type changes.
- Run the focused Vitest suite for the touched route or service.
- Run `pnpm run build` when route contracts affect frontend consumers.
