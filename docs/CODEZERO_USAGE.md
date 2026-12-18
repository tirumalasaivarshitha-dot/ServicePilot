# CodeZero Review Activities

CodeZero was used through OpenRouter to review the existing ServicePilot application. These were review activities; no application source changes are attributed to CodeZero here. Findings below distinguish the CodeZero response from independent verification of the current workspace.

## Activity 1 — Application Architecture Review

### Objective

Understand the existing frontend/backend structure, API and database flow, authentication, and ticket lifecycle.

### Prompt provided to CodeZero

> Analyze my existing ServicePilot MERN stack application.
>
> Explain:
> 1. Overall application architecture.
> 2. Frontend and backend folder structure.
> 3. How React communicates with Express APIs.
> 4. How MongoDB stores application data.
> 5. How JWT authentication works.
> 6. How employee, technician and admin roles are managed.
> 7. How the complete ticket lifecycle works.
> 8. Relevant source files for each explanation.
>
> Base your explanation on the actual source code.
> Identify any architectural weaknesses.
>
> Do not modify any files.
> Do not read or expose .env files or credentials.

### How CodeZero helped

CodeZero mapped the repository structure and pointed to backend account-management, invitation, admin initialization, and registration-test code relevant to the architecture.

### Actual findings

- The visible response described the repository layout and identified `createUser`, technician invitation/creation, and admin initialization paths.
- It found no missing-case typo in the committed code and noted that employee registration already had a regression test.

### Independent verification performed

The current React routes/API client, Express route mounting, MongoDB startup connection, and ticket controllers/models were inspected. The backend test suite passed **49 tests across 8 files**, and the frontend production build succeeded. The build emitted a non-blocking large-chunk warning; these checks did not exercise a live MongoDB instance.

### Final outcome

The architecture and ticket flow are organized across frontend pages/services and backend routes/controllers/models/services. No application changes were made as part of this review documentation.

### Relevant source files

- [Frontend routes](../frontend/src/App.jsx)
- [Frontend API client](../frontend/src/services/api.js)
- [Express app and routes](../backend/app.js)
- [MongoDB startup](../backend/server.js)
- [Ticket model](../backend/models/Ticket.js)
- [Ticket controller](../backend/controllers/ticketController.js)
- [Employee registration tests](../backend/tests/auth.test.js)

### Screenshot evidence

- [Activity 1a](screenshots/code0/code0-activity-1a.png)
- [Activity 1b](screenshots/code0/code0-activity-1b.png)

## Activity 2 — Authentication and Security Review

### Objective

Review authentication, password storage, role enforcement, account approval, technician invitations, and ticket access controls.

### Prompt provided to CodeZero

> Review the authentication and security implementation
> of my ServicePilot MERN application.
>
> Inspect the actual source code and verify:
>
> 1. JWT authentication and token expiration.
> 2. Password hashing using bcrypt.
> 3. Role-based access control for Admin, Employee
>    and Technician.
> 4. Admin approval of registered users.
> 5. Technician invitation security.
> 6. Employees can access only their own tickets.
> 7. Technicians can access only their assigned tickets.
> 8. Unauthorized users cannot access admin APIs.
> 9. Pending and deactivated users cannot log in.
> 10. Whether Admin registration is incorrectly
>     available on the public registration page.
>
> For each issue found, provide:
> - File name and line number.
> - Explanation of the issue.
> - Severity and recommended solution.
> - How I can independently verify it.
>
> Provide a concise summary of your findings.
> Do not modify any files.
> Do not read or expose environment secrets.
> Do not report vulnerabilities without evidence.

### How CodeZero helped

CodeZero reviewed JWT expiry and verification, bcrypt hashing, role controls, pending-account behavior, technician invitations, ticket access, and the registration UI/backend behavior.

### Actual findings

- It reported JWT expiry configured through `JWT_EXPIRES_IN` (defaulting to eight hours) and bcrypt password hashing with 12 rounds.
- It reported that public Admin registration was rejected by the backend, while the registration UI in the reviewed screenshot appeared to offer an Admin choice.
- It raised a possible cross-user ticket access issue for employees and technicians.

### Independent verification performed

- Current source uses bcrypt hashing and password comparison, JWT verification, and the database user’s role for authorization.
- Registration currently offers Employee and Technician options only; the public employee endpoint rejects a supplied non-Employee role. Admin remains an option on the **login** form, not public registration.
- Current ticket list and detail access applies employee-creator and technician-assignee filters. The ticket detail helper is reused by lifecycle operations. The screenshot’s cross-user access concern was **not reproduced in the current source**.
- The backend suite passed **49 tests across 8 files**. Auth tests cover pending-account rejection, admin approval, invitation issuance/registration, and ignoring a role claimed in a JWT. Tests use model mocks; they are not a live database security test.

### Final outcome

The current source enforces the reviewed authentication and account controls. The screenshot’s registration-UI observation is not present in the current registration form, and its ticket-access claim was not confirmed. No claim is made about when or by whom any difference occurred.

### Relevant source files

- [Auth controller](../backend/controllers/authController.js)
- [User model and bcrypt hooks](../backend/models/User.js)
- [JWT and role middleware](../backend/middleware/auth.js)
- [Auth routes](../backend/routes/authRoutes.js)
- [Admin user routes](../backend/routes/userRoutes.js)
- [User approval and invitation controller](../backend/controllers/userController.js)
- [Ticket access scoping](../backend/controllers/ticketController.js)
- [Registration and approval UI](../frontend/src/pages/AuthPages.jsx)
- [Authentication tests](../backend/tests/auth.test.js)

### Screenshot evidence

- [Activity 2a](screenshots/code0/code0-activity-2a.png)
- [Activity 2b](screenshots/code0/code0-activity-2b.png)

## Activity 3 — Smart Technician Assignment and SLA Algorithm Review

### Objective

Review priority calculation, technician selection, SLA deadlines, overdue behavior, and fallback cases.

### Prompt provided to CodeZero

> Analyze the smart ticket management algorithms in my
> ServicePilot MERN application.
>
> Inspect the actual source code and explain:
>
> 1. How automatic ticket priority is determined.
> 2. How the most suitable technician is selected.
> 3. How technician specialization is considered.
> 4. How technician workload is calculated.
> 5. How SLA deadlines are calculated based on priority.
> 6. How overdue tickets are identified.
> 7. What happens when no suitable technician is available.
> 8. How edge cases are handled.
>
> Provide a practical example of a ticket going through
> the priority, assignment and SLA calculation process.
>
> Identify any genuine algorithmic weaknesses and
> recommend improvements.
>
> Include relevant file names and line numbers.
> Provide test scenarios for independent verification.
>
> Do not modify any files.
> Do not read or expose environment secrets.
> Base all findings on the actual source code.

### How CodeZero helped

CodeZero traced the priority matrix, technician assignment, SLA policy, and fallback logic, then suggested algorithmic improvements and verification scenarios.

### Actual findings

- Priority is calculated from impact and urgency using a matrix.
- Technician workload is based on unresolved-ticket counts; the response characterized this as a simple count rather than a priority-weighted workload.
- SLA defaults are configurable, with default targets of Critical 1 hour, High 4 hours, Medium 24 hours, and Low 48 hours.
- The standalone overdue helper exists but is not called by application code; dashboard controllers separately calculate overdue tickets from deadlines and active statuses.
- When no matching active technician is available, ticket creation leaves the ticket Open and returns an explanatory message.
- CodeZero flagged that priority/impact/urgency updates recalculate the SLA deadline from the update time, and recommended avoiding unintended SLA clock resets.

### Independent verification performed

- The backend priority service and tests cover all nine impact/urgency combinations.
- SLA tests cover default and configured targets, deadline calculation, and overdue behavior.
- Assignment source filters to active, approved specialists, counts unresolved work, and uses email as a deterministic tie-break. No dedicated tests for least-loaded selection or the no-technician case were found in the current test suite.
- The SLA reset observation is confirmed: Admin priority changes and impact/urgency edits calculate a new deadline from the current time. If the intended policy is to preserve elapsed SLA time, this can extend the deadline.
- The dashboard APIs independently calculate overdue counts; therefore, the unused helper does not mean overdue counts are absent from dashboards.
- The backend suite passed **49 tests across 8 files**, and the frontend production build succeeded with a non-blocking large-chunk warning.

### Final outcome

Priority, assignment, configurable SLA, dashboard overdue counts, and the no-technician fallback are present. The SLA reset behavior should be reviewed against the intended policy, and direct assignment-algorithm tests would improve confidence. No application source changes were made.

### Relevant source files

- [Priority service](../backend/services/priorityService.js)
- [Assignment service](../backend/services/assignmentService.js)
- [SLA service](../backend/services/slaService.js)
- [SLA policy service](../backend/services/slaPolicyService.js)
- [Ticket creation and update logic](../backend/controllers/ticketController.js)
- [Dashboard overdue calculations](../backend/controllers/dashboardController.js)
- [Priority tests](../backend/tests/priority.test.js)
- [SLA tests](../backend/tests/sla.test.js)

### Screenshot evidence

- [Activity 3a](screenshots/code0/code0-activity-3a.png)
- [Activity 3b](screenshots/code0/code0-activity-3b.png)
