# AI Rules

These rules explain how AI coding agents should work in EduFlow Pro. They support, but do not replace, the root and folder-level `AGENTS.md` files.

## Execution Loop

Before modifying code:

1. Inspect the existing implementation.
2. Identify affected files and contracts.
3. Prefer existing architecture, helpers, hooks, routes, and validation.
4. Make the smallest production-quality change that solves the real problem.
5. Verify with type-checks, focused tests, build, and browser checks when UI changes.
6. Report exactly what changed and what was verified.

## Never Do

- Do not use `any`, `as any`, `@ts-ignore`, fake data, placeholder logic, or mock business behavior.
- Do not create duplicate systems when a shared system already exists.
- Do not guess API contracts, database schema, provider behavior, or tenant rules.
- Do not hide failures with empty catches, silent fallbacks, or fake success states.
- Do not claim completion when wiring, routes, types, tests, or build verification are missing.

## Always Do

- Fix root causes rather than symptoms.
- Preserve multi-tenant isolation.
- Keep backend, shared contracts, hooks, and UI synchronized.
- Surface loading, error, empty, and success states truthfully.
- Use real actions for visible buttons and links.
- Leave unrelated dirty work untouched unless explicitly asked to clean it.

## Verification Checklist

- `pnpm run lint`
- Focused `pnpm test ...` suite for touched logic
- `pnpm run build`
- Browser smoke test for changed production UI
- `git diff --check` for touched files
