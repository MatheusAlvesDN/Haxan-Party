-- ============================================================================
-- 0006_r2_images.sql — Coluna image_url para temas e cartas do Super Trunfo
-- ============================================================================

ALTER TABLE themes ADD COLUMN image_url TEXT;
ALTER TABLE supertrunfo_cards ADD COLUMN image_url TEXT;
