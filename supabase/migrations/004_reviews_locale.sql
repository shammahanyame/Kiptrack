-- Reviews record the language they were written in, so a storefront can show
-- buyers reviews in their own language. Same EN/FR pair as category_translations.
-- Existing rows default to 'en'; the seed's French reviews are set to 'fr'.

ALTER TABLE reviews
  ADD COLUMN IF NOT EXISTS locale TEXT NOT NULL DEFAULT 'en'
  CHECK (locale IN ('en', 'fr'));

CREATE INDEX IF NOT EXISTS idx_reviews_product_locale
  ON reviews (product_id, locale);
