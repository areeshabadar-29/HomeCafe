-- =============================================================================
-- HomeCafe — Least-Privilege Application Database User Setup
-- =============================================================================
-- NEVER run the application in production using SQL Server `sa` or PostgreSQL
-- `postgres` / cluster-admin superuser credentials!
-- Run the matching section below ONCE as an administrator, then put
-- `homecafe_app` in DATABASE_URL inside backend/.env.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- OPTION A: Microsoft SQL Server (Run in SSMS as sysadmin / sa)
-- -----------------------------------------------------------------------------
/*
USE [master];
GO
IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = N'homecafe_app')
BEGIN
    CREATE LOGIN [homecafe_app]
        WITH PASSWORD = N'REPLACE_WITH_STRONG_APP_PASSWORD_2026!',
        CHECK_POLICY = ON,
        CHECK_EXPIRATION = OFF;
END
GO

USE [homecafe];
GO
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'homecafe_app')
BEGIN
    CREATE USER [homecafe_app] FOR LOGIN [homecafe_app];
END
GO

-- Grant strictly read/write DML access on the homecafe database ONLY (no db_owner / no sysadmin)
ALTER ROLE [db_datareader] ADD MEMBER [homecafe_app];
ALTER ROLE [db_datawriter] ADD MEMBER [homecafe_app];
GO

-- Resulting DATABASE_URL for backend/.env:
-- DATABASE_URL="sqlserver://localhost:1433;database=homecafe;user=homecafe_app;password=REPLACE_WITH_STRONG_APP_PASSWORD_2026!;encrypt=true;trustServerCertificate=true"
*/

-- -----------------------------------------------------------------------------
-- OPTION B: PostgreSQL / Neon (Run in Neon SQL Editor or psql as owner)
-- -----------------------------------------------------------------------------
/*
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'homecafe_app') THEN
    CREATE ROLE homecafe_app LOGIN PASSWORD 'REPLACE_WITH_STRONG_APP_PASSWORD_2026!' NOSUPERUSER NOCREATEDB NOCREATEROLE;
  END IF;
END
$$;

-- Restrict to this database & public schema readWrite only (no DROP/ALTER/SUPERUSER)
GRANT CONNECT ON DATABASE neondb TO homecafe_app;
GRANT USAGE ON SCHEMA public TO homecafe_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO homecafe_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO homecafe_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO homecafe_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO homecafe_app;

-- Resulting DATABASE_URL for Vercel / Render:
-- DATABASE_URL="postgresql://homecafe_app:REPLACE_WITH_STRONG_APP_PASSWORD_2026!@ep-xxxx.neon.tech/neondb?sslmode=require"
*/
