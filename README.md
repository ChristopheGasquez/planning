# Planning

![Angular](https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![Railway](https://img.shields.io/badge/deploy-Railway-0B0D0E?logo=railway&logoColor=white)

Weekly template schedules (no calendar dates), part of the linked-me platform.
Sign-in is handled by [linked-me-admin](https://linked-me-admin.gasquez.fr); the app shares its session through the linked-me API cookies.

## Getting started

### Prerequisites

- Node.js 24+ (CI and Docker use Node 24)
- linked-me API 4.0.0+ on `http://localhost:3000` and linked-me-admin on `http://localhost:4200`,
  with `http://localhost:4300` declared in the API `APP_ORIGINS` and the admin `RETURN_URL_ORIGINS`

> **macOS < 14**: if the build hangs, set `NG_BUILD_SASS_EMBEDDED=false`.

### Installation

```bash
npm install
```

### Configuration

The app loads `public/config.json` at startup (`provideAppInitializer`). The file is git-ignored: create it after cloning.

```json
{
  "apiUrl": "http://localhost:3000",
  "adminUrl": "http://localhost:4200"
}
```

| Key        | Description                                           |
| ---------- | ----------------------------------------------------- |
| `apiUrl`   | Base URL of the linked-me API                         |
| `adminUrl` | Base URL of linked-me-admin (sign-in redirect target) |

### Run

```bash
npm start   # http://localhost:4300
```

## Scripts

| Script                  | Description                                |
| ----------------------- | ------------------------------------------ |
| `npm start`             | Start dev server on port 4300              |
| `npm run build`         | Production build                           |
| `npm run watch`         | Build in watch mode (development)          |
| `npm test`              | Run unit tests (Vitest, watch mode in TTY) |
| `npm run test:coverage` | Run unit tests once with coverage          |
| `npm run lint`          | Run ESLint                                 |
| `npm run format`        | Format with Prettier                       |
| `npm run format:check`  | Check formatting                           |
| `npm run e2e`           | Run end-to-end tests (Playwright)          |
| `npm run e2e:ui`        | Run end-to-end tests in Playwright UI mode |

Coverage thresholds (`angular.json`): statements 95 %, branches 90 %, functions 95 %, lines 95 %.
Browser APIs missing in jsdom are stubbed in `src/test-setup.ts`.

End-to-end tests (`e2e/*.e2e.ts`) run the production build (`npm run build` first), served on port 4310.
The API is an in-memory fake (`e2e/fake-api.ts`): no back end, no sign-in.
Each test is named after its step in the user journeys (`P1.2`, `A1`…).
Projects: `desktop` (Chromium), `mobile` (iPhone) and `tablet` (iPad), WebKit in CI; tests tagged `@mobile` / `@tablet` run on their project only.
Locally they all run in the installed Google Chrome (phone and tablet emulated): Playwright has no browser for macOS 13.

## Architecture

Angular 22, standalone components, zoneless, signals. UI built on the Angular CDK only (no Material).

```
src/app/
  core/        guards, interceptor, models (API shapes), services, resolvers, utils
    planning/  business rules as pure functions (days, times, overlaps, drag and drop, save impacts)
  features/    pages and dialogs: welcome, access-denied, plannings (list, grid, forms, detail)
  layouts/     public (signed out) and private (header, account menu) shells
  shared/      reusable components (icons, swatch, dialogs, toasts) and pipes
src/styles/    design tokens, themes, global component classes
public/i18n/   translations (fr, en)
```

### Conventions

- **The URL drives the app.** Pages are routes; forms and the event detail are child routes that open a CDK dialog over their page (`RoutedDialog`) and go back to it on close. Grid filters live in the matrix params (`/plannings/:id;categories=c1,none`). An event with several days (a series) draws a block in each of them; a block links to its detail with its day (`events/:eventId?day=3`), which "this day only" actions need.
- **Data.** Lists load with `rxResource`, a planning with a route resolver; mutations are Observables, followed by a reload. Business rules stay in `core/planning/`, out of the components.
- **Session.** Cookies set by the API (`withCredentials` on API requests only); the interceptor refreshes an expired access token once for concurrent requests. `authGuard` / `guestGuard` / `accessGuard` (`realm:planning`).
- **Errors.** API errors `{ code, params }` are translated as `api.<code>`; `validation.failed` fields are set on the form controls, other errors show as toasts.
- **Themes.** CSS variables prefixed `--pla-`, one SCSS mixin per theme applied with `data-theme` on `<html>` (none: follows `prefers-color-scheme`). Derived colors and shadows are computed in `_theme.scss`. A category stores a tint slot (1–10), never a color.
- **i18n.** Transloco, browser language with French fallback, no selector yet. All texts in `public/i18n/*.json`.
- **Code.** Private members as `readonly #name` (mutable state: `#name`); comments in English, only to explain why.

## Deployment

Railway, Docker multi-stage build (`node:24-alpine` → `nginx:alpine`).
At startup, `docker-entrypoint.sh` sets the nginx port from `$PORT`, injects `API_URL` into the CSP `connect-src` and writes `config.json`:

| Variable    | Example                              |
| ----------- | ------------------------------------ |
| `API_URL`   | `https://linked-me-api.gasquez.fr`   |
| `ADMIN_URL` | `https://linked-me-admin.gasquez.fr` |

The CSP is enforced (`Content-Security-Policy`); every response is sent with `X-Content-Type-Options: nosniff`.
CI builds and smoke-tests the Docker image on pull requests to `master` only (release).

## Git flow

`feature/*` / `fix/*` → `develop` (squash merge, CI required) → `master` (merge commit, release tag `vX.Y.Z`).
