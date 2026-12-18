# Testing Guide

## Automated Tests

Run from the backend directory:

```powershell
npm test
```

The suite uses Vitest and Supertest.

Executed result:

- 8 test files passed
- 49 tests passed
- 0 failures

## Covered Automatically

- Priority calculation matrix and invalid input
- Default and configured SLA targets, deadlines and overdue evaluation
- Registration/login email normalization through HTTP routes (database calls mocked)
- Pending-account authentication denial, role mismatch rejection, actual database-role authorization and administrator approval (database calls mocked)
- Employee-only public registration, technician invitation issuance and invitation-gated registration (database calls mocked)
- Employee dashboard scoping, ticket ID/title search, required technician resolution reports and ticket lifecycle transitions
- Reopen reason validation, pre-work revocation, terminal-ticket reassignment denial, archive/restore and duplicate feedback prevention
- Notification recipient scoping and SLA notification idempotency
- Profile/password controller behavior and knowledge feedback updates
- Health endpoint and protected-route behavior

## Build, Lint and Live Checks

- `frontend`: `npm run build` succeeded. Vite emitted a bundle-size advisory for the approximately 885 kB minified JavaScript chunk.
- `frontend`: `npm run lint` exited with code 0. Three warnings remain: one Fast Refresh export warning in `AuthContext.jsx` and two `set-state-in-effect` warnings in `UserPages.jsx`.
- Authenticated browser checks against the running app verified visible content at `/employee`, `/tickets/create`, `/tickets`, `/ticket-history`, `/knowledge`, `/notifications` and `/profile`. The employee dashboard returned zero counts and useful empty states, and the create form displayed the SLA target and suggested articles.
- Sign-in and sign-up pages showed distinct Employee and Technician role options. Ticket details and the technician resolution report layout were checked using a synthetic browser-only API response; it did not create or modify a database record.
- No browser page errors or console errors were observed during the role-selection and ticket-details checks.
- Technician and administrator dashboards were not browser-verified because no corresponding authenticated session was available. Registration, account approval, ticket submission, and persisted ticket lifecycle operations were not run against MongoDB.

The backend tests use model mocks for database-dependent controller workflows; they do not replace a live persistence test. No seed script was run, and no database records were changed for this verification.

## Manual End-to-End Checklist

1. Use a disposable test database and configure the backend without sharing credentials.
2. Start the backend and frontend.
3. Initialize an administrator using process environment variables and approve test employee/technician registrations.
4. Create a ticket; confirm computed priority, configured SLA, assignment, dashboard counts and notifications.
5. Resolve it as the assigned technician with all required report fields and exchange messages.
6. Submit employee ratings and confirm an unresolved issue can be reopened with a reason.
7. Verify status/role access boundaries, revocation rules, archive/restore, audit history and reports.
8. Verify ticket search, filters, knowledge feedback and profile/password updates.
9. Clean up only test records in the disposable database after verification.
