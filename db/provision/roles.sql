-- Idempotent roles and grants. Passwords are placeholders replaced by
-- apply.ts and never belong in this file.
--
-- Sections:
--   @roles             cluster-wide, superuser, once
--   @database-grants   current database, superuser, each application database
--   @schema-grants     current database, superuser, Neon owner, or app_migrator

-- @roles

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_migrator') THEN
    CREATE ROLE app_migrator LOGIN PASSWORD __APP_MIGRATOR_PASSWORD__;
  ELSE
    ALTER ROLE app_migrator WITH LOGIN PASSWORD __APP_MIGRATOR_PASSWORD__;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
    CREATE ROLE app_runtime LOGIN PASSWORD __APP_RUNTIME_PASSWORD__;
  ELSE
    ALTER ROLE app_runtime WITH LOGIN PASSWORD __APP_RUNTIME_PASSWORD__;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'audit_maintainer') THEN
    CREATE ROLE audit_maintainer LOGIN PASSWORD __AUDIT_MAINTAINER_PASSWORD__;
  ELSE
    ALTER ROLE audit_maintainer WITH LOGIN PASSWORD __AUDIT_MAINTAINER_PASSWORD__;
  END IF;
END
$$;

ALTER ROLE app_migrator SET timezone TO 'UTC';
ALTER ROLE app_runtime SET timezone TO 'UTC';
ALTER ROLE audit_maintainer SET timezone TO 'UTC';

-- @database-grants

DO $$
DECLARE
  database_name name := current_database();
BEGIN
  EXECUTE format('REVOKE ALL ON DATABASE %I FROM PUBLIC', database_name);
  EXECUTE format(
    'GRANT CONNECT ON DATABASE %I TO app_migrator, app_runtime, audit_maintainer',
    database_name
  );
  EXECUTE format('GRANT CREATE ON DATABASE %I TO app_migrator', database_name);
END
$$;

-- @schema-grants

-- ALTER SCHEMA ... OWNER TO and ALTER DEFAULT PRIVILEGES FOR ROLE require
-- membership in app_migrator. A superuser passes without it. The Neon owner
-- does not. Reset runs this section as app_migrator, which cannot join itself.
DO $$
BEGIN
  IF current_user <> 'app_migrator' THEN
    EXECUTE format('GRANT app_migrator TO %I', current_user);
  END IF;
END
$$;

REVOKE CREATE ON SCHEMA public FROM PUBLIC;

CREATE SCHEMA IF NOT EXISTS audit;

ALTER SCHEMA public OWNER TO app_migrator;
ALTER SCHEMA audit OWNER TO app_migrator;

GRANT USAGE ON SCHEMA public TO app_runtime;
GRANT USAGE ON SCHEMA audit TO app_runtime;
-- Table grants are useless without schema USAGE.
GRANT USAGE ON SCHEMA public TO audit_maintainer;
GRANT USAGE ON SCHEMA audit TO audit_maintainer;

ALTER DEFAULT PRIVILEGES FOR ROLE app_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_runtime;

-- Tables created before app_migrator owned the schema stay owned by the
-- previous role. app_migrator cannot see them in information_schema, so the
-- migrator tries to create schema_migrations again. Grant first, then move
-- ownership. The final grant runs as app_migrator so a second provision
-- still reaches tables it now owns.
DO $$
DECLARE
  table_name name;
  sequence_name name;
  switched boolean := false;
BEGIN
  FOR table_name IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_roles r ON r.oid = c.relowner
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND r.rolname <> 'app_migrator'
  LOOP
    EXECUTE format(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO app_runtime',
      table_name
    );
    EXECUTE format('ALTER TABLE public.%I OWNER TO app_migrator', table_name);
  END LOOP;

  FOR sequence_name IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_roles r ON r.oid = c.relowner
    WHERE n.nspname = 'public'
      AND c.relkind = 'S'
      AND r.rolname <> 'app_migrator'
  LOOP
    EXECUTE format(
      'ALTER SEQUENCE public.%I OWNER TO app_migrator',
      sequence_name
    );
  END LOOP;

  IF current_user <> 'app_migrator' THEN
    EXECUTE 'SET ROLE app_migrator';
    switched := true;
  END IF;

  EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_runtime';

  -- Stock movements are append-only. The table is missing on a database
  -- that has not been migrated yet; its migration revokes this too.
  IF to_regclass('public.stock_movements') IS NOT NULL THEN
    EXECUTE 'REVOKE UPDATE, DELETE ON TABLE public.stock_movements FROM app_runtime';
  END IF;

  IF switched THEN
    EXECUTE 'RESET ROLE';
  END IF;
END
$$;
