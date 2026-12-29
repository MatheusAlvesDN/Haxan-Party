-- ============================================================================
-- 0008_whoami_if_studied_flag.sql — Indica se a pessoa estudou ou não no IF
-- ============================================================================

ALTER TABLE whoami_if_people ADD COLUMN studied_at_if INTEGER NOT NULL DEFAULT 1;
