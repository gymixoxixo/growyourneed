# Frontend Agent Rules

These rules apply to `src/` in addition to the repository root `AGENTS.md`.

## Stack

- React 18 with Vite.
- TanStack Query is the data layer.
- Axios calls go through `src/lib/api-client.ts`.
- Routing uses `react-router-dom`.
- Styling uses Tailwind CSS and existing design tokens.
- Icons come from `lucide-react`, except footer app identity icons documented in `src/footer-apps/AGENTS.md`.

## Data And State

- Prefer existing hooks in `src/hooks/` before adding new API calls.
- Hooks should have named exports, stable query keys, typed request/response shapes, and cache invalidation after mutations.
- Components must model loading, error, empty, and success states truthfully.
- Do not invent client-only data that should come from backend routes.
- Keep frontend types synchronized with backend/shared DTOs.

## UI

- User-facing text should use `useTranslation()` and `t(...)` for touched production UI.
- Use logical Tailwind utilities such as `start-*` and `end-*` where direction matters.
- Buttons and links must perform real actions or navigate to real routes.
- Keep responsive behavior stable on mobile and desktop.
- Do not add marketing pages when the request is for an app workflow.

## Verification

- Run `pnpm run lint` for type safety.
- Run focused tests when hooks, route contracts, or key user flows change.
- Run `pnpm run build` before declaring production-ready UI work complete.
