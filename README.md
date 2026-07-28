# JamQA - Enterprise Bug & Session Capture Platform

JamQA is an enterprise-grade, privacy-focused QA & Developer session reproduction platform built as a clean, production-ready alternative to Jam.dev. It empowers QA engineers to capture pixel-perfect bug reports in one click—bundling screen recordings, annotated screenshots, console logs, network traffic (Fetch/XHR), system environment metadata, and DOM snapshots into a unified, developer-oriented dashboard inspector.

---

## Key Features

### 1. Chrome Extension (Manifest V3)
- **One-Click Recording**: Screen & tab video recording using `chrome.tabCapture` saved as WebM.
- **Annotated Screenshot**: Canvas-based editor with Rectangle, Arrow, Text, and Region Blur tools.
- **Console Interceptor**: Auto-captures `console.log`, `warn`, `error`, uncaught exceptions, and unhandled promise rejections with stack traces.
- **Network Interceptor**: Auto-hooks `fetch` and `XMLHttpRequest` capturing HTTP methods, URLs, status codes, duration, headers, and payloads.
- **DOM & Environment Collector**: Captures sanitized HTML DOM snapshot, page title, selected element selector, browser/OS version, viewport, screen resolution, timezone, and timestamps.

### 2. Developer Dashboard
- **Dark Mode Glassmorphism UI**: High-density interface tailored for engineers.
- **TanStack Table Inspector**: Search, filter by status (`OPEN`, `IN_PROGRESS`, `RESOLVED`), priority (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`), and assignee.
- **Synchronized Video Player**: Review screen video alongside timestamped console and network logs.
- **Network Inspector**: Full request/response header and payload inspector.
- **Console Inspector**: Level badges, formatted JSON, and expandable stack traces.
- **Export Capabilities**: Single-click JSON report download and complete ZIP archive export.

### 3. Enterprise Backend & Security
- **NestJS REST API**: Modular structure with Swagger documentation at `/api/docs`.
- **PostgreSQL & Prisma ORM**: Fully normalized relational database schema.
- **MinIO / S3 Storage Integration**: Direct upload and presigned URL support for multi-megabyte screen recordings and screenshots.
- **Sanitization Layer**: Automatically redacts sensitive header keys (`Authorization`, `Cookie`, `Set-Cookie`) and credentials (`password`, `token`, `secret`) before database persistence.
- **Future AI Architecture**: Designed with an explicit `IAISummaryProvider` interface to integrate Gemini/LLM automated root cause analysis without breaking changes.

---

## Monorepo Architecture

```
jamdev-clone/
├── apps/
│   ├── backend/         # NestJS REST API (PostgreSQL, Prisma, MinIO S3, JWT)
│   ├── extension/       # Manifest V3 Chrome Extension (React 19, CRXJS, Vite, Tailwind, Zustand)
│   └── dashboard/       # QA & Developer Inspector Dashboard (React 19, Vite, TanStack Table, Tailwind)
├── packages/
│   └── shared/          # Shared DTOs, Enums, Interfaces, and Types
├── docker-compose.yml   # Infrastructure orchestration (Postgres, MinIO, Backend, Dashboard)
└── .github/workflows/   # CI/CD pipeline (Lint, build, extension zip packaging)
```

---

## Database ERD

```
+----------------+       +------------------+       +--------------------+
|     Users      |       |      Teams       |       |     Workspaces     |
+----------------+       +------------------+       +--------------------+
| id (PK)        |<----->| id (PK)          |<----->| id (PK)            |
| email          |       | name             |       | teamId (FK)        |
| passwordHash   |       | slug             |       | name, slug         |
| fullName, role |       +------------------+       +---------+----------+
+-------+--------+                                            |
        |                                                     v
        |                +------------------+       +--------------------+
        +--------------->|     Reports      |<------| Videos / Screenshots|
                         +------------------+       +--------------------+
                         | id (PK)          |       | s3Key, url, size   |
                         | workspaceId (FK) |       +--------------------+
                         | authorId (FK)    |
                         | title, priority  |       +--------------------+
                         | status           |------>| Console & Net Logs |
                         +------------------+       +--------------------+
```

---

## API Endpoints (Swagger at `http://localhost:3000/api/docs`)

### Auth API
- `POST /api/v1/auth/register` - Create user account and default workspace
- `POST /api/v1/auth/login` - Authenticate & obtain JWT token
- `GET  /api/v1/auth/me` - Get current user profile

### Reports API
- `POST /api/v1/reports` - Bundle and publish bug report
- `GET  /api/v1/reports` - Search and filter reports with pagination
- `GET  /api/v1/reports/:id` - Fetch detailed report (video, screenshots, logs, environment, DOM)
- `PATCH /api/v1/reports/:id` - Update status, priority, or assignee
- `POST /api/v1/reports/presigned-url` - Generate S3 presigned upload URL

---

## Quickstart Guide

### Prerequisites
- Node.js v20+
- pnpm v8+
- Docker & Docker Compose

### 1. Spin up Local Infrastructure & App Stack
```bash
# Clone and install dependencies
pnpm install

# Build shared package & generate Prisma client
pnpm --filter @jamdev/shared build
pnpm --filter @jamdev/backend prisma:generate

# Launch Postgres, MinIO, Backend API, and Dashboard via Docker Compose
docker-compose up -d
```

### 2. Load Chrome Extension in Browser
1. Build extension bundle:
   ```bash
   pnpm --filter @jamdev/extension build
   ```
2. Open Chrome browser and navigate to `chrome://extensions`.
3. Enable **Developer mode** toggle in top-right corner.
4. Click **Load unpacked** and select directory `apps/extension/dist`.
5. Pin the JamQA extension icon in toolbar!

### 3. Access Applications
- **Developer Dashboard**: [http://localhost:5174](http://localhost:5174)
- **Backend Swagger API**: [http://localhost:3000/api/docs](http://localhost:3000/api/docs)
- **MinIO Console**: [http://localhost:9001](http://localhost:9001) (User/Pass: `minioadmin` / `minioadmin`)

---

## Code Quality & Standards
- **Strict TypeScript**: Full end-to-end type safety across shared workspace packages.
- **Clean Architecture**: Decoupled NestJS modules, Zustand store isolation, and modular interceptors.
- **Log Sanitization**: Security interceptors scrub auth headers, tokens, and cookies before DB write.
- **CI/CD Pipeline**: Automated GitHub Actions testing, extension zip artifact generation, and container validation.
