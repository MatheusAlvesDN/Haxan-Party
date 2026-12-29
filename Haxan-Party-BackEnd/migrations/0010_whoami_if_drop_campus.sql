-- ============================================================================
-- 0010_whoami_if_drop_campus.sql — Remove coluna campus de whoami_if_people
-- ============================================================================

ALTER TABLE whoami_if_people DROP COLUMN campus;
