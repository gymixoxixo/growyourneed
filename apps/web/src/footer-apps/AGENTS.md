# Footer App Platform Rules

These rules apply to `src/footer-apps/` in addition to the repository root `AGENTS.md`.

## Source Of Truth

- Read `docs/FOOTER_APPS.md` before changing footer app routes, tabs, state, providers, or shell integration.
- The footer is a shared multi-role app platform for `individual`, `provider`, `teacher`, `student`, and school `admin`.
- Supported app ids are `media`, `studio`, `market`, `food`, `booking`, `wallet`, `religion`, and `sport`.

## Architecture

- Do not fork the footer platform by role.
- Keep role-specific code limited to shell integration and auth/context resolution.
- Reuse shared frontend entry points:
  - `src/footer-apps/platform.tsx`
  - `src/footer-apps/FooterAppsPanel.tsx`
  - `src/components/workspace-shell/FooterAppWindows.tsx`
- Keep shared contracts in `shared/footer-apps.ts` and frontend app ids in `src/types/footer-apps.ts`.

## Routes And Providers

- Preserve route-backed UI paths:
  - `/i/apps/:appId/:tabId`
  - `/pv/apps/:appId/:tabId`
  - `/t/apps/:appId/:tabId`
  - `/s/apps/:appId/:tabId`
  - `/admin/apps/:appId/:tabId`
- Use shared footer app APIs under `/api/<role>/apps/:appId`.
- Use shared `FOOTER_<APP>_*` environment names for providers.
- When a provider is disabled or unconfigured, show a truthful unavailable state. Do not invent external content.

## UI

- Footer app identity icons use the custom illustrated SVG set in `src/footer-apps/icons.tsx`.
- General actions, shell controls, and subnav tabs still use `lucide-react`.
- Keep settings, maximize, minimize, and close controls functional.
