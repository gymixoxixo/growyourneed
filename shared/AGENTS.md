# Shared Contract Rules

These rules apply to `shared/` in addition to the repository root `AGENTS.md`.

## Purpose

- `shared/` contains contracts and logic used by both backend and frontend.
- Shared DTOs, literal unions, and app ids should be treated as source of truth.
- Keep shared modules framework-neutral. Do not import React, Express, database clients, or browser-only APIs here.

## Contract Changes

- Update backend routes/services and frontend hooks/components together when changing shared types.
- Prefer literal unions over loose `string` status fields.
- Keep nullability exact. Do not use optional fields to hide uncertain contracts.
- Avoid duplicated DTOs in role-specific folders when a shared contract already exists.
- Do not add speculative fields for future features unless the backend actually produces them.

## Verification

- Run `pnpm run lint` after shared contract changes.
- Run the focused API/UI tests that consume the changed shared contract.
- Run `pnpm run build` when shared exports affect frontend bundles.
