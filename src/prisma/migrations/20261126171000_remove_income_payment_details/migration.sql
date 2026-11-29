-- `financeincome.pay_details` contains historical production payment data.
-- This migration was never applied to production; retain the column rather
-- than destroying those records. `schema.prisma` deliberately keeps it too.
SELECT 1;
