# ServicePilot

**Intelligent Support. Effortless Resolution.**

ServicePilot is a MERN-stack IT service management application for handling internal support requests. It provides employee, technician, and administrator dashboards backed by MongoDB, with approval-gated accounts, priority-based assignment, configurable SLA targets, resolution reports, feedback, and operational auditing.

## Problem Statement

IT teams need a centralized system that provides consistent ticket intake, prioritization, technician workload management, SLA visibility and measurable resolution performance.

## Proposed Solution

ServicePilot provides role-specific employee, technician and administrator workflows backed by MongoDB. It calculates priority from impact and urgency, assigns tickets to the least-loaded matching technician, generates SLA deadlines, preserves ticket activity history and reports real dashboard analytics.

## Features

- JWT authentication with administrator approval for all new employee and technician accounts
- Invitation-only technician registration with single-use, expiring administrator-issued codes
- Employee ticket creation, tracking, comments and feedback
- Technician assignment queues, required resolution reports and overdue tickets
- Administrator account approval, ticket lifecycle controls, SLA settings, audit logs and analytics
- Rule-based priority matrix and concurrent-safe ticket IDs
- SLA deadlines and historical SLA compliance
- Searchable knowledge base with category and keyword support
- Responsive React/Tailwind interface

### Role-Based Dashboards

- **Employee dashboard:** personalized overview of owned tickets, open/in-progress/resolved/overdue counts, recent tickets and activity, upcoming SLA deadlines, recommended articles, and quick actions.
- **Technician dashboard:** assigned workload, pending/in-progress/critical/overdue/resolved counts, employee rating, and recent assigned tickets.
- **Administrator dashboard:** account and approval counts, organization-wide ticket status, overdue and critical work, SLA compliance, resolution time, workload, feedback, and links to management tools.

### Account Approval

Public registration creates Employee accounts in `Pending` state. Technician registration additionally requires a single-use invitation bound to an email and specialization. Both roles remain inactive until an administrator approves them. Administrators may approve, reject, or deactivate accounts. Protected API routes load the account role and status from MongoDB; client role selection is never authorization.

### Ticket Lifecycle

1. An employee creates a ticket with title, category, description, business impact, and urgency.
2. The backend calculates priority and an SLA deadline, then assigns an approved matching technician with the lowest unresolved workload when available.
3. Employees and assigned technicians exchange comments and review activity history.
4. Technicians update status and must submit a structured resolution report before resolving a ticket.
5. Employees close a resolved ticket, submit feedback, or reopen it with a reason if the issue persists. Employees may revoke tickets before work starts; administrators can revoke eligible nonterminal tickets.
6. Administrators can edit, reprioritize, archive, and restore tickets. Lifecycle actions are recorded in ticket history and administrator audit logs.

### Priority, Assignment, SLA, and Feedback

Priority is derived by the backend from impact and urgency. Technician assignment considers specialization and unresolved workload, with deterministic tie-breaking. Administrators configure response targets by priority; default targets are Critical 1 hour, High 4 hours, Medium 24 hours, and Low 48 hours.

Resolution reports capture the identified problem, root cause, troubleshooting steps, solution, and prevention recommendations. Employees can rate overall satisfaction, response time, technical knowledge, communication, and solution quality, and indicate whether the issue was resolved.

## Technology Stack

- React, Vite, React Router, Axios, Tailwind CSS, Recharts, Lucide React
- Node.js, Express.js
- MongoDB and Mongoose
- JWT and bcryptjs
- Vitest and Supertest

## System Architecture

```text
ServicePilot/
  frontend/
    src/components/
    src/pages/
    src/layouts/
    src/context/
    src/services/
  backend/
    config/
    controllers/
    middleware/
    models/
    routes/
    services/
    scripts/
    tests/
  docs/
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for component responsibilities, security boundaries, and data flow.

## Folder Structure

```text
ServicePilot/
├── backend/
│   ├── config/          # MongoDB connection
│   ├── controllers/     # HTTP handlers
│   ├── middleware/      # Authentication and role authorization
│   ├── models/          # Mongoose schemas
│   ├── routes/          # REST API routes
│   ├── scripts/         # Admin initialization and optional seeders
│   ├── services/        # Assignment, SLA, audit, and domain logic
│   ├── tests/           # Vitest and Supertest suites
│   ├── utils/           # Shared backend utilities
│   ├── validators/      # Request validation
│   ├── app.js
│   ├── server.js
│   └── package.json
├── docs/
│   ├── screenshots/
│   │   ├── application/
│   │   └── code0/
│   ├── ARCHITECTURE.md
│   ├── CODEZERO_USAGE.md
│   └── TESTING.md
└── frontend/
    ├── public/
    ├── src/
    │   ├── components/
    │   ├── context/
    │   ├── layouts/
    │   ├── pages/
    │   └── services/
    ├── package.json
    └── vite.config.js
```

## Database Design

Main collections:

- `users`: name, email, password hash, role, approval status, department, specializations and active status
- `tickets`: ticket ID, issue details, priority/status, users, SLA, comments, resolution reports, revocation/archive state, feedback and activity
- `knowledgearticles`: title, content, category, keywords, author and per-user helpfulness feedback
- `notifications`: recipient, ticket event, message, deduplication key and read timestamp
- `technicianinvitations`: email-bound invitation hash, specialization, expiry and usage state
- `auditlogs`: administrator-visible account, ticket and SLA-policy actions
- `slapolicies`: configurable response targets by priority
- `counters`: atomic ticket sequence used to generate `SP-####` IDs

Password hashes are excluded from API responses. Employee and invited-technician registrations remain pending and cannot sign in until an administrator approves them. Technician invitations are stored as hashes and can only be used once.

## Roles

- **Employee:** own tickets, comments, pre-work revocation and resolution feedback
- **Technician:** assigned tickets, status changes, required resolution reports and feedback metrics
- **Admin:** account approvals, all tickets, assignment, archive/restore, SLA settings, audit logs and analytics

## API Overview

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register` (employee), `POST /api/auth/register/technician` (invitation required), `POST /api/auth/login`, `GET /api/auth/me`, `PATCH /api/auth/me`, `PATCH /api/auth/password` |
| Tickets | `POST /api/tickets`, `GET /api/tickets` (search, filters, sorting, pagination), `GET /api/tickets/:id`, status/priority/edit/assignment endpoints, revoke, archive/restore, ticket history, comments and feedback |
| Users | `GET /api/users`, admin account creation and approval/status endpoints, email-bound technician invitations |
| Dashboard | `GET /api/dashboard/employee`, `GET /api/dashboard/technician`, `GET /api/dashboard/stats` (admin analytics) |
| Administration | `GET /api/audit-logs`, `GET/PUT /api/settings/sla` |
| Notifications | `GET /api/notifications`, `PATCH /api/notifications/read-all`, `PATCH /api/notifications/:id/read` |
| Knowledge | `GET /api/knowledge`, `GET /api/knowledge/:id`, `POST /api/knowledge/:id/feedback`, `POST /api/knowledge`, `PATCH /api/knowledge/:id`, `DELETE /api/knowledge/:id` |
| Health | `GET /api/health` |

### API Documentation

All API routes are prefixed with `/api`. Protected routes require a bearer token from sign-in.

| Area | Main operations |
|---|---|
| Authentication | `POST /auth/register`, `POST /auth/register/technician`, `POST /auth/login`, `GET/PATCH /auth/me`, `PATCH /auth/password` |
| Users | `GET/POST /users`, `POST /users/technician-invitations`, `PATCH /users/:id/status`, `PATCH /users/:id` (administrator only) |
| Tickets | `POST/GET /tickets`, `GET /tickets/:id`, `PATCH /tickets/:id/status`, `/priority`, `/assign`, `PATCH /tickets/:id`, `POST /tickets/:id/revoke`, `PATCH /tickets/:id/archive` and `/restore`, `GET /tickets/history` and `/:id/history`, comments and feedback |
| Dashboards | `GET /dashboard/employee`, `/dashboard/technician`, `/dashboard/stats` (role restricted) |
| Administration | `GET /audit-logs`, `GET/PUT /settings/sla` |
| Notifications | `GET /notifications`, `PATCH /notifications/read-all`, `PATCH /notifications/:id/read` |
| Knowledge base | `GET /knowledge`, `GET /knowledge/:id`, `POST /knowledge`, `PATCH/DELETE /knowledge/:id`, `POST /knowledge/:id/feedback` |

Ticket list endpoints support search, status/priority/category filters, sorting, and pagination. See the backend route files for request fields and role restrictions.

## Installation

### Prerequisites

- Node.js 20.19+ or 22.12+ and npm (required by the installed Vite/Mongoose versions)
- MongoDB Atlas or a local MongoDB instance
- Git for cloning the source

```powershell
git clone https://github.com/tirumalasaivarshitha-dot/ServicePilot.git
Set-Location ServicePilot
Set-Location backend
npm ci
Copy-Item .env.example .env
Set-Location ..\frontend
npm ci
Copy-Item .env.example .env
```

### Environment Setup

Edit the local `backend/.env` created from the safe template. Configure:

| Variable | Purpose |
|---|---|
| `NODE_ENV` | Use `development` for local work |
| `PORT` | Backend HTTP port (default `5000`) |
| `MONGODB_URI` | Local or Atlas connection string |
| `JWT_SECRET` | Long, unique random signing secret |
| `JWT_EXPIRES_IN` | Session lifetime |
| `CORS_ORIGIN` | Frontend origin allowed by the backend |
| `INITIAL_ADMIN_EMAIL` | Email for the first administrator |
| `INITIAL_ADMIN_PASSWORD` | Unique initial admin password (minimum 8 characters) |

The [backend/.env.example](backend/.env.example) and [frontend/.env.example](frontend/.env.example) files contain placeholders/local defaults, not deployment secrets. Copy each example to `.env`, then set the backend MongoDB URI, a unique JWT secret, and initial administrator email/password locally. The frontend template defaults `VITE_API_URL` to the local backend. Never commit or share local `.env` files or their values.

Start MongoDB, then start the backend and frontend in separate terminals:

```powershell
Set-Location .\backend
npm run dev
```

In another PowerShell window:

```powershell
Set-Location .\frontend
npm run dev
```

Open `http://localhost:5173`.

### Non-Destructive Administrator Initialization

The admin initializer creates an administrator only if the configured email is not already present. It never resets an existing account or promotes a non-admin account. Set `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` in `backend/.env` and run:

```powershell
Set-Location backend
npm run admin:init
```

### Demo Account Setup

For a safe setup, configure `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` in the local backend `.env`, then run `npm run admin:init` from `backend`. Sign in with the administrator values you set locally. Create employee accounts through registration; create technician invitations in the administrator interface and then register technicians using those invitations. Approve both account types before they sign in.

An optional seed script creates a local demo dataset, including role-based demo accounts. **It is destructive:** it deletes and recreates users, tickets, counters, and knowledge articles. Run `npm run seed` only against a disposable local database; never use it with data you need to preserve. The script refuses to run when `NODE_ENV=production`. Demo passwords are intentionally not listed in this documentation; do not reuse development credentials in a shared or production environment.

To initialize only the common troubleshooting articles, run `npm run seed:knowledge` from `backend`. This development-only command inserts missing articles without deleting or overwriting existing records. It requires an active administrator account.

## Priority Algorithm

Priority is calculated by the backend, never trusted from the client:

| Impact / Urgency | High | Medium | Low |
|---|---|---|---|
| High | Critical | High | Medium |
| Medium | High | Medium | Low |
| Low | Medium | Low | Low |

Every combination is covered by a unit test.

## Technician Assignment

When a ticket is created, ServicePilot selects active technicians with the category specialization, counts unresolved assignments, chooses the lowest workload and breaks ties by normalized email address. If no technician matches, the ticket remains unassigned for an administrator.

## SLA Management

| Priority | Default Response Target |
|---|---|
| Critical | 1 hour |
| High | 4 hours |
| Medium | 24 hours |
| Low | 48 hours |

Administrators can change targets through SLA settings. Resolved tickets calculate compliance from `resolvedAt`; unresolved tickets become overdue after `slaDeadline`.

## Testing

Run the backend automated tests and frontend production build from separate terminals or sequentially from the repository root:

```powershell
Set-Location .\backend
npm test
Set-Location ..\frontend
npm run build
```

Verified for this submission: backend tests passed (**49 tests across 8 files**) and the frontend production build succeeded. Vite reported a large-chunk advisory for the approximately 885 kB minified JavaScript bundle; the build completed successfully. These checks do not verify live MongoDB persistence. Backend test scope and limitations are documented in [docs/TESTING.md](docs/TESTING.md).

## Screenshots

The following are screenshots of the running application in `docs/screenshots/application/`:

| Screen | Screenshot |
|---|---|
| Login | ![ServicePilot login screen](docs/screenshots/application/01-login.png) |
| Registration | ![ServicePilot registration screen](docs/screenshots/application/02-registration.png) |
| Administrator dashboard | ![ServicePilot administrator dashboard](docs/screenshots/application/03-admin-dashboard.png) |
| Account approval and employee management | ![ServicePilot account approval screen](docs/screenshots/application/04-account-approval.png) |
| Administrator ticket management | ![ServicePilot ticket management screen](docs/screenshots/application/05-admin-tickets.png) |
| Knowledge base | ![ServicePilot knowledge base](docs/screenshots/application/06-knowledge-base.png) |
| Employee dashboard | ![ServicePilot employee dashboard](docs/screenshots/application/07-employee-dashboard.png) |
| Ticket creation | ![ServicePilot ticket creation form](docs/screenshots/application/08-create-ticket.png) |
| Employee ticket list | ![ServicePilot employee ticket list](docs/screenshots/application/09-my-tickets.png) |

## CodeZero Review Activities

CodeZero was used through OpenRouter to review the existing application. The three activities, prompts, findings, independent verification, and screenshot evidence are documented in [docs/CODEZERO_USAGE.md](docs/CODEZERO_USAGE.md).

## Known Limitations

- Live MongoDB seed/workflow testing requires database configuration
- Technician and administrator dashboards were not browser-verified in the current test session
- GitHub readiness checks for tracked files and repository history require this folder to be initialized or cloned as a Git repository
- Notifications are in-app and refreshed periodically; email or push delivery is not implemented
- Knowledge recommendations are category/filter based rather than AI-based
- Full persistence and role-to-role lifecycle testing should be performed against a disposable MongoDB database

## Future Enhancements

- Email or push notification delivery
- File attachments
- Organization-level departments and escalation policies
