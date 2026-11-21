-- Global content safe area for full-page document letterheads, stored in millimeters.
ALTER TABLE `setup`
  ADD COLUMN `letterhead_margin_top_mm` INTEGER NOT NULL DEFAULT 40,
  ADD COLUMN `letterhead_margin_right_mm` INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN `letterhead_margin_bottom_mm` INTEGER NOT NULL DEFAULT 20,
  ADD COLUMN `letterhead_margin_left_mm` INTEGER NOT NULL DEFAULT 10;
