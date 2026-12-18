# ServicePilot Architecture

## Overview

ServicePilot separates presentation, API routing, business services, database models and middleware.

```text
React UI
  -> Axios API client
  -> Express routes
  -> Authentication/authorization middleware
  -> Controllers
  -> Services
  -> Mongoose models
  -> MongoDB
```

## Frontend

- `src/context/AuthContext.jsx`: stores JWT session and current user
- `src/services/api.js`: Axios base URL and bearer token interceptor
- `src/components/ProtectedRoute.jsx`: authentication and role guards
- `src/layouts/AppLayout.jsx`: responsive navigation, unread notification count, profile menu and logout
- `src/pages/`: role-aware login, dashboards, ticket lifecycle, user approval, knowledge, reports, SLA settings and audit-log pages

## Backend

- `config/db.js`: MongoDB connection lifecycle
- `models/`: Mongoose schemas
- `routes/`: REST endpoint definitions
- `middleware/auth.js`: JWT verification and role checks
- `controllers/`: HTTP request/response orchestration
- `services/`: priority, configurable SLA, technician assignment, invitation hashing, audit logging and idempotent notification logic
- `scripts/initAdmin.js`: non-destructive administrator initialization using process environment values
- `scripts/seed.js`: destructive development-only demo data
- `tests/`: Vitest and Supertest verification

## Ticket Lifecycle

1. Employee submits category, impact and urgency.
2. Backend computes priority.
3. Backend computes SLA deadline.
4. Assignment service selects an active matching technician.
5. Ticket is created with `Open` or `Assigned` status.
6. Activity history records creation and assignment.
7. An employee can revoke before work starts; an administrator can revoke eligible nonterminal tickets.
8. The assigned technician changes status through allowed transitions and must submit a structured resolution report before resolving.
9. Employees can close a resolved ticket, submit one set of resolution ratings, or reopen it with a reason if the issue persists.
10. Administrators can edit, reprioritize, archive and restore tickets. Each lifecycle action is recorded in ticket history and the audit log.
11. Ticket messages and status events produce persistent, deduplicated in-app notifications.

## Approval, SLA and Reporting

- New employee and technician accounts begin `Pending` and inactive. Administrators can approve, reject or deactivate them; API authorization uses the role loaded from MongoDB, not the role selected in the UI or carried in the token.
- Technician self-registration requires a single-use invitation bound to email and specialization. Approval is still required after registration.
- Administrators manage per-priority SLA response targets. The service uses persisted policy values when present and documented defaults otherwise.
- Role-specific dashboards scope ticket data to the signed-in employee or assigned technician. Administrator reporting aggregates ticket status, workload, performance, feedback and SLA metrics.
- Administrator account, ticket and SLA-policy actions are persisted in the audit-log collection.

## Security

- JWT bearer authentication
- bcrypt password hashing
- Employee and technician registrations require administrator approval; technician self-registration additionally requires a single-use administrator-issued invitation
- Backend role authorization uses the approved database user, independent of frontend selection or token role claims
- Helmet security headers
- CORS allowlist
- Authentication rate limiting
- One-megabyte request body limit
- Centralized error responses
- Password fields excluded from normal JSON responses

## State and Ownership

- Employees can list and access only tickets they created.
- Technicians can list and access only tickets assigned to them.
- Administrators can access all tickets.
- Technician status changes and resolution reports require assignment ownership.
- Pending, rejected and deactivated accounts cannot authenticate or access protected routes.
- Notification reads and profile/password updates are scoped to the authenticated user.
- Public endpoints are limited to health and authentication routes; non-employee role assignment is enforced by backend identity and authorization checks.
- Technician invitation codes are randomly generated, expire after 24 hours, and are stored only as SHA-256 hashes. The administrator-only issuance endpoint returns a code once; registration atomically consumes a matching unused invitation. Login compares the selected UI role to the account role stored in MongoDB.
