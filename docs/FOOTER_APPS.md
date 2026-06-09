# Footer Apps

## Overview
The footer app system is a shared workspace platform used by:

- `Individual`
- `Provider`
- `Teacher`
- `Student`
- `Parent`
- school `Admin`

It provides the same eight app ids across all supported roles:

- `media`
- `studio`
- `market`
- `food`
- `booking`
- `wallet`
- `religion`
- `sport`

The footer is not a static shortcut bar. Opening a footer app changes the active workspace shell state:

- the top-left header button switches to the active footer app title
- the shell subnav switches to that app's tab set
- the footer opens the shared window frame
- the app can be minimized, maximized, restored, or closed

The shared implementation lives in:

- [platform.tsx](/c:/Users/Gymix/Desktop/growyourneed/apps/web/src/footer-apps/platform.tsx)
- [FooterAppsPanel.tsx](/c:/Users/Gymix/Desktop/growyourneed/apps/web/src/footer-apps/FooterAppsPanel.tsx)
- [FooterAppWindows.tsx](/c:/Users/Gymix/Desktop/growyourneed/apps/web/src/components/workspace-shell/FooterAppWindows.tsx)
- [ActionToolbar.tsx](/c:/Users/Gymix/Desktop/growyourneed/apps/web/src/components/workspace-shell/ActionToolbar.tsx)
- [footer-apps.ts](/c:/Users/Gymix/Desktop/growyourneed/shared/footer-apps.ts)

## App Tabs
Each app keeps a fixed primary tab set across roles.

### Media
- `Movies`
- `Series`
- `Anime`
- `Live TV`

### Studio
- `Canva`
- `Images`
- `Video`
- `Coder`
- `Office`

### Market
- `Home`
- `Categories`
- `Orders`
- `Deals`
- `Cart`

### Food
- `Restaurants`
- `Groceries`
- `Offers`
- `Orders`
- `Favorites`

### Booking
- `Stays`
- `Flights`
- `Cars`
- `Trips`
- `Saved`

### Wallet
- `Overview`
- `Cards`
- `Bills`
- `Subscriptions`
- `History`

### Religion
- `Prayer`
- `Quran`
- `Duas`
- `Lectures`
- `Qibla`

### Sport
- `Live`
- `Scores`
- `Teams`
- `Highlights`
- `Fitness`

## Role Routing
The platform is route-backed for every supported role.

### Frontend route prefixes
- `Individual`: `/i/apps/:appId/:tabId`
- `Provider`: `/pv/apps/:appId/:tabId`
- `Teacher`: `/t/apps/:appId/:tabId`
- `Student`: `/s/apps/:appId/:tabId`
- `Parent`: `/p/apps/:appId/:tabId`
- `Admin`: `/admin/apps/:appId/:tabId`

### Runtime mapping
Role runtime resolution is centralized in [platform.tsx](/c:/Users/Gymix/Desktop/growyourneed/apps/web/src/footer-apps/platform.tsx). That file is the source of truth for:

- workspace role
- API role
- route prefix
- settings route

Do not hardcode footer route prefixes inside page modules when the shared runtime already provides them.

## Frontend Architecture
Footer app rendering is shared, even though most app config files still live under [apps/web/src/pages/individual/footer-apps](/c:/Users/Gymix/Desktop/growyourneed/apps/web/src/pages/individual/footer-apps).

### Shared pieces
- [platform.tsx](/c:/Users/Gymix/Desktop/growyourneed/apps/web/src/footer-apps/platform.tsx)
  Resolves role runtime, builds app config maps, builds dock items, and resolves active app/tab state.
- [FooterAppsPanel.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/footer-apps/FooterAppsPanel.tsx)
  Renders the active app component from the shared config registry.
- [types.ts](/c:/Users/Gymix/Desktop/growyourneed/src/pages/individual/footer-apps/types.ts)
  Defines `FooterAppConfig`, `FooterAppTab`, runtime metadata, and shared view props.
- [components.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/pages/individual/footer-apps/components.tsx)
  Shared app UI primitives such as provider banners, metrics, featured cards, visual sections, and status sections.
- [icons.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/footer-apps/icons.tsx)
  Custom illustrated footer app icons used for dock, header button, and window identity.

### Per-app modules
Each app has its own config and view module:

- [media.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/pages/individual/footer-apps/media.tsx)
- [studio.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/pages/individual/footer-apps/studio.tsx)
- [market.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/pages/individual/footer-apps/market.tsx)
- [food.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/pages/individual/footer-apps/food.tsx)
- [booking.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/pages/individual/footer-apps/booking.tsx)
- [wallet.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/pages/individual/footer-apps/wallet.tsx)
- [religion.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/pages/individual/footer-apps/religion.tsx)
- [sport.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/pages/individual/footer-apps/sport.tsx)

### Shell integration
Footer apps are mounted from the role shells, not from the app modules themselves. The main integrations are:

- [IndividualApp.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/pages/individual/IndividualApp.tsx)
- [ProviderApp.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/pages/provider/ProviderApp.tsx)
- [TeacherApp.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/pages/teacher/TeacherApp.tsx)
- [StudentApp.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/pages/student/StudentApp.tsx)
- [App.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/App.tsx)

Those shells are responsible for:

- creating the footer platform for the current role
- driving header/subnav replacement while a footer app is active
- wiring the footer dock manager
- routing tab clicks back into the shared config

## Window Behavior
The window frame is shared in [FooterAppWindows.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/components/workspace-shell/FooterAppWindows.tsx).

Supported window controls:

- `Settings`
- `Maximize`
- `Minimize`
- `Close`

Behavior rules:

- `Minimize` hides the active window and keeps the app available in the minimized chip area.
- `Close` removes the app from the open set and returns to the role's base route when needed.
- `Maximize` expands the footer app window to fill the workspace viewport.
- `Escape` exits maximized mode.

The open/minimized/maximized state is managed by `useFooterAppManager`.

## API Contract
Backend routes are shared through [create-router.ts](/c:/Users/Gymix/Desktop/growyourneed/backend/routes/footer-apps/create-router.ts).

### Supported API route groups
- `/api/individual/apps/:appId`
- `/api/provider/apps/:appId`
- `/api/teacher/apps/:appId`
- `/api/student/apps/:appId`
- `/api/admin/apps/:appId`

### Endpoints
- `GET /:appId`
  Returns the normalized app payload for the requested role and app.
- `PUT /:appId/preferences`
  Updates `last_tab_id` and/or `preferences_json`.
- `POST /:appId/saved-items`
  Upserts a saved item for the current role-scoped context.
- `DELETE /:appId/saved-items/:externalId`
  Removes a saved item by external id.

### Response shape
All routes use the normal project API shape:

```json
{
  "status": "success",
  "data": {}
}
```

## Shared Data Model
The normalized shared footer DTOs live in [shared/footer-apps.ts](/c:/Users/Gymix/Desktop/growyourneed/shared/footer-apps.ts).

Core shared types:

- `FooterAppId`
- `FooterAppWorkspaceRole`
- `FooterAppProviderStatus`
- `FooterAppMetric`
- `FooterSavedItem`
- `FooterAppPreference`
- `FooterVisualCard`
- `FooterChannelCard`
- `FooterStatusRow`

App payloads:

- `MediaAppData`
- `StudioAppData`
- `MarketAppData`
- `FoodAppData`
- `BookingAppData`
- `ReligionAppData`
- `SportAppData`
- `WalletAppData`

Role-specific differences belong in payload values, not in divergent route shapes.

## Persistence and Scoping
Saved items and preferences are persisted by [state.ts](/c:/Users/Gymix/Desktop/growyourneed/backend/services/footer-apps/state.ts).

### Individual
Individual footer state is stored by `individual_account_id` in:

- `individual_footer_app_preferences`
- `individual_footer_saved_items`

### Provider, Teacher, Student, Admin
Non-individual footer state is stored by `user_id` plus `workspace_role` in:

- `role_footer_app_preferences`
- `role_footer_saved_items`

School scoping:

- `Teacher`, `Student`, and `Admin` are school-scoped through `school_id`
- `Provider` remains detached from school tenancy
- `Individual` uses `individual_account_id` and keeps `school_id = NULL`

Saved state must never leak across:

- users
- roles
- schools
- individual accounts

## Provider Integration
External provider loading is handled in [external.ts](/c:/Users/Gymix/Desktop/growyourneed/backend/services/footer-apps/external.ts).

The service passes role context to external providers through headers:

- `X-Footer-App-Role`
- `X-Actor-Role`
- `X-User-Id`
- `X-School-Id` when present
- `X-Individual-Account-Id` when present

If an app provider is disabled or not configured:

- the app returns a truthful `unavailable` provider state
- the UI shows an honest unavailable message
- the app does not fabricate seeded product/media/travel/sport/religion content

### Wallet exception
`wallet` is hybrid:

- `individual` uses real internal billing + finance data, optionally enriched by an external wallet provider
- `provider` uses internal provider billing data, optionally enriched externally
- `teacher`, `student`, and `admin` use internal school billing data, optionally enriched externally

This logic lives in [backend/services/footer-apps/index.ts](/c:/Users/Gymix/Desktop/growyourneed/backend/services/footer-apps/index.ts).

## Environment Variables
Canonical footer provider configuration uses shared env names:

- `FOOTER_MEDIA_*`
- `FOOTER_STUDIO_*`
- `FOOTER_MARKET_*`
- `FOOTER_FOOD_*`
- `FOOTER_BOOKING_*`
- `FOOTER_WALLET_*`
- `FOOTER_RELIGION_*`
- `FOOTER_SPORT_*`

Each app supports:

- `ENABLED`
- `PROVIDER_URL`
- `PROVIDER_TOKEN`
- `PROVIDER_TIMEOUT_MS`

Examples:

- `FOOTER_MEDIA_ENABLED`
- `FOOTER_MEDIA_PROVIDER_URL`
- `FOOTER_MEDIA_PROVIDER_TOKEN`
- `FOOTER_MEDIA_PROVIDER_TIMEOUT_MS`

- `FOOTER_SPORT_ENABLED`
- `FOOTER_SPORT_PROVIDER_URL`
- `FOOTER_SPORT_PROVIDER_TOKEN`
- `FOOTER_SPORT_PROVIDER_TIMEOUT_MS`

Runtime parsing is centralized in [backend/config.ts](/c:/Users/Gymix/Desktop/growyourneed/backend/config.ts). Legacy `INDIVIDUAL_<APP>_*` aliases are still read where they already existed, but new deployments should use the shared `FOOTER_<APP>_*` names.

## Hooks
Shared frontend data hooks live in [useFooterApps.ts](/c:/Users/Gymix/Desktop/growyourneed/src/hooks/footer-apps/useFooterApps.ts).

Important shared hooks:

- `useFooterAppQuery`
- `useUpdateFooterAppPreference`
- `useUpdateAnyFooterAppPreference`
- `useSaveFooterAppItem`
- `useRemoveFooterAppItem`

Role wrappers include:

- [useProviderFooterApp.ts](/c:/Users/Gymix/Desktop/growyourneed/src/hooks/provider/useProviderFooterApp.ts)
- [useTeacherFooterApp.ts](/c:/Users/Gymix/Desktop/growyourneed/src/hooks/teacher/useTeacherFooterApp.ts)
- [useStudentFooterApp.ts](/c:/Users/Gymix/Desktop/growyourneed/src/hooks/student/useStudentFooterApp.ts)
- [useAdminFooterApp.ts](/c:/Users/Gymix/Desktop/growyourneed/src/hooks/admin-school/useAdminFooterApp.ts)
- individual footer work should continue to use the shared core or its existing individual wrappers as appropriate

## Implementation Rules
When extending or editing the footer app platform:

- do not duplicate the same footer app logic per role
- update the shared platform first, then role shells only where integration differs
- keep the app ids stable
- keep tab labels stable unless product requirements explicitly change them
- keep route-backed tab behavior
- keep unavailable states honest
- do not introduce fake provider data
- use the custom illustrated SVG app icons in [icons.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/footer-apps/icons.tsx) for app identity
- use `lucide-react` icons for tab icons and general shell controls unless the existing footer app system already defines a custom icon

## Extension Checklist
When adding a new footer app:

1. Add the app id and DTO to [shared/footer-apps.ts](/c:/Users/Gymix/Desktop/growyourneed/shared/footer-apps.ts).
2. Add provider config parsing in [backend/config.ts](/c:/Users/Gymix/Desktop/growyourneed/backend/config.ts) and `.env.example`.
3. Add the backend loader in [backend/services/footer-apps/index.ts](/c:/Users/Gymix/Desktop/growyourneed/backend/services/footer-apps/index.ts).
4. Reuse [create-router.ts](/c:/Users/Gymix/Desktop/growyourneed/backend/routes/footer-apps/create-router.ts) instead of creating a custom route shape.
5. Add the frontend app module under [src/pages/individual/footer-apps](/c:/Users/Gymix/Desktop/growyourneed/src/pages/individual/footer-apps).
6. Register it in [index.ts](/c:/Users/Gymix/Desktop/growyourneed/src/pages/individual/footer-apps/index.ts).
7. Ensure the shared role platform picks it up through [platform.tsx](/c:/Users/Gymix/Desktop/growyourneed/src/footer-apps/platform.tsx).
8. Add tests for route fallback, API responses, and saved state scoping.
