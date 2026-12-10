# Quire

Quire is a workspace operations and project management platform. It brings a team's documents, calendar, automations, and access control into one place, alongside views of the Google Workspace apps the team already uses.

> Quire was previously called NexusPM. A few older strings in `src/` and `docs/` may still use that name.

## Features

- **Executive dashboard** with workspace activity charts and summary analytics.
- **Workspaces and documents** organized as a hierarchical document tree, with a workspace network graph and workspace bridges for linking related workspaces.
- **Calendar and sync** with bi-directional calendar integration.
- **Automations** for recurring workflows, including RRULE-based schedules.
- **Access control (RBAC)** with granular roles and permissions.
- **Team hierarchy** shown as an org tree.
- **Google Workspace views** for Gmail, Docs, Sheets, Slides, Drive, Calendar, Chat, Meet, Keep, Tasks, Forms, Classroom, and Contacts.
- **Global offices map** built on Google Maps.
- **AI Co-Pilot** powered by Google Gemini.
- **Command palette** for keyboard-driven navigation.
- **SRO activity log** for compliance auditing (10 CFR 50), with override trends, a correlation timeline, scatter plots, and a system alert annunciator.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS 4, Motion, Lucide icons |
| Charts | Recharts, D3 |
| Server | Express (`server.ts`), which serves the API and the Vite app |
| Live data and auth | Firebase (Firestore and Firebase Auth) |
| Relational data | PostgreSQL through Drizzle ORM (`src/db/`) |
| AI | Google Gemini (`@google/genai`) |
| Language | TypeScript |

## Project structure

```
server.ts               Express server: /api routes, plus Vite in dev or dist/ in production
src/
  App.tsx               App shell and view routing
  components/           Views and modals (dashboard, calendar, RBAC, Google views, SRO tools)
  services/             Google Workspace and Firebase client services
  db/                   Drizzle schema, Postgres connection, repository functions
  middleware/           Express middleware (Firebase ID token auth)
  lib/                  Shared utilities and the Firebase Admin setup
docs/                   Accessibility, microcopy, visual hierarchy, and usability testing specs
firestore.rules         Firestore security rules
firebase-applet-config.json   Firebase web app config
```

## Getting started

### Prerequisites

- Node.js 22.18 or later, with npm (the `start` script runs `server.ts` directly with Node)
- A PostgreSQL database, if you want the `/api` routes to work
- A Firebase project with Firestore and Authentication enabled

### Install

Install from the committed lockfile:

```bash
npm ci
```

Use `npm install` instead when you are adding or upgrading a dependency, and commit the updated `package-lock.json`. No `--legacy-peer-deps` flag is needed.

If you prefer [Bun](https://bun.sh), `bun install --frozen-lockfile` also works from the committed `bun.lock`. Bun may report that it blocked some postinstall scripts. The app runs without them.

### Configure environment variables

Copy the example file and fill in your own values:

```bash
cp .env.example .env
```

Never commit `.env`.

| Variable | Used by | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | AI Co-Pilot | Google Gemini API key |
| `APP_URL` | Hosting | Public URL where Quire is hosted, for links and OAuth callbacks (not read by the code yet) |
| `VITE_GOOGLE_MAPS_API_KEY` | Global offices map | Google Maps JavaScript API key |
| `SQL_HOST` | Server, Drizzle | Postgres host |
| `SQL_DB_NAME` | Server, Drizzle | Postgres database name |
| `SQL_USER` | Server | Postgres user for the app's queries |
| `SQL_PASSWORD` | Server | Password for `SQL_USER` |
| `SQL_ADMIN_USER` | Drizzle Kit | Postgres user for schema migrations |
| `SQL_ADMIN_PASSWORD` | Drizzle Kit | Password for `SQL_ADMIN_USER` |
| `PORT` | Server | Port to listen on (default `3000`) |
| `NODE_ENV` | Server | Set to `production` to serve the built app from `dist/` |
| `DISABLE_HMR` | Vite | Set to `true` to turn off hot reload and file watching |

The Firebase web config (project ID, auth domain, Firestore database ID) lives in `firebase-applet-config.json`. Point it at your own Firebase project if you are not using the shared one.

### Run in development

```bash
npm run dev
```

This starts the Express server with Vite middleware and hot reload at <http://localhost:3000>.

### Build and run in production

```bash
npm run build
NODE_ENV=production npm start
```

`build` compiles the frontend into `dist/`, and `start` serves it with the Express server.

### Database schema

The Drizzle schema is in `src/db/schema.ts` (tables: `users`, `workspaces`, `documents`, `calendar_events`, `workflows`). To push it to your database with Drizzle Kit, using the admin credentials above:

```bash
npx drizzle-kit push --config src/db/drizzle.config.ts
```

### Type check

```bash
npm run lint
```

This runs `tsc --noEmit`.

### Tests

```bash
npm test            # run once
npm run test:watch  # re-run on change
```

Tests use [Vitest](https://vitest.dev) with Testing Library and live next to the code they cover (`*.test.ts` / `*.test.tsx`). They run in jsdom by default; server-side tests opt into Node with a `// @vitest-environment node` comment. Current coverage:

- `src/lib/viewRoute.test.ts`: hash-URL view routing, history entries and tab titles
- `src/middleware/api.test.ts`: `/api` token check, request-body validation and JSON error responses (Firebase Admin is mocked)
- `src/components/ui/Dialog.test.tsx`: the shared dialog's focus trap, Escape, focus return, backdrop clicks and stacking

### Continuous integration

`.github/workflows/ci.yml` runs the type check, the tests and the production build on every pull request and on pushes to `main`.

## Scripts

| Script | What it does |
| --- | --- |
| `dev` | Starts the server with Vite middleware (`tsx server.ts`) |
| `build` | Builds the frontend into `dist/` |
| `start` | Starts the server with Node (`node server.ts`) |
| `preview` | Previews the built frontend with Vite only, without the API |
| `lint` | Type checks with `tsc --noEmit` |
| `test` | Runs the test suite once (`vitest run`) |
| `test:watch` | Runs the tests in watch mode |
| `clean` | Removes `dist/` |

## Documentation

Design and UX specs live in [`docs/`](docs):

- [Accessibility audit checklist](docs/ACCESSIBILITY_AUDIT_CHECKLIST.md)
- [AI error handling UX spec](docs/AI_ERROR_HANDLING_UX_SPEC.md)
- [UI microcopy guide](docs/UI_MICROCOPY_GUIDE.md)
- [Usability testing protocol](docs/USABILITY_TESTING_PROTOCOL.md)
- [Visual hierarchy spec](docs/VISUAL_HIERARCHY_SPEC.md)
