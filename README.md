# TaskFlow — Multi-Tenant Task Management System

A production-ready, full-stack SaaS application for managing tasks across multiple organizations with strict role-based access control (RBAC), tenant isolation, real-time audit logging, and a rich collaborative task experience.

Built with **React**, **Node.js/Express**, **PostgreSQL**, and **Docker**.

---

## Screenshots

### Registration — Admin & Member Flows

![Register Admin](screenshots/01-register-admin.png)
_Admin registration creates a new organization and generates a unique invite code_

![Register Member](screenshots/02-register-member.png)
_Members join an existing organization using an admin-issued invite code_

### Task Management

![Tasks — Create Task Modal](screenshots/03-tasks-create.png)
_Full task creation with title, description, priority, status, due date, and member assignment_

## Profile (admin)

![Profile Page](screenshots/04-profile.png)

---

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [Role-Based Access Control](#role-based-access-control)
- [Multi-Tenancy](#multi-tenancy)
- [Authentication](#authentication)
- [Audit Logging](#audit-logging)
- [API Rate Limiting](#api-rate-limiting)
- [Error Handling](#error-handling)
- [Soft Delete & Trash](#soft-delete--trash)
- [Docker](#docker)

---

## Features

### Core

- **Multi-tenant architecture** — complete data isolation between organizations at the database level
- **JWT Authentication** — short-lived access tokens (15 min) + long-lived refresh tokens with automatic rotation
- **Google OAuth 2.0** — one-click sign-in via Google
- **Role-Based Access Control (RBAC)** — admin, manager, and member roles with granular per-action permissions enforced at the API and service layers
- **Granular Permissions** — manager role supports configurable `canEditAll` / `canDeleteAll` flags, extending RBAC depth beyond simple binary roles
- **Task Management** — full CRUD with status tracking (Todo → In Progress → Done)
- **Soft Delete & Recovery** — tasks are soft-deleted (`deleted_at` timestamp); a Trash view lets users restore tasks or permanently delete them
- **Task Priority** — High / Medium / Low priority levels with colored badges
- **Due Dates** — overdue tasks are automatically flagged, sorted to the top, and surfaced with a red banner
- **Task Assignment** — admins and managers assign tasks to members; members can mark assigned tasks as done
- **Task Comments** — any user can comment on tasks; comment authors can delete their own comments
- **Activity Timeline** — per-task audit history displayed as a visual timeline with rich diff messages (e.g. "Changed status from TODO → DONE")
- **Task Search & Filter** — live debounced search by title/description; filter by priority, status, assignee, and overdue; paginated results
- **Audit Logs** — every task action is logged with a detailed human-readable diff; visible to admins only
- **Invite Code System** — organizations are closed by default; members join only via an admin-issued invite code
- **API Rate Limiting** — `express-rate-limit` applied globally (300 req/15 min) and tighter on auth routes (20 req/15 min)
- **Centralized Error Handling** — all errors flow through a single middleware that maps PostgreSQL error codes to structured JSON responses
- **Input Validation** — all API endpoints validated with `express-validator`
- **Dark Mode** — toggleable light/dark theme persisted across sessions via localStorage

### Dashboard

- Live task stats (total, in progress, completed, overdue, team member count)
- Real trend percentages computed from `created_at` dates (this week vs last week)
- Overdue alert banner with direct link to review overdue tasks
- Loading skeletons on all stat cards and task list rows during data fetch
- Invite code card visible to admins only

### Profile Page

- Dedicated `/profile` route showing avatar, name, email, role, organization name, and member-since date
- Admins see their organization's invite code directly on the profile page

### UI Quality

- Loading skeletons on all data-heavy views
- Empty states with friendly copy
- Buttons disabled during active API calls
- Trash view with restore and permanent-delete actions
- Pagination controls on the Tasks page

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                        CLIENT                           │
│                   React + Vite (5173)                   │
│         AuthContext · React Router · Axios              │
│  Dark Mode · Search · Pagination · Comments · Timeline  │
│     Loading Skeletons · Empty States · Trash View       │
└──────────────────────┬──────────────────────────────────┘
                       │ HTTP/REST
┌──────────────────────▼──────────────────────────────────┐
│                      BACKEND                            │
│                Express.js API (5000)                    │
│                                                         │
│  ┌────────────┐  ┌────────────┐  ┌──────────────────┐  │
│  │    Auth    │  │   Tasks    │  │   Audit Logs     │  │
│  │  Module    │  │  + Comments│  │     Module       │  │
│  │ + Refresh  │  │  + Trash   │  │  (Rich Diffs)    │  │
│  └────────────┘  └────────────┘  └──────────────────┘  │
│                                                         │
│  ┌──────────────────────────────────────────────────┐   │
│  │              Middleware Layer                    │   │
│  │  auth.js · rbac.js · validate.js                 │   │
│  │  rateLimiter · centralizedErrorHandler           │   │
│  └──────────────────────────────────────────────────┘   │
│                                                         │
│  ┌──────────────────────────────────────────────────┐   │
│  │           Passport.js (Google OAuth)             │   │
│  └──────────────────────────────────────────────────┘   │
└──────────────────────┬──────────────────────────────────┘
                       │ pg (node-postgres)
┌──────────────────────▼──────────────────────────────────┐
│                    DATABASE                             │
│                PostgreSQL 15 (5432)                     │
│                                                         │
│  organizations · users · tasks (deleted_at) ·           │
│  audit_logs · task_comments                             │
└─────────────────────────────────────────────────────────┘
```

### Request Lifecycle

```
Request
  → rate limiter           (429 if threshold exceeded)
  → auth middleware        (verify JWT, attach req.user)
  → rbac middleware        (check role — supports multiple: rbac('admin','manager'))
  → validate middleware    (sanitize & validate req.body)
  → controller             (parse request, call service)
  → service                (business logic + RBAC enforcement)
  → database               (org-scoped SQL query)
  → centralized error handler (maps errors to { success, message })
  → response
```

### Tenant Isolation Flow

```
User logs in
  → JWT contains { id, role, organization_id }
  → Every query includes WHERE organization_id = $user.organization_id
  → Cross-org data access is impossible at the query level
```

### Database Indexing

Critical columns used in every tenant-scoped query are indexed to keep response times flat as data grows:

```sql
CREATE INDEX idx_tasks_org_id       ON tasks(organization_id);
CREATE INDEX idx_tasks_deleted_at   ON tasks(deleted_at);
CREATE INDEX idx_audit_logs_org_id  ON audit_logs(organization_id);
CREATE INDEX idx_users_org_id       ON users(organization_id);
```

Filtering by `organization_id` happens on **every** query in the system — indexes ensure this uses an index scan rather than a full table scan, keeping performance consistent regardless of total row count.

---

## Tech Stack

| Layer      | Technology                                            |
| ---------- | ----------------------------------------------------- |
| Frontend   | React 18, Vite, React Router, Axios                   |
| Styling    | Tailwind CSS                                          |
| Backend    | Node.js, Express.js                                   |
| Database   | PostgreSQL 15                                         |
| Auth       | JWT (access + refresh), Passport.js, Google OAuth 2.0 |
| Validation | express-validator                                     |
| Rate Limit | express-rate-limit                                    |
| Container  | Docker, Docker Compose                                |

> **Why PostgreSQL?** Chosen for its strong relational consistency, foreign key enforcement, and support for complex multi-tenant queries — guaranteeing data integrity across organizations in a way a document store cannot.

---

## Project Structure

```
multitenantsystem/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js                  # PostgreSQL connection pool
│   │   ├── middleware/
│   │   │   ├── auth.js                # JWT verification + signAccessToken/signRefreshToken helpers
│   │   │   ├── rbac.js                # Role-based access — accepts multiple roles: rbac('admin','manager')
│   │   │   └── validate.js            # Input validation rules
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   │   ├── auth.controller.js # Login, register, /refresh endpoint, OAuth
│   │   │   │   ├── auth.service.js    # Issues access+refresh token pairs, token rotation, manager role
│   │   │   │   └── auth.routes.js     # Includes POST /refresh route
│   │   │   ├── tasks/
│   │   │   │   ├── task.controller.js # Tasks, comments, trash/restore/permanent-delete, pagination
│   │   │   │   ├── task.service.js    # Soft delete, granular RBAC, detailed audit diffs, pagination
│   │   │   │   └── task.routes.js     # /trash, /:id/restore, /:id/permanent routes
│   │   │   └── audit/
│   │   │       ├── audit.controller.js
│   │   │       ├── audit.service.js
│   │   │       └── audit.routes.js
│   │   └── app.js                     # Rate limiting + centralized error handler
│   ├── Dockerfile
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   └── axios.js               # Axios instance with JWT interceptor
│   │   ├── context/
│   │   │   └── AuthContext.jsx        # Global auth state + dark mode theme
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Tasks.jsx
│   │   │   ├── AuditLogs.jsx
│   │   │   └── Profile.jsx
│   │   └── components/
│   │       └── Navbar.jsx
│   ├── Dockerfile
│   └── package.json
├── database/
│   └── init.sql                       # Schema + seed data
├── screenshots/
│   ├── 01-register-admin.png
│   ├── 02-register-member.png
│   └── 03-tasks-create.png
└── docker-compose.yaml
```

---

## Getting Started

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running
- Git

### 1. Clone the repository

```bash
git clone https://github.com/your-username/multitenantsystem.git
cd multitenantsystem
```

### 2. Set up environment variables

```bash
cp backend/.env.example backend/.env
```

Open `backend/.env` and fill in your values — at minimum set a strong `JWT_SECRET` and `JWT_REFRESH_SECRET`.

### 3. Start the application

```bash
docker-compose up --build
```

This starts three containers:

- **db** — PostgreSQL with schema auto-applied from `database/init.sql`
- **backend** — Express API on port 5000
- **frontend** — React app on port 5173

### 4. Open the app

```
http://localhost:5173
```

### Seed Accounts (for testing)

| Email          | Password    | Role    | Org       |
| -------------- | ----------- | ------- | --------- |
| alice@acme.com | password123 | Admin   | Acme Corp |
| bob@acme.com   | password123 | Member  | Acme Corp |
| mike@acme.com  | password123 | Manager | Acme Corp |
| carol@beta.com | password123 | Admin   | Beta Inc  |

### Resetting the database

```bash
docker-compose down -v
docker-compose up --build
```

---

## Environment Variables

| Variable               | Description                           | Example                                          |
| ---------------------- | ------------------------------------- | ------------------------------------------------ |
| `PORT`                 | Backend server port                   | `5000`                                           |
| `DB_HOST`              | PostgreSQL host (use `db` for Docker) | `db`                                             |
| `DB_PORT`              | PostgreSQL port                       | `5432`                                           |
| `DB_NAME`              | Database name                         | `taskmanager`                                    |
| `DB_USER`              | Database user                         | `postgres`                                       |
| `DB_PASSWORD`          | Database password                     | `your_password`                                  |
| `JWT_SECRET`           | Secret key for signing access tokens  | `a-long-random-secret`                           |
| `JWT_REFRESH_SECRET`   | Secret key for signing refresh tokens | `another-long-random-secret`                     |
| `JWT_EXPIRES_IN`       | Access token expiry                   | `15m`                                            |
| `GOOGLE_CLIENT_ID`     | From Google Cloud Console             | `123...apps.googleusercontent.com`               |
| `GOOGLE_CLIENT_SECRET` | From Google Cloud Console             | `GOCSPX-...`                                     |
| `GOOGLE_CALLBACK_URL`  | OAuth redirect URI                    | `http://localhost:5000/api/auth/google/callback` |
| `FRONTEND_URL`         | Used for CORS and OAuth redirect      | `http://localhost:5173`                          |

---

## API Reference

All protected routes require:

```
Authorization: Bearer <accessToken>
```

All responses follow: `{ success: true|false, data?, message? }`

### Auth

| Method | Endpoint                          | Auth | Description                                            |
| ------ | --------------------------------- | ---- | ------------------------------------------------------ |
| POST   | `/api/auth/register/admin`        | No   | Register and create a new org                          |
| POST   | `/api/auth/register/member`       | No   | Join an org via invite code                            |
| POST   | `/api/auth/login`                 | No   | Login — returns `{ accessToken, refreshToken }`        |
| POST   | `/api/auth/refresh`               | No   | Exchange refresh token for a new token pair (rotation) |
| GET    | `/api/auth/me`                    | Yes  | Get current user with org details                      |
| GET    | `/api/auth/validate-invite/:code` | No   | Validate invite code, get org name                     |
| GET    | `/api/auth/google`                | No   | Initiate Google OAuth                                  |
| GET    | `/api/auth/google/callback`       | No   | Google OAuth callback                                  |

### Tasks

| Method | Endpoint                       | Auth          | Description                                                                    |
| ------ | ------------------------------ | ------------- | ------------------------------------------------------------------------------ |
| GET    | `/api/tasks`                   | Yes           | Get tasks — supports `?search=`, `?priority=`, `?status=`, `?page=`, `?limit=` |
| POST   | `/api/tasks`                   | Yes           | Create a task                                                                  |
| GET    | `/api/tasks/:id`               | Yes           | Get a single task with activity timeline                                       |
| PUT    | `/api/tasks/:id`               | Yes           | Update task (RBAC enforced; audit log records field-level diff)                |
| DELETE | `/api/tasks/:id`               | Yes           | Soft-delete task — moves to Trash                                              |
| GET    | `/api/tasks/trash`             | Yes           | List all soft-deleted tasks for the org                                        |
| POST   | `/api/tasks/:id/restore`       | Yes           | Restore a soft-deleted task                                                    |
| DELETE | `/api/tasks/:id/permanent`     | Admin/Manager | Permanently delete a task from Trash                                           |
| GET    | `/api/tasks/members`           | Admin/Manager | Get all members in the org (for assign dropdown)                               |
| GET    | `/api/tasks/:id/comments`      | Yes           | Get all comments for a task                                                    |
| POST   | `/api/tasks/:id/comments`      | Yes           | Add a comment to a task                                                        |
| DELETE | `/api/tasks/:id/comments/:cid` | Yes           | Delete own comment                                                             |

### Audit Logs

| Method | Endpoint     | Auth       | Description                    |
| ------ | ------------ | ---------- | ------------------------------ |
| GET    | `/api/audit` | Admin only | Get all audit logs for the org |

---

## Role-Based Access Control

RBAC is enforced at the **service layer** — not just the frontend. The `rbac` middleware accepts multiple roles: `rbac('admin', 'manager')`.

| Action                  | Admin | Manager              | Member             |
| ----------------------- | ----- | -------------------- | ------------------ |
| View all org tasks      | ✅    | ✅                   | ❌                 |
| View own/assigned tasks | ✅    | ✅                   | ✅                 |
| Create task             | ✅    | ✅                   | ✅                 |
| Update any task         | ✅    | ✅ (if canEditAll)   | ❌                 |
| Update own task         | ✅    | ✅                   | ✅                 |
| Mark assigned task done | ✅    | ✅                   | ✅ (status only)   |
| Delete any task (soft)  | ✅    | ✅ (if canDeleteAll) | ❌                 |
| Delete own task (soft)  | ✅    | ✅                   | ✅                 |
| Restore from Trash      | ✅    | ✅                   | ✅ (own tasks)     |
| Permanently delete      | ✅    | ✅                   | ❌                 |
| Assign tasks to members | ✅    | ✅                   | ❌                 |
| Add / delete comments   | ✅    | ✅                   | ✅                 |
| View activity timeline  | ✅    | ✅                   | ✅                 |
| View audit logs         | ✅    | ❌                   | ❌ (403 Forbidden) |
| View invite code        | ✅    | ❌                   | ❌ (hidden in UI)  |

---

## Multi-Tenancy

Every table has an `organization_id` column. Every query is scoped to `req.user.organization_id` embedded in the JWT.

```
organizations
    ↓
users (organization_id FK)
    ↓
tasks (organization_id FK, deleted_at)
    ↓
audit_logs (organization_id FK)
    ↓
task_comments (scoped via task → organization_id)
```

It is **impossible** for a user from Org A to read, modify, or delete data belonging to Org B — even with a valid JWT.

### Joining an Organization

```
Admin registers → org created with unique invite code
                      ↓
              Admin shares invite code
                      ↓
         Member enters code on register page
                      ↓
      Backend validates code → assigns correct org_id
                      ↓
             Member joins the org
```

---

## Authentication

### JWT Flow (Access + Refresh Tokens)

```
POST /api/auth/login
  → validates credentials
  → signs access token  { id, email, role, organization_id } — expires in 15m
  → signs refresh token (long-lived, stored client-side)
  → returns { accessToken, refreshToken }

When access token expires:
  POST /api/auth/refresh  { refreshToken }
  → verifies refresh token
  → issues new access + refresh token pair (rotation)
  → old refresh token invalidated
```

### Google OAuth Flow

```
GET /api/auth/google
  → redirects to Google consent screen

Google redirects to /api/auth/google/callback
  → Passport verifies the token
  → findOrCreateGoogleUser:
      if email exists → log in existing user
      if new → create org + admin user
  → JWT pair issued → redirect to frontend
```

---

## Audit Logging

Every mutating task action is automatically logged with a field-level diff:

```
"Created task 'Fix login bug'"
"Changed status from TODO → IN PROGRESS"
"Changed priority from LOW → HIGH"
"Assigned to bob@acme.com"
"Deleted task 'Fix login bug'"
```

Audit logs are written inside the same service function as the task mutation — impossible to bypass. They also power the per-task **Activity Timeline** visible to all users.

> **Concurrency note:** The service layer includes validation checks to handle potential race conditions (e.g. simultaneous updates to the same task). A last-write-wins strategy is applied with input re-validation at write time to prevent silent data corruption.

---

## API Rate Limiting

| Route group      | Limit            | Behavior on exceed    |
| ---------------- | ---------------- | --------------------- |
| `/api/auth/*`    | 20 req / 15 min  | 429 Too Many Requests |
| All other routes | 300 req / 15 min | 429 Too Many Requests |

---

## Error Handling

All errors flow through a single centralized error middleware. Responses always follow:

```json
{
  "success": false,
  "message": "Task not found"
}
```

PostgreSQL error codes (e.g. `23505` unique violation, `23503` FK violation) are mapped to meaningful messages rather than raw database errors being leaked to the client.

---

## Soft Delete & Trash

1. `DELETE /api/tasks/:id` sets `deleted_at = NOW()`
2. All normal queries exclude rows where `deleted_at IS NOT NULL`
3. `GET /api/tasks/trash` surfaces soft-deleted tasks
4. `POST /api/tasks/:id/restore` clears `deleted_at`
5. `DELETE /api/tasks/:id/permanent` (admin/manager only) hard-deletes from Trash

This mirrors how production SaaS systems handle deletion — data is recoverable until explicitly purged.

---

## Docker

```yaml
services:
  db: # PostgreSQL 15 — auto-runs init.sql on first start
  backend: # Express API — waits for db healthcheck before starting
  frontend: # React/Vite — served on port 5173
```

### Useful Commands

```bash
# Start everything
docker-compose up --build

# Start in background
docker-compose up -d --build

# View backend logs
docker-compose logs -f backend

# Stop everything
docker-compose down

# Full reset (wipes database)
docker-compose down -v && docker-compose up --build
```

---
