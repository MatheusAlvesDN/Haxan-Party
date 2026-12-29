-- ============================================================================
-- 0009_whoami_if_description.sql — Adiciona descrição às pessoas do whoami-IF
-- ============================================================================

ALTER TABLE whoami_if_people ADD COLUMN description TEXT NOT NULL DEFAULT '';
