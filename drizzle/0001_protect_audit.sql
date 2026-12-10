-- Audit rows can be added but never changed or removed.
CREATE OR REPLACE FUNCTION audit_log_is_insert_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is insert-only';
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER audit_log_no_update_delete
  BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_is_insert_only();
--> statement-breakpoint
CREATE TRIGGER audit_log_no_truncate
  BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION audit_log_is_insert_only();
--> statement-breakpoint
-- Corrections are history too: keep them insert-only.
CREATE TRIGGER attendance_corrections_no_update_delete
  BEFORE UPDATE OR DELETE ON attendance_corrections
  FOR EACH ROW EXECUTE FUNCTION audit_log_is_insert_only();
--> statement-breakpoint
-- The single office settings row, with the defaults from the plan.
INSERT INTO office_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
-- Block Supabase's public Data API (anon / authenticated roles): row level security
-- with no policies denies them everything. The app connects as the table owner,
-- which is not affected.
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE devices ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE office_settings ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE attendance_challenges ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE attendance_corrections ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE attendance_attempts ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE auth_throttle ENABLE ROW LEVEL SECURITY;
