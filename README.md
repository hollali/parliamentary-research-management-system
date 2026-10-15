# Parliamentary Research Request Management System (PRRMS)

A full-stack application for managing research requests, assignments, reports, and workflows for the Parliamentary Service of Ghana's Research Department.

## Tech Stack

- **Frontend:** React 19, Vite 6, Tailwind CSS 4, TypeScript 5.8, React Router, Lucide React icons, Motion, TipTap rich text editor
- **Backend:** Express.js, Prisma 7 ORM, PostgreSQL, JWT authentication, Nodemailer
- **Tooling:** tsx, Vitest, concurrently

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL 14+

### Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file from the example:
   ```bash
   cp .env.example .env
   ```

3. Configure environment variables in `.env`:
   ```env
   DATABASE_URL="postgresql://postgres:postgres@localhost:5432/prrms?schema=public"
   JWT_SECRET="change-this-to-a-secure-random-string-in-production"
   FRONTEND_URL="http://localhost:3000"
   PORT=3001
   NODE_ENV=development
   MCP_API_TOKEN="a-long-random-shared-secret"
   ```

4. Run database migrations:
   ```bash
   npm run db:migrate
   ```

5. Seed the database with test data:
   ```bash
   npm run db:seed
   ```

6. Start the app (frontend + backend):
   ```bash
   npm run dev:all
   ```

   Or start them separately:
   ```bash
   npm run dev          # Frontend on http://localhost:3000
   npm run dev:server   # Backend on http://localhost:3001
   ```

### Available Scripts

| Script | Description |
|--------|-------------|
| `npm run prepare` | Auto-generate Prisma client on install |
| `npm run dev` | Start Vite dev server (port 3000) |
| `npm run dev:server` | Start Express backend with hot reload |
| `npm run dev:all` | Start both frontend and backend concurrently |
| `npm run build` | Build frontend for production |
| `npm run preview` | Preview production build |
| `npm run clean` | Remove dist folder |
| `npm run lint` | Type-check with TypeScript |
| `npm run db:migrate` | Run Prisma migrations |
| `npm run db:push` | Push schema changes without migration |
| `npm run db:seed` | Seed database with test data |
| `npm run db:reset` | Reset database and re-run migrations |
| `npm run db:studio` | Open Prisma Studio (database browser) |
| `npm run db:generate` | Regenerate Prisma client |
| `npm run server:start` | Start backend in production mode |
| `npm run test` | Run tests in watch mode |
| `npm run test:run` | Run tests once |
| `npm run test:ui` | Run Vitest UI |

### Production Deployment

1. Create a `.env` file with production values (see [Environment Variables](#environment-variables)). Set `NODE_ENV=production` and a strong, unique `JWT_SECRET`.
2. Point `VITE_API_URL` at the API base URL (e.g. `https://api.example.com/api`) **before** building — it is baked into the frontend bundle.
3. Build the frontend:
   ```bash
   npm run build
   ```
4. Apply migrations and seed the database:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
5. Start the server. In production it serves both the API and the built frontend (`dist/`) from the same port:
   ```bash
   npm run server:start
   ```
6. Configure `SMTP_*` variables to enable transactional email (assignments, revisions, overdue alerts). Without SMTP, emails are logged to the console.

> The health check at `/api/health` reports the server status and whether SMTP is configured.

## Test Credentials

All users use password: **`password123`**

| Role | Name | Email |
|------|------|-------|
| Admin | Kwame Asante | `admin@parliament.gh` |
| Admin | Ama Mensah | `research.director@parliament.gh` |
| Research Officer | Kofi Osei | `kofi.osei@parliament.gh` |
| Research Officer | Serwaa Appiah | `serwaa.appiah@parliament.gh` |
| Research Officer | Gyasi Mensah | `gyasi.mensah@parliament.gh` |
| MP | Hon. Emmanuel Boateng | `hon.boateng@parliament.gh` |
| MP | Hon. Abena Adjei | `hon.adjei@parliament.gh` |
| MP | Hon. John Kumah | `hon.kumah@parliament.gh` |

## Features

### Role-Based Access Control

The system has 3 roles with different permissions:

- **Admin** — Full access: assign research, manage requests, review reports, manage teams, view statistics, manage users, audit log
- **Research Officer** — Accept/decline assignments, submit drafts, manage revisions, view briefs
- **MP** — Submit research requests, track progress, view briefs, manage research

### Research Request Lifecycle

```
MP submits request → SUBMITTED
Admin assigns officer(s) → ASSIGNED
Officer starts work → IN_PROGRESS
Officer submits draft → DRAFT_SUBMITTED
Admin reviews → APPROVED or REVISION_REQUESTED
Officer revises → REVISED → re-review
Admin approves → APPROVED → DELIVERED → CLOSED
```

Requests past their deadline while still in an active state (SUBMITTED through REVISED) are surfaced as `OVERDUE` — a computed display status derived from the deadline, not a stored value.

### Core Features

- **Research Request Management** — Submit, track, filter, and search research requests with priority levels and deadlines
- **Assignment System** — Assign individual officers, multiple officers, or research teams to requests with custom deadlines and notes
- **Team Management** — Create and manage research teams with members, assign work to entire teams
- **Report Drafting** — Officers create and submit research reports with version history using a rich text editor (TipTap)
- **Auto-Save** — Draft content automatically saved to database every 3 seconds while editing
- **Rich Text Editor** — Full formatting toolbar: bold, italic, strikethrough, headings, bullet/numbered lists, blockquotes, horizontal rules, undo/redo
- **Inline Review Annotations** — Admins select specific text in a draft and annotate it with feedback; officers see exactly which text the comment references
- **Review Workflow** — Admin annotates reports with inline or section-level comments, requests revisions, approves final versions
- **Immediate Feedback Notifications** — Officers receive in-app notifications and email alerts immediately when an admin posts a review comment
- **Delivered Research Notifications** — MPs are notified when their research brief is delivered
- **Overdue Request Alerts** — Automatic notifications sent to officers and MPs when requests pass their deadline
- **Document Version Diff** — Side-by-side comparison of report versions with line-by-line diff highlighting
- **Committee Workbench** — View and manage requests per parliamentary committee with cross-committee sharing
- **Parliamentary Calendar** — Month-grid view of deadlines, overdue alerts, and upcoming milestones
- **Research Templates** — Predefined report structures (Legislative Brief, Policy Brief, Committee Report, etc.) with built-in templates seeded into the database; admins can copy, create, edit, and delete templates
- **Legislative Briefs** — Dedicated brief view with filtering, sorting, and pagination over research requests
- **Member Directory** — Searchable, filterable parliamentary directory table with contact details, request counts, and active/inactive status
- **Email Notifications** — Automated emails for assignments, draft submissions, review comments, and revision requests (requires SMTP config)
- **Activity Audit Log** — Filterable, paginated log of all system actions with user attribution
- **Workload Balancing** — Paginated dashboard showing officer capacity and utilization stats
- **Global Search** — Command palette (Ctrl+K) for searching requests, reports, and people
- **CSV/PDF Export** — Export data views as CSV or print to PDF
- **File Uploads** — Attach multiple files (PDF, DOCX, XLSX, ZIP up to 50MB) to requests with upload progress indicators and secure download links
- **Notification Preferences** — Per-user control over push notifications, email summaries, and trigger-specific settings (new assignments, status changes, draft mentions, deadline reminders)
- **User Profile Management** — Update name, title, constituency (for MPs), password
- **Admin User Impersonation** — Admins can temporarily act as another user for debugging

## Project Structure

```
├── server/                        # Express.js backend
│   ├── index.ts                   # Server entry point, CORS, route mounting
│   ├── middleware/
│   │   └── auth.ts                # JWT authentication, role-based access
│   ├── lib/
│   │   ├── prisma.ts              # Prisma client singleton
│   │   ├── email.ts               # Nodemailer transporter + 7 email templates
│   │   ├── env.ts                 # Environment variable validation
│   │   ├── notifications.ts       # Notification preference checks (shouldNotify, shouldEmail)
│   │   ├── requestUtils.ts        # Request number generation (REQ-YYYY-NNNN), ID/number lookup
│   │   ├── overdueCheck.ts        # Scheduled overdue request notification job
│   │   ├── logger.ts              # Structured logging (info/warn/error) with request context
│   │   ├── pagination.ts          # Page/limit query param parsing and clamping
│   │   ├── asyncHandler.ts        # Express async error wrapper
│   │   ├── jwt.ts                 # JWT secret and expiry configuration
│   │   └── rateLimit.ts           # In-memory IP-based rate limiter
│   └── routes/
│       ├── auth.ts                # Login, profile, password reset, notification prefs, impersonation
│       ├── requests.ts            # Research request CRUD, search, sharing, status updates with notifications
│       ├── assignments.ts         # Assign officers/teams, accept/decline, get my assignments
│       ├── reports.ts             # Report CRUD, auto-save, version history, version diff
│       ├── reviews.ts             # Review comments, revision requests, approval with notifications
│       ├── users.ts               # User management (admin only)
│       ├── teams.ts               # Research team CRUD and membership
│       ├── notifications.ts       # Notification listing and read management
│       ├── dashboard.ts           # Metrics, analytics, activity log, workload
│       ├── templates.ts           # Research template CRUD
│       ├── uploads.ts             # File upload and download
│       └── mcp.ts                 # MCP adapter: PRRMS data in Parliament_MCP's REST contract (/api/mcp)
├── prisma/
│   ├── schema.prisma              # Database schema (17 models, 7 enums)
│   ├── seed.ts                    # Test data seeder (16 committees, 8 users, 6 requests)
│   ├── seedTemplates.ts           # Built-in report template seeder
│   └── migrations/                # Database migration history
├── src/                           # React frontend
│   ├── App.tsx                    # Main routing, sidebar, global search
│   ├── main.tsx                   # App entry point
│   ├── types.ts                   # TypeScript interfaces
│   ├── context/
│   │   └── AppContext.tsx          # Global state, API calls, auth, auto-save
│   ├── lib/
│   │   ├── api.ts                 # 65 API functions with JWT auth
│   │   ├── format.ts              # Formatting helpers (honourable title)
│   │   ├── highlight.ts           # Inline annotation text highlighting helpers
│   │   ├── requestAccess.ts       # Role/submitter-based request filtering helpers
│   │   ├── toast.ts               # Toast notification system
│   │   └── validation.ts          # Form input validation helpers
│   └── components/
│       ├── LoginView.tsx                  # Login form with demo role buttons
│       ├── Sidebar.tsx                    # Role-filtered navigation sidebar
│       ├── Topbar.tsx                     # Header bar with unread notification badge
│       ├── AdminDashboardView.tsx         # Admin overview dashboard with metrics
│       ├── MemberDashboardView.tsx        # MP portal with timeline and feedback
│       ├── OfficerWorkflowView.tsx        # Officer task queue with accept/decline
│       ├── OfficerRevisionWorkspaceView.tsx  # Revision workspace with TipTap editor + auto-save
│       ├── AdminRevisionReviewView.tsx    # Admin review interface with inline text annotation
│       ├── ProjectsView.tsx               # Research pipeline with filters and quick actions
│       ├── AssignModal.tsx                # Multi-officer/team assignment modal
│       ├── NewRequestFormView.tsx         # Research request submission form
│       ├── CommitteeWorkbenchView.tsx     # Committee management with cross-committee sharing
│       ├── ParliamentaryCalendarView.tsx  # Calendar view with deadline highlighting
│       ├── ResearchTemplatesView.tsx      # Predefined report templates
│       ├── LegislativeBriefsView.tsx      # Legislative briefs with filtering, sorting, pagination
│       ├── DocumentVersionDiffView.tsx    # Side-by-side version diff viewer
│       ├── StatisticsView.tsx             # Charts and analytics (admin only)
│       ├── MembersView.tsx                # Parliamentary directory (admin only)
│       ├── ActivityLogView.tsx            # Audit log viewer
│       ├── NotificationsView.tsx          # Notification center with preference settings
│       ├── SettingsView.tsx               # User profile settings
│       ├── SupportView.tsx                # Help and support
│       ├── ArchiveView.tsx                # Archived requests
│       ├── GlobalSearch.tsx               # Ctrl+K search palette
│       ├── ExportButton.tsx               # CSV/PDF export
│       ├── Pagination.tsx                 # Reusable pagination control
│       ├── ErrorBoundary.tsx              # Error boundary component
│       └── LoadingSpinner.tsx             # Loading spinner
├── .env.example                   # Environment variable template
├── credentials.md                 # All test user credentials
├── vite.config.ts                 # Vite configuration
├── tsconfig.json                  # TypeScript configuration
└── package.json                   # Dependencies and scripts
```

## Database Schema

### Models

| Model | Description |
|-------|-------------|
| `Department` | Organizational departments |
| `User` | All system users with roles, notification preferences |
| `Committee` | 16 Parliament of Ghana standing/select/joint/ad-hoc committees |
| `ResearchRequest` | Research requests submitted by MPs with full lifecycle tracking |
| `Assignment` | Links officers/teams to requests with deadlines and accept/decline tracking |
| `ResearchTeam` | Research teams with members |
| `TeamMember` | Team membership join table |
| `ResearchReport` | Report drafts and final versions with content and approval state |
| `ReportVersion` | Immutable version history for reports |
| `ReviewComment` | Admin review comments with inline text highlighting and threaded replies |
| `Attachment` | File attachments on requests (PDF, DOCX, XLSX, ZIP) |
| `SharedResearch` | Cross-committee request sharing |
| `Notification` | In-app notifications with type, read status, and deep links |
| `ActivityLog` | System-wide audit trail with action type and metadata |
| `Setting` | Key-value application settings store |
| `PasswordResetToken` | Secure password reset tokens with expiry |
| `Template` | Reusable report structure templates with sections, category, and built-in flag |

### Enums

| Enum | Values |
|------|--------|
| `Role` | `ADMIN`, `RESEARCH_OFFICER`, `MP` |
| `RequestStatus` | `SUBMITTED`, `ASSIGNED`, `IN_PROGRESS`, `DRAFT_SUBMITTED`, `REVISION_REQUESTED`, `REVISED`, `APPROVED`, `DELIVERED`, `CLOSED` |
| `Priority` | `STANDARD`, `URGENT` |
| `CommitteeType` | `STANDING`, `SELECT`, `JOINT`, `AD_HOC` |
| `NotificationType` | `REQUEST_SUBMITTED`, `REQUEST_ASSIGNED`, `REPORT_UPLOADED`, `REVISION_REQUESTED`, `REPORT_APPROVED`, `REPORT_DELIVERED`, `GENERAL` |
| `FileType` | `PDF`, `DOCX`, `XLSX`, `ZIP` |
| `ActivityAction` | `CREATED`, `UPDATED`, `ASSIGNED`, `STATUS_CHANGED`, `FILE_UPLOADED`, `COMMENT_ADDED`, `APPROVED`, `REJECTED`, `DEACTIVATED`, `LOGIN`, `LOGOUT` |

## API Endpoints

### Authentication (`/api/auth`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/login` | Login with email/password | No |
| POST | `/forgot-password` | Request password reset | No |
| POST | `/reset-password` | Reset password with token | No |
| PUT | `/profile` | Update own profile | Yes |
| POST | `/change-password` | Change password | Yes |
| GET | `/notification-prefs` | Get notification preferences | Yes |
| PUT | `/notification-prefs` | Update notification preferences | Yes |
| POST | `/impersonate` | Impersonate another user | Yes (ADMIN) |
| POST | `/logout` | Logout and log activity | Yes |

### Research Requests (`/api/requests`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/` | List all requests | Yes |
| GET | `/:id` | Get single request | Yes |
| GET | `/:id/activity` | Get request activity timeline | Yes |
| POST | `/` | Create new request | Yes (ADMIN, MP) |
| PUT | `/:id` | Update request (sends DELIVERED notification to submitter) | Yes |
| POST | `/:id/cancel` | Cancel request | Yes |
| GET | `/meta/committees` | List committees | Yes |
| GET | `/meta/committees/stats` | Committee request stats | Yes |
| GET | `/committee/:committeeId` | Requests by committee | Yes |
| GET | `/search/global` | Global search | Yes |
| POST | `/:requestId/share` | Share with committee | Yes (ADMIN) |
| GET | `/:requestId/shared` | Get shared info | Yes |
| GET | `/shared/committee/:committeeId` | Shared with committee | Yes |

### Assignments (`/api/assignments`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/pending` | Pending assignments | Yes (ADMIN) |
| POST | `/` | Assign officer(s)/team | Yes (ADMIN) |
| GET | `/officers` | List available officers | Yes (ADMIN) |
| GET | `/mine` | Get my assignments | Yes (OFFICER) |
| POST | `/:assignmentId/accept` | Accept assignment | Yes (OFFICER) |
| POST | `/:assignmentId/decline` | Decline with reason | Yes (OFFICER) |

### Reports (`/api/reports`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/` | Create/upload report | Yes |
| PUT | `/:reportId` | Update report (auto-save) | Yes |
| GET | `/:reportId/versions` | Version history | Yes |
| GET | `/:reportId/versions/:v1/compare/:v2` | Compare versions | Yes |

### Reviews (`/api/reviews`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/request/:requestId` | Get review comments | Yes |
| POST | `/` | Add review comment (with optional inline annotation fields) | Yes (ADMIN) |
| PUT | `/:commentId/resolve` | Resolve comment | Yes |
| POST | `/request-revision` | Request revision (notifies officers via in-app + email) | Yes (ADMIN) |
| POST | `/approve` | Approve report (notifies submitter) | Yes (ADMIN) |

### Teams (`/api/teams`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/` | List all teams | Yes |
| GET | `/:teamId` | Get team details | Yes |
| POST | `/` | Create team | Yes (ADMIN) |
| PUT | `/:teamId` | Update team | Yes (ADMIN) |
| POST | `/:teamId/members` | Add members | Yes (ADMIN) |
| DELETE | `/:teamId/members/:userId` | Remove member | Yes (ADMIN) |
| DELETE | `/:teamId` | Deactivate team | Yes (ADMIN) |

### Users (`/api/users`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/` | List all users | Yes (ADMIN) |
| POST | `/` | Create user | Yes (ADMIN) |
| PUT | `/:id` | Update user | Yes (ADMIN) |
| POST | `/:id/reset-password` | Reset password | Yes (ADMIN) |
| POST | `/:id/deactivate` | Deactivate user | Yes (ADMIN) |

### Dashboard (`/api/dashboard`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/` | Dashboard metrics | Yes |
| GET | `/analytics` | Detailed analytics | Yes |
| GET | `/activity` | Activity audit log | Yes |
| GET | `/workload` | Officer workload stats | Yes (ADMIN) |

### Notifications (`/api/notifications`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/` | List notifications with unread count | Yes |
| PUT | `/:id/read` | Mark as read | Yes |
| PUT | `/read-all` | Mark all as read | Yes |

### File Uploads (`/api/uploads`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/request/:requestId` | List attachments | Yes |
| GET | `/:attachmentId/download` | Download file | Yes |
| POST | `/:requestId` | Upload file (multipart) | Yes |

### Templates (`/api/templates`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/` | List all templates | Yes |
| GET | `/:id` | Get template details | Yes |
| POST | `/` | Create template | Yes |
| DELETE | `/:id` | Delete template (built-ins protected) | Yes |

### MCP Adapter (`/api/mcp`)

Exposes PRRMS data in the REST contract that Parliament_MCP's `ExternalApiRepository` consumes, so every MCP tool (`search_documents`, `search_mps`, `search_research`, …) is served live from PRRMS. Auth is a shared service token (`MCP_API_TOKEN`), sent as `Authorization: Bearer <token>` — separate from the JWT auth used by the other routes. If `MCP_API_TOKEN` is unset, the adapter accepts unauthenticated requests (local development only).

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/` | Adapter info + capability list | Service token |
| GET | `/documents` | Search reports/attachments (`query`, `documentType`, `yearFrom/To`, `accessLevel`, `page`, `pageSize`) | Service token |
| GET | `/documents/:id` | Single document metadata | Service token |
| GET | `/documents/:id/content` | Document file URI | Service token |
| GET | `/members` | List/search users (`query`, `party`, `active`) | Service token |
| GET | `/members/:id` | Single member | Service token |
| GET | `/committees` | List active committees | Service token |
| GET | `/research` | Search requests (`query`, `status`, `requesterId`, `assignedOfficer`, `page`, `pageSize`) | Service token |
| GET | `/research/:id` | Single request (by id or `REQ-…` number) | Service token |
| POST | `/research` | Create request (`title`, `requesterId`, `topic`, `summary`) | Service token |
| PATCH | `/research/:id/assign` | Assign officer (`officer`: user id or name) | Service token |
| PATCH | `/research/:id/status` | Update status (`requested`, `in_progress`, `draft`, `approved`, `published`) | Service token |
| GET | `/itinerary` | Request deadlines as itinerary entries (`dateFrom`, `dateTo`) | Service token |

Domain mapping: members ← `User` (party = department name, else `Independent`); committees ← `Committee`; research ← `ResearchRequest` with status translated both ways (`SUBMITTED`→`requested`; `ASSIGNED`/`IN_PROGRESS`→`in_progress`; `DRAFT_SUBMITTED`/`REVISION_REQUESTED`/`REVISED`→`draft`; `APPROVED`→`approved`; `DELIVERED`/`MEMBER_CONFIRMED`/`CLOSED`→`published`); documents ← `ResearchReport` + `Attachment`; itinerary ← synthesised from request deadlines.

### Health Check

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/health` | Server health check | No |

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | Yes | — | PostgreSQL connection string |
| `JWT_SECRET` | Yes | — | JWT signing secret (must be a secure random string) |
| `JWT_EXPIRY` | No | `24h` | JWT token expiry (e.g. `1h`, `7d`) |
| `FRONTEND_URL` | No | `http://localhost:3000` | CORS allowed origin (comma-separated list supported) |
| `PORT` | No | `3001` | Backend server port |
| `NODE_ENV` | No | `development` | Environment mode (`production` serves the built frontend) |
| `VITE_API_URL` | No | `http://localhost:3001/api` | Frontend API base URL |
| `MCP_API_TOKEN` | No | — | Shared service token for `/api/mcp`; must match `EXTERNAL_API_KEY` in Parliament_MCP. Empty = no auth (dev only) |
| `OFFICER_CAPACITY` | No | `10` | Max active assignments per officer used for workload stats |
| `SMTP_HOST` | No | `localhost` | SMTP server host |
| `SMTP_PORT` | No | `587` | SMTP server port |
| `SMTP_SECURE` | No | `false` | Use TLS |
| `SMTP_USER` | No | — | SMTP username |
| `SMTP_PASS` | No | — | SMTP password |
| `SMTP_FROM` | No | `PRRMS <noreply@parliament.gov.gh>` | From address for emails |

> **Note:** Email notifications require `SMTP_HOST` to be configured. Without it, emails are logged to console but not sent.

## Notification System

The system generates notifications for the following events:

| Event | Recipient | Type | Trigger |
|-------|-----------|------|---------|
| Request submitted | — | — | MP creates a request |
| Officer assigned | Officer | `REQUEST_ASSIGNED` | Admin assigns an officer or team |
| Draft submitted | All admins | `REPORT_UPLOADED` | Officer submits a report draft |
| Revision requested | All assignees | `REVISION_REQUESTED` | Admin requests changes on a report |
| Report approved | MP (submitter) | `REPORT_APPROVED` | Admin approves the final report |
| Research delivered | MP (submitter) | `REPORT_DELIVERED` | Status changes to DELIVERED |
| Assignment accepted | Admin | `GENERAL` | Officer accepts an assignment |
| Assignment declined | Admin | `GENERAL` | Officer declines an assignment |
| Review comment | Assigned officer | `REPORT_UPLOADED` | Admin posts a comment on a draft |
| Request overdue | Officer + MP | `GENERAL` | Scheduled job detects overdue requests |

All notifications respect per-user notification preferences (push notifications, email summaries, per-trigger toggles).

## Parliamentary Committees

The system comes pre-seeded with 16 Parliament of Ghana committees:

1. Committee on Finance
2. Committee on Education
3. Committee on Health
4. Committee on Mines and Energy
5. Committee on Roads and Transport
6. Committee on Food and Agriculture
7. Committee on Defence and Interior
8. Committee on Foreign Affairs
9. Committee on Constitutional, Legal and Parliamentary Affairs
10. Committee on Trade, Industry and Tourism
11. Committee on Communication
12. Committee on Employment and Social Welfare
13. Committee on Local Government and Rural Development
14. Committee on Water Resources, Works and Housing
15. Committee on Science and Technology
16. Committee on Women and Children
