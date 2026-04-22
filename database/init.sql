-- ============================================
-- Task Manager Database Schema
-- Auto-runs when Docker PostgreSQL starts
-- ============================================

-- Organizations table (each company/team is a tenant)
CREATE TABLE IF NOT EXISTS organizations (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  invite_code VARCHAR(20) UNIQUE NOT NULL,
  created_at  TIMESTAMP DEFAULT NOW()
);

-- Users table (each user belongs to ONE organization)
-- Roles: admin > manager > member
CREATE TABLE IF NOT EXISTS users (
  id              SERIAL PRIMARY KEY,
  name            VARCHAR(100) NOT NULL,
  email           VARCHAR(150) UNIQUE NOT NULL,
  password        VARCHAR(255) NOT NULL,
  role            VARCHAR(20) NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'manager', 'member')),
  organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  created_at      TIMESTAMP DEFAULT NOW()
);

-- Tasks table
-- deleted_at enables soft delete — NULL means active, timestamp means trashed
CREATE TABLE IF NOT EXISTS tasks (
  id              SERIAL PRIMARY KEY,
  title           VARCHAR(200) NOT NULL,
  description     TEXT,
  status          VARCHAR(20) NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
  priority        VARCHAR(10) NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  due_date        DATE,
  created_by      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assigned_to     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  deleted_at      TIMESTAMP DEFAULT NULL,   -- NULL = active, timestamp = soft deleted (in trash)
  created_at      TIMESTAMP DEFAULT NOW(),
  updated_at      TIMESTAMP DEFAULT NOW()
);

-- Audit logs table (tracks every create/update/delete)
CREATE TABLE IF NOT EXISTS audit_logs (
  id              SERIAL PRIMARY KEY,
  action          VARCHAR(20) NOT NULL CHECK (action IN ('CREATE', 'UPDATE', 'DELETE')),
  task_id         INTEGER,
  user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  details         TEXT,
  created_at      TIMESTAMP DEFAULT NOW()
);

-- Task comments table
CREATE TABLE IF NOT EXISTS task_comments (
  id              SERIAL PRIMARY KEY,
  task_id         INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  content         TEXT NOT NULL,
  created_at      TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_org         ON users(organization_id);
CREATE INDEX IF NOT EXISTS idx_tasks_org         ON tasks(organization_id);
CREATE INDEX IF NOT EXISTS idx_tasks_created_by  ON tasks(created_by);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON tasks(assigned_to);
CREATE INDEX IF NOT EXISTS idx_tasks_due_date    ON tasks(due_date);
CREATE INDEX IF NOT EXISTS idx_tasks_deleted_at  ON tasks(deleted_at);   -- fast soft-delete queries
CREATE INDEX IF NOT EXISTS idx_audit_org         ON audit_logs(organization_id);
CREATE INDEX IF NOT EXISTS idx_comments_task     ON task_comments(task_id);

-- ============================================
-- Seed data — three roles demonstrated
-- Passwords are bcrypt hash of "password123"
-- ============================================

INSERT INTO organizations (name, invite_code) VALUES
  ('Acme Corp', 'ACME-1234'),
  ('Beta Inc',  'BETA-5678')
ON CONFLICT DO NOTHING;

INSERT INTO users (name, email, password, role, organization_id) VALUES
  ('Alice Admin',   'alice@acme.com',   '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin',   1),
  ('Mike Manager',  'mike@acme.com',    '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'manager', 1),
  ('Bob Member',    'bob@acme.com',     '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'member',  1),
  ('Carol Admin',   'carol@beta.com',   '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin',   2)
ON CONFLICT DO NOTHING;
